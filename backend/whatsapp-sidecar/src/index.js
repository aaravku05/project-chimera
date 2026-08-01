/**
 * Chimera WhatsApp Sidecar — Main Entry Point
 * =============================================
 * Express HTTP server + Socket.IO WebSocket server + Baileys WhatsApp client.
 *
 * This sidecar runs alongside the Python/FastAPI backend and handles:
 * 1. WhatsApp bot connection (Baileys)
 * 2. Real-time Socket.IO for desktop QR verification UI
 * 3. Health check endpoint
 */

require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { initWhatsApp, getConnectionStatus } = require("./baileys");
const {
  handleIncomingMessage,
  setSocketIO,
} = require("./handlers/messageHandler");

const PORT = process.env.SIDECAR_PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const BACKEND_URL =
  process.env.CHIMERA_BACKEND_URL || "http://localhost:8000";

// ── Express App ────────────────────────────────────────────────────────
const app = express();
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "chimera-whatsapp-sidecar",
    whatsapp: getConnectionStatus(),
  });
});

// ── HTTP Server + Socket.IO ────────────────────────────────────────────
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Pass Socket.IO reference to message handler
setSocketIO(io);

// ── Socket.IO Connection Handler ───────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  // Client joins a room identified by their userId
  // Frontend sends: socket.emit('join', { userId: '...' })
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
  console.log("==============================================\n");

  // Start HTTP + Socket.IO server
  server.listen(PORT, () => {
    console.log(
      `[Sidecar] HTTP + Socket.IO server running on port ${PORT}`
    );
  });

  // Initialize WhatsApp connection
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
