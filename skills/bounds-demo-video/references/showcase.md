# Device showcases and comparisons

Use the optional Remotion project for a sequence of clips, a synchronized comparison or a 3D device presentation. It renders a silent 1920×1080 video at 60 fps on white. Ordinary screen edits use the [native renderer](manifest-schema.md) with no npm dependencies.

## Prepare a project

Start in the skill directory. Use a fresh private work directory for each import. Set `CAPTURE` to the directory containing the [capture manifest](capture.md). Run the [privacy checks](checks.md) on the originals first. Use Node and npm (tested with Node 26). The first render may download a headless browser.

```bash
SKILL="$PWD"
mkdir -p "$HOME/Movies"
WORK=$(mktemp -d "$HOME/Movies/demo.XXXXXXXX")
cp -R "$SKILL/template/." "$WORK/"
(cd "$WORK" && npm ci)
node "$SKILL/scripts/import-footage.mjs" "$CAPTURE" "$WORK"
```

Append `--skip B1,C2` to exclude additional groups. The importer writes PNG stills and upright, silent, constant-rate H.264 video from MOV, MP4 or WebM to `public/`. It creates `src/footage.json` with the imported filenames and measured durations. It refuses to overwrite media. If the safe set changes, start a fresh project to keep excluded files out of the render directory.

Edit only the working copy. The template includes no footage. Replace the example shot, caption and timing in `src/Tour.tsx`. Check real frames after import. A variable-rate recording or rotation flag can change the apparent timing or orientation.

## Lay out the shots

Each `beat(seconds, layout, caption, captionStart)` holds one layout. Use 3–6 seconds per action with at least 1.5 seconds to read the result. Captions start at 0.4 seconds by default. Use `beatsSeconds` for runtime because consecutive beats overlap by 0.4 seconds. For a text-free beat use `{ seconds, layout, captions: [] }`.

| Layout in `src/beats.tsx` | Matching capture in screen points |
| --- | --- |
| `{ kind: "phone", phone: { shot: "A1.mp4" } }` | iPhone 17 Pro portrait, 402×874 |
| `outer` or `inner` with the same named field | Duo outer 466×678 or inner 951×669 |
| `pair(phone, outer)` or `phoneAndInner(phone, inner)` | Matching actions on the corresponding displays |
| `ipad` with `ipad` field | iPad Pro 11-inch portrait, 834×1210 |
| `card` with `card` field | Square still on its own shadow |

Use a model only when the device, orientation and aspect match. Screens stretch to fit. For unmatched media, use a scene with `ShotMedia` from `src/media.tsx` inside a positioned container with the source aspect ratio. For new or changed geometry, run `npm run chassis` and compare the blank device views with reference images before use.

- `from` trims seconds from the source. Start about 0.5–1 second before the action. `startAt` delays playback in the scene. Outside playback the first or last frame holds. Check for frozen cursors and progress bars.
- For a tour, use `buildTimeline({intro, sections, outro})` and `TimelineView` from `src/timeline.tsx`. Each part has `seconds` and a `Scene` component. Each section adds a unique feature `title` and optional short `subtitle`. The numbered black cards cover cuts for two seconds with 0.4-second overlaps. Export `TOUR_SECONDS = timeline.seconds` and `Tour = () => <TimelineView timeline={timeline} />`. Open on visible footage. Skip title sequences for a short embed.
- Hold the device steady while the UI changes. Use `Camera` and `track` for a close-up, easing out before crossing between devices. Model a rotation or fold only when there are matching real captures on either side. Disclose the transition.

## Show a change

Compare the same action on both revisions at full resolution before writing a caption. Describe only visible differences. Measure each tap with `scripts/strip.sh` before choosing `clipAt`. Keep playback at 1× on both sides when comparing performance.

For matched phone captures, replace `src/Tour.tsx` with the following pattern, using the imported filenames and measured times.

```tsx
import { PhoneComparison } from "./compare";

export const TOUR_SECONDS = 5;
export const Tour = () => (
  <PhoneComparison sceneAt={1}
    before={{ shot: "B1-before.mp4", clipAt: 1.4 }}
    after={{ shot: "B1-after.mp4", clipAt: 0.8 }} />
);
```

The actions land one second into the scene. The shorter lead-in holds its first frame until playback begins. For other devices, combine `Stage`, `Tag` and `syncedScreen` from the template as in `PhoneComparison`. To compare small details, `LiftOut` enlarges a crop from that same screen in sync. Check crop alignment at both ends and keep buttons, text and camera cutouts clear of the edges.

## Render and verify

From the work directory, choose still times inside the composition, including every cut and card. The scripts use ANGLE for WebGL.

```bash
cd "$WORK"
npm run typecheck
SCALE=1 node stills.mjs out/stills 0 1.5 4.8
npm run render
bash "$SKILL/scripts/privacy-check.sh" out/video.mp4
```

Use the same private terms file as for the originals. Inspect the encoded `out/video.mp4` as described in [checks](checks.md). Confirm both columns line up at the intended action and look for duplicated pointers during dissolves.
