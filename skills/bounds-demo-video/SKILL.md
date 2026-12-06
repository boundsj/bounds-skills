---
name: bounds-demo-video
description: "Turn a raw screen recording into a tight, silent, shareable product demo video on macOS with clean cuts, smooth subpixel zooms, subtle highlights, and minimal thin-font captions. Optionally capture footage first when none is provided. Use for factual feature demos; not for marketing trailers or narrated explainers."
license: MIT
---

# Bounds demo video

Turn raw screen footage into a concise, shareable MP4 demo that shows exactly what a feature does, as long as needed and no longer.

## Platform gate

This skill requires macOS with `swiftc` and `ffmpeg` (`scripts/render.sh` checks both). On Linux or when either tool is missing, stop and report the gap truthfully rather than substituting a jittery fallback.

## Workflow

1. **Get footage.** Use the recording the user supplied. If none was provided, read [optional capture](references/capture.md) and capture the target window, simulator, or browser flow first.
2. **Inspect real frames.** Probe dimensions, fps, and duration with `ffprobe`, then extract a 2 fps frame strip to a scratch folder (`ffmpeg -i <src> -vf "fps=2,scale=1512:-2" ...`). Visually inspect key frames around every interaction—never rely on a text summary alone for UI wording, timestamps, or coordinates.
3. **Plan cuts, camera, and copy.** Write a JSON edit manifest (`plan.json`) using [manifest schema](references/manifest-schema.md) and apply [craft checklist](references/craft-checklist.md):
   - Cut dead air, mouse hunting, typos, and long spinners.
   - Keep `1.0×` speed for the first demonstration of the core action and the final result; use `1.8×–2.5×` with `0.25–0.35s` cross-dissolves for repetitive middle steps.
   - Open on a crisp, un-faded Frame 0 (`fadeIn: 0`) so chat and PR thumbnails are never black.
   - Strip background audio by default unless the user explicitly asks to keep it.
   - Use thin-font captions (3–6 words) describing literally what is happening—no marketing copy—placed in empty canvas space.
   - Use smooth zooms (`1.0×` context → `1.35×–1.60×` focus → `1.0×` settle) and subtle hairline highlights on active text entry, selections, or popovers.
4. **Render.** Run `bash scripts/render.sh <plan.json> [output.mp4]` from this skill directory.
5. **Verify before handoff.** Extract stills from the rendered MP4—**always including `t = 0.0`** plus each key beat—and inspect them visually. Confirm Frame 0 is clean, highlights align tightly, captions never overlap UI, and edges are not awkwardly clipped. Fix and re-render once if needed, then report the output path, duration, resolution, and edits made.
