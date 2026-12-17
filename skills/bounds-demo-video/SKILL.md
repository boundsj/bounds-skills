---
name: bounds-demo-video
description: "Make a factual, silent product demo on macOS from a screen recording or fresh capture. Use for feature clips, changes in a Git range, synchronized before/after comparisons, multi-device showcases, app tours, text-free loops and capture briefs. Includes smooth zooms, highlights, short captions and optional 3D device frames. Excludes marketing trailers and narration."
license: MIT
---

# Bounds demo video

Show the shortest sequence that makes the behavior clear. Use real footage for every UI state. Keep the raw media, edit and export outside the source repository and skill directory.

## Choose the scope and format

- For a feature, identify the action and visible result. For a Git range, read `git log --oneline A..B`, PR titles when available and `git diff --stat A..B`. Group related changes by what viewers can see. Verify those changes on screen before calling them new.
- For an app tour, list the main surfaces in the order a user would visit them. Resolve material ambiguity before recording.
- Use the supplied recording first. For new footage, paired takes or a brief, follow [capture](references/capture.md). If asked only for a brief, deliver it here.

## Make the video

Rendering requires macOS, `swiftc`, `ffmpeg` and `ffprobe`. Report missing prerequisites. Run commands from this skill directory unless specified otherwise.

1. **Inspect and screen originals.** Follow [privacy and visual checks](references/checks.md). Probe dimensions, duration and fps. Inspect actual frames around every action to locate labels, timestamps and coordinates. Exclude private shots.
2. **Choose one renderer.** Use the [craft checklist](references/craft-checklist.md) throughout.
   - **Default for a recording or loop.** Write [plan.json](references/manifest-schema.md). Cut dead time, keep the first action and result at normal speed, zoom smoothly to the target, then return to context. Run `bash scripts/render.sh /absolute/plan.json /absolute/demo.mp4`.
   - **Device showcase, comparison or multi-clip tour.** Follow [showcase](references/showcase.md) to import safe shots, align actions and render with the bundled Remotion and three.js template. Only this path needs Node and npm.
3. **Check the encoded file.** Repeat the privacy scan. Inspect frame zero, each action, cuts and the settled result. Review motion at normal speed when possible. Correct issues and recheck the export.
4. **Deliver** the absolute output path, duration, resolution, sections or edits, omitted shots and any unverified checks. Disclose modeled movements, added touch cues or holds that could change how behavior is understood. Keep the editable project local for revisions.
