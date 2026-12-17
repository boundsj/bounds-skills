# Craft checklist

Apply these defaults unless the user asks otherwise.

## Thumbnail & sharing
- **Never fade in from black on Frame 0.** Chat apps, GitHub PRs, and social feeds use Frame 0 as the poster image. Start crisp on full-frame context (`fadeIn: 0.0`).
- **Silent by default.** Raw screen recordings often carry background voice, music, or fan noise. Both renderers strip audio. If sound matters, plan a separate, explicitly requested audio edit.
- **Universal playback.** `render.sh` encodes `libx264`, `yuv420p`, `-movflags +faststart`, `-crf 17` for crisp text and instant web/Slack/QuickTime playback.

## Pacing & transitions
- **As long as needed, no longer.** Target 10–25 seconds for a focused feature demo.
- **Teach at `1.0×`, repeat at `1.8×–2.5×`.** Show the first instance of an interaction at normal speed so the viewer absorbs it, then speed up repetitive steps rather than cutting them out abruptly.
- **Soft dissolves over hard jumps.** Use `0.25–0.35s` cross-dissolves when skipping idle waits, typos, or loading spinners so edits feel calm rather than jerky.
- **Hold the payoff.** Leave `1.5–2.5s` on the final result at `1.0×` zoom so the viewer can actually read it.

## Framing & motion
- **Respect Retina headroom.** On 2×/Retina recordings (~3024px wide) rendered at 1920px wide, zooming up to `1.55×` stays pixel-sharp. Avoid exceeding `1.7×` unless source resolution supports it.
- **Avoid clipped edge words.** When zooming toward a centered popover or right-side element, check the left margin so half-words aren't awkwardly sliced off.
- **Smooth camera arcs.** Hold each camera beat briefly (`0.4–1.2s`) and transition over `0.6–0.9s` so motion feels intentional, never seasick.

## Highlights & captions
- **Subtle highlights only.** Use a thin border (`1.5px`) + soft glow + faint fill (`6%` alpha) tightly framing the active selection, popover, or text entry. Never draw loud arrows or thick boxes.
- **Factual, minimal copy.** 3–6 words in `SF Pro Display Thin` stating literally what is happening (`Select terminal output`, `Open citation prompt`, `Submit and view result`). Zero marketing adjectives, hype, or narrative voice.
- **Zero overlap.** Pick the caption `corner` that sits in empty space for the current zoom level.

## Text-free loops and GIFs
- For an embed, omit cards, captions and titles. Set both fades to zero and match the opening and closing UI state, zoom and framing. Inspect two loops back to back.
- When a GIF is requested, keep the MP4 master. Use a shared palette and 25 fps for a consistent four-centisecond delay. Check the output size against the destination limit.

```bash
ffmpeg -i "$OUTPUT" -filter_complex "fps=25,scale=1280:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" -loop 0 "$WORK/loop.gif"
```

## Mandatory visual verification
Extract stills from the final `.mp4` and inspect them before handoff:
- `t = 0.0` (thumbnail check — must be crisp and non-black)
- Each zoomed beat and highlight (verify tight alignment and clean margins)
- Final settle frame (verify full result is readable and status bar/edges aren't awkwardly clipped)
