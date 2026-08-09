/**
 * Chimera WhatsApp Sidecar — Main Entry Point
 * =============================================
 * Express HTTP server + Socket.IO WebSocket server + Baileys WhatsApp client.
 */

require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const QRCode = require("qrcode");
const {
  initWhatsApp,
  getConnectionStatus,
  getLatestQR,
  requestPairingCode,
  resetAuthSession,
} = require("./baileys");
const {
  handleIncomingMessage,
  setSocketIO,
} = require("./handlers/messageHandler");

const PORT = process.env.SIDECAR_PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const BACKEND_URL =
  process.env.CHIMERA_BACKEND_URL || "http://localhost:8000";
const SIDECAR_SECRET =
  process.env.CHIMERA_SIDECAR_SHARED_SECRET || "";

// ── Express App ────────────────────────────────────────────────────────
const app = express();
app.use(express.json());

// Health check & Bot status endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "chimera-whatsapp-sidecar",
    whatsapp: getConnectionStatus(),
  });
});

app.get("/status", (req, res) => {
  res.json({
    status: getConnectionStatus(),
    has_qr: !!getLatestQR(),
    qr: getLatestQR() || null,
  });
});

// ── Pairing Code Endpoint (8-digit code for remote VPS pairing) ────────
app.post("/pair-code", async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    if (!phoneNumber) {
      return res.status(400).json({ error: "phoneNumber is required" });
    }
    const code = await requestPairingCode(phoneNumber);
    res.json({ success: true, pairing_code: code });
  } catch (err) {
    console.error("[Sidecar] Error requesting pairing code:", err);
    res.status(500).json({ error: err.message || "Failed to generate pairing code" });
  }
});

// ── Reset Session Endpoint ─────────────────────────────────────────────
app.post("/reset-session", async (req, res) => {
  try {
    await resetAuthSession(handleIncomingMessage);
    res.json({ success: true, message: "Bot session reset successfully. Re-pairing required." });
  } catch (err) {
    console.error("[Sidecar] Error resetting session:", err);
    res.status(500).json({ error: err.message || "Failed to reset bot session" });
  }
});

// ── Browser QR Code Page ───────────────────────────────────────────────
app.get("/qr", async (req, res) => {
  const status = getConnectionStatus();
  const qrStr = getLatestQR();

  if (status === "connected") {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>WhatsApp Bot — Connected</title>
          <style>
            body { background: #09090b; color: #fafafa; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
            .card { background: #18181b; padding: 40px; border-radius: 24px; border: 1px solid #27272a; text-align: center; max-width: 400px; }
            .icon { font-size: 48px; margin-bottom: 16px; }
            h1 { color: #10b981; margin: 0 0 8px 0; font-size: 24px; }
            p { color: #a1a1aa; font-size: 14px; margin: 0; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">✅</div>
            <h1>WhatsApp Bot Connected!</h1>
            <p>The bot is linked and actively listening for verification codes.</p>
          </div>
        </body>
      </html>
    `);
  }

  if (!qrStr) {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta http-equiv="refresh" content="3">
          <title>WhatsApp Bot — Generating QR...</title>
          <style>
            body { background: #09090b; color: #fafafa; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
            .card { background: #18181b; padding: 40px; border-radius: 24px; border: 1px solid #27272a; text-align: center; }
            h1 { color: #818cf8; font-size: 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Generating WhatsApp Pairing QR Code...</h1>
            <p style="color: #a1a1aa; font-size: 13px;">Auto-refreshing in 3 seconds...</p>
          </div>
        </body>
      </html>
    `);
  }

  try {
    const qrDataUrl = await QRCode.toDataURL(qrStr, {
      margin: 2,
      width: 360,
      color: { dark: "#000000", light: "#ffffff" },
    });
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta http-equiv="refresh" content="6">
          <title>Scan WhatsApp Pairing QR Code</title>
          <style>
            body { background: #09090b; color: #fafafa; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #18181b; padding: 36px; border-radius: 28px; border: 1px solid #27272a; text-align: center; max-width: 420px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
            h1 { font-size: 22px; font-weight: 800; margin: 0 0 6px 0; color: #818cf8; }
            p { color: #a1a1aa; font-size: 13px; margin: 0 0 24px 0; line-height: 1.5; }
            .qr-container { background: #ffffff; padding: 16px; border-radius: 20px; display: inline-block; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.3); }
            img { display: block; border-radius: 12px; }
            .badge { display: inline-block; margin-top: 20px; padding: 6px 16px; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); color: #818cf8; border-radius: 12px; font-size: 12px; font-weight: 700; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Link WhatsApp Bot</h1>
            <p>Open WhatsApp on phone &rarr; <strong>Settings</strong> &rarr; <strong>Linked Devices</strong> &rarr; <strong>Link a Device</strong> and scan this code.</p>
            <div class="qr-container">
              <img src="${qrDataUrl}" alt="WhatsApp QR Code" />
            </div>
            <div>
              <span class="badge">Auto-refreshes every 6 seconds</span>
            </div>
          </div>
        </body>
      </html>
    `);
  } catch (err) {
    return res.status(500).send("Failed to render QR code image.");
  }
});

// ── HTTP Server + Socket.IO ────────────────────────────────────────────
const server = http.createServer(app);

const io = new Server(server, {
  pingInterval: 10000,
  pingTimeout: 5000,
  cors: {
    // QA-4 FIX: Restrict CORS to configured frontend URL instead of wildcard
    origin: [FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

setSocketIO(io);

io.on("connection", (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  socket.on("join", (data) => {
    if (data && data.userId) {
      socket.join(data.userId);
      console.log(
        `[Socket.IO] Socket ${socket.id} joined room: ${data.userId}`
      );
    }
  });

  socket.on("disconnect", () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

// ── Start Everything ───────────────────────────────────────────────────
async function main() {
  console.log("==============================================");
  console.log("  Chimera WhatsApp Verification Sidecar");
  console.log("==============================================");
  console.log(`  Backend URL:  ${BACKEND_URL}`);
  console.log(`  Frontend URL: ${FRONTEND_URL}`);
  console.log(`  Sidecar Port: ${PORT}`);
  console.log(`  Browser QR:   http://localhost:${PORT}/qr`);
  console.log("==============================================\n");

  server.listen(PORT, () => {
    console.log(
      `[Sidecar] HTTP + Socket.IO server running on port ${PORT}`
    );
  });

  try {
    await initWhatsApp(handleIncomingMessage);
    console.log("[Sidecar] WhatsApp initialization started.");
  } catch (err) {
    console.error("[Sidecar] Failed to initialize WhatsApp:", err);
    console.log(
      "[Sidecar] Server is still running. WhatsApp will retry on reconnect."
    );
  }
}

main().catch(console.error);
