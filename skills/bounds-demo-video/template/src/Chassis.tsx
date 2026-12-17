import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { DuoClosed, DuoOpen, DuoPortrait } from "./three/Duo3D";
import { IPad3D } from "./three/IPad3D";
import { IPhone3D } from "./three/IPhone3D";
import type { Screen } from "./three/screen";
import { Stage } from "./three/Stage3D";
import { FONT, ink, paper, sec } from "./theme";

/**
 * Every device model from the angles videos show it at, one view per second, with blank screens so
 * it needs no footage. `npm run chassis` writes one still per view to out/chassis/. Compare each
 * with a reference image at the same angle before a new or changed model goes in a video.
 */
type View = { label: string; Device: () => React.ReactNode };

const BLANK: Screen = [];

const VIEWS: View[] = [
  {
    label: "iPhone 17 Pro, front",
    Device: () => (
      <Stage x={960} y={560} scale={0.95}>
        <IPhone3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone 17 Pro, front three-quarter",
    Device: () => (
      <Stage x={960} y={560} scale={0.95} rotateY={32} rotateX={6}>
        <IPhone3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone 17 Pro, back",
    Device: () => (
      <Stage x={960} y={560} scale={0.95} rotateY={180}>
        <IPhone3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone 17 Pro, back three-quarter",
    Device: () => (
      <Stage x={960} y={560} scale={0.95} rotateY={212} rotateX={6}>
        <IPhone3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone 17 Pro, right edge and back",
    Device: () => (
      <Stage x={960} y={560} scale={0.95} rotateY={252} rotateX={8}>
        <IPhone3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone Duo shut, outer display",
    Device: () => (
      <Stage x={960} y={560} scale={1.1}>
        <DuoClosed outer={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone Duo shut, back",
    Device: () => (
      <Stage x={960} y={560} scale={1.1} rotateY={180}>
        <DuoClosed outer={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone Duo shut, hinge and bottom edge",
    Device: () => (
      <Stage x={960} y={540} scale={1.1} rotateY={50} rotateX={18}>
        <DuoClosed outer={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone Duo open flat",
    Device: () => (
      <Stage x={960} y={540} scale={1.2}>
        <DuoOpen inner={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPhone Duo half open, portrait",
    Device: () => (
      <Stage x={960} y={560} scale={0.9} rotateX={-20} rotateY={-12}>
        <DuoPortrait fold={75} inner={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPad Pro 11-inch, front",
    Device: () => (
      <Stage x={960} y={560} scale={0.6}>
        <IPad3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPad Pro 11-inch, front three-quarter",
    Device: () => (
      <Stage x={960} y={560} scale={0.6} rotateY={32} rotateX={6}>
        <IPad3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPad Pro 11-inch, back",
    Device: () => (
      <Stage x={960} y={560} scale={0.6} rotateY={180}>
        <IPad3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPad Pro 11-inch, back three-quarter",
    Device: () => (
      <Stage x={960} y={560} scale={0.6} rotateY={212} rotateX={6}>
        <IPad3D screen={BLANK} />
      </Stage>
    ),
  },
  {
    label: "iPad Pro 11-inch, right edge and back",
    Device: () => (
      <Stage x={960} y={560} scale={0.6} rotateY={252} rotateX={8}>
        <IPad3D screen={BLANK} />
      </Stage>
    ),
  },
];

export const CHASSIS_SECONDS = VIEWS.length;

export function Chassis() {
  return (
    <AbsoluteFill style={{ background: paper }}>
      {VIEWS.map(({ label, Device }, index) => (
        <Sequence key={label} from={sec(index)} durationInFrames={sec(1)}>
          <Device />
          <div style={{ position: "absolute", top: 40, left: 48, fontFamily: FONT, fontSize: 30, fontWeight: 600, color: ink }}>
            {label}
          </div>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
