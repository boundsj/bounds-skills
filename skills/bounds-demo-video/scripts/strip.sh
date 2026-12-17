#!/bin/bash
# strip.sh <clip.mp4> <out.png> <height> t1 t2 ...: frames at those seconds, side by side in the order given.
# Pass at least two times.
set -euo pipefail
clip=$1; out=$2; h=$3; shift 3
tmp=$(mktemp -d "${TMPDIR:-/tmp}/strip.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
inputs=()
for t in "$@"; do
  frame="$tmp/${#inputs[@]}.png"
  ffmpeg -loglevel error -ss "$t" -i "$clip" -frames:v 1 -vf "scale=-2:$h,setsar=1" "$frame"
  if [ ! -f "$frame" ]; then
    echo "no frame at ${t}s in $clip (past the end?)" >&2
    exit 2
  fi
  inputs+=(-i "$frame")
done
ffmpeg -loglevel error -y "${inputs[@]}" -filter_complex "hstack=inputs=$#" "$out"
