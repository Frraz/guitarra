#!/usr/bin/env bash
# Desliga o servidor local do Guitarra.
exec "$(dirname "$(readlink -f "$0")")/scripts/guitarra.sh" --parar
