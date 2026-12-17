import { type ReactNode, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { capsulePoints, circlePoints, disposeParts, faceGeometry, mergeOwned, slabGeometry, translatePoints, UNIT_UV } from "./geometry";
import { logoParts } from "./logo";
import { circleCorner, type Corner, type Corners, type Point, roundedOutline, SQUARE } from "./outline";
import { LAYER_GAP, type Screen, ScreenFace, type ScreenTexture, turnScreen, useScreenTextures } from "./screen";
import { useStudioEnvironment } from "./Stage3D";

/**
 * iPhone Duo in points (one point is 1/6 mm), fit to Apple's product photos and edge diagram. Each
 * half is a slab; the inner display spans both halves across the hinge, and the outer display sits
 * on the back of the cover. The displays are the simulator's sizes.
 */
export const DUO = {
  half: { w: 496.8, h: 711, depth: 32.6 },
  inner: { w: 951, h: 669 },
  outer: { w: 466, h: 678 },
};

type Duo3DProps = {
  /** Degrees the halves close from flat: 0 lies open, 180 is shut. */
  fold: number;
  /** How much of the fold the base half takes, from 0 (only the cover swings) to 1. */
  pivot?: number;
  /** The outer display, on the back of the cover. */
  outer: Screen;
  /** The inner display across both halves; its left half is on the cover. */
  inner: Screen;
};

/**
 * The Duo, centered on the origin at any fold. Open flat it lies in landscape with the inner display
 * facing +z, the cover on the left and the base on the right. Shut, the cover lies on the base with
 * the outer display facing +z and the hinge on the left.
 */
export function Duo3D({ fold, pivot = 0, outer, inner }: Duo3DProps) {
  const innerLayers = useScreenTextures(inner);
  const outerLayers = useScreenTextures(outer);
  const parts = useMemo(buildParts, []);
  useLayoutEffect(() => () => disposeParts(parts), [parts]);
  const baseAngle = radians(-fold * pivot);
  const coverAngle = radians(fold * (1 - pivot));
  const hinge = useMemo(() => buildHinge(baseAngle, coverAngle), [baseAngle, coverAngle]);
  useLayoutEffect(() => () => disposeParts(hinge), [hinge]);
  const baseCenter = hingePoint({ x: W / 2, z: -T / 2 }, baseAngle);
  const coverCenter = hingePoint({ x: -W / 2, z: -T / 2 }, coverAngle);
  return (
    <group position={[-(baseCenter.x + coverCenter.x) / 2, 0, -(baseCenter.z + coverCenter.z) / 2]}>
      <HingedHalf angle={baseAngle}>
        <HalfShell half={parts.base} innerLayers={innerLayers}>
          <WhiteGlass roughness={0.6} />
        </HalfShell>
        <mesh geometry={parts.buttons}>
          <Titanium />
        </mesh>
        <mesh geometry={parts.cameraControl}>
          <meshStandardMaterial color="#c9c8c6" metalness={0.3} roughness={0.15} />
        </mesh>
        <BackFace>
          <BaseBack parts={parts} />
        </BackFace>
      </HingedHalf>
      <HingedHalf angle={coverAngle}>
        <HalfShell half={parts.cover} innerLayers={innerLayers}>
          <Glass />
        </HalfShell>
        <BackFace>
          <group position-z={OUTER_SCREEN_RISE}>
            <ScreenFace geometry={parts.outerScreen} layers={outerLayers} />
          </group>
          <mesh geometry={parts.punchHole} position-z={OUTER_SCREEN_RISE + LAYER_GAP * (outerLayers.length + 1)}>
            <meshBasicMaterial color="#000000" toneMapped={false} />
          </mesh>
        </BackFace>
      </HingedHalf>
      <Hinge hinge={hinge} innerLayers={innerLayers} />
    </group>
  );
}

/** The Duo shut with its outer display forward, turned `spin` degrees about its vertical axis like CSS rotateY. */
export function DuoClosed({ outer, spin = 0 }: { outer: Screen; spin?: number }) {
  return (
    <group rotation-y={radians(spin)}>
      <Duo3D fold={180} outer={outer} inner={NO_SCREEN} />
    </group>
  );
}

/** The Duo opening like a book from shut (`open` 0) to flat (`open` 1), the base holding still. */
export function DuoBook({ open, outer, inner }: { open: number; outer: Screen; inner: Screen }) {
  return <Duo3D fold={180 * (1 - open)} outer={outer} inner={inner} />;
}

/** The Duo open flat in landscape. */
export function DuoOpen({ inner }: { inner: Screen }) {
  return <Duo3D fold={0} outer={NO_SCREEN} inner={inner} />;
}

/**
 * The Duo open in portrait with the base on top, `fold` degrees from flat; at about 75 the cover
 * lies on a table and the base stands up as a screen. `inner` is portrait footage.
 */
export function DuoPortrait({ fold, inner }: { fold: number; inner: Screen }) {
  return (
    <group rotation-z={Math.PI / 2}>
      <Duo3D fold={fold} outer={NO_SCREEN} inner={turnScreen(inner, 90)} />
    </group>
  );
}

const NO_SCREEN: Screen = [];

const W = DUO.half.w;
const H = DUO.half.h;
const T = DUO.half.depth;
/** The closed halves' inner faces sit this far apart, which is also where the hinge axis sits above each. */
const GAP = 3;

const BODY_OUTER_CORNER: Corner = { run: 56.6, exponent: 2.31, offset: 21 };
const BODY_HINGE_CORNER = circleCorner(6);
const BODY_BEVEL = { size: 5, thickness: 6 };

/** Both faces are glass stepped this far in from the body's outline, standing GLASS_RISE proud of it. */
const GLASS_INSET = 4;
const GLASS_OUTER_CORNER: Corner = { ...BODY_OUTER_CORNER, offset: BODY_OUTER_CORNER.offset - GLASS_INSET };
const GLASS_HINGE_CORNER = circleCorner(6 - GLASS_INSET);
const GLASS_DEPTH = 2.4;
const GLASS_RISE = 0.7;
const GLASS_BEVEL = { size: 2.5, thickness: 1 };

const INNER_SCREEN_CORNER: Corner = { run: 56.6, exponent: 2.31, offset: 0 };
const SCREEN_Z = GLASS_RISE + 0.05;
/** The back glass's outer face. */
const BACK_Z = -T - GLASS_RISE;

/** The outer display on the cover's back, in back-view points from the hinge edge. */
const OUTER_SCREEN = { left: 14.3, hingeCorner: 5, outerCorner: 59 };
const OUTER_SCREEN_RISE = 0.05;
const PUNCH_HOLE = { x: 432.8, y: 291, radius: 18.25 };

const BASE_BACK = "#eeede9";
const LOGO_COLOR = "#d6d5d1";
const TITANIUM = "#e4e2dd";
/**
 * The studio stays dim on the camera side so cover glass reads black, which leaves matte white and
 * polished metal facing the camera gray. These lift just those surfaces toward Apple's photos.
 */
const WHITE_GLASS_LIGHT = 2.2;
const TITANIUM_LIGHT = 2.4;

/** The camera plateau on the base's back, in back-view points: x runs from the outer edge (-W) to the hinge (0). */
const CAMERA_PILL = { x: -294.6, y: 266.75, w: 342.8, h: 126.7, top: 7, embed: 1 };
const LENSES = { xs: [-406.3, -296.4], y: 266.2, ringRadius: 49.5, ringTop: 9.5 };
/** Each lens's rings from the outside in, stacked on the titanium ring's flat top. */
const LENS_LAYERS = [
  { radius: 42, color: "#08080a", roughness: 0.3, metalness: 0 },
  { radius: 40.5, color: TITANIUM, roughness: 0.25, metalness: 1 },
  { radius: 37.7, color: "#0b0c10", roughness: 0.05, metalness: 0 },
  { radius: 13, color: "#1c2140", roughness: 0.05, metalness: 0 },
];
const FLASH = { x: -191.4, y: 237.2, radius: 8.5, ringRadius: 9.5 };
const MIC_SLOT = { x: -191.4, y: 291.5, w: 20.5, h: 10.3 };
const LOGO = { x: -W / 2, y: 0, height: 130, rise: 0.05 };

/** Buttons stand out of the flat middle of a wall; each is a capsule sunk BUTTON_EMBED into the body. */
const BUTTON_EMBED = 3;
const BUTTON_BEVEL = { size: 1.2, thickness: 1 };
/** The volume buttons on the base's top wall, in points from the hinge. */
const VOLUME_BUTTONS = [
  { from: 217.8, to: 283.8 },
  { from: 298.8, to: 364.8 },
];
/** Touch ID and Camera Control on the base's outer wall, in points above the center. */
const TOUCH_ID = { from: 39.5, to: 150.5, thickness: 13, protrusion: 1.6 };
const CAMERA_CONTROL = { from: -213.3, to: -106.65, thickness: 11, protrusion: 0.4 };

/** Antenna bands cross each wall's flat at these points: y on the outer wall, x from the hinge on the top and bottom. */
const ANTENNAS = { outerWall: [263.5, -263.5], topWall: [93, W - 93], bottomWall: [174, W - 174], width: 2.5, depth: 0.6 };

/** How far the shut hinge's spine bows out past the halves' edges. */
const SPINE_BULGE = 10.9;
const SPINE_SEGMENTS = 32;

type Side = "base" | "cover";

type HalfParts = {
  body: THREE.BufferGeometry;
  antennas: THREE.BufferGeometry;
  frontGlass: THREE.BufferGeometry;
  backGlass: THREE.BufferGeometry;
  screen: THREE.BufferGeometry;
};

type Parts = {
  base: HalfParts;
  cover: HalfParts;
  buttons: THREE.BufferGeometry;
  cameraControl: THREE.BufferGeometry;
  outerScreen: THREE.BufferGeometry;
  punchHole: THREE.BufferGeometry;
  cameraPill: THREE.BufferGeometry;
  lensRings: THREE.BufferGeometry;
  lensLayers: THREE.BufferGeometry[];
  flashRing: THREE.BufferGeometry;
  flash: THREE.BufferGeometry;
  micSlot: THREE.BufferGeometry;
  logo: { geometry: THREE.BufferGeometry; texture: THREE.Texture };
};

/** One half's body and glass, and its half of the inner display, with `children` as its back glass's material. */
function HalfShell({ half, innerLayers, children }: { half: HalfParts; innerLayers: ScreenTexture[]; children: ReactNode }) {
  return (
    <>
      <mesh geometry={half.body}>
        <Titanium />
      </mesh>
      <mesh geometry={half.antennas}>
        <meshStandardMaterial color="#d8d6d2" metalness={0.2} roughness={0.5} />
      </mesh>
      <mesh geometry={half.frontGlass}>
        <Glass />
      </mesh>
      <group position-z={SCREEN_Z}>
        <ScreenFace geometry={half.screen} layers={innerLayers} />
      </group>
      <mesh geometry={half.backGlass}>{children}</mesh>
    </>
  );
}

/** The base's back: the camera plateau and the logo. */
function BaseBack({ parts }: { parts: Parts }) {
  const studio = useStudioEnvironment();
  return (
    <>
      <mesh geometry={parts.cameraPill}>
        <WhiteGlass roughness={0.45} />
      </mesh>
      <mesh geometry={parts.lensRings}>
        <Titanium />
      </mesh>
      {parts.lensLayers.map((geometry, index) => {
        const layer = LENS_LAYERS[index];
        return (
          <mesh key={index} geometry={geometry} position-z={LENSES.ringTop + 0.04 * (index + 1)}>
            <meshStandardMaterial color={layer.color} roughness={layer.roughness} metalness={layer.metalness} />
          </mesh>
        );
      })}
      <mesh geometry={parts.flashRing} position-z={CAMERA_PILL.top + 0.04}>
        <meshStandardMaterial color="#bdbab2" roughness={0.4} metalness={0} />
      </mesh>
      <mesh geometry={parts.flash} position-z={CAMERA_PILL.top + 0.08}>
        <meshStandardMaterial color="#ece6cf" roughness={0.3} metalness={0} />
      </mesh>
      <mesh geometry={parts.micSlot} position-z={CAMERA_PILL.top + 0.04}>
        <meshBasicMaterial color="#1b1b1e" />
      </mesh>
      <mesh geometry={parts.logo.geometry} position-z={LOGO.rise}>
        <meshStandardMaterial
          color={LOGO_COLOR}
          alphaMap={parts.logo.texture}
          transparent={true}
          metalness={0.1}
          roughness={0.3}
          envMap={studio}
          envMapIntensity={WHITE_GLASS_LIGHT}
        />
      </mesh>
    </>
  );
}

/**
 * Turns one half about the hinge axis, which runs along y GAP / 2 above the half's inner face at
 * its hinge edge. `hingePoint` is the same transform for a single point.
 */
function HingedHalf({ angle, children }: { angle: number; children: ReactNode }) {
  return (
    <group position-z={GAP / 2} rotation-y={angle}>
      <group position-z={-GAP / 2}>{children}</group>
    </group>
  );
}

/** Children built facing +z in back-view coordinates (x' = -x) land on the half's back glass. */
function BackFace({ children }: { children: ReactNode }) {
  return (
    <group position-z={BACK_Z} rotation-y={Math.PI}>
      {children}
    </group>
  );
}

type HingeParts = {
  spine: THREE.BufferGeometry | undefined;
  screenSeam: THREE.BufferGeometry;
  glassSeam: THREE.BufferGeometry;
};

/** The spine between the halves' back edges, and strips that close the screen and glass across the fold. */
function Hinge({ hinge, innerLayers }: { hinge: HingeParts; innerLayers: ScreenTexture[] }) {
  return (
    <>
      {hinge.spine ? (
        <mesh geometry={hinge.spine}>
          <Titanium side={THREE.DoubleSide} />
        </mesh>
      ) : undefined}
      <mesh geometry={hinge.glassSeam}>
        <meshBasicMaterial color="#000000" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <ScreenFace geometry={hinge.screenSeam} layers={innerLayers} />
    </>
  );
}

/** Polished titanium for the frame, buttons and camera rings. */
function Titanium({ side = THREE.FrontSide }: { side?: THREE.Side }) {
  const studio = useStudioEnvironment();
  return (
    <meshStandardMaterial
      color={TITANIUM}
      metalness={1}
      roughness={0.3}
      envMap={studio}
      envMapIntensity={TITANIUM_LIGHT}
      side={side}
    />
  );
}

/** The base's white back glass and camera plateau. */
function WhiteGlass({ roughness }: { roughness: number }) {
  const studio = useStudioEnvironment();
  return (
    <meshStandardMaterial color={BASE_BACK} roughness={roughness} metalness={0} envMap={studio} envMapIntensity={WHITE_GLASS_LIGHT} />
  );
}

/** Black cover glass, like the iPhone's. */
function Glass() {
  return <meshStandardMaterial color="#000000" roughness={0.12} metalness={0} />;
}

function buildParts(): Parts {
  const base = halfParts("base");
  const cover = halfParts("cover");
  const buttons = mergeOwned([
    ...VOLUME_BUTTONS.map(({ from, to }) => topWallButton(from, to, 10, 1.5)),
    outerWallButton(TOUCH_ID),
  ]);
  const cameraControl = outerWallButton(CAMERA_CONTROL);

  const outerScreenOutline = translatePoints(
    roundedOutline(DUO.outer.w, DUO.outer.h, {
      topLeft: { run: OUTER_SCREEN.hingeCorner, exponent: 2.31, offset: 0 },
      bottomLeft: { run: OUTER_SCREEN.hingeCorner, exponent: 2.31, offset: 0 },
      topRight: { run: OUTER_SCREEN.outerCorner, exponent: 2.31, offset: 0 },
      bottomRight: { run: OUTER_SCREEN.outerCorner, exponent: 2.31, offset: 0 },
    }),
    OUTER_SCREEN.left + DUO.outer.w / 2,
    0,
  );
  const outerScreen = faceGeometry(outerScreenOutline, {
    left: OUTER_SCREEN.left,
    bottom: -DUO.outer.h / 2,
    width: DUO.outer.w,
    height: DUO.outer.h,
  });
  const punchHole = faceGeometry(circlePoints(PUNCH_HOLE.x, PUNCH_HOLE.y, PUNCH_HOLE.radius, 64), UNIT_UV);

  const cameraPill = slabGeometry(
    capsulePoints(CAMERA_PILL.x, CAMERA_PILL.y, CAMERA_PILL.w, CAMERA_PILL.h, 32),
    CAMERA_PILL.top + CAMERA_PILL.embed,
    { size: 3, thickness: 3 },
  );
  cameraPill.translate(0, 0, -CAMERA_PILL.embed);
  const lensRings = mergeOwned(
    LENSES.xs.map((x) => {
      const ring = slabGeometry(circlePoints(x, LENSES.y, LENSES.ringRadius, 96), 3.5, { size: 1.5, thickness: 1.2 });
      ring.translate(0, 0, LENSES.ringTop - 3.5);
      return ring;
    }),
  );
  const lensLayers = LENS_LAYERS.map(({ radius }) =>
    mergeOwned(LENSES.xs.map((x) => faceGeometry(circlePoints(x, LENSES.y, radius, 96), UNIT_UV))),
  );
  const flashRing = faceGeometry(circlePoints(FLASH.x, FLASH.y, FLASH.ringRadius), UNIT_UV);
  const flash = faceGeometry(circlePoints(FLASH.x, FLASH.y, FLASH.radius), UNIT_UV);
  const micSlot = faceGeometry(capsulePoints(MIC_SLOT.x, MIC_SLOT.y, MIC_SLOT.w, MIC_SLOT.h), UNIT_UV);
  const logo = logoParts(LOGO.height, LOGO.x, LOGO.y);

  return {
    base,
    cover,
    buttons,
    cameraControl,
    outerScreen,
    punchHole,
    cameraPill,
    lensRings,
    lensLayers,
    flashRing,
    flash,
    micSlot,
    logo,
  };
}

function halfParts(side: Side): HalfParts {
  const body = slabGeometry(halfOutline(side, NO_INSETS, BODY_OUTER_CORNER, BODY_HINGE_CORNER), T, BODY_BEVEL);
  body.translate(0, 0, -T);
  const frontGlass = glassGeometry(side, { outer: GLASS_INSET, hinge: 0, vertical: GLASS_INSET });
  frontGlass.translate(0, 0, GLASS_RISE - GLASS_DEPTH);
  const backGlass = glassGeometry(side, { outer: GLASS_INSET, hinge: GLASS_INSET, vertical: GLASS_INSET });
  backGlass.translate(0, 0, BACK_Z);
  const innerHalfW = DUO.inner.w / 2;
  const screenOutline = halfOutline(
    side,
    { outer: W - innerHalfW, hinge: 0, vertical: (H - DUO.inner.h) / 2 },
    INNER_SCREEN_CORNER,
    SQUARE,
  );
  const screen = faceGeometry(screenOutline, {
    left: -innerHalfW,
    bottom: -DUO.inner.h / 2,
    width: DUO.inner.w,
    height: DUO.inner.h,
  });
  return { body, antennas: antennaGeometry(side), frontGlass, backGlass, screen };
}

type Insets = { outer: number; hinge: number; vertical: number };
const NO_INSETS: Insets = { outer: 0, hinge: 0, vertical: 0 };

/**
 * One half's outline inset from its body's edges, in the half's own coordinates: the base spans x
 * from 0 at the hinge to W, the cover from -W to 0.
 */
function halfOutline(side: Side, insets: Insets, outerCorner: Corner, hingeCorner: Corner): Point[] {
  const width = W - insets.outer - insets.hinge;
  const height = H - 2 * insets.vertical;
  const corners: Corners =
    side === "base"
      ? { topLeft: hingeCorner, bottomLeft: hingeCorner, topRight: outerCorner, bottomRight: outerCorner }
      : { topLeft: outerCorner, bottomLeft: outerCorner, topRight: hingeCorner, bottomRight: hingeCorner };
  const centerX = insets.hinge + width / 2;
  return translatePoints(roundedOutline(width, height, corners), side === "base" ? centerX : -centerX, 0);
}

/** A glass panel from z = 0 to GLASS_DEPTH, its corners following the body's. */
function glassGeometry(side: Side, insets: Insets): THREE.BufferGeometry {
  return slabGeometry(halfOutline(side, insets, GLASS_OUTER_CORNER, GLASS_HINGE_CORNER), GLASS_DEPTH, GLASS_BEVEL);
}

/** Thin bands across the flat of each wall, mirrored onto the cover. */
function antennaGeometry(side: Side): THREE.BufferGeometry {
  const mirror = side === "base" ? 1 : -1;
  const wallHeight = T - 2 * BODY_BEVEL.thickness;
  const { width, depth } = ANTENNAS;
  return mergeOwned([
    ...ANTENNAS.outerWall.map((y) => bandBox(depth, width, wallHeight, mirror * W, y)),
    ...ANTENNAS.topWall.map((x) => bandBox(width, depth, wallHeight, mirror * x, H / 2)),
    ...ANTENNAS.bottomWall.map((x) => bandBox(width, depth, wallHeight, mirror * x, -H / 2)),
  ]);
}

function bandBox(sizeX: number, sizeY: number, sizeZ: number, x: number, y: number): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(sizeX, sizeY, sizeZ);
  box.translate(x, y, -T / 2);
  return box;
}

/** A capsule button on the base's top wall, from `from` to `to` points from the hinge. */
function topWallButton(from: number, to: number, thickness: number, protrusion: number): THREE.BufferGeometry {
  // Built as a slab facing +z with the wall's depth along y, then turned to face +y.
  const button = slabGeometry(capsulePoints((from + to) / 2, T / 2, to - from, thickness), BUTTON_EMBED + protrusion, BUTTON_BEVEL);
  button.rotateX(-Math.PI / 2);
  button.translate(0, H / 2 - BUTTON_EMBED, 0);
  return button;
}

/** A capsule button on the base's outer wall. */
function outerWallButton({ from, to, thickness, protrusion }: typeof TOUCH_ID): THREE.BufferGeometry {
  // Built as a slab facing +z with the wall's depth along x, then turned to face +x.
  const button = slabGeometry(capsulePoints(T / 2, (from + to) / 2, thickness, to - from), BUTTON_EMBED + protrusion, BUTTON_BEVEL);
  button.rotateY(Math.PI / 2);
  button.translate(W - BUTTON_EMBED, 0, 0);
  return button;
}

function buildHinge(baseAngle: number, coverAngle: number): HingeParts {
  const spine = Math.abs(coverAngle - baseAngle) < radians(1) ? undefined : spineGeometry(baseAngle, coverAngle);
  const screenSeam = seamGeometry(SCREEN_Z, DUO.inner.h / 2, baseAngle, coverAngle);
  const glassSeam = seamGeometry(GLASS_RISE, H / 2 - GLASS_INSET, baseAngle, coverAngle);
  return { spine, screenSeam, glassSeam };
}

type HingePoint = { x: number; z: number };

/** Where a point on a half's (x, z) cross-section lands once the half turns `angle` about the hinge axis. */
function hingePoint(point: HingePoint, angle: number): HingePoint {
  const x = point.x;
  const z = point.z - GAP / 2;
  return {
    x: x * Math.cos(angle) + z * Math.sin(angle),
    z: -x * Math.sin(angle) + z * Math.cos(angle) + GAP / 2,
  };
}

/**
 * The hinge's spine: a band bowing out between the halves' back edges at the hinge, capped at top
 * and bottom so the wedge between the halves reads as solid.
 */
function spineGeometry(baseAngle: number, coverAngle: number): THREE.BufferGeometry {
  const start = hingePoint({ x: 0, z: -T }, baseAngle);
  const end = hingePoint({ x: 0, z: -T }, coverAngle);
  const baseInner = hingePoint({ x: 0, z: 0 }, baseAngle);
  const coverInner = hingePoint({ x: 0, z: 0 }, coverAngle);
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  // Outward is to the left of the chord from the base's edge to the cover's.
  const nx = -dz / length;
  const nz = dx / length;
  const bulge = (SPINE_BULGE * length) / (2 * T + GAP);
  const halfHeight = H / 2 - 3;

  const arc: HingePoint[] = [];
  const positions: number[] = [];
  const normals: number[] = [];
  for (let index = 0; index <= SPINE_SEGMENTS; index++) {
    const t = index / SPINE_SEGMENTS;
    const offset = bulge * Math.sin(Math.PI * t);
    const slope = bulge * Math.PI * Math.cos(Math.PI * t);
    const point = { x: start.x + t * dx + nx * offset, z: start.z + t * dz + nz * offset };
    const tangentX = dx + nx * slope;
    const tangentZ = dz + nz * slope;
    const tangentLength = Math.hypot(tangentX, tangentZ);
    arc.push(point);
    for (const y of [-halfHeight, halfHeight]) {
      positions.push(point.x, y, point.z);
      normals.push(-tangentZ / tangentLength, 0, tangentX / tangentLength);
    }
  }
  const indices: number[] = [];
  for (let index = 0; index < SPINE_SEGMENTS; index++) {
    const bottom = 2 * index;
    // Wound so the front faces look outward, matching the normals.
    indices.push(bottom, bottom + 3, bottom + 1, bottom, bottom + 2, bottom + 3);
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  band.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  band.setIndex(indices);

  const capOutline = [...arc, coverInner, baseInner].map((point) => new THREE.Vector2(point.x, point.z));
  const caps = [-halfHeight, halfHeight].map((y) => {
    const cap = new THREE.ShapeGeometry(new THREE.Shape(capOutline));
    cap.deleteAttribute("uv");
    // The shape's y is the cross-section's z.
    cap.rotateX(Math.PI / 2);
    cap.translate(0, y, 0);
    return cap;
  });
  return mergeOwned([band, ...caps]);
}

/**
 * A strip across the fold between the halves' hinge edges at height `z`, `halfHeight` tall each way.
 * Its UVs sit on the middle column of the inner display, which is where the two halves meet.
 */
function seamGeometry(z: number, halfHeight: number, baseAngle: number, coverAngle: number): THREE.BufferGeometry {
  const base = hingePoint({ x: 0, z }, baseAngle);
  const cover = hingePoint({ x: 0, z }, coverAngle);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [cover.x, -halfHeight, cover.z, base.x, -halfHeight, base.z, base.x, halfHeight, base.z, cover.x, halfHeight, cover.z],
      3,
    ),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0.5, 0, 0.5, 0, 0.5, 1, 0.5, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
