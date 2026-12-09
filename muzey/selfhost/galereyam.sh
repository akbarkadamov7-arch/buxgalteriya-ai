#!/usr/bin/env bash
# Galereyam — VPS'da boshqarish (root kerak emas):
#   ./galereyam.sh start     — ishga tushirish (orqa fonda)
#   ./galereyam.sh stop      — to'xtatish
#   ./galereyam.sh restart   — qayta ishga tushirish
#   ./galereyam.sh status    — ishlayaptimi
#   ./galereyam.sh update    — GitHub'dan yangi versiyani olib, qayta ishga tushirish (ma'lumotlar saqlanadi)
#   ./galereyam.sh log       — oxirgi xabarlar
# Sozlash: shu papkadagi .env faylida PORT=... (hosting subdomeni yo'naltirilgan port)
set -euo pipefail
cd "$(dirname "$0")"
DIR=$(pwd)
REPO=akbarkadamov7-arch/buxgalteriya-ai
BRANCH=claude/sayt-tahlil-qayta-qurish-wvv9ez
[ -f .env ] && set -a && . ./.env && set +a
export PORT=${PORT:-8080} DATA_DIR=${DATA_DIR:-$DIR/data}

node_bin() {
  if command -v node >/dev/null 2>&1 && node -e 'process.exit(+process.versions.node.split(".")[0] < 18 ? 1 : 0)'; then command -v node; return; fi
  if [ -x "$HOME/node/bin/node" ]; then echo "$HOME/node/bin/node"; return; fi
  echo "Node.js topilmadi — o'rnatyapman ($HOME/node)..." >&2
  local arch; arch=$(uname -m); case "$arch" in x86_64) arch=x64;; aarch64|arm64) arch=arm64;; esac
  local v=v20.18.1
  curl -fsSL "https://nodejs.org/dist/$v/node-$v-linux-$arch.tar.xz" -o /tmp/node.tar.xz
  mkdir -p "$HOME/node" && tar -xJf /tmp/node.tar.xz -C "$HOME/node" --strip-components=1 && rm -f /tmp/node.tar.xz
  echo "$HOME/node/bin/node"
}

pid() { [ -f server.pid ] && kill -0 "$(cat server.pid)" 2>/dev/null && cat server.pid; }

start() {
  if p=$(pid); then echo "Allaqachon ishlayapti (pid $p, port $PORT)"; return; fi
  local NODE; NODE=$(node_bin)
  nohup "$NODE" server.mjs >> server.log 2>&1 &
  echo $! > server.pid
  sleep 1
  if pid >/dev/null; then echo "Ishga tushdi: port $PORT (pid $(cat server.pid))"; else echo "Xato — ./galereyam.sh log ni ko'ring"; exit 1; fi
}
stop() { if p=$(pid); then kill "$p" && rm -f server.pid && echo "To'xtatildi"; else echo "Ishlamayapti"; fi; }

update() {
  echo "Yangi versiya yuklanmoqda..."
  local tmp; tmp=$(mktemp -d)
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$tmp"
  local src; src=$(find "$tmp" -maxdepth 4 -type d -path '*/muzey/selfhost' | head -1)
  [ -n "$src" ] || { echo "Arxivda muzey/selfhost topilmadi"; exit 1; }
  rm -rf www.new && cp -r "$src/www" www.new && rm -rf www && mv www.new www
  cp "$src/server.mjs" server.mjs && cp "$src/galereyam.sh" galereyam.sh.new && chmod +x galereyam.sh.new
  rm -rf "$tmp"
  stop || true; start
  mv galereyam.sh.new galereyam.sh
  echo "Yangilandi."
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  restart) stop || true; start ;;
  status) if p=$(pid); then echo "Ishlayapti (pid $p, port $PORT)"; else echo "Ishlamayapti"; fi ;;
  update) update ;;
  log) tail -n 40 server.log ;;
  *) sed -n 2,9p "$0" ;;
esac
