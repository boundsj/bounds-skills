import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Corners, offsetCorners, type Point, roundedOutline } from "./outline";

/** Rounded edges for an extruded slab: how far they reach in from the outline and down from each face. */
export type Bevel = { size: number; thickness: number; segments?: number };

/**
 * Extrudes an outline into a slab from z = 0 to z = `depth`. The edge rounding curves inward, so the
 * side wall sits exactly on the outline and each face is inset by `bevel.size`.
 */
export function slabGeometry(points: Point[], depth: number, bevel: Bevel): THREE.BufferGeometry {
  if (2 * bevel.thickness >= depth) {
    throw new Error(`A slab ${depth} deep can't round ${bevel.thickness} off each face`);
  }
  const extruded = new THREE.ExtrudeGeometry(shapeOf(points), {
    depth: depth - 2 * bevel.thickness,
    bevelEnabled: true,
    bevelThickness: bevel.thickness,
    bevelSize: bevel.size,
    bevelOffset: -bevel.size,
    bevelSegments: bevel.segments ?? 10,
    steps: 1,
  });
  extruded.translate(0, 0, bevel.thickness);
  // Extrusion leaves each face, bevel ring and wall with its own vertices. Welding them lets the
  // normals average across the seams, so rounded edges shade smoothly instead of in facets.
  extruded.deleteAttribute("normal");
  extruded.deleteAttribute("uv");
  const welded = mergeVertices(extruded);
  extruded.dispose();
  welded.clearGroups();
  welded.computeVertexNormals();
  return welded;
}

/** One ring of a profiled solid: the base outline grown by `offset` (negative pulls inward) at height `z`. */
export type ProfileStep = { offset: number; z: number };

/**
 * A solid swept around a rounded rectangle, for edges one bevel can't make, like a camera plateau's
 * fillet and shoulder or a body rounded differently front and back. Each step is a ring of the
 * outline grown by its offset at its height; rings join in order, so `profile` runs from the bottom
 * up, and the first and last rings get flat caps.
 */
export function profiledGeometry(width: number, height: number, corners: Corners, profile: ProfileStep[]): THREE.BufferGeometry {
  if (profile.length < 2) {
    throw new Error(`A profile needs at least two steps, not ${profile.length}`);
  }
  const rings = profile.map(({ offset }) => roundedOutline(width + 2 * offset, height + 2 * offset, offsetCorners(corners, offset)));
  const count = rings[0].length;
  if (rings.some((ring) => ring.length !== count) || profile.some((step, index) => index > 0 && step.z < profile[index - 1].z)) {
    throw new Error("A profile needs rising steps whose rings have the same number of points");
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [index, { z }] of profile.entries()) {
    for (const point of rings[index]) {
      positions.push(point.x, point.y, z);
    }
  }
  for (let ring = 0; ring < profile.length - 1; ring++) {
    for (let index = 0; index < count; index++) {
      const a = ring * count + index;
      const b = ring * count + ((index + 1) % count);
      // Counterclockwise rings, lower first: these wind outward.
      indices.push(a, b, b + count, a, b + count, a + count);
    }
  }
  // The caps get their own vertices, so they shade flat instead of blending into the sides.
  const triangles = THREE.ShapeUtils.triangulateShape(
    rings[0].map((point) => new THREE.Vector2(point.x, point.y)),
    [],
  );
  for (const [ring, facesUp] of [
    [0, false],
    [profile.length - 1, true],
  ] as const) {
    const start = positions.length / 3;
    for (const point of rings[ring]) {
      positions.push(point.x, point.y, profile[ring].z);
    }
    for (const [a, b, c] of triangles) {
      indices.push(start + a, ...(facesUp ? [start + b, start + c] : [start + c, start + b]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Profile steps around one rounded edge, a quarter ellipse from a face inset `size` at height `faceZ`
 * to the wall `thickness` away, toward `direction` (+1 up, -1 down). Steps run from the face to the
 * wall, so reverse them for an edge at the top of a profile.
 */
export function roundedEdgeSteps(size: number, thickness: number, faceZ: number, direction: 1 | -1, segments = 10): ProfileStep[] {
  if (!Number.isInteger(segments) || segments < 1) {
    throw new Error(`A rounded edge needs a whole number of segments, not ${segments}`);
  }
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * (Math.PI / 2);
    return { offset: -size * (1 - Math.sin(angle)), z: faceZ + direction * thickness * (1 - Math.cos(angle)) };
  });
}

/** Merges geometries into one and disposes the pieces. */
export function mergeOwned(pieces: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) {
    piece.dispose();
  }
  if (!merged) {
    throw new Error("Couldn't merge device parts with different attributes");
  }
  return merged;
}

/** The geometries and textures a model builds, held in fields, arrays and nested objects. */
export type OwnedParts = { dispose(): void } | undefined | OwnedParts[] | { [key: string]: OwnedParts };

/** Disposes everything in a model's parts, so a new part is freed as soon as it's added. */
export function disposeParts(parts: OwnedParts): void {
  if (parts === undefined) {
    return;
  }
  if (Array.isArray(parts)) {
    for (const part of parts) {
      disposeParts(part);
    }
    return;
  }
  if (isDisposable(parts)) {
    parts.dispose();
    return;
  }
  for (const part of Object.values(parts)) {
    disposeParts(part);
  }
}

/** A rectangle that `uv` spans from (0, 0) at its bottom-left to (1, 1) at its top-right. */
export type UvRect = { left: number; bottom: number; width: number; height: number };

/** A flat face in the z = 0 plane whose UVs come from where each point falls in `uvRect`. */
export function faceGeometry(points: Point[], uvRect: UvRect): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(shapeOf(points));
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < position.count; index++) {
    uv.setXY(
      index,
      (position.getX(index) - uvRect.left) / uvRect.width,
      (position.getY(index) - uvRect.bottom) / uvRect.height,
    );
  }
  uv.needsUpdate = true;
  return geometry;
}

/** UVs for faces with a plain material, which ignores them. */
export const UNIT_UV: UvRect = { left: 0, bottom: 0, width: 1, height: 1 };

/** The same points shifted by (dx, dy). */
export function translatePoints(points: Point[], dx: number, dy: number): Point[] {
  return points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
}

/** A closed circle outline, counterclockwise. */
export function circlePoints(cx: number, cy: number, radius: number, segments = 48): Point[] {
  return Array.from({ length: segments }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

/** A capsule (fully rounded rectangle) outline, counterclockwise. */
export function capsulePoints(cx: number, cy: number, width: number, height: number, segments = 16): Point[] {
  const radius = Math.min(width, height) / 2;
  const halfW = width / 2 - radius;
  const halfH = height / 2 - radius;
  const centers: Array<[number, number, number]> = [
    [cx + halfW, cy - halfH, -Math.PI / 2],
    [cx + halfW, cy + halfH, 0],
    [cx - halfW, cy + halfH, Math.PI / 2],
    [cx - halfW, cy - halfH, Math.PI],
  ];
  const points: Point[] = [];
  for (const [x, y, start] of centers) {
    for (let index = 0; index <= segments; index++) {
      const angle = start + (index / segments) * (Math.PI / 2);
      points.push({ x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) });
    }
  }
  return points;
}

function isDisposable(part: OwnedParts): part is { dispose(): void } {
  return typeof part === "object" && "dispose" in part && typeof part.dispose === "function";
}

function shapeOf(points: Point[]): THREE.Shape {
  return new THREE.Shape(points.map((point) => new THREE.Vector2(point.x, point.y)));
}
