#!/usr/bin/env bash
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "bounds-demo-video: macOS is required (uses AVFoundation, CoreGraphics, and CoreText)." >&2
  exit 1
fi

if ! command -v swiftc >/dev/null 2>&1; then
  echo "bounds-demo-video: swiftc not found. Install Xcode Command Line Tools (xcode-select --install)." >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "bounds-demo-video: ffmpeg not found. Install it (e.g., brew install ffmpeg)." >&2
  exit 1
fi

if [[ $# -lt 1 ]]; then
  echo "Usage: render.sh <plan.json> [output.mp4]" >&2
  exit 2
fi

PLAN="$1"
OUTPUT_ARG="${2:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$SCRIPT_DIR/render.swift"

HASH="$(shasum -a 256 "$SRC" | awk '{print substr($1,1,12)}')"
BIN="/tmp/bounds-demo-video-render-${HASH}"

if [[ ! -x "$BIN" ]]; then
  echo "Compiling bounds-demo-video renderer..." >&2
  swiftc -O "$SRC" -o "$BIN"
fi

INFO="$("$BIN" --info "$PLAN")"
read -r W H FPS DUR PLAN_OUT <<<"$INFO"
OUTPUT="${OUTPUT_ARG:-$PLAN_OUT}"

if [[ -z "$OUTPUT" ]]; then
  echo "bounds-demo-video: specify an output path in plan.json (\"output\") or as the second argument." >&2
  exit 2
fi

mkdir -p "$(dirname "$OUTPUT")"

"$BIN" "$PLAN" | ffmpeg -y -loglevel error -stats \
  -f rawvideo -pix_fmt bgra -s "${W}x${H}" -r "$FPS" -i - \
  -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -movflags +faststart \
  "$OUTPUT"

echo "Rendered ${OUTPUT} (${W}x${H} @ ${FPS}fps, ${DUR}s)" >&2
