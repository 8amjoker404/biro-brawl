#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p ../output
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
# Only ship runtime code and numbered migrations. Keep credentials and dumps local.
zip -q "$temp/biro-api.zip" app.cjs server.js package.json package-lock.json \
  db/*.js middleware/*.js routes/*.js services/*.js shared/*/*.js migrations/[0-9]*.sql
mv "$temp/biro-api.zip" ../output/biro-api.zip
