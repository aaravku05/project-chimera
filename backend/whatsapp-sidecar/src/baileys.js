/**
 * Baileys WhatsApp Connection Manager
 * ====================================
 * Initializes and manages the WhatsApp Web socket connection
 * using @whiskeysockets/baileys with multi-file auth state persistence.
 */

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");
const pino = require("pino");
const fs = require("fs");

const AUTH_DIR = "./auth_info";

let sock = null;
let connectionStatus = "disconnected";
let latestQR = null;

/**
 * Initialize the WhatsApp connection.
 * On first run, displays QR code in terminal for pairing.
 * On subsequent runs, resumes from saved auth state.
 *
 * @param {Function} onMessage - Callback for incoming messages
 * @returns {Object} The Baileys socket instance
 */
async function initWhatsApp(onMessage) {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false, // Handled manually
    logger: pino({ level: "warn" }),
    browser: ["Chimera Bot", "Chrome", "1.0.0"],
  });

  // ── Connection Events ────────────────────────────────────────────
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      latestQR = qr;
      console.log("\n========================================");
      console.log("  SCAN THIS QR CODE WITH WHATSAPP");
      console.log("  Or open http://localhost:3001/qr in your web browser!");
      console.log("========================================\n");
      qrcode.generate(qr, { small: true });
      connectionStatus = "awaiting_qr_scan";
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode || 0;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      console.log(
        `[Baileys] Connection closed. Status: ${statusCode}. Reconnecting: ${shouldReconnect}`
      );
      connectionStatus = "disconnected";
      latestQR = null;

      if (shouldReconnect) {
        setTimeout(() => initWhatsApp(onMessage), 3000);
      } else {
        console.log(
          "[Baileys] Logged out. Delete ./auth_info and restart to re-pair."
        );
      }
    }

    if (connection === "open") {
      console.log("[Baileys] WhatsApp connection established successfully!");
      connectionStatus = "connected";
      latestQR = null;
    }
  });

  // ── Save auth credentials on update ──────────────────────────────
  sock.ev.on("creds.update", saveCreds);

  // ── Message handler ──────────────────────────────────────────────
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      if (
        !msg.key.remoteJid ||
        msg.key.remoteJid.endsWith("@g.us") ||
        msg.key.remoteJid.endsWith("@broadcast") ||
        msg.key.remoteJid === "status@broadcast"
      ) {
        continue;
      }

      if (onMessage) {
        await onMessage(msg, sock);
      }
    }
  });

  return sock;
}

/**
 * Send a text message reply via WhatsApp.
 */
async function sendReply(jid, text) {
  if (!sock) {
    console.error("[Baileys] Cannot send reply — not connected.");
    return;
  }
  await sock.sendMessage(jid, { text });
}

/**
 * Get current connection status.
 */
function getConnectionStatus() {
  return connectionStatus;
}

/**
 * Get latest active QR string.
 */
function getLatestQR() {
  return latestQR;
}

/**
 * Request an 8-digit WhatsApp pairing code for phone number pairing.
 */
async function requestPairingCode(phoneNumber) {
  if (!sock) throw new Error("WhatsApp socket not initialized");
  const cleanPhone = phoneNumber.replace(/\D/g, "");
  return await sock.requestPairingCode(cleanPhone);
}

/**
 * Programmatically reset auth session and re-initialize connection.
 */
async function resetAuthSession(onMessage) {
  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.ws?.close();
    } catch (e) {
      console.error("[Baileys] Error closing socket during reset:", e);
    }
  }
  sock = null;
  connectionStatus = "disconnected";
  latestQR = null;

  if (fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    console.log("[Baileys] Auth directory cleared.");
  }

  await initWhatsApp(onMessage);
}

module.exports = {
  initWhatsApp,
  sendReply,
  getConnectionStatus,
  getLatestQR,
  requestPairingCode,
  resetAuthSession,
};
