# Capture and shot list

Use the same brief whether you record the shots yourself or hand them off. Trim it to the request.

## Brief

- **Scope** — name the build or revisions, user-visible features, allowed devices, orientation, viewport and destination directory. Mark essential shots with a star.
- **State** — specify synthetic fixtures, starting screen and reset steps. Keep the same content, appearance, viewport and scroll position across matching takes. Preserve installed builds and accounts unless a change is authorized. Avoid live writes or edits that sync.
- **Shots** — give each group an ID. Include still or clip, device and pose, exact gesture, expected result and holds. For example, `A1* · clip · phone portrait · open search, type “blue”, hold the filtered list for 2s`.
- **Handoff** — return the directory, captured and missed shots, actual action times, privacy flags, glitches, and any state left changed. Restore temporary settings and clean up only your own fixtures.

## Record

- **Simulator** — confirm the exact target with `xcrun simctl list devices available`. Run `xcrun simctl io <udid> recordVideo --codec=h264 <out.mov>` and finish that process with SIGINT so it finalizes the file. For a still use `xcrun simctl io <udid> screenshot <out.png>`. Refresh coordinates after a rotation or display switch.
- **Mac** — use `screencapture -v -R x,y,w,h <out.mov>` or interactive window capture. If Screen Recording permission is denied, request footage from the user. For a recording of a simulator window, crop to the display and check the aspect ratio before adding a device frame.
- **Browser** — use an existing Playwright setup with a clean, fixed viewport and `recordVideo`. Close the browser context to flush the recording. For the native renderer, convert WebM to a silent H.264 MP4 first.

Clear alerts, debug overlays, unrelated tabs and stray keyboards. Capture one interaction per take with roughly 1.5 seconds of stillness before it and 2 seconds after. Use deliberate cursor motion and controlled scrolls. Record both sides of a comparison on the same setup with the identical gesture. For a display change the recorder misses, collect matching holds in both poses and document the gap.

## Showcase manifest

Use a flat capture directory with neutral filenames and a `manifest.json`. For supplied media, build it from inspected files. Keep contact sheets separate. This is the import list for the showcase, distinct from the native renderer's edit plan.

```json
{
  "files": [
    {"id":"A1","path":"A1.mov","device":"phone","pose":"portrait",
     "action_timeline":[{"t":1.3,"action":"Open search"}],"notes":["Hold through 5s"]},
    {"id":"B1","path":"B1-before.mp4"},
    {"id":"B1","path":"B1-after.mp4","private":true}
  ]
}
```

Only `id` and `path` are required. The importer resolves each basename next to the manifest. All members of a group are excluded if any member has `private: true` or nonempty `email_exposure_timestamps`. Review all notes and mark additional unsafe groups before import. In this example both B1 files stay out.

Measure times in seconds from each clip's start. Automation timestamps can drift and variable-rate capture can repeat frames. Locate the first visible response in the actual recording and recheck after transcoding.
