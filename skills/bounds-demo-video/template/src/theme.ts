import { Easing, interpolate } from "remotion";

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';

export const ink = "#111111";
export const paper = "#FFFFFF";

export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

export function sec(seconds: number): number {
  return Math.round(seconds * FPS);
}

/** Interpolates over seconds with clamping and an ease, the common case for every move. */
export function tween(
  frame: number,
  startSec: number,
  endSec: number,
  from: number,
  to: number,
  easing = easeInOut,
): number {
  return interpolate(frame, [sec(startSec), sec(endSec)], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
}

/** Gentle hover: a slow sine bob, in px. */
export function hover(frame: number, amplitude: number, periodSec: number, phase = 0): number {
  return Math.sin((frame / FPS / periodSec) * Math.PI * 2 + phase) * amplitude;
}

/** Piecewise interpolation through [seconds, value] keys with the ease applied per segment. */
export function track(frame: number, keys: Array<[number, number]>, easing = easeInOut): number {
  return interpolate(
    frame,
    keys.map(([seconds]) => seconds * FPS),
    keys.map(([, value]) => value),
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing },
  );
}
