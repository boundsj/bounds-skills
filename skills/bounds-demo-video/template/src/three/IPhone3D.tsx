import { type ReactNode, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import {
  capsulePoints,
  circlePoints,
  disposeParts,
  faceGeometry,
  mergeOwned,
  type ProfileStep,
  profiledGeometry,
  roundedEdgeSteps,
  slabGeometry,
  translatePoints,
  UNIT_UV,
} from "./geometry";
import { Aluminum } from "./aluminum";
import { logoParts } from "./logo";
import { type Corner, offsetCorners, roundedOutline, uniformCorners } from "./outline";
import { LAYER_GAP, type Screen, ScreenFace, useScreenTextures } from "./screen";
import { useStudioEnvironment } from "./Stage3D";

/**
 * iPhone 17 Pro in silver, in points (one point is 1/6 mm on the real phone). The screen is the
 * simulator's 402x874; the body's outline, corners and island are fit to Apple's device frame
 * artwork, and the back, edges and buttons to Apple's AR model of the phone.
 */
export const IPHONE = {
  screen: { w: 402, h: 874 },
  body: { w: 433, h: 905, depth: 52.8 },
};

/** The iPhone face-on in portrait, centered on the origin. */
export function IPhone3D({ screen }: { screen: Screen }) {
  const layers = useScreenTextures(screen);
  const parts = useMemo(buildParts, []);
  useLayoutEffect(() => () => disposeParts(parts), [parts]);
  const screenZ = GLASS_TOP + 0.05;
  return (
    <group>
      <mesh geometry={parts.body}>
        <Aluminum />
      </mesh>
      <mesh geometry={parts.buttons}>
        <Aluminum />
      </mesh>
      <mesh geometry={parts.cameraControl}>
        <meshStandardMaterial color="#b4b6b9" metalness={0.4} roughness={0.15} />
      </mesh>
      <mesh geometry={parts.glass}>
        <meshStandardMaterial color="#000000" roughness={0.12} metalness={0} />
      </mesh>
      <group position-z={screenZ}>
        <ScreenFace geometry={parts.screen} layers={layers} />
      </group>
      <mesh geometry={parts.island} position-z={screenZ + LAYER_GAP * (layers.length + 1)}>
        <meshBasicMaterial color="#000000" toneMapped={false} />
      </mesh>
      <BackFace>
        <Back parts={parts} />
      </BackFace>
    </group>
  );
}

const BODY_CORNER: Corner = { run: 97, exponent: 2.6, offset: 0 };
const SCREEN_CORNER: Corner = { run: 70.33, exponent: 2.31, offset: 0 };
/** The body's edges round off the front face and, more softly, off the back. */
const FRONT_EDGE = { size: 6, thickness: 9 };
const BACK_EDGE = { size: 14.3, thickness: 12.5 };
/**
 * The cover glass stops this far inside the body's outline. Apple's frame artwork shows about 6
 * points of metal around the glass face-on.
 */
const GLASS_INSET = 6;
const GLASS_DEPTH = 2.4;
/** How far the glass's top stands above the body's front face. */
const GLASS_RISE = 0.7;
const GLASS_TOP = IPHONE.body.depth / 2 + GLASS_RISE;

/** Each side button's span in points from the top of the body, as seen from the front. */
const BUTTONS: Array<{ side: "left" | "right"; top: number; bottom: number }> = [
  { side: "left", top: 185.2, bottom: 226.8 },
  { side: "left", top: 257.6, bottom: 325.2 },
  { side: "left", top: 343.3, bottom: 410.9 },
  { side: "right", top: 281.2, bottom: 387.4 },
];
const BUTTON_THICKNESS = 15.7;
const BUTTON_PROTRUSION = 2.4;
/** Camera Control: a sapphire capsule on the right, flush with the wall. */
const CAMERA_CONTROL = { side: "right", top: 541.9, bottom: 643.9, thickness: 15, protrusion: 0.3 } as const;
const BUTTON_EMBED = 3;

/*
 * The back, in back-view points: built facing +z with x' = -x, so the cameras sit at the top left as
 * you look at the back, and z' is the height above the flat back.
 */

/** The camera plateau: raised aluminum across the top, its top face 2.5 mm above the back. */
const PLATEAU = { w: 372.8, h: 227.5, y: 308.2, corner: { run: 64, exponent: 2.3, offset: 0 } };
/**
 * The plateau's edge from the bottom up, as offsets out from its top face's outline: a concave fillet
 * off the back, a sloped wall, and a rounded shoulder. The first step sinks into the body.
 */
const PLATEAU_PROFILE: ProfileStep[] = [
  { offset: 17.5, z: -0.5 },
  { offset: 17, z: 0.15 },
  { offset: 14.2, z: 0.75 },
  { offset: 11.4, z: 1.7 },
  { offset: 8.6, z: 3.2 },
  { offset: 6.6, z: 4.2 },
  { offset: 1, z: 11.1 },
  { offset: 0.7, z: 13.3 },
  { offset: 0.4, z: 14.8 },
  { offset: 0, z: 15.2 },
];
const PLATEAU_TOP = 15.2;
/** Each camera is an aluminum ring standing on the plateau with its glass inside. */
const LENSES = {
  centers: [
    { x: -21.7, y: 308 },
    { x: -130.4, y: 250.4 },
    { x: -130.4, y: 366 },
  ],
  ringRadius: 48.9,
  ringTop: 25.4,
};
/** Each lens's rings from the outside in, stacked on the aluminum ring's flat top. */
const LENS_LAYERS = [
  { radius: 41.5, color: "#48484a", roughness: 0.35 },
  { radius: 37.7, color: "#161618", roughness: 0.05 },
  { radius: 30, color: "#323234", roughness: 0.1 },
  { radius: 14, color: "#1a1a1c", roughness: 0.05 },
  { radius: 12.5, color: "#262838", roughness: 0.05 },
];
/** The flash, LiDAR scanner and microphone, in a column at the plateau's right. */
const FLASH = { x: 133.7, y: 369.3, layers: [{ radius: 20.2, color: "#cfcdc9" }, { radius: 17.8, color: "#e6e4de" }] };
const LIDAR = { x: 133.7, y: 247.1, radius: 20.2 };
const MIC = { x: 133.7, y: 308, radius: 2.1 };
/** The frosted glass panel set flush into the back below the plateau. */
const BACK_GLASS = { w: 387.2, h: 585.3, y: -134.25, corner: { run: 69.5, exponent: 2.65, offset: 0 } };
/** The logo is polished into the glass, a shade darker than the frosted glass around it. */
const LOGO = { height: 120, x: 0, y: -121.2 };
/**
 * How brightly the frosted back glass reflects the studio: a little lighter than the plateau, as in a
 * photo of the silver phone.
 */
const BACK_GLASS_LIGHT = 1.4;
/** Faces laid on a surface stand this far apart so they don't flicker into it or each other. */
const FACE_GAP = 0.04;

type Parts = {
  body: THREE.BufferGeometry;
  buttons: THREE.BufferGeometry;
  cameraControl: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  screen: THREE.BufferGeometry;
  island: THREE.BufferGeometry;
  plateau: THREE.BufferGeometry;
  lensRings: THREE.BufferGeometry;
  lensLayers: THREE.BufferGeometry[];
  flashLayers: THREE.BufferGeometry[];
  lidar: THREE.BufferGeometry;
  mic: THREE.BufferGeometry;
  backGlass: THREE.BufferGeometry;
  logo: { geometry: THREE.BufferGeometry; texture: THREE.Texture };
};

/** The plateau, cameras, glass panel and logo. */
function Back({ parts }: { parts: Parts }) {
  const studio = useStudioEnvironment();
  return (
    <>
      <mesh geometry={parts.plateau}>
        <Aluminum />
      </mesh>
      <mesh geometry={parts.lensRings}>
        <Aluminum />
      </mesh>
      {parts.lensLayers.map((geometry, index) => {
        const layer = LENS_LAYERS[index];
        return (
          <mesh key={index} geometry={geometry} position-z={LENSES.ringTop + FACE_GAP * (index + 1)}>
            <meshStandardMaterial color={layer.color} roughness={layer.roughness} metalness={0} />
          </mesh>
        );
      })}
      {parts.flashLayers.map((geometry, index) => (
        <mesh key={index} geometry={geometry} position-z={PLATEAU_TOP + FACE_GAP * (index + 1)}>
          <meshStandardMaterial color={FLASH.layers[index].color} roughness={0.35} metalness={0} />
        </mesh>
      ))}
      <mesh geometry={parts.lidar} position-z={PLATEAU_TOP + FACE_GAP}>
        <meshStandardMaterial color="#2b2b2d" roughness={0.25} metalness={0} />
      </mesh>
      <mesh geometry={parts.mic} position-z={PLATEAU_TOP + FACE_GAP}>
        <meshBasicMaterial color="#1b1b1e" />
      </mesh>
      <mesh geometry={parts.backGlass} position-z={FACE_GAP}>
        <meshStandardMaterial color="#f1f1ef" roughness={0.5} metalness={0} envMap={studio} envMapIntensity={BACK_GLASS_LIGHT} />
      </mesh>
      <mesh geometry={parts.logo.geometry} position-z={2 * FACE_GAP}>
        <meshStandardMaterial
          color="#dedfe1"
          alphaMap={parts.logo.texture}
          transparent={true}
          metalness={0.1}
          roughness={0.25}
          envMap={studio}
          envMapIntensity={BACK_GLASS_LIGHT}
        />
      </mesh>
    </>
  );
}

/** Children built facing +z in back-view coordinates (x' = -x) land on the flat back. */
function BackFace({ children }: { children: ReactNode }) {
  return (
    <group position-z={-IPHONE.body.depth / 2} rotation-y={Math.PI}>
      {children}
    </group>
  );
}

function buildParts(): Parts {
  const { body, screen } = IPHONE;
  const bodyCorners = uniformCorners(BODY_CORNER);
  const half = body.depth / 2;
  const bodyGeometry = profiledGeometry(body.w, body.h, bodyCorners, [
    ...roundedEdgeSteps(BACK_EDGE.size, BACK_EDGE.thickness, -half, 1),
    ...roundedEdgeSteps(FRONT_EDGE.size, FRONT_EDGE.thickness, half, -1).reverse(),
  ]);

  const glassOutline = roundedOutline(body.w - 2 * GLASS_INSET, body.h - 2 * GLASS_INSET, offsetCorners(bodyCorners, -GLASS_INSET));
  const glass = slabGeometry(glassOutline, GLASS_DEPTH, { size: 2.5, thickness: 1 });
  glass.translate(0, 0, GLASS_TOP - GLASS_DEPTH);

  const screenGeometry = faceGeometry(roundedOutline(screen.w, screen.h, uniformCorners(SCREEN_CORNER)), {
    left: -screen.w / 2,
    bottom: -screen.h / 2,
    width: screen.w,
    height: screen.h,
  });
  // The Dynamic Island: 125x36.5, its top 14 points below the top of the screen.
  const islandH = 36.5;
  const island = faceGeometry(capsulePoints(0, screen.h / 2 - 14 - islandH / 2, 125, islandH), UNIT_UV);

  const buttons = mergeOwned(BUTTONS.map((button) => sideButton({ ...button, thickness: BUTTON_THICKNESS, protrusion: BUTTON_PROTRUSION })));
  const cameraControl = sideButton(CAMERA_CONTROL);

  const plateau = profiledGeometry(PLATEAU.w, PLATEAU.h, uniformCorners(PLATEAU.corner), PLATEAU_PROFILE);
  plateau.translate(0, PLATEAU.y, 0);
  // Each ring rises from just inside the plateau to its flat top.
  const ringDepth = LENSES.ringTop - PLATEAU_TOP + 1;
  const lensRings = mergeOwned(
    LENSES.centers.map(({ x, y }) => {
      const ring = slabGeometry(circlePoints(x, y, LENSES.ringRadius, 96), ringDepth, { size: 2.5, thickness: 2.5 });
      ring.translate(0, 0, LENSES.ringTop - ringDepth);
      return ring;
    }),
  );
  const lensLayers = LENS_LAYERS.map(({ radius }) =>
    mergeOwned(LENSES.centers.map(({ x, y }) => faceGeometry(circlePoints(x, y, radius, 96), UNIT_UV))),
  );
  const flashLayers = FLASH.layers.map(({ radius }) => faceGeometry(circlePoints(FLASH.x, FLASH.y, radius, 64), UNIT_UV));
  const lidar = faceGeometry(circlePoints(LIDAR.x, LIDAR.y, LIDAR.radius, 64), UNIT_UV);
  const mic = faceGeometry(circlePoints(MIC.x, MIC.y, MIC.radius, 16), UNIT_UV);
  const backGlass = faceGeometry(
    translatePoints(roundedOutline(BACK_GLASS.w, BACK_GLASS.h, uniformCorners(BACK_GLASS.corner)), 0, BACK_GLASS.y),
    UNIT_UV,
  );
  const logo = logoParts(LOGO.height, LOGO.x, LOGO.y);

  return {
    body: bodyGeometry,
    buttons,
    cameraControl,
    glass,
    screen: screenGeometry,
    island,
    plateau,
    lensRings,
    lensLayers,
    flashLayers,
    lidar,
    mic,
    backGlass,
    logo,
  };
}

type SideButton = { side: "left" | "right"; top: number; bottom: number; thickness: number; protrusion: number };

/** A capsule button standing out of the flat middle of a side wall. */
function sideButton({ side, top, bottom, thickness, protrusion }: SideButton): THREE.BufferGeometry {
  const { body } = IPHONE;
  const length = bottom - top;
  const centerY = body.h / 2 - (top + bottom) / 2;
  // Built as a slab facing +z, then turned so its face points out of the side.
  const geometry = slabGeometry(capsulePoints(0, centerY, thickness, length), BUTTON_EMBED + protrusion, { size: 1.2, thickness: 1 });
  geometry.rotateY(side === "right" ? Math.PI / 2 : -Math.PI / 2);
  const wall = body.w / 2 - BUTTON_EMBED;
  geometry.translate(side === "right" ? wall : -wall, 0, 0);
  return geometry;
}
