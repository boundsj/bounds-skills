# Privacy and visual checks

Use a private local workspace. Keep recordings, terms, manifests, frame strips and exports out of source control. Inspect full-resolution originals before editing and the encoded deliverable before sharing. Never cover sensitive UI with a caption or rely on shrinking it away.

## Scan

From the skill directory, pass explicit files. The local Vision scanner flags email-like text automatically. When known names, identifiers or other sensitive strings matter, put one literal per line in a private UTF-8 file outside the project and set `TERMS_FILE`. Avoid putting those strings in commands or reports.

```bash
bash scripts/privacy-check.sh "$CLIP" "$STILL"
TERMS_FILE="$TERMS" FPS=4 bash scripts/privacy-check.sh "$OUTPUT"
```

- Exit **0** means no sampled match. OCR can miss tiny text, transient overlays and names absent from the terms file. Inspect visually as well.
- Exit **1** flags possible private text. Inspect the indicated time locally. Exclude the affected shot group or retake with synthetic data. Recheck any revised export.
- Exit **2** means incomplete. Fix missing inputs, decoding or recognition and rerun. Treat any unexpected failure as incomplete. Never pass off an unchecked file as safe.

The default is two full-resolution samples per second. Increase `FPS` for brief exposures. Review notifications, account menus, names, URLs and system chrome in particular. The scanner reports filenames and approximate times, so keep filenames neutral.

## Inspect

```bash
mkdir -p "$WORK/frames"
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,avg_frame_rate:format=duration -of json "$CLIP"
ffmpeg -v error -i "$CLIP" -vf 'fps=2,scale=min(1512\,iw):-2' "$WORK/frames/%05d.png"
bash scripts/strip.sh "$CLIP" "$WORK/action.png" 480 1.1 1.2 1.3 1.4
ffmpeg -v error -ss 0 -i "$OUTPUT" -frames:v 1 "$WORK/open.png"
```

Use fresh output names per clip. Adapt strip times to the action. Inspect full-resolution frames immediately before, during and after each transition with `-ss` in seconds. Check the poster frame, text edges, highlights, caption clearance, device fit and final hold. Probe the export for expected dimensions, duration, frame rate and audio tracks. Stills cannot establish smooth motion. Check for judder, double cursors, frozen progress indicators and uneven pacing at 1×, or report playback as unverified.
