#!/usr/bin/env bash
# Abre o Guitarra numa janela própria do navegador.
#
#   scripts/guitarra.sh          abre o app (faz o build se precisar e sobe o servidor local)
#   scripts/guitarra.sh --parar  desliga o servidor local
#
# Atalhos: iniciar.sh / finalizar.sh na raiz, ou os ícones da Área de trabalho.
# A porta é fixa (5199) para o navegador lembrar a permissão do microfone.
set -euo pipefail

export PATH="$HOME/.local/bin:$HOME/.local/share/pnpm:/usr/local/bin:$PATH"
cd "$(dirname "$(readlink -f "$0")")/.."

PORT=5199
URL="http://localhost:$PORT"
LOG="${XDG_RUNTIME_DIR:-/tmp}/guitarra-servidor.log"
ICON="$PWD/public/icon.svg"

# Mensagem no terminal; quando aberto por clique (sem terminal), vira notificação.
avisar() {
  echo "$1"
  if [[ ! -t 1 ]] && command -v notify-send >/dev/null 2>&1; then
    notify-send --app-name=Guitarra --icon="$ICON" "Guitarra" "$1" || true
  fi
}

if [[ "${1:-}" == "--parar" ]]; then
  if pkill -f "vite preview --port $PORT"; then
    avisar "Servidor desligado. Pode fechar a janela do app."
  else
    avisar "O Guitarra já estava desligado."
  fi
  exit 0
fi

# instala dependências na primeira vez
if [[ ! -d node_modules ]]; then
  avisar "Instalando dependências (só na primeira vez)…"
  pnpm install --frozen-lockfile >>"$LOG" 2>&1
fi

# refaz o build se ele não existe ou se o código mudou depois dele
if [[ ! -f dist/index.html ]] || [[ -n "$(find src public server index.html vite.config.ts -newer dist/index.html -print -quit)" ]]; then
  avisar "Preparando o Guitarra…"
  if ! pnpm build >>"$LOG" 2>&1; then
    avisar "Não consegui preparar o app. Detalhes em $LOG"
    exit 1
  fi
  # um servidor antigo continuaria com a configuração velha: reinicia
  pkill -f "vite preview --port $PORT" && sleep 0.3 || true
fi

# sobe o servidor local (só se ainda não estiver rodando)
if ! curl -fs -o /dev/null "$URL"; then
  # sessão própria: o servidor continua vivo mesmo se o terminal for fechado
  setsid -f pnpm exec vite preview --port "$PORT" --strictPort >>"$LOG" 2>&1 </dev/null
  for _ in $(seq 1 100); do
    curl -fs -o /dev/null "$URL" && break
    sleep 0.1
  done
  if ! curl -fs -o /dev/null "$URL"; then
    avisar "O servidor não subiu. Detalhes em $LOG"
    exit 1
  fi
fi

[[ -n "${GUITARRA_SEM_JANELA:-}" ]] && { echo "Servidor em $URL"; exit 0; }

# abre em modo app (janela sem barra de endereço)
for browser in brave-browser google-chrome chromium chromium-browser; do
  if command -v "$browser" >/dev/null 2>&1; then
    exec "$browser" --app="$URL" --class=Guitarra
  fi
done
exec xdg-open "$URL"
