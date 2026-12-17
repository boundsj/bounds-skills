import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { DISSOLVE } from "./beats";
import type { Rotation } from "./footage";
import { ShotMedia } from "./media";
import { DUO } from "./three/Duo3D";
import { IPhone3D } from "./three/IPhone3D";
import { IPAD } from "./three/IPad3D";
import { type Screen, shotScreen } from "./three/screen";
import { Stage, type Placement, perspectiveAt, stagePoint, useCameraView, viewPoint } from "./three/Stage3D";
import { FONT, ink, paper, sec, tween } from "./theme";
import type { Part } from "./timeline";

/** Where a device's screen sits on its model, so overlays can line up with what the Stage draws. */
export type ScreenSpec = {
  /** The screen in points. */
  w: number;
  h: number;
  /** Model units per screen point. */
  unitsPerPoint: number;
  /** The screen's top-left corner from the device's center, in model units with y down. */
  left: number;
  top: number;
  /** How far the screen's surface stands in front of the device's center, in model units. */
  faceZ: number;
};

/** The shut Duo's outer display. It sits 14.3 units from the hinge, which is on the left. */
export const DUO_OUTER: ScreenSpec = {
  w: DUO.outer.w,
  h: DUO.outer.h,
  unitsPerPoint: 1,
  left: -DUO.half.w / 2 + 14.3,
  top: -DUO.outer.h / 2,
  faceZ: 35,
};

/** The open Duo's inner display, centered across both halves. */
export const DUO_INNER: ScreenSpec = {
  w: DUO.inner.w,
  h: DUO.inner.h,
  unitsPerPoint: 1,
  left: -DUO.inner.w / 2,
  top: -DUO.inner.h / 2,
  faceZ: 17,
};

/** The iPad's screen in portrait, 834x1210 points. */
export const IPAD_SCREEN: ScreenSpec = {
  w: 834,
  h: 1210,
  unitsPerPoint: IPAD.screen.w / 834,
  left: -IPAD.screen.w / 2,
  top: -IPAD.screen.h / 2,
  faceZ: IPAD.body.depth / 2,
};

/** A rectangle on a screen, in points. */
export type Crop = { x: number; y: number; w: number; h: number };

type Point = { x: number; y: number };

/** Where a point on a device's screen, in points, lands on the canvas before any Camera zoom. */
export function screenPoint(spec: ScreenSpec, stage: Placement, point: Point): Point {
  return stagePoint(stage, {
    x: spec.left + point.x * spec.unitsPerPoint,
    y: spec.top + point.y * spec.unitsPerPoint,
    z: spec.faceZ,
  });
}

/**
 * A clip that starts playing at `startAt` seconds into the scene and reaches its own `clipAt` seconds
 * at `sceneAt`, holding its first frame until then. Two clips of the same action, each given its own
 * `clipAt`, play that action in sync.
 */
export function syncedScreen(shot: string, clipAt: number, sceneAt: number, startAt: number): Screen {
  const from = clipAt - (sceneAt - startAt);
  if (from < -1e-9 || startAt < 0 || startAt > sceneAt) throw new Error(`Invalid sync timing for ${shot}`);
  return shotScreen(shot, { from: Math.max(0, from), startAt });
}

type Take = { shot: string; clipAt: number };

/** Matched portrait captures. Hold the shorter lead-in until both actions line up. */
export function PhoneComparison({ before, after, sceneAt = 1 }: { before: Take; after: Take; sceneAt?: number }) {
  return (
    <AbsoluteFill style={{ background: paper }}>
      {(["before", "after"] as const).map((side) => {
        const { shot, clipAt } = side === "before" ? before : after;
        const x = side === "before" ? 655 : 1265;
        const startAt = Math.max(0, sceneAt - clipAt);
        const screen = syncedScreen(shot, clipAt, sceneAt, startAt);
        return (
          <AbsoluteFill key={side}>
            <Stage x={x} y={570} scale={0.91}>
              <IPhone3D screen={screen} />
            </Stage>
            <Tag side={side} x={x} y={78} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}

/** Seconds a lift-out takes to rise from its screen, and to settle back. */
const LIFT_MOVE = 1.0;

/** How far a lift-out timed `start` to `end` has risen, from 0 on its screen to 1 at its target. */
export function liftAmount(frame: number, start: number, end: number): number {
  return Math.min(tween(frame, start, start + LIFT_MOVE, 0, 1), tween(frame, end - LIFT_MOVE, end, 1, 0));
}

type LiftOutProps = {
  /** What the device's screen shows, the same layers its Stage plays. */
  screen: Screen;
  spec: ScreenSpec;
  stage: Placement;
  crop: Crop;
  /** Where the lifted crop settles: its center in the frame, in px, and px per screen point. */
  to: { x: number; y: number; scale: number };
  /** Seconds in the enclosing Sequence: it rises over the first second and settles back over the last. */
  start: number;
  end: number;
};

/**
 * A piece of a device's screen lifted out toward the viewer and enlarged. It plays the same footage
 * as the screen, in sync, so it stays real UI. It rises from exactly where the Stage draws that piece,
 * through any Camera it sits in, and goes back there at the end.
 */
export function LiftOut({ screen, spec, stage, crop, to, start, end }: LiftOutProps) {
  const frame = useCurrentFrame();
  const view = useCameraView();
  const lift = liftAmount(frame, start, end);
  if (lift <= 0) {
    return null;
  }
  const home = viewPoint(view, screenPoint(spec, stage, { x: crop.x + crop.w / 2, y: crop.y + crop.h / 2 }));
  const homeScale = stage.scale * spec.unitsPerPoint * perspectiveAt(stage, spec.faceZ) * view.z;
  const scale = mix(homeScale, to.scale, lift);
  const x = mix(home.x, to.x, lift);
  const y = mix(home.y, to.y, lift);
  const width = crop.w * scale;
  const height = crop.h * scale;
  return (
    <div
      style={{
        position: "absolute",
        left: x - width / 2,
        top: y - height / 2,
        width,
        height,
        overflow: "hidden",
        background: paper,
        borderRadius: 14 * lift,
        // It appears where the screen already shows the same pixels, so a quick fade hides the handoff.
        opacity: Math.min(1, lift / 0.12),
        boxShadow: [
          `0 0 0 1px rgba(0,0,0,${0.08 * lift})`,
          `0 ${28 * lift}px ${60 * lift}px rgba(0,0,0,${0.2 * lift})`,
          `0 ${8 * lift}px ${18 * lift}px rgba(0,0,0,${0.1 * lift})`,
        ].join(", "),
      }}
    >
      {screen.map((layer) => (
        <div
          key={`${layer.shot}@${layer.from ?? 0}+${layer.startAt}`}
          style={{
            position: "absolute",
            left: -crop.x * scale,
            top: -crop.y * scale,
            width: spec.w * scale,
            height: spec.h * scale,
            opacity: layer.opacity,
          }}
        >
          <ShotMedia
            shot={layer.shot}
            width={spec.w * scale}
            height={spec.h * scale}
            startAt={layer.startAt}
            from={layer.from}
            rate={layer.rate}
            rotate={quarterTurn(layer.rotate)}
          />
        </div>
      ))}
    </div>
  );
}

/** Washes the scene toward white behind lift-outs, `amount` 0 to 1. */
export function Veil({ amount }: { amount: number }) {
  if (amount <= 0) {
    return null;
  }
  return <AbsoluteFill style={{ background: paper, opacity: 0.62 * amount }} />;
}

export type Side = "before" | "after";

type TagProps = {
  side: Side;
  /** The tag's center on the canvas, in px, before any Camera zoom. */
  x: number;
  y: number;
  opacity?: number;
};

/**
 * A Before or After pill over a device. It follows the Camera across the frame but keeps its size,
 * and stays pinned inside the top edge when the Camera pushes in past it.
 */
export function Tag({ side, x, y, opacity = 1 }: TagProps) {
  const view = useCameraView();
  const at = viewPoint(view, { x, y });
  if (opacity <= 0) {
    return null;
  }
  const after = side === "after";
  return (
    <div
      style={{
        position: "absolute",
        left: at.x,
        top: Math.max(TAG_MIN_Y, at.y),
        transform: "translate(-50%, -50%)",
        opacity,
        fontFamily: FONT,
        fontSize: 24,
        fontWeight: 700,
        letterSpacing: 2.4,
        textTransform: "uppercase",
        padding: "9px 22px",
        borderRadius: 999,
        color: after ? paper : "#555555",
        background: after ? ink : "#ECECEC",
      }}
    >
      {after ? "After" : "Before"}
    </div>
  );
}

const TAG_MIN_Y = 56;

/** The length of scenes played back to back by Chain. */
export function chainSeconds(parts: Part[]): number {
  let total = 0;
  for (const part of parts) {
    total += part.seconds;
  }
  return total - DISSOLVE * Math.max(0, parts.length - 1);
}

/** Plays custom scenes back to back, each dissolving in over the last DISSOLVE seconds of the one before. */
export function Chain({ parts }: { parts: Part[] }) {
  const placed: Array<{ part: Part; from: number }> = [];
  let at = 0;
  for (const part of parts) {
    placed.push({ part, from: at });
    at += part.seconds - DISSOLVE;
  }
  return (
    <AbsoluteFill>
      {placed.map(({ part, from }, index) => (
        <Sequence key={from} from={sec(from)} durationInFrames={sec(part.seconds)}>
          <ChainedScene part={part} dissolveIn={index > 0} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

function ChainedScene({ part, dissolveIn }: { part: Part; dissolveIn: boolean }) {
  const frame = useCurrentFrame();
  const opacity = dissolveIn ? tween(frame, 0, DISSOLVE, 0, 1) : 1;
  const { Scene } = part;
  return (
    <AbsoluteFill style={{ background: paper, opacity }}>
      <Scene />
    </AbsoluteFill>
  );
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function quarterTurn(degrees: number): Rotation {
  const wrapped = (((degrees % 360) + 540) % 360) - 180;
  if (wrapped === 90 || wrapped === -90) {
    return wrapped;
  }
  return 0;
}
