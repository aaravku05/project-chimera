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

const AUTH_DIR = "./auth_info";

let sock = null;
let connectionStatus = "disconnected";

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
    printQRInTerminal: false, // We handle QR display ourselves
    logger: pino({ level: "warn" }),
    browser: ["Chimera Bot", "Chrome", "1.0.0"],
  });

  // ── Connection Events ────────────────────────────────────────────
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("\n========================================");
      console.log("  SCAN THIS QR CODE WITH WHATSAPP");
      console.log("  (Bot phone -> WhatsApp -> Linked Devices -> Link a Device)");
      console.log("========================================\n");
      qrcode.generate(qr, { small: true });
      connectionStatus = "awaiting_qr_scan";
    }

    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode || 0;
      const shouldReconnect =
        statusCode !== DisconnectReason.loggedOut;

      console.log(
        `[Baileys] Connection closed. Status: ${statusCode}. Reconnecting: ${shouldReconnect}`
      );
      connectionStatus = "disconnected";

      if (shouldReconnect) {
        // Reconnect after a short delay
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
    }
  });

  // ── Save auth credentials on update ──────────────────────────────
  sock.ev.on("creds.update", saveCreds);

  // ── Message handler ──────────────────────────────────────────────
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      // Ignore messages sent by the bot itself
      if (msg.key.fromMe) continue;

      // Ignore non-individual chats (groups, broadcasts)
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

module.exports = {
  initWhatsApp,
  sendReply,
  getConnectionStatus,
};
