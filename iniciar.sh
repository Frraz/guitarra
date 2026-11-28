#!/usr/bin/env bash
# Abre o Guitarra: sobe o servidor local (se precisar) e abre a janela do app.
exec "$(dirname "$(readlink -f "$0")")/scripts/guitarra.sh"
