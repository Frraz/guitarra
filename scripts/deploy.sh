#!/usr/bin/env bash
# Atualiza o Guitarra no VPS: baixa o código novo, refaz o container e confere se subiu.
#   ./scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."

PORTA="$(grep -s '^GUITARRA_PORTA=' .env | cut -d= -f2 || true)"
PORTA="${PORTA:-5199}"

echo "→ Baixando o código novo…"
git pull --ff-only

echo "→ Refazendo o container…"
docker compose up -d --build

echo "→ Limpando imagens antigas…"
docker image prune -f >/dev/null

echo "→ Conferindo…"
for _ in $(seq 1 30); do
  if curl -fs "http://127.0.0.1:$PORTA/healthz" >/dev/null; then
    echo "✓ Guitarra no ar ($(git log -1 --format='%h %s'))"
    exit 0
  fi
  sleep 1
done
echo "✗ O Guitarra não respondeu. Veja: docker compose logs --tail 50 guitarra" >&2
exit 1
