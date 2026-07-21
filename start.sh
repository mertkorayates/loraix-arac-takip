#!/usr/bin/env bash
# Loraix Console — başlatma scripti
# Kullanim:  bash start.sh
#
# - HOST=0.0.0.0 ile her arabirimden erisilebilir (sunucu disindan da)
# - PORT degiskeniyle port degistirilebilir:  PORT=8080 bash start.sh

set -e

cd "$(dirname "$0")"

# Default: tum arabirimlerden erisim
export HOST="${HOST:-0.0.0.0}"
export PORT="${PORT:-3001}"

# Native module kontrolü (Mac→Linux taşıma hatasını erkenden yakala)
if [ ! -d backend/node_modules/better-sqlite3 ]; then
    echo "[HATA] backend/node_modules eksik. Once 'bash install.sh' calistir."
    exit 1
fi

echo
echo "  Loraix Console baslatiliyor..."
echo "  HOST=$HOST  PORT=$PORT"
echo "  Tarayicidan: http://localhost:$PORT  (veya sunucu IP'siyle)"
echo

exec node backend/src/index.js
