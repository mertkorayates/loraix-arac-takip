#!/usr/bin/env bash
# Loraix Console — tek komutluk kurulum scripti
# Kullanim:  bash install.sh
#
# - backend bagimliliklarini yukler (native better-sqlite3 derler)
# - frontend bundle zaten var (dist/), tekrar build gerekmiyor
# - Node.js 20+ gerekir, kontrol eder

set -e

cd "$(dirname "$0")"

echo
echo "==========================================="
echo "  Loraix Console — Kurulum"
echo "==========================================="
echo

# Node.js sürüm kontrolü
if ! command -v node >/dev/null 2>&1; then
    echo "[HATA] Node.js bulunamadi. Once Node.js 20+ kurulmalı:"
    echo "       Ubuntu: curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -"
    echo "               sudo apt install -y nodejs"
    exit 1
fi
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
echo "[OK]   Node.js $(node -v)"
if [ "$NODE_MAJOR" -lt 20 ]; then
    echo "[HATA] Node.js 20+ gerekli, mevcut versiyon yetersiz."
    exit 1
fi

# npm kontrolü
if ! command -v npm >/dev/null 2>&1; then
    echo "[HATA] npm bulunamadi"
    exit 1
fi
echo "[OK]   npm $(npm -v)"

# Backend bagimliliklarini yukle
echo
echo "[1/2] Backend bagimliliklari yukleniyor (better-sqlite3 native derlemesi yapilacak)..."
npm install --prefix backend --no-audit --no-fund

echo
echo "[2/2] Frontend bundle kontrol (dist/ hazir olmali, build atmaya gerek yok)..."
if [ ! -f frontend/dist/index.html ]; then
    echo "       Bundle yok, build aliniyor..."
    npm install --prefix frontend --no-audit --no-fund
    npm run build --prefix frontend
fi

# Veri klasoru
mkdir -p backend/data

echo
echo "==========================================="
echo "  Kurulum tamam"
echo "==========================================="
echo
echo "  Baslat:        bash start.sh"
echo "  Tarayicidan:   http://SUNUCU_IP:3001"
echo
echo "  Ilk aciliste Ayarlar sekmesine git, MQTT bilgilerini gir."
echo
