#!/usr/bin/env bash
# Separador de faixas (Demucs) no computador, para o app local.
#
#   scripts/separador.sh          liga (na primeira vez monta a imagem: ~2 GB, alguns minutos)
#   scripts/separador.sh --parar  desliga
#
# Usa a mesma pasta dados/ do app e escuta só em 127.0.0.1:5198.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."

NOME=guitarra-separador
IMAGEM=guitarra-separador:latest

if ! command -v docker >/dev/null 2>&1; then
  echo "O separador precisa do Docker instalado." >&2
  exit 1
fi

if [[ "${1:-}" == "--parar" ]]; then
  docker rm -f "$NOME" >/dev/null 2>&1 && echo "Separador desligado." || echo "O separador já estava desligado."
  exit 0
fi

if docker ps --format '{{.Names}}' | grep -qx "$NOME"; then
  echo "O separador já está ligado."
  exit 0
fi

echo "→ Montando a imagem (rápido se nada mudou)…"
docker build -q -t "$IMAGEM" separador >/dev/null

mkdir -p dados/repertorio/audio
docker rm -f "$NOME" >/dev/null 2>&1 || true
docker run -d --name "$NOME" --restart unless-stopped \
  --memory 6g \
  -p 127.0.0.1:5198:8000 \
  -v "$PWD/dados:/data" \
  --user "$(id -u):$(id -g)" \
  "$IMAGEM" >/dev/null

for _ in $(seq 1 30); do
  if curl -fs http://127.0.0.1:5198/saude >/dev/null 2>&1; then
    echo "✓ Separador ligado. Desligar: pnpm separador:parar"
    exit 0
  fi
  sleep 1
done
echo "✗ O separador não respondeu. Veja: docker logs $NOME" >&2
exit 1
