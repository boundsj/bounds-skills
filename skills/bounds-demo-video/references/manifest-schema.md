# Manifest schema (`plan.json`)

Pass a JSON manifest to `bash scripts/render.sh <plan.json> [output.mp4]`.

## Fields

- `input` *(required string)*: absolute path to the source recording. Extensionless paths are handled automatically via a temporary `.mov` symlink.
- `output` *(optional string)*: destination `.mp4` path (can also be passed as the second argument to `render.sh`).
- `width`, `height` *(optional ints)*: output dimensions (rounded to even integers). Defaults to source aspect ratio at `min(1920, sourceWidth)` wide (e.g., `1920×1200` for 16:10 Retina, `1920×1080` for 16:9).
- `fps` *(optional number, default `60`)*: output frame rate.
- `fadeIn` *(optional number, default `0.0`)*: seconds to fade from dark. Keep `0.0` so Frame 0 is a clean sharing thumbnail.
- `fadeOut` *(optional number, default `0.30`)*: gentle fade-out duration at the end (`0.0` for hard hold).
- `fontSize` *(optional number, default `28`)*, `keycapFontSize` *(optional number, default `19`)*.
- `clips` *(required array)*: ordered source segments stitched into the output timeline:
  - `srcStart`, `srcEnd` *(seconds in source video)*
  - `speed` *(optional number, default `1.0`)*
  - `dissolve` *(optional number, default `0.0`)*: cross-dissolve overlap in seconds with the previous clip (`0.25–0.35` recommended between cuts).
- `camera` *(optional array)*: output-timeline keyframes (`t` in output seconds), smoothly interpolated with quintic `smootherstep`:
  - `t`, `cx` (`0` left .. `1` right), `cy` (`0` top .. `1` bottom), `zoom` (`1.0` = full frame).
- `highlights` *(optional array)*: subtle hairline border + soft glow in normalized source coordinates (`0..1`, top-down `y`):
  - `tStart`, `tEnd` *(output seconds)*, `fade` *(default `0.25`)*
  - `x`, `y`, `w`, `h` *(normalized source rect)*
  - `cornerRadius` *(optional, default `8`)*, `color` *(optional hex, default `"#73ADFF"`)*
- `captions` *(optional array)*: thin-font pill in `SF Pro Display Thin` (falls back to `HelveticaNeue-Thin`):
  - `tStart`, `tEnd` *(output seconds)*
  - `keycap` *(optional string, e.g. `"⌘⇧R"`, `"↵"`, `"2×"`)*
  - `text` *(exact 3–6 word factual description)*
  - `corner` *(optional: `"top-right"` default, `"top-left"`, `"bottom-right"`, `"bottom-left"`, `"top-center"`, `"bottom-center"`)*.

## Minimal example

```json
{
  "input": "/path/to/recording.mov",
  "output": "/path/to/feature-demo.mp4",
  "fps": 60,
  "fadeIn": 0.0,
  "fadeOut": 0.30,
  "clips": [
    { "srcStart": 1.50, "srcEnd": 6.65, "speed": 1.0 },
    { "srcStart": 8.80, "srcEnd": 13.05, "speed": 2.0, "dissolve": 0.30 },
    { "srcStart": 38.55, "srcEnd": 42.20, "speed": 1.0, "dissolve": 0.35 }
  ],
  "camera": [
    { "t": 0.00, "cx": 0.50, "cy": 0.50, "zoom": 1.00 },
    { "t": 1.35, "cx": 0.24, "cy": 0.40, "zoom": 1.50 },
    { "t": 9.50, "cx": 0.50, "cy": 0.50, "zoom": 1.00 }
  ],
  "highlights": [
    { "tStart": 1.55, "tEnd": 2.45, "x": 0.024, "y": 0.394, "w": 0.160, "h": 0.028, "color": "#73ADFF" }
  ],
  "captions": [
    { "tStart": 0.30, "tEnd": 2.45, "text": "Select terminal output", "corner": "top-right" },
    { "tStart": 2.55, "tEnd": 4.25, "keycap": "⌘⇧R", "text": "Open citation prompt", "corner": "top-right" }
  ]
}
```
