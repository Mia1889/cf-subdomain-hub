#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js not found. Please install Node.js 18+: https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[1/2] Installing dependencies (first run only)..."
  npm install
fi

echo "[2/2] Starting visual deploy wizard in your browser..."
node scripts/gui-deploy.mjs
