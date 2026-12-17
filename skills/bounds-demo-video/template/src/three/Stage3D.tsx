import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { createContext, useContext, useLayoutEffect, useMemo } from "react";
import { AbsoluteFill } from "remotion";
import * as THREE from "three";
import { HEIGHT, WIDTH } from "../theme";
import { studioEnvironment } from "./studio";

/** The canvas point the frame is centered on, and how far it is zoomed in. */
export type CameraView = { fx: number; fy: number; z: number };

const CameraContext = createContext<CameraView>({ fx: WIDTH / 2, fy: HEIGHT / 2, z: 1 });

/** Zooms every Stage inside so canvas point (fx, fy) sits at the center at zoom z. */
export function Camera({ fx, fy, z, children }: CameraView & { children: React.ReactNode }) {
  return <CameraContext.Provider value={{ fx, fy, z }}>{children}</CameraContext.Provider>;
}

/** The enclosing Camera's view, for DOM overlays that follow the Stages. */
export function useCameraView(): CameraView {
  return useContext(CameraContext);
}

/** Where a Stage puts its device: the center on the canvas, in px, and canvas px per model unit. */
export type Placement = { x: number; y: number; scale: number };

/**
 * Where a point on a Stage's device lands on the canvas before any Camera zoom. The point is in model
 * units from the device's center, with y down and z toward the viewer, so a screen standing proud of
 * the center comes out slightly larger, as the Stage's perspective draws it.
 */
export function stagePoint(stage: Placement, point: { x: number; y: number; z: number }): { x: number; y: number } {
  const k = perspectiveAt(stage, point.z);
  return { x: stage.x + point.x * stage.scale * k, y: stage.y + point.y * stage.scale * k };
}

/** How much the Stage's perspective enlarges the plane `z` model units in front of the device's center. */
export function perspectiveAt(stage: Placement, z: number): number {
  return DISTANCE / (DISTANCE - z * stage.scale);
}

/** Where a canvas point lands in the frame under a Camera view. */
export function viewPoint(view: CameraView, point: { x: number; y: number }): { x: number; y: number } {
  return { x: (point.x - view.fx) * view.z + WIDTH / 2, y: (point.y - view.fy) * view.z + HEIGHT / 2 };
}

type StageProps = {
  /** Where the device's center lands on the canvas, in px. */
  x: number;
  y: number;
  /** Canvas px per device point. */
  scale: number;
  /** Degrees, with CSS's senses: rotateX tips the top away, rotateY turns the right edge away, rotateZ turns clockwise. */
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  opacity?: number;
  /** Strength of the soft drop shadow under the device. */
  shadow?: number;
  /** A device built in points, centered on the origin with its front facing +z. */
  children: React.ReactNode;
};

/**
 * One device in its own 3D view. The camera looks straight at the device from DISTANCE px away, as
 * a CSS perspective of the same length centered on the device would, so devices side by side are
 * each seen head-on.
 */
export function Stage({ x, y, scale, rotateX = 0, rotateY = 0, rotateZ = 0, opacity = 1, shadow = 1, children }: StageProps) {
  const view = useContext(CameraContext);
  if (opacity <= 0) {
    return null;
  }
  return (
    <AbsoluteFill style={{ opacity, filter: shadowFilter(scale * view.z, shadow) }}>
      <ThreeCanvas
        width={WIDTH}
        height={HEIGHT}
        flat={true}
        dpr={RESOLUTION}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        camera={{ position: [0, 0, DISTANCE], near: NEAR, far: FAR, fov: FOV }}
      >
        <StageCamera x={x} y={y} view={view} />
        <StudioLighting>
          <group rotation={new THREE.Euler(radians(-rotateX), radians(rotateY), radians(-rotateZ), "ZXY")} scale={scale}>
            {children}
          </group>
        </StudioLighting>
      </ThreeCanvas>
    </AbsoluteFill>
  );
}

/**
 * Renders at twice the canvas resolution so a 2x screen recording is sampled near its full detail,
 * then the browser filters it down.
 */
const RESOLUTION = 2;

/** Camera distance in canvas px, matching the old CSS perspective. */
const DISTANCE = 2600;
const NEAR = 500;
const FAR = 6000;

/**
 * The camera renders a window into a view three canvases wide and tall, which leaves room to slide
 * the device anywhere on the canvas without turning the camera.
 */
const FULL_W = WIDTH * 3;
const FULL_H = HEIGHT * 3;
const FOV = (2 * Math.atan(FULL_H / 2 / DISTANCE) * 180) / Math.PI;

function StageCamera({ x, y, view }: { x: number; y: number; view: CameraView }) {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) {
      throw new Error("Stage needs a perspective camera");
    }
    camera.fov = FOV;
    camera.aspect = WIDTH / HEIGHT;
    camera.position.set(0, 0, DISTANCE);
    camera.lookAt(0, 0, 0);
    // The device's center sits at the middle of the full view, so shift the window to put it at
    // (x, y), then shrink the window to zoom around the camera's focus.
    camera.setViewOffset(
      FULL_W,
      FULL_H,
      FULL_W / 2 + view.fx - WIDTH / 2 / view.z - x,
      FULL_H / 2 + view.fy - HEIGHT / 2 / view.z - y,
      WIDTH / view.z,
      HEIGHT / view.z,
    );
    camera.updateProjectionMatrix();
  });
  return null;
}

/**
 * The studio reflections inside a Stage, for a material that needs its own `envMapIntensity`: three
 * applies the scene's environment at the scene's intensity and ignores the material's, so only a
 * material given this as its `envMap` can be brighter or dimmer than the rest.
 */
export function useStudioEnvironment(): THREE.Texture {
  const texture = useContext(StudioContext);
  if (!texture) {
    throw new Error("useStudioEnvironment needs a Stage");
  }
  return texture;
}

const StudioContext = createContext<THREE.Texture | undefined>(undefined);

/** The studio for reflections, plus a key light from the upper left. */
function StudioLighting({ children }: { children: React.ReactNode }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const target = useMemo(() => studioEnvironment(gl), [gl]);
  useLayoutEffect(() => {
    scene.environment = target.texture;
    scene.environmentIntensity = ENVIRONMENT_INTENSITY;
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [scene, target]);
  return (
    <StudioContext.Provider value={target.texture}>
      <directionalLight position={[-900, 1500, 2400]} intensity={KEY_LIGHT} />
      {children}
    </StudioContext.Provider>
  );
}

const ENVIRONMENT_INTENSITY = 1;
const KEY_LIGHT = 1.2;

function shadowFilter(scale: number, strength: number): string {
  if (strength <= 0) {
    return "none";
  }
  return [
    `drop-shadow(0 ${34 * scale}px ${40 * scale}px rgba(0,0,0,${0.15 * strength}))`,
    `drop-shadow(0 ${10 * scale}px ${12 * scale}px rgba(0,0,0,${0.09 * strength}))`,
  ].join(" ");
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
