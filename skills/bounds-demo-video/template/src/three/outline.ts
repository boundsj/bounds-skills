/**
 * Device outlines in points, x right and y up, centered on the origin. Kept free of three.js so the
 * curves can be checked against measured masks from plain Node.
 */
export type Point = { x: number; y: number };

/**
 * One rounded corner: a superellipse that starts curving `run` points from the corner along each
 * edge, with `exponent` 2 for a circular arc and higher for Apple's flatter continuous corner.
 * `offset` grows that curve outward by a constant distance, the way a bezel follows a screen, so
 * the corner's final run is `run + offset`.
 */
export type Corner = { run: number; exponent: number; offset: number };

export type Corners = { topLeft: Corner; topRight: Corner; bottomRight: Corner; bottomLeft: Corner };

export const SQUARE: Corner = { run: 0, exponent: 2, offset: 0 };

export function circleCorner(radius: number): Corner {
  return { run: radius, exponent: 2, offset: 0 };
}

export function uniformCorners(corner: Corner): Corners {
  return { topLeft: corner, topRight: corner, bottomRight: corner, bottomLeft: corner };
}

/** The same corners grown outward (positive) or pulled inward (negative) by `distance`. */
export function offsetCorners(corners: Corners, distance: number): Corners {
  return {
    topLeft: offsetCorner(corners.topLeft, distance),
    topRight: offsetCorner(corners.topRight, distance),
    bottomRight: offsetCorner(corners.bottomRight, distance),
    bottomLeft: offsetCorner(corners.bottomLeft, distance),
  };
}

/**
 * A closed counterclockwise outline of a `width` x `height` rectangle with the given corners,
 * starting where the bottom edge meets the bottom-right corner.
 */
export function roundedOutline(width: number, height: number, corners: Corners, segments = 40): Point[] {
  const points: Point[] = [];
  for (const frame of CORNER_FRAMES) {
    const corner = corners[frame.key];
    const origin = { x: (frame.sx * width) / 2, y: (frame.sy * height) / 2 };
    for (const point of cornerPoints(origin, frame.along, frame.across, corner, segments)) {
      const last = points[points.length - 1];
      if (!last || Math.hypot(last.x - point.x, last.y - point.y) > 1e-6) {
        points.push(point);
      }
    }
  }
  return points;
}

/**
 * Each corner's frame: `along` points from the corner back along the edge that arrives at it, and
 * `across` points along the edge that leaves it, in counterclockwise order.
 */
const CORNER_FRAMES: Array<{ key: keyof Corners; sx: number; sy: number; along: Point; across: Point }> = [
  { key: "bottomRight", sx: 1, sy: -1, along: { x: -1, y: 0 }, across: { x: 0, y: 1 } },
  { key: "topRight", sx: 1, sy: 1, along: { x: 0, y: -1 }, across: { x: -1, y: 0 } },
  { key: "topLeft", sx: -1, sy: 1, along: { x: 1, y: 0 }, across: { x: 0, y: -1 } },
  { key: "bottomLeft", sx: -1, sy: -1, along: { x: 0, y: 1 }, across: { x: 1, y: 0 } },
];

function offsetCorner(corner: Corner, distance: number): Corner {
  if (corner.run === 0 && corner.offset === 0) {
    return SQUARE;
  }
  return { ...corner, offset: corner.offset + distance };
}

/**
 * Samples one corner from the arriving edge to the leaving edge. The base superellipse sits `offset`
 * inside the corner on both edges, then each point moves `offset` outward along its normal, which
 * lands the ends back on the edges.
 */
function cornerPoints(origin: Point, along: Point, across: Point, corner: Corner, segments: number): Point[] {
  const { run, exponent, offset } = corner;
  if (run <= 0) {
    return [origin];
  }
  const power = 2 / exponent;
  const points: Point[] = [];
  for (let index = 0; index <= segments; index++) {
    const t = (index / segments) * (Math.PI / 2);
    const sin = Math.max(Math.sin(t), 1e-12);
    const cos = Math.max(Math.cos(t), 1e-12);
    const p = run * (1 - sin ** power) + offset;
    const q = run * (1 - cos ** power) + offset;
    // The curve's direction of travel, in the corner's own (along, across) axes.
    const dp = -(sin ** (power - 1)) * cos;
    const dq = cos ** (power - 1) * sin;
    const tx = dp * along.x + dq * across.x;
    const ty = dp * along.y + dq * across.y;
    const length = Math.hypot(tx, ty);
    // Outward is to the right of travel on a counterclockwise outline.
    const nx = ty / length;
    const ny = -tx / length;
    points.push({
      x: origin.x + p * along.x + q * across.x + offset * nx,
      y: origin.y + p * along.y + q * across.y + offset * ny,
    });
  }
  return points;
}
