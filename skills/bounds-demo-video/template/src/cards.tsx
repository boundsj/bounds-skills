import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { easeOut, FONT, FPS, ink, tween } from "./theme";

const FADE = 0.35;

type SectionCardProps = { eyebrow: string; title: string; subtitle?: string };

/** Fade to black, name the next section in white, fade back. Sized by its Sequence. */
export function SectionCard({ eyebrow, title, subtitle }: SectionCardProps) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const end = durationInFrames / FPS;
  const black = Math.min(tween(frame, 0, FADE, 0, 1), tween(frame, end - FADE, end, 1, 0));
  const text = Math.min(tween(frame, FADE - 0.05, FADE + 0.3, 0, 1, easeOut), tween(frame, end - FADE - 0.3, end - FADE + 0.05, 1, 0));
  const rise = tween(frame, FADE - 0.05, FADE + 0.5, 16, 0, easeOut);
  return (
    <AbsoluteFill style={{ background: "#000", opacity: black, alignItems: "center", justifyContent: "center", fontFamily: FONT }}>
      <div style={{ opacity: text, transform: `translateY(${rise}px)`, textAlign: "center", color: "#fff" }}>
        <div style={{ fontSize: 24, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase", opacity: 0.55 }}>{eyebrow}</div>
        <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -2, marginTop: 14 }}>{title}</div>
        {subtitle ? <div style={{ fontSize: 34, fontWeight: 400, marginTop: 14, opacity: 0.72 }}>{subtitle}</div> : undefined}
      </div>
    </AbsoluteFill>
  );
}

/** The black product title that sits above the phones. */
export function Title({ text, opacity, rise, top }: { text: string; opacity: number; rise: number; top: number }) {
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: FONT,
        fontSize: 80,
        fontWeight: 700,
        letterSpacing: -2,
        color: ink,
        opacity,
        transform: `translateY(${rise}px)`,
      }}
    >
      {text}
    </div>
  );
}

type CalloutProps = { text: string; start: number; end: number; bottom?: number };

/** A dark pill near the bottom of the frame, shown from `start` to `end` seconds in its Sequence. */
export function Callout({ text, start, end, bottom = 44 }: CalloutProps) {
  const frame = useCurrentFrame();
  const opacity = Math.min(tween(frame, start, start + 0.3, 0, 1, easeOut), tween(frame, end - 0.25, end, 1, 0));
  const rise = tween(frame, start, start + 0.45, 14, 0, easeOut);
  if (opacity <= 0) {
    return null;
  }
  return (
    <div
      style={{
        position: "absolute",
        bottom,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity,
        transform: `translateY(${rise}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONT,
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: -0.3,
          color: "#fff",
          background: "rgba(17,17,17,0.92)",
          borderRadius: 999,
          padding: "16px 32px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.18)",
        }}
      >
        {text}
      </div>
    </div>
  );
}

type FloorProps = { x: number; y: number; width: number; lift: number; opacity: number };

/**
 * A soft contact shadow on the white floor, centered on `x` with its top at `y`. It tightens and
 * darkens as the device above comes down to within `lift` px of it.
 */
export function Floor({ x, y, width, lift, opacity }: FloorProps) {
  const spread = 1 + Math.max(0, lift) / 140;
  return (
    <div
      style={{
        position: "absolute",
        left: x - width / 2,
        top: y,
        width,
        height: width * 0.08,
        borderRadius: "50%",
        background: "radial-gradient(ellipse at center, rgba(0,0,0,0.13), rgba(0,0,0,0) 70%)",
        transform: `scale(${1 / spread})`,
        opacity: opacity / spread,
      }}
    />
  );
}
