/**
 * Baileys WhatsApp Connection Manager — Production Resilient Edition
 * ===================================================================
 * Initializes and manages the WhatsApp Web socket connection with:
 * - 30s WebSocket keepAliveIntervalMs (prevents NAT & TCP timeouts)
 * - syncFullHistory: false (prevents memory bloat and query timeout disconnects)
 * - Clean event listener cleanup on reconnect (prevents memory leaks & duplicate connections)
 * - Exponential backoff reconnection for transient network drops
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
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 15;

/**
 * Initialize the WhatsApp connection.
 *
 * @param {Function} onMessage - Callback for incoming messages
 * @returns {Object} The Baileys socket instance
 */
async function initWhatsApp(onMessage) {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  let version = [2, 3000, 1015901307]; // Safe fallback version
  try {
    const fetched = await fetchLatestBaileysVersion();
    if (fetched && fetched.version) {
      version = fetched.version;
    }
  } catch (vErr) {
    console.warn("[Baileys] Version fetch warning, using default version:", vErr.message);
  }

  // Clean up any old socket listeners before creating a new connection
  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.ws?.close();
    } catch (e) {
      // Ignore cleanup error
    }
    sock = null;
  }

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: "error" }), // Log errors only
    browser: ["Chimera Cognition OS", "Chrome", "120.0.0"],
    
    // ── Resilient Connection Settings ──────────────────────────────────
    syncFullHistory: false,          // DO NOT download full history (prevents query timeouts)
    markOnlineOnConnect: false,       // Avoid conflicting with primary phone's online status
    keepAliveIntervalMs: 30000,       // 30s TCP ping interval to keep connection alive
    connectTimeoutMs: 60000,         // 60s connection setup timeout
    defaultQueryTimeoutMs: 60000,     // 60s query timeout
    retryRequestDelayMs: 500,         // 500ms auto-retry on failed queries
    generateHighQualityLinkPreview: false,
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
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;

      console.log(
        `[Baileys] Connection closed. Status code: ${statusCode} | Reason: ${lastDisconnect?.error?.message || "Unknown"}`
      );
      connectionStatus = isLoggedOut ? "logged_out" : "disconnected";
      latestQR = null;

      if (isLoggedOut) {
        console.log("[Baileys] Session logged out. Delete ./auth_info and re-pair.");
        reconnectAttempts = 0;
      } else {
        // Exponential backoff reconnect
        reconnectAttempts++;
        
        // QA-5 FIX: Enforce max reconnect attempts
        if (reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
          console.error(`[Baileys] Max reconnect attempts (${MAX_RECONNECT_ATTEMPTS}) exceeded. Giving up. Restart the sidecar manually.`);
          connectionStatus = "failed";
          return;
        }
        
        const delayMs = Math.min(3000 * Math.pow(1.5, reconnectAttempts - 1), 30000);
        console.log(`[Baileys] Reconnecting in ${(delayMs / 1000).toFixed(1)}s (Attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`);
        
        setTimeout(() => {
          if (connectionStatus !== "connected") {
            initWhatsApp(onMessage);
          }
        }, delayMs);
      }
    }

    if (connection === "open") {
      console.log("[Baileys] WhatsApp connection established successfully!");
      connectionStatus = "connected";
      latestQR = null;
      reconnectAttempts = 0; // Reset counter on clean connect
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
  try {
    await sock.sendMessage(jid, { text });
  } catch (err) {
    console.error("[Baileys] Error sending reply message:", err);
  }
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
      // Ignore
    }
  }
  sock = null;
  connectionStatus = "disconnected";
  latestQR = null;
  reconnectAttempts = 0;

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
