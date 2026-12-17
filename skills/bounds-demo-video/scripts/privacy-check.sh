#!/usr/bin/env bash
# Check explicit media files. Optional local terms file has one literal per line.
set -euo pipefail
if (( $# == 0 )); then
  echo 'usage: [TERMS_FILE=path] [FPS=2] privacy-check.sh <media> ...' >&2
  exit 2
fi
fps=${FPS:-2}
[[ "$fps" =~ ^[1-9][0-9]*$ ]] || { echo 'FPS must be a positive integer' >&2; exit 2; }
work=$(mktemp -d "${TMPDIR:-/tmp}/bounds-ocr.XXXXXXXX") || exit 2
trap 'rm -rf "$work"' EXIT
swiftc "$(dirname "$0")/ocr.swift" -o "$work/ocr" || exit 2
result=0
for file in "$@"; do
  [[ -f "$file" ]] || { echo "Expected a media file: $file" >&2; exit 2; }
  # Stream full-resolution frames so long clips do not fill the disk. Round up to keep short stills.
  ffmpeg -nostdin -v error -xerror -i "$file" -map 0:v:0 -vf "fps=$fps:round=up" \
    -c:v bmp -f image2pipe - | "$work/ocr" "$file" "$fps" || {
    codes=("${PIPESTATUS[@]}")
    if [[ ${codes[0]} != 0 || ${codes[1]} != 1 ]]; then
      echo "Scan incomplete: $file" >&2
      exit 2
    fi
    result=1
  }
done
exit "$result"
