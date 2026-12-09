#!/usr/bin/env bash
# Compila rust/ para WASM e gera src/lib/rust/{glue.js,wasm-bytes.ts}. Requer: rustup target add wasm32-unknown-unknown; cargo install wasm-bindgen-cli
set -euo pipefail
cd "$(dirname "$0")/.."
(cd rust && cargo build -p segunda-wasm --release --target wasm32-unknown-unknown)
tmp="$(mktemp -d)"
wasm-bindgen rust/target/wasm32-unknown-unknown/release/segunda_wasm.wasm --target web --out-dir "$tmp" --no-typescript
# o glue só é usado via initSync(bytes); remove o caminho padrão por URL, que o webpack tentaria resolver
sed "s|new URL('segunda_wasm_bg.wasm', import.meta.url)|undefined|" "$tmp/segunda_wasm.js" > src/lib/rust/glue.js
{
  echo "// GERADO por scripts/build-rust.sh — não edite."
  echo "export const WASM_BASE64 = \"$(base64 -w0 "$tmp/segunda_wasm_bg.wasm")\";"
} > src/lib/rust/wasm-bytes.ts
rm -rf "$tmp"
echo "ok: $(wc -c < src/lib/rust/wasm-bytes.ts) bytes"
