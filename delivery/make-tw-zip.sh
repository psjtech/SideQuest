#!/bin/sh
# Builds TW_2627_019.zip for the TECWEB delivery from the LAST COMMIT.
# git archive only packs files tracked by Git, so node_modules, .env, dist and
# every other ignored file can never end up in the archive.
# Run from anywhere:  sh delivery/make-tw-zip.sh
set -e
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "You have uncommitted changes. Commit them first, so the ZIP matches the repository."
  exit 1
fi

git archive --format=zip --prefix=TW_2627_019/ -o TW_2627_019.zip HEAD \
  README.md docker-compose.yml .gitattributes backend frontend \
  delivery/Scheda_Sintetica_2627_019.pdf

echo "Created TW_2627_019.zip from commit $(git rev-parse --short HEAD):"
unzip -l TW_2627_019.zip | tail -1
