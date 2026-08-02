/**
 * Inbound WhatsApp Message Handler
 * ==================================
 * Processes incoming VERIFY-XXXXXX messages for phone verification.
 * Communicates with FastAPI backend to validate sessions and update users.
 */

const { sendReply } = require("../baileys");

// Reference to Socket.IO server (set by index.js)
let io = null;

function setSocketIO(socketIO) {
  io = socketIO;
}

/**
 * Extract real phone number from WhatsApp message key.
 * Prioritizes @s.whatsapp.net phone JIDs over Meta internal LID (@lid).
 */
async function extractPhoneNumber(msg, sock) {
  if (typeof msg === "string") {
    const clean = msg.split("@")[0].split(":")[0].replace(/\D/g, "");
    return clean ? `+${clean}` : "";
  }

  if (!msg || !msg.key) return "";

  let jid = "";

  // 1. Check remoteJidAlt (real phone JID provided by Baileys for LID accounts)
  if (msg.key.remoteJidAlt && msg.key.remoteJidAlt.includes("@s.whatsapp.net")) {
    jid = msg.key.remoteJidAlt;
  }
  // 2. Check participant if it contains a phone JID
  else if (msg.key.participant && msg.key.participant.includes("@s.whatsapp.net")) {
    jid = msg.key.participant;
  }
  // 3. Check remoteJid if it is a standard phone JID (@s.whatsapp.net)
  else if (msg.key.remoteJid && msg.key.remoteJid.includes("@s.whatsapp.net")) {
    jid = msg.key.remoteJid;
  }
  // 4. Try resolving via Baileys sock.onWhatsApp if available
  else if (msg.key.remoteJid && sock && typeof sock.onWhatsApp === "function") {
    try {
      const results = await sock.onWhatsApp(msg.key.remoteJid);
      if (results && results.length > 0 && results[0].jid) {
        jid = results[0].jid;
      }
    } catch {
      // Ignore lookup failure
    }
  }

  // Fallback to any JID
  if (!jid) {
    jid = msg.key.remoteJid || msg.key.participant || "";
  }

  const cleanDigits = jid.split("@")[0].split(":")[0].replace(/\D/g, "");
  return cleanDigits ? `+${cleanDigits}` : "";
}

/**
 * Extract text content from a WhatsApp message.
 */
function extractMessageText(msg) {
  if (!msg || !msg.message) return "";
  let m = msg.message;
  // Unwrap ephemeral, viewOnce, and document wrappers
  if (m.ephemeralMessage) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message;
  if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message;

  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    ""
  );
}

/**
 * Handle an incoming WhatsApp message.
 * Implements the full VERIFY- flow per the specification.
 */
async function handleIncomingMessage(msg, sock) {
  const backendUrl = process.env.CHIMERA_BACKEND_URL || "http://localhost:8000";
  const text = extractMessageText(msg).trim();
  const senderJid = msg.key.remoteJid;
  const senderPhone = await extractPhoneNumber(msg, sock);

  console.log(`[MessageHandler] Raw msg object:`, JSON.stringify({ key: msg.key, pushName: msg.pushName }, null, 2));
  console.log(`[MessageHandler] From: ${senderPhone} | Text: "${text}"`);

  // Only process VERIFY- messages (case-insensitive check)
  if (!text.toUpperCase().startsWith("VERIFY-")) {
    return;
  }

  const sessionId = text.toUpperCase(); // e.g., "VERIFY-A1B2C3"

  try {
    // Step 1: Validate the session with FastAPI
    const validateUrl = `${backendUrl}/api/auth/qr-session/validate?sessionId=${encodeURIComponent(sessionId)}`;
    const validateRes = await fetch(validateUrl);

    if (!validateRes.ok) {
      const status = validateRes.status;

      if (status === 404) {
        await sendReply(
          senderJid,
          "This verification code was not found. Please generate a new QR code from your browser."
        );
      } else if (status === 410) {
        await sendReply(
          senderJid,
          "This verification code has expired. Please generate a new QR code from your browser."
        );
      } else {
        await sendReply(
          senderJid,
          "Verification failed. Please try again."
        );
      }

      // Emit error to frontend (best effort — we may not know the userId)
      console.log(
        `[MessageHandler] Session validation failed: HTTP ${status}`
      );
      return;
    }

    const sessionData = await validateRes.json();
    const userId = sessionData.user_id;

    // Step 2: Complete the verification
    const completeRes = await fetch(
      `${backendUrl}/api/auth/qr-session/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          phone_number: senderPhone,
        }),
      }
    );

    if (!completeRes.ok) {
      await sendReply(
        senderJid,
        "Verification failed due to a server error. Please try again."
      );

      if (io && userId) {
        io.to(userId).emit("verification_failed", {
          error: "SERVER_ERROR",
          message: "Server error during verification.",
        });
      }
      return;
    }

    const result = await completeRes.json();

    if (result.success) {
      // ── SUCCESS ──────────────────────────────────────────────
      await sendReply(
        senderJid,
        "Your account has been verified successfully! You may now return to your browser."
      );

      console.log(
        `[MessageHandler] VERIFICATION_SUCCESS for user ${userId}, phone ${senderPhone}`
      );

      // Emit real-time event to the frontend
      if (io) {
        io.to(userId).emit("VERIFICATION_SUCCESS", {
          userId: userId,
          phoneNumber: senderPhone,
        });
      }
    } else if (result.error === "PHONE_ALREADY_LINKED") {
      // ── PHONE ALREADY LINKED ─────────────────────────────────
      await sendReply(
        senderJid,
        "This phone number is already registered with another account."
      );

      console.log(
        `[MessageHandler] PHONE_ALREADY_LINKED: ${senderPhone} attempted on user ${userId}`
      );

      if (io) {
        io.to(userId).emit("verification_failed", {
          error: "PHONE_ALREADY_LINKED",
          message:
            "This phone number is already registered with another account.",
        });
      }
    } else {
      await sendReply(senderJid, "Verification failed. Please try again.");

      if (io && userId) {
        io.to(userId).emit("verification_failed", {
          error: "UNKNOWN",
          message: result.message || "Verification failed.",
        });
      }
    }
  } catch (err) {
    console.error("[MessageHandler] Error processing verification:", err);
    await sendReply(
      senderJid,
      "An error occurred during verification. Please try again later."
    );
  }
}

module.exports = {
  handleIncomingMessage,
  setSocketIO,
};
