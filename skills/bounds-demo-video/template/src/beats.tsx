import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { Callout } from "./cards";
import type { Rotation } from "./footage";
import { ShotMedia } from "./media";
import { DUO, DuoClosed, DuoOpen } from "./three/Duo3D";
import { IPad3D } from "./three/IPad3D";
import { IPHONE, IPhone3D } from "./three/IPhone3D";
import { type Screen, shotScreen } from "./three/screen";
import { Stage } from "./three/Stage3D";
import { easeOut, paper, sec, tween } from "./theme";

/** One caption, timed in seconds from the start of its beat. */
export type Caption = { text: string; start: number; end: number };

/** A shot on one screen; `startAt` is seconds into the beat when a clip starts playing. */
export type ClipRef = { shot: string; startAt?: number; from?: number; rate?: number; rotate?: Rotation };

/**
 * What a beat shows. Each layout puts its devices in fixed spots, so two beats with the same
 * layout dissolve only their screens.
 */
export type Layout =
  | { kind: "phone"; phone: ClipRef }
  | { kind: "outer"; outer: ClipRef }
  | { kind: "inner"; inner: ClipRef }
  | { kind: "pair"; phone: ClipRef; outer: ClipRef }
  | { kind: "phoneAndInner"; phone: ClipRef; inner: ClipRef }
  /** The iPad in portrait. */
  | { kind: "ipad"; ipad: ClipRef }
  /** A square cut-out still on its own, such as a widget, floating over its shadow. */
  | { kind: "card"; card: ClipRef };

export type Beat = { seconds: number; layout: Layout; captions: Caption[] };

/** Each beat dissolves in over the last DISSOLVE seconds of the one before. */
export const DISSOLVE = 0.4;

/** The iPhone beside the closed Duo, about 60px apart. */
export const PAIR = { phoneX: 692, duoX: 1196, y: 520, scale: 0.95 };

/** The iPhone beside the open Duo in landscape. */
export const PHONE_AND_INNER = { phone: { x: 511, y: 520, scale: 0.95 }, duo: { x: 1218, y: 520, scale: 0.8 } };

export function beatsSeconds(beats: Beat[]): number {
  let total = 0;
  for (const beat of beats) {
    total += beat.seconds;
  }
  return total - DISSOLVE * Math.max(0, beats.length - 1);
}

/** Plays beats back to back, each dissolving in over the end of the one before. */
export function Beats({ beats }: { beats: Beat[] }) {
  const placed: Array<{ beat: Beat; from: number }> = [];
  let at = 0;
  for (const beat of beats) {
    placed.push({ beat, from: at });
    at += beat.seconds - DISSOLVE;
  }
  return (
    <AbsoluteFill>
      {placed.map(({ beat, from }, index) => (
        <Sequence key={index} from={sec(from)} durationInFrames={sec(beat.seconds)}>
          <BeatView beat={beat} dissolveIn={index > 0} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

/** A beat with one caption that runs from `captionStart` until just before the beat dissolves out. */
export function beat(seconds: number, layout: Layout, caption: string, captionStart = 0.4): Beat {
  return { seconds, layout, captions: [{ text: caption, start: captionStart, end: seconds - DISSOLVE }] };
}

export function pair(phone: ClipRef, outer: ClipRef): Layout {
  return { kind: "pair", phone, outer };
}

export function phoneAndInner(phone: ClipRef, inner: ClipRef): Layout {
  return { kind: "phoneAndInner", phone, inner };
}

type Placement = { x: number; y: number; scale: number };
type Point = { x: number; y: number };

/** Where a point on the iPhone's screen, in points, lands in the frame, for aiming the Camera. */
export function iphonePoint(device: Placement, point: Point): Point {
  const { screen } = IPHONE;
  return { x: device.x + (point.x - screen.w / 2) * device.scale, y: device.y + (point.y - screen.h / 2) * device.scale };
}

/** Where a point on the open Duo's inner display, in points, lands in the frame. */
export function duoInnerPoint(device: Placement, point: Point): Point {
  return { x: device.x + (point.x - DUO.inner.w / 2) * device.scale, y: device.y + (point.y - DUO.inner.h / 2) * device.scale };
}

function BeatView({ beat, dissolveIn }: { beat: Beat; dissolveIn: boolean }) {
  const frame = useCurrentFrame();
  const opacity = dissolveIn ? tween(frame, 0, DISSOLVE, 0, 1) : 1;
  return (
    <AbsoluteFill style={{ background: paper, opacity }}>
      <LayoutView layout={beat.layout} />
      {beat.captions.map((caption) => (
        <Callout key={caption.text} text={caption.text} start={caption.start} end={caption.end} />
      ))}
    </AbsoluteFill>
  );
}

function LayoutView({ layout }: { layout: Layout }) {
  switch (layout.kind) {
    case "phone":
      return (
        <Stage x={960} y={PAIR.y} scale={PAIR.scale}>
          <IPhone3D screen={clipScreen(layout.phone)} />
        </Stage>
      );
    case "outer":
      return (
        <Stage x={960} y={540} scale={1.15}>
          <DuoClosed outer={clipScreen(layout.outer)} />
        </Stage>
      );
    case "inner":
      return (
        <Stage x={960} y={500} scale={1.25}>
          <DuoOpen inner={clipScreen(layout.inner)} />
        </Stage>
      );
    case "pair":
      return (
        <>
          <Stage x={PAIR.phoneX} y={PAIR.y} scale={PAIR.scale}>
            <IPhone3D screen={clipScreen(layout.phone)} />
          </Stage>
          <Stage x={PAIR.duoX} y={PAIR.y} scale={PAIR.scale}>
            <DuoClosed outer={clipScreen(layout.outer)} />
          </Stage>
        </>
      );
    case "phoneAndInner":
      return (
        <>
          <Stage x={PHONE_AND_INNER.phone.x} y={PHONE_AND_INNER.phone.y} scale={PHONE_AND_INNER.phone.scale}>
            <IPhone3D screen={clipScreen(layout.phone)} />
          </Stage>
          <Stage x={PHONE_AND_INNER.duo.x} y={PHONE_AND_INNER.duo.y} scale={PHONE_AND_INNER.duo.scale}>
            <DuoOpen inner={clipScreen(layout.inner)} />
          </Stage>
        </>
      );
    case "ipad":
      // As tall in frame as the iPhone in `phone`.
      return (
        <Stage x={960} y={PAIR.y} scale={0.57}>
          <IPad3D screen={clipScreen(layout.ipad)} />
        </Stage>
      );
    case "card":
      return <Card clip={layout.card} />;
    default:
      return layout satisfies never;
  }
}

const CARD_SIZE = 600;

/** Settles in from slightly smaller, then holds. */
function Card({ clip }: { clip: ClipRef }) {
  const frame = useCurrentFrame();
  const scale = tween(frame, 0, 1.6, 0.94, 1, easeOut);
  const { shot, ...options } = clip;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 80 }}>
      <div
        style={{
          position: "relative",
          width: CARD_SIZE,
          height: CARD_SIZE,
          transform: `scale(${scale})`,
          // Follows the still's own transparent outline, so the shadow keeps the widget's corners.
          filter: "drop-shadow(0 40px 56px rgba(0,0,0,0.15)) drop-shadow(0 12px 17px rgba(0,0,0,0.09))",
        }}
      >
        <ShotMedia shot={shot} width={CARD_SIZE} height={CARD_SIZE} {...options} />
      </div>
    </AbsoluteFill>
  );
}

function clipScreen({ shot, ...options }: ClipRef): Screen {
  return shotScreen(shot, options);
}
