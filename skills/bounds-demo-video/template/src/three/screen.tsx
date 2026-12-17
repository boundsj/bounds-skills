import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { staticFile, useCurrentFrame, useDelayRender } from "remotion";
import { NoReactInternals } from "remotion/no-react";
import * as THREE from "three";
import { footage, type Shot } from "../footage";
import { FPS, sec } from "../theme";

export type ShotOptions = {
  /** Seconds into the enclosing Sequence when a clip starts playing; it holds its first frame before. */
  startAt?: number;
  /** Seconds into the clip to start from, overriding the footage entry. */
  from?: number;
  rate?: number;
  /** Extra rotation on top of the footage entry's own, in quarter turns clockwise like CSS. */
  rotate?: number;
};

/** One captured shot on a screen, faded to `opacity` over the layers beneath it. */
export type ScreenLayer = { shot: string; startAt: number; from?: number; rate?: number; rotate: number; opacity: number };

/** What a screen shows, bottom layer first. The bottom layer is always fully opaque. */
export type Screen = ScreenLayer[];

/** A screen filled with one captured shot. */
export function shotScreen(shot: string, { startAt = 0, from, rate, rotate = 0 }: ShotOptions = {}): Screen {
  return [{ shot, startAt, from, rate, rotate, opacity: 1 }];
}

/** Shows `a`, cross-fading to `b` as `mix` goes from 0 to 1. */
export function crossScreen(a: Screen, b: Screen, mix: number): Screen {
  if (mix <= 0) {
    return a;
  }
  if (mix >= 1) {
    return b;
  }
  return [...a, ...b.map((layer) => ({ ...layer, opacity: layer.opacity * mix }))];
}

/** The same screen with every layer turned a further `degrees` clockwise, for a device on its side. */
export function turnScreen(screen: Screen, degrees: number): Screen {
  return screen.map((layer) => ({ ...layer, rotate: layer.rotate + degrees }));
}

export type ScreenTexture = { key: string; texture: THREE.Texture; opacity: number };

/**
 * One texture per screen layer, holding the shot's current frame. Clip frames come from Remotion's
 * offthread frame server, the same frames <OffthreadVideo> shows. Each change holds the render until
 * the frame has loaded and the canvas has drawn it.
 */
export function useScreenTextures(screen: Screen): ScreenTexture[] {
  const frame = useCurrentFrame();
  const advance = useThree((state) => state.advance);
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const cache = useRef(new Map<string, CachedTexture>());
  const pending = useRef(new Set<number>());

  const wanted = screen.map((layer) => ({ layer, key: layerKey(layer), url: layerUrl(layer, frame) }));
  for (const { layer, key } of wanted) {
    if (!cache.current.has(key)) {
      cache.current.set(key, { texture: createTexture(layer), requested: undefined, size: undefined });
    }
  }

  useLayoutEffect(() => {
    const keys = new Set(wanted.map(({ key }) => key));
    for (const [key, cached] of cache.current) {
      if (!keys.has(key)) {
        cached.texture.dispose();
        cache.current.delete(key);
      }
    }
    for (const { key, url } of wanted) {
      const cached = cache.current.get(key);
      if (!cached || cached.requested === url) {
        continue;
      }
      cached.requested = url;
      const handle = delayRender(`Loading screen frame ${url}`);
      pending.current.add(handle);
      loadImage(url)
        .then((image) => {
          if (cached.requested === url && cache.current.get(key) === cached) {
            showImage(cached, image);
            advance(performance.now());
          }
          pending.current.delete(handle);
          continueRender(handle);
        })
        .catch((error: unknown) => {
          cancelRender(error instanceof Error ? error : new Error(String(error)));
        });
    }
  });

  useLayoutEffect(() => {
    const textures = cache.current;
    const handles = pending.current;
    return () => {
      for (const cached of textures.values()) {
        cached.texture.dispose();
      }
      textures.clear();
      for (const handle of handles) {
        continueRender(handle);
      }
      handles.clear();
    };
  }, [continueRender]);

  return wanted.map(({ layer, key }) => {
    const cached = cache.current.get(key);
    if (!cached) {
      throw new Error(`No texture for ${key}`);
    }
    return { key, texture: cached.texture, opacity: layer.opacity };
  });
}

type ScreenFaceProps = { geometry: THREE.BufferGeometry; layers: ScreenTexture[] };

/** Draws each layer on the same face, stacked a hair apart so later layers fade in on top. */
export function ScreenFace({ geometry, layers }: ScreenFaceProps) {
  return (
    <>
      {layers.map(({ key, texture, opacity }, index) => (
        <mesh key={`${index}:${key}`} geometry={geometry} position-z={index * LAYER_GAP} renderOrder={index}>
          <meshBasicMaterial
            map={texture}
            toneMapped={false}
            transparent={index > 0}
            opacity={index > 0 ? opacity : 1}
            depthWrite={index === 0}
          />
        </mesh>
      ))}
    </>
  );
}

/** How far each screen layer sits above the one below, in points. */
export const LAYER_GAP = 0.04;

type CachedTexture = {
  texture: THREE.Texture;
  /** The last frame URL asked for; a load that finishes after a newer request is dropped. */
  requested: string | undefined;
  size: { width: number; height: number } | undefined;
};

function createTexture(layer: ScreenLayer): THREE.Texture {
  const texture = new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.center.set(0.5, 0.5);
  // CSS turns clockwise for positive degrees; a texture turns counterclockwise for positive radians.
  texture.rotation = (-layerRotation(layer) * Math.PI) / 180;
  return texture;
}

function showImage(cached: CachedTexture, image: HTMLImageElement) {
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  // GPU storage is sized on first upload, so a frame of a different size needs a fresh allocation.
  if (cached.size && (cached.size.width !== size.width || cached.size.height !== size.height)) {
    cached.texture.dispose();
  }
  cached.size = size;
  cached.texture.image = image;
  cached.texture.needsUpdate = true;
}

function layerKey(layer: ScreenLayer): string {
  return [layer.shot, layer.from ?? "", layer.startAt, layer.rate ?? "", layer.rotate].join("|");
}

function layerUrl(layer: ScreenLayer, frame: number): string {
  const entry = shotEntry(layer.shot);
  const src = staticFile(entry.src);
  if (entry.kind === "image") {
    return src;
  }
  const startSec = layer.from ?? entry.from ?? 0;
  const rate = layer.rate ?? entry.rate ?? 1;
  // Hold the first frame before the clip starts and the last frame after it ends, like ShotMedia.
  const lastFrame = Math.max(0, Math.floor(((entry.duration - startSec) / rate) * FPS) - 2);
  const clipFrame = Math.min(lastFrame, Math.max(0, frame - sec(layer.startAt)));
  const currentTime = (Math.round(startSec * FPS) + clipFrame * rate) / FPS;
  return NoReactInternals.getOffthreadVideoSource({ src, currentTime, transparent: false, toneMapped: true });
}

/** The layer's total turn in degrees. Only quarter turns keep the shot filling its screen. */
function layerRotation(layer: ScreenLayer): number {
  const degrees = (shotEntry(layer.shot).rotate ?? 0) + layer.rotate;
  if (degrees % 90 !== 0) {
    throw new Error(`${layer.shot} is turned ${degrees} degrees; screens only turn in quarter turns`);
  }
  return degrees;
}

function shotEntry(shot: string): Shot {
  const entry = footage[shot];
  if (!entry) {
    throw new Error(`No footage for ${shot}`);
  }
  return entry;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error(`Could not load ${url}`));
    };
    image.src = url;
  });
}
