#!/usr/bin/env bash
# Cria os atalhos do Guitarra (só precisa rodar uma vez):
#  - "Guitarra" no menu de aplicativos (botão direito no ícone → "Parar Guitarra")
#  - "Iniciar Guitarra" e "Parar Guitarra" na Área de trabalho
set -euo pipefail

ROOT="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
chmod +x "$ROOT/scripts/guitarra.sh" "$ROOT/iniciar.sh" "$ROOT/finalizar.sh"

# escreve um atalho .desktop: arquivo, nome, comentário, comando, ícone [, extras]
atalho() {
  local file="$1" name="$2" comment="$3" exec_path="$4" icon="$5" extra="${6:-}"
  cat >"$file" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$name
Comment=$comment
Exec="$exec_path"
Icon=$icon
Terminal=false
Categories=AudioVideo;Audio;Music;
StartupNotify=true
$extra
DESKTOP
  chmod +x "$file"
}

# menu de aplicativos
mkdir -p "$APPS"
atalho "$APPS/guitarra.desktop" "Guitarra" \
  "Afinador, metrônomo e progressões para praticar guitarra" \
  "$ROOT/iniciar.sh" "$ROOT/public/icon.svg" \
  "Keywords=guitarra;afinador;metrônomo;acordes;
StartupWMClass=Guitarra
Actions=parar;

[Desktop Action parar]
Name=Parar Guitarra
Exec=\"$ROOT/finalizar.sh\""
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true

# Área de trabalho
if [[ -d "$DESKTOP_DIR" ]]; then
  atalho "$DESKTOP_DIR/guitarra-iniciar.desktop" "Iniciar Guitarra" \
    "Abre o app de prática de guitarra" "$ROOT/iniciar.sh" "$ROOT/public/icon.svg"
  atalho "$DESKTOP_DIR/guitarra-parar.desktop" "Parar Guitarra" \
    "Desliga o servidor local do Guitarra" "$ROOT/finalizar.sh" "$ROOT/public/icon-parar.svg"
  # marca como confiáveis para o GNOME permitir abrir com dois cliques
  for f in "$DESKTOP_DIR"/guitarra-{iniciar,parar}.desktop; do
    gio set "$f" metadata::trusted true 2>/dev/null || true
  done
fi

echo "Atalhos criados:"
echo "  - menu de aplicativos: Guitarra"
[[ -d "$DESKTOP_DIR" ]] && echo "  - Área de trabalho: Iniciar Guitarra e Parar Guitarra"
