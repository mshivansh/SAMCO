#!/bin/bash
# Double-click to start SAMSO on a Mac.
cd "$(dirname "$0")" || exit 1

# Finder launches scripts with a minimal PATH; add the usual Node locations.
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" 2>/dev/null | tail -1)/bin"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  SAMSO needs Node.js, which is not installed on this Mac."
  echo "  1. Download the 'LTS' installer from https://nodejs.org and install it."
  echo "  2. Then double-click Start-SAMSO.command again."
  echo ""
  open "https://nodejs.org" 2>/dev/null
  read -n 1 -s -r -p "  Press any key to close..."
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "  Your Node.js is too old (v$NODE_MAJOR). Please install the latest LTS from https://nodejs.org"
  read -n 1 -s -r -p "  Press any key to close..."
  exit 1
fi

node server/index.js
echo ""
read -n 1 -s -r -p "  SAMSO stopped. Press any key to close..."
