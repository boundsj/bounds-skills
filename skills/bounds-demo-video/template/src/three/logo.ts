import * as THREE from "three";

/**
 * The Apple logo as a plane and an alpha mask drawn from the system font's glyph, with the glyph's
 * ink `height` points tall and centered on (x, y). Dispose both.
 */
export function logoParts(height: number, x: number, y: number): { geometry: THREE.BufferGeometry; texture: THREE.Texture } {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("No 2D canvas to draw the logo");
  }
  const font = `400px ${LOGO_FONT}`;
  context.font = font;
  const metrics = context.measureText(LOGO_GLYPH);
  const glyphW = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
  const glyphH = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  if (glyphW <= 0 || glyphH <= 0) {
    throw new Error("The logo glyph drew nothing");
  }
  const pad = 8;
  canvas.width = Math.ceil(glyphW + 2 * pad);
  canvas.height = Math.ceil(glyphH + 2 * pad);
  // Resizing the canvas resets its drawing state.
  context.font = font;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.fillText(LOGO_GLYPH, pad + metrics.actualBoundingBoxLeft, pad + metrics.actualBoundingBoxAscent);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  const scale = height / glyphH;
  const geometry = new THREE.PlaneGeometry(canvas.width * scale, canvas.height * scale);
  // Center the glyph's ink, not the canvas, which rounds up to whole pixels.
  geometry.translate(x + (canvas.width / 2 - (pad + glyphW / 2)) * scale, y + (pad + glyphH / 2 - canvas.height / 2) * scale, 0);
  return { geometry, texture };
}

/** The Apple logo's private-use code point in Apple's system fonts. */
const LOGO_GLYPH = "\uF8FF";
const LOGO_FONT = `"SF Pro Display", system-ui, -apple-system, "Helvetica Neue", Helvetica, sans-serif`;
