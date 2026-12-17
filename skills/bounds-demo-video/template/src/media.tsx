import React from "react";
import { Freeze, Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { footage, type Rotation, type Shot } from "./footage";
import { FPS, sec } from "./theme";

type ShotOptions = {
  /** Seconds into the enclosing Sequence when a clip starts playing; it holds its first frame before. */
  startAt?: number;
  /** Seconds into the clip to start from, overriding the footage entry. */
  from?: number;
  rate?: number;
  /** Extra rotation on top of the footage entry's own. */
  rotate?: Rotation;
};

type Props = ShotOptions & {
  shot: string;
  /** Size of the screen in canvas px; the parent clips it. */
  width: number;
  height: number;
};

/** Renders one captured shot (still or clip) in the DOM. */
export function ShotMedia({ shot, width, height, startAt = 0, from, rate, rotate = 0 }: Props) {
  const entry: Shot | undefined = footage[shot];
  if (!entry) throw new Error(`No footage for ${shot}`);
  const turn = normalizeRotation((entry.rotate ?? 0) + rotate);
  const sideways = turn !== 0;
  const mediaW = sideways ? height : width;
  const mediaH = sideways ? width : height;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width, height }}>
      <div
        style={{
          position: "absolute",
          left: (width - mediaW) / 2,
          top: (height - mediaH) / 2,
          width: mediaW,
          height: mediaH,
          transform: sideways ? `rotate(${turn}deg)` : undefined,
        }}
      >
        <Media entry={entry} startAt={startAt} from={from} rate={rate} />
      </div>
    </div>
  );
}

function Media({ entry, startAt, from, rate }: { entry: Shot; startAt: number; from?: number; rate?: number }) {
  const frame = useCurrentFrame();
  const style: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", display: "block" };
  if (entry.kind === "image") {
    return <Img src={staticFile(entry.src)} style={style} />;
  }
  const startSec = from ?? entry.from ?? 0;
  const playbackRate = rate ?? entry.rate ?? 1;
  // Hold the first frame before the clip starts and the last frame after it ends.
  const lastFrame = Math.max(0, Math.floor(((entry.duration - startSec) / playbackRate) * FPS) - 2);
  const clipFrame = Math.min(lastFrame, Math.max(0, frame - sec(startAt)));
  return (
    <Freeze frame={clipFrame}>
      <OffthreadVideo
        src={staticFile(entry.src)}
        muted
        trimBefore={Math.round(startSec * FPS)}
        playbackRate={playbackRate}
        style={style}
      />
    </Freeze>
  );
}

function normalizeRotation(degrees: number): Rotation {
  const wrapped = ((degrees % 360) + 540) % 360 - 180;
  if (wrapped === 90 || wrapped === -90) {
    return wrapped;
  }
  return 0;
}
