#!/bin/bash

# =================================================================
# Project Chimera — 1-Click VPS Deployment Script
# =================================================================

set -e

echo "🚀 Starting Project Chimera VPS Deployment..."

# 1. Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️ .env file not found! Copying .env.example -> .env..."
    cp .env.example .env
    echo "❗ Please edit .env with your real CHIMERA_GOOGLE_API_KEY and CHIMERA_JWT_SECRET_KEY before continuing."
    exit 1
fi

# 2. Check if Docker and Docker Compose are installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first (curl -fsSL https://get.docker.com | sh)."
    exit 1
fi

# 3. Build and launch containers
echo "📦 Building and launching Docker containers..."
docker compose build --no-cache
docker compose up -d

echo "-----------------------------------------------------------------"
echo "✅ Project Chimera is now deployed and running on your VPS!"
echo "-----------------------------------------------------------------"
echo "   🌐 Web Application: http://$(curl -s ifconfig.me)"
echo "   ⚡ Backend API:     http://$(curl -s ifconfig.me):8000/health"
echo "   📱 WhatsApp QR:      http://$(curl -s ifconfig.me):3001/qr"
echo "-----------------------------------------------------------------"
echo "   To view live logs:   docker compose logs -f"
echo "   To stop services:    docker compose down"
echo "-----------------------------------------------------------------"
