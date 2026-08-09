#!/bin/bash

# =================================================================
# Project Chimera — 1-Click Azure VPS Deployment Script
# =================================================================
# Usage:
#   1. SSH into your Azure VM
#   2. Clone the repo: git clone https://github.com/aaravku05/project-chimera.git
#   3. cd project-chimera
#   4. cp .env.example .env && nano .env  (fill in your secrets)
#   5. chmod +x deploy.sh && ./deploy.sh
# =================================================================

set -e

echo "=============================================="
echo "  🚀 Project Chimera — Azure VPS Deployment"
echo "=============================================="

# 1. Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found! Creating from .env.example..."
    cp .env.example .env
    echo ""
    echo "❗ IMPORTANT: Edit .env with your real secrets before continuing:"
    echo "   nano .env"
    echo ""
    echo "   Required variables:"
    echo "   - CHIMERA_GOOGLE_API_KEY    (Google AI Studio API key)"
    echo "   - CHIMERA_JWT_SECRET_KEY    (run: openssl rand -hex 32)"
    echo "   - CHIMERA_PG_PASSWORD       (strong database password)"
    echo "   - CHIMERA_FRONTEND_URL      (http://YOUR_AZURE_IP)"
    echo ""
    exit 1
fi

# 2. Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "📦 Docker not found. Installing Docker Engine..."
    curl -fsSL https://get.docker.com | sh
    sudo usermod -aG docker $USER
    echo "✅ Docker installed. You may need to log out and back in for group changes."
fi

# 3. Check if Docker Compose plugin is available
if ! docker compose version &> /dev/null; then
    echo "📦 Installing Docker Compose plugin..."
    sudo apt-get update && sudo apt-get install -y docker-compose-plugin
fi

# 4. Open required firewall ports (Azure NSG should also allow these)
echo "🔓 Ensuring firewall allows ports 80, 443, 3001..."
if command -v ufw &> /dev/null; then
    sudo ufw allow 80/tcp   2>/dev/null || true
    sudo ufw allow 443/tcp  2>/dev/null || true
    sudo ufw allow 3001/tcp 2>/dev/null || true
fi

# 5. Build and start containers
echo ""
echo "📦 Building Docker images (this may take 2-5 minutes on first run)..."
docker compose build --no-cache

echo ""
echo "🚀 Starting all services..."
docker compose up -d

echo ""
echo "⏳ Waiting for services to become healthy..."
sleep 10

# 6. Show status
echo ""
docker compose ps
echo ""

# 7. Get public IP
PUBLIC_IP=$(curl -s ifconfig.me 2>/dev/null || echo "YOUR_VM_IP")

echo "=============================================="
echo "  ✅ Project Chimera is LIVE on Azure!"
echo "=============================================="
echo ""
echo "  🌐 Web App:       http://${PUBLIC_IP}"
echo "  ⚡ Backend API:    http://${PUBLIC_IP}/api/health"
echo "  📱 WhatsApp QR:    http://${PUBLIC_IP}:3001/qr"
echo ""
echo "  📋 Useful Commands:"
echo "  ─────────────────────────────────────────"
echo "  View logs:         docker compose logs -f"
echo "  View backend logs: docker compose logs -f backend"
echo "  Restart services:  docker compose restart"
echo "  Stop services:     docker compose down"
echo "  Rebuild & deploy:  docker compose up -d --build"
echo "=============================================="
