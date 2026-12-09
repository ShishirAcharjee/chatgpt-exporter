#!/usr/bin/env bash
# Builds dist/chatgpt-exporter.zip: a folder "chatgpt-exporter/" holding the extension.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/chatgpt-exporter
cp -R extension/. dist/chatgpt-exporter/
(cd dist && zip -qr -X chatgpt-exporter.zip chatgpt-exporter)
rm -rf dist/chatgpt-exporter
echo "dist/chatgpt-exporter.zip"
