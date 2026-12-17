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
  UNIT_UV,
} from "./geometry";
import { ALUMINUM_LIGHT, Aluminum } from "./aluminum";
import { logoParts } from "./logo";
import { type Corner, offsetCorners, roundedOutline, uniformCorners } from "./outline";
import { LAYER_GAP, type Screen, ScreenFace, useScreenTextures } from "./screen";
import { useStudioEnvironment } from "./Stage3D";

/** Model units per millimeter, the same scale as the iPhones, so devices keep their real sizes. */
const MM = 6;

/**
 * iPad Pro 11-inch (M5) in silver, in units of 1/6 mm. Its simulator screen is 834x1210 points, so one
 * screen point is 1.155 units here, not one unit as on the iPhones.
 *
 * The body is Apple's published 177.5 x 249.7 x 5.3 mm. Apple's AR model is the 13-inch, so its edges,
 * camera plateau, buttons and back details are measured from that model and placed at the same distance
 * from the nearest corner or edge of the 11-inch. The screen corners are the simulator's mask.
 */
export const IPAD = {
  screen: { w: 834 * (25.4 / 132) * MM, h: 1210 * (25.4 / 132) * MM },
  body: { w: 177.5 * MM, h: 249.7 * MM, depth: 5.3 * MM },
};

/** The iPad face-on in portrait, centered on the origin. */
export function IPad3D({ screen }: { screen: Screen }) {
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
      <mesh geometry={parts.glass}>
        <meshStandardMaterial color="#000000" roughness={0.12} metalness={0} />
      </mesh>
      {parts.frontCamera.map((geometry, index) => (
        <mesh key={index} geometry={geometry} position-z={GLASS_TOP + FACE_GAP}>
          <meshStandardMaterial color={FRONT_CAMERA[index].color} roughness={0.1} metalness={0} />
        </mesh>
      ))}
      <group position-z={screenZ}>
        <ScreenFace geometry={parts.screen} layers={layers} />
      </group>
      <BackFace>
        <Back parts={parts} />
      </BackFace>
    </group>
  );
}

const BODY_CORNER: Corner = { run: 17.6 * MM, exponent: 2.58, offset: 0 };
/** The simulator's screen mask: 33.75 points along each edge. */
const SCREEN_CORNER: Corner = { run: 33.75 * (25.4 / 132) * MM, exponent: 2.32, offset: 0 };
/** The flat sides round off into the front and back faces over about 1 mm. */
const EDGE = { size: 1 * MM, thickness: 0.88 * MM };
/** The black cover glass stops 1.1 mm inside the body's outline and sits flush with the front. */
const GLASS_INSET = 1.1 * MM;
const GLASS_DEPTH = 2.4;
const GLASS_RISE = 0.3;
const GLASS_TOP = IPAD.body.depth / 2 + GLASS_RISE;

/**
 * The front camera and its sensors, black under the black glass, in a column centered on the right
 * bezel: in landscape they sit on the top edge.
 */
const FRONT_CAMERA = [
  { y: 8.65 * MM, radius: 1.35 * MM, color: "#0f0f16" },
  { y: 0, radius: 1.3 * MM, color: "#08080a" },
  { y: -8.65 * MM, radius: 0.6 * MM, color: "#08080a" },
];
const FRONT_CAMERA_X = IPAD.body.w / 2 - 4.67 * MM;

/**
 * Each button's span along its edge, measured from the top-right corner as seen from the front: the
 * volume buttons down the right edge, the top button left along the top.
 */
const BUTTONS: EdgeButton[] = [
  { edge: "right", start: 19.4 * MM, end: 29.3 * MM },
  { edge: "right", start: 31.4 * MM, end: 41.4 * MM },
  { edge: "top", start: 14 * MM, end: 26 * MM },
];
const BUTTON_THICKNESS = 2.16 * MM;
const BUTTON_PROTRUSION = 0.38 * MM;
const BUTTON_EMBED = 3;

/*
 * The back, in back-view units: built facing +z with x' = -x, so the cameras sit at the top left as
 * you look at the back, and z' is the height above the flat back. Back details are placed by their
 * distance from the camera corner (`fromSide`, `fromTop`) or from the bottom edge.
 */

/** The camera plateau: a raised squircle of aluminum, its top 1.69 mm above the back. */
const PLATEAU = { fromSide: 20 * MM, fromTop: 20 * MM, size: 26.7 * MM, corner: { run: 13.2 * MM, exponent: 3.8, offset: 0 } };
/**
 * The plateau's edge from the bottom up, as offsets out from its top face's outline: a fillet off the
 * back, a near-vertical wall, and a small rounded shoulder. The first step sinks into the body.
 */
const PLATEAU_PROFILE: ProfileStep[] = [
  { offset: 1.75 * MM, z: -0.1 * MM },
  { offset: 1.6 * MM, z: 0 },
  { offset: 1.44 * MM, z: 0.04 * MM },
  { offset: 0.93 * MM, z: 0.17 * MM },
  { offset: 0.32 * MM, z: 0.4 * MM },
  { offset: 0.14 * MM, z: 1.38 * MM },
  { offset: 0.12 * MM, z: 1.61 * MM },
  { offset: 0.08 * MM, z: 1.67 * MM },
  { offset: 0, z: 1.69 * MM },
];
const PLATEAU_TOP = 1.69 * MM;
/** The wide camera: a dark metal ring standing 0.5 mm above the plateau, its glass inside. */
const LENS = { fromSide: 14 * MM, fromTop: 14 * MM, ringRadius: 5.4 * MM, ringTop: 2.19 * MM };
/** The lens's layers from the outside in, laid on the ring's flat top. */
const LENS_LAYERS = [
  { radius: 5 * MM, color: "#060608", roughness: 0.05 },
  { radius: 2 * MM, color: "#16161e", roughness: 0.05 },
  { radius: 1.15 * MM, color: "#262c48", roughness: 0.05 },
];
/** The LiDAR scanner below the lens, and the column beside them: a sensor, the flash and a microphone. */
const LIDAR = { fromSide: 14 * MM, fromTop: 26.05 * MM, radius: 4.2 * MM };
const SENSOR = { fromSide: 26.8 * MM, fromTop: 11.95 * MM, radius: 1.75 * MM };
const FLASH = {
  fromSide: 26.8 * MM,
  fromTop: 20.05 * MM,
  layers: [
    { radius: 3.35 * MM, color: "#c4c4c2" },
    { radius: 1.45 * MM, color: "#e6e5e1" },
  ],
};
const MIC = { fromSide: 26.8 * MM, fromTop: 28 * MM, radius: 1 * MM };
/** The Smart Connector: three matte dots in a row 12 mm above the bottom edge. */
const CONNECTOR = {
  fromBottom: 12 * MM,
  spacing: 5.27 * MM,
  layers: [
    { radius: 2.11 * MM, color: "#c9cacc", roughness: 0.8 },
    { radius: 1.74 * MM, color: "#e3e3e5", roughness: 0.5 },
  ],
};
/** The polished logo, centered across the back and 3 mm above its middle. */
const LOGO = { height: 33.5 * MM, x: 0, y: 3 * MM };
const FACE_GAP = 0.04;

type EdgeButton = { edge: "right" | "top"; start: number; end: number };

type Parts = {
  body: THREE.BufferGeometry;
  buttons: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  screen: THREE.BufferGeometry;
  frontCamera: THREE.BufferGeometry[];
  plateau: THREE.BufferGeometry;
  lensRing: THREE.BufferGeometry;
  lensLayers: THREE.BufferGeometry[];
  lidar: THREE.BufferGeometry;
  sensor: THREE.BufferGeometry;
  flashLayers: THREE.BufferGeometry[];
  mic: THREE.BufferGeometry;
  connectorLayers: THREE.BufferGeometry[];
  logo: { geometry: THREE.BufferGeometry; texture: THREE.Texture };
};

/** The plateau, cameras, Smart Connector and logo. */
function Back({ parts }: { parts: Parts }) {
  const studio = useStudioEnvironment();
  return (
    <>
      <mesh geometry={parts.plateau}>
        <Aluminum />
      </mesh>
      <mesh geometry={parts.lensRing}>
        <meshStandardMaterial color="#3a3a3c" metalness={0.8} roughness={0.3} envMap={studio} envMapIntensity={ALUMINUM_LIGHT} />
      </mesh>
      {parts.lensLayers.map((geometry, index) => {
        const layer = LENS_LAYERS[index];
        return (
          <mesh key={index} geometry={geometry} position-z={LENS.ringTop + FACE_GAP * (index + 1)}>
            <meshStandardMaterial color={layer.color} roughness={layer.roughness} metalness={0} />
          </mesh>
        );
      })}
      <mesh geometry={parts.lidar} position-z={PLATEAU_TOP + FACE_GAP}>
        <meshStandardMaterial color="#1e1e20" roughness={0.1} metalness={0} />
      </mesh>
      <mesh geometry={parts.sensor} position-z={PLATEAU_TOP + FACE_GAP}>
        <meshStandardMaterial color="#1e1e20" roughness={0.1} metalness={0} />
      </mesh>
      {parts.flashLayers.map((geometry, index) => (
        <mesh key={index} geometry={geometry} position-z={PLATEAU_TOP + FACE_GAP * (index + 1)}>
          <meshStandardMaterial color={FLASH.layers[index].color} roughness={0.35} metalness={0} />
        </mesh>
      ))}
      <mesh geometry={parts.mic} position-z={PLATEAU_TOP + FACE_GAP}>
        <meshBasicMaterial color="#1b1b1e" />
      </mesh>
      {parts.connectorLayers.map((geometry, index) => {
        const layer = CONNECTOR.layers[index];
        return (
          <mesh key={index} geometry={geometry} position-z={FACE_GAP * (index + 1)}>
            <meshStandardMaterial color={layer.color} roughness={layer.roughness} metalness={0} />
          </mesh>
        );
      })}
      <mesh geometry={parts.logo.geometry} position-z={FACE_GAP}>
        <meshStandardMaterial
          color="#eeeef0"
          alphaMap={parts.logo.texture}
          transparent={true}
          metalness={0.1}
          roughness={0.25}
          envMap={studio}
          envMapIntensity={ALUMINUM_LIGHT}
        />
      </mesh>
    </>
  );
}

/** Children built facing +z in back-view coordinates (x' = -x) land on the flat back. */
function BackFace({ children }: { children: ReactNode }) {
  return (
    <group position-z={-IPAD.body.depth / 2} rotation-y={Math.PI}>
      {children}
    </group>
  );
}

function buildParts(): Parts {
  const { body, screen } = IPAD;
  const bodyCorners = uniformCorners(BODY_CORNER);
  const half = body.depth / 2;
  const bodyGeometry = profiledGeometry(body.w, body.h, bodyCorners, [
    ...roundedEdgeSteps(EDGE.size, EDGE.thickness, -half, 1),
    ...roundedEdgeSteps(EDGE.size, EDGE.thickness, half, -1).reverse(),
  ]);

  const glassOutline = roundedOutline(body.w - 2 * GLASS_INSET, body.h - 2 * GLASS_INSET, offsetCorners(bodyCorners, -GLASS_INSET));
  const glass = slabGeometry(glassOutline, GLASS_DEPTH, { size: 1.5, thickness: 0.6 });
  glass.translate(0, 0, GLASS_TOP - GLASS_DEPTH);

  const screenGeometry = faceGeometry(roundedOutline(screen.w, screen.h, uniformCorners(SCREEN_CORNER)), {
    left: -screen.w / 2,
    bottom: -screen.h / 2,
    width: screen.w,
    height: screen.h,
  });
  const frontCamera = FRONT_CAMERA.map(({ y, radius }) => faceGeometry(circlePoints(FRONT_CAMERA_X, y, radius, 32), UNIT_UV));
  const buttons = mergeOwned(BUTTONS.map(edgeButton));

  const plateauCenter = cornerPoint(PLATEAU);
  const plateau = profiledGeometry(PLATEAU.size, PLATEAU.size, uniformCorners(PLATEAU.corner), PLATEAU_PROFILE);
  plateau.translate(plateauCenter.x, plateauCenter.y, 0);
  // The ring rises from just inside the plateau to its flat top.
  const lensCenter = cornerPoint(LENS);
  const ringDepth = LENS.ringTop - PLATEAU_TOP + 1;
  const lensRing = slabGeometry(circlePoints(lensCenter.x, lensCenter.y, LENS.ringRadius, 96), ringDepth, { size: 1.2, thickness: 1.2 });
  lensRing.translate(0, 0, LENS.ringTop - ringDepth);
  const lensLayers = LENS_LAYERS.map(({ radius }) => faceGeometry(circlePoints(lensCenter.x, lensCenter.y, radius, 96), UNIT_UV));
  const lidar = cornerDisc(LIDAR, LIDAR.radius);
  const sensor = cornerDisc(SENSOR, SENSOR.radius);
  const flashLayers = FLASH.layers.map(({ radius }) => cornerDisc(FLASH, radius));
  const mic = cornerDisc(MIC, MIC.radius);
  const connectorY = -body.h / 2 + CONNECTOR.fromBottom;
  const connectorLayers = CONNECTOR.layers.map(({ radius }) =>
    mergeOwned([-1, 0, 1].map((step) => faceGeometry(circlePoints(step * CONNECTOR.spacing, connectorY, radius, 32), UNIT_UV))),
  );
  const logo = logoParts(LOGO.height, LOGO.x, LOGO.y);

  return {
    body: bodyGeometry,
    buttons,
    glass,
    screen: screenGeometry,
    frontCamera,
    plateau,
    lensRing,
    lensLayers,
    lidar,
    sensor,
    flashLayers,
    mic,
    connectorLayers,
    logo,
  };
}

/** A back-view point placed by its distance from the side and top edges at the camera corner. */
function cornerPoint({ fromSide, fromTop }: { fromSide: number; fromTop: number }): { x: number; y: number } {
  return { x: -IPAD.body.w / 2 + fromSide, y: IPAD.body.h / 2 - fromTop };
}

function cornerDisc(place: { fromSide: number; fromTop: number }, radius: number): THREE.BufferGeometry {
  const { x, y } = cornerPoint(place);
  return faceGeometry(circlePoints(x, y, radius, 48), UNIT_UV);
}

/** A capsule button standing out of the flat middle of the right or top edge. */
function edgeButton({ edge, start, end }: EdgeButton): THREE.BufferGeometry {
  const { body } = IPAD;
  const length = end - start;
  const depth = BUTTON_EMBED + BUTTON_PROTRUSION;
  const bevel = { size: 1.2, thickness: 1 };
  // Built as a slab facing +z with its thickness along the face's short axis, then turned so the
  // face points out of the edge and the thickness runs front to back.
  if (edge === "right") {
    const geometry = slabGeometry(capsulePoints(0, body.h / 2 - (start + end) / 2, BUTTON_THICKNESS, length), depth, bevel);
    geometry.rotateY(Math.PI / 2);
    geometry.translate(body.w / 2 - BUTTON_EMBED, 0, 0);
    return geometry;
  }
  const geometry = slabGeometry(capsulePoints(body.w / 2 - (start + end) / 2, 0, length, BUTTON_THICKNESS), depth, bevel);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, body.h / 2 - BUTTON_EMBED, 0);
  return geometry;
}
