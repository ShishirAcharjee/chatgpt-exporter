#!/usr/bin/env bash
# Builds download/chatgpt-exporter.zip: a folder "chatgpt-exporter/" holding the extension.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/chatgpt-exporter download
cp -R extension/. dist/chatgpt-exporter/
(cd dist && zip -qr -X chatgpt-exporter.zip chatgpt-exporter)
mv dist/chatgpt-exporter.zip download/chatgpt-exporter.zip
rm -rf dist
echo "download/chatgpt-exporter.zip"
