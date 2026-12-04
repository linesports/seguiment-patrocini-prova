#!/bin/bash
# Doble clic per obrir l'editor del seguiment. Cal tenir Node instal·lat (https://nodejs.org).
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ADRECA="http://localhost:5291/editor/"
# Si ja és obert (un segon doble clic), només torna a ensenyar-lo.
if curl -s -o /dev/null --max-time 2 "http://localhost:5291/api/estat"; then
  open "$ADRECA"
  exit 0
fi
if ! command -v node >/dev/null 2>&1; then
  echo "No trobo Node en aquest ordinador. Instal·la'l des de https://nodejs.org i torna a provar-ho."
  read -r -p "Prem Retorn per tancar." _
  exit 1
fi
node eines/servidor.mjs --obre
