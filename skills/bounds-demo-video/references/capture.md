# Optional capture (when no footage is provided)

Load this reference only when the user asks for a demo video without supplying a recording.

## Pick the lightest capture tool available

1. **iOS Simulator:** Use `xcrun simctl io booted recordVideo --codec=h264 <out.mov>`, drive the interaction, then send `SIGINT` (`kill -INT <pid>`) so the container finalizes cleanly.
2. **macOS window / screen:** Use `screencapture -v -R x,y,w,h <out.mov>` (or interactive window capture) when screen-recording permission is already granted. If macOS denies Screen Recording permission, stop and ask the user to record the clip (e.g., `Cmd+Shift+5`) and share the file—never attempt to bypass OS permissions.
3. **Web app:** If the project already has Playwright installed, record with Playwright's built-in `recordVideo` context option at a clean viewport (e.g., `1920×1080` or `1440×900`) and run the exact user flow once cleanly.

## Capture hygiene
- Start on a clean initial state (no stray personal tabs, notifications, or debug banners).
- Pause `0.5s` on the opening state and `2.0s` on the final state so Frame 0 and the ending have clean breathing room.
- Move the cursor deliberately; leave small pauses between distinct steps so cuts and zooms have clean anchor points.
- Once captured, return to Step 2 of `SKILL.md` to inspect frames and build `plan.json`.
