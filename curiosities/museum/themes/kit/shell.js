import { Matrix4, Shape, ShapeGeometry, Vector3 } from 'three';
import { wallShade } from './geometry.js';

/** @typedef {import('gewolbetour').RoomShape} RoomShape */
/** @typedef {import('three').Material} Material */
/** @typedef {import('./room.js').RoomBuilder} RoomBuilder */
/** @typedef {import('./geometry.js').Builder} Builder */
/** @typedef {import('./geometry.js').Point2} Point2 */
/** @typedef {import('./geometry.js').Shade} Shade */
/** @typedef {{height?: number, from?: number, to?: number, inset?: number, metres?: number, shade?: Shade | false}} WallOptions */
/** @typedef {{points: Point2[], normals: [Point2, Point2][], arc: number[], height: number}} Profile */

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const near = V(0, 0, 1);
const far = V(0, 0, -1);
const right = V(1, 0, 0);
const left = V(-1, 0, 0);

/** Include the doorway header even when door.height is greater than minHeight.
 * @param {RoomShape} shape
 */
export function shellHeight(shape, height = 0) {
  return Math.max(shape.minHeight, shape.door.height, height);
}

/** @param {Builder} batch @param {number} a @param {number} b
 * @param {number} low @param {number} high @param {(u: number, y: number) => Vector3} point
 * @param {Vector3} normal @param {number} metres @param {Shade | false} shade
 */
function wallSpan(batch, a, b, low, high, point, normal, metres, shade) {
  if (b <= a || high <= low) return;
  const cols = shade ? Math.ceil((b - a) / 1.5) : 1;
  const rows = shade ? Math.ceil((high - low) / 0.5) : 1;
  for (let col = 0; col < cols; col++) {
    const u0 = a + (b - a) * col / cols;
    const u1 = a + (b - a) * (col + 1) / cols;
    for (let row = 0; row < rows; row++) {
      const y0 = low + (high - low) * row / rows;
      const y1 = low + (high - low) * (row + 1) / rows;
      const corners = [point(u0, y0), point(u1, y0), point(u1, y1), point(u0, y1)];
      batch.quad(corners[0], corners[1], corners[2], corners[3], normal, {
        uvs: [[u0 / metres, y0 / metres], [u1 / metres, y0 / metres], [u1 / metres, y1 / metres], [u0 / metres, y1 / metres]],
        shade: shade ? corners.map(({ x, y, z }) => shade(x, y, z)) : undefined,
      });
    }
  }
}

/** Side walls or horizontal wall bands. One UV repeat covers `metres` metres.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material @param {WallOptions} [options]
 */
export function sideWalls(room, shape, material, options = {}) {
  const height = shellHeight(shape, options.height);
  const { from = 0, to = height, metres = 1, inset = 0, shade = wallShade(height) } = options;
  const half = shape.width / 2 - inset;
  const batch = room.batch.of(material);
  wallSpan(batch, inset, shape.length - inset, from, to, (z, y) => V(-half, y, z), right, metres, shade);
  wallSpan(batch, inset, shape.length - inset, from, to, (z, y) => V(half, y, z), left, metres, shade);
}

/** Close the ends with the engine's door openings. Also accepts horizontal bands.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material @param {WallOptions} [options]
 */
export function endWalls(room, shape, material, options = {}) {
  const height = shellHeight(shape, options.height);
  const { from = 0, to = height, metres = 1, inset = 0, shade = wallShade(height) } = options;
  const half = shape.width / 2 - inset;
  const door = shape.door.width / 2;
  const batch = room.batch.of(material);
  for (const entrance of [true, false]) {
    const z = entrance ? inset : shape.length - inset;
    const point = (x, y) => V(x, y, z);
    const normal = entrance ? near : far;
    const span = (a, b, low) => wallSpan(batch, a, b, low, to, point, normal, metres, shade);
    if (entrance || shape.exit) {
      span(-half, -door, from);
      span(door, half, from);
      span(-door, door, Math.max(from, shape.door.height));
    } else span(-half, half, from);
  }
}

/** @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material @param {WallOptions} [options] */
export function walls(room, shape, material, options) {
  sideWalls(room, shape, material, options);
  endWalls(room, shape, material, options);
}

/** A walkable horizontal quad in room space.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material
 * @param {{metres?: number, y?: number, x0?: number, x1?: number, z0?: number, z1?: number}} [options]
 */
export function floor(room, shape, material, options = {}) {
  const { metres = 1, y = 0, x0 = -shape.width / 2, x1 = shape.width / 2, z0 = 0, z1 = shape.length } = options;
  room.floor(material).quad(V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), up, {
    uvs: [[x0 / metres, z0 / metres], [x1 / metres, z0 / metres], [x1 / metres, z1 / metres], [x0 / metres, z1 / metres]],
  });
}

/** Dress the entrance passage with jambs, soffit and a walkable sill.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} trim @param {Material} [sill]
 * @param {{metres?: number, y?: number}} [options]
 */
export function reveal(room, shape, trim, sill = trim, { metres = 1, y = 0.001 } = {}) {
  if (shape.reveal <= 0) return;
  const { width, height } = shape.door;
  const half = width / 2;
  const z = -shape.reveal;
  const batch = room.batch.of(trim);
  wallSpan(batch, z, 0, 0, height, (u, y) => V(-half, y, u), right, metres, (_x, y) => 0.75 + 0.12 * y / height);
  wallSpan(batch, z, 0, 0, height, (u, y) => V(half, y, u), left, metres, (_x, y) => 0.75 + 0.12 * y / height);
  batch.quad(V(-half, height, z), V(half, height, z), V(half, height, 0), V(-half, height, 0), down, {
    uvs: [[-half / metres, z / metres], [half / metres, z / metres], [half / metres, 0], [-half / metres, 0]],
    shade: [0.74, 0.74, 0.85, 0.85],
  });
  floor(room, shape, sill, { metres, y, x0: -half, x1: half, z0: z, z1: 0 });
}

/** Generate a cross-section in room metres. Custom points run left to right, starting and ending at the shell edge.
 * @param {RoomShape} shape
 * @param {{kind?: 'flat'|'barrel'|'pointed', height?: number, rise?: number, segments?: number, points?: Point2[]}} [options]
 * @returns {Profile}
 */
export function ceilingProfile(shape, { kind = 'flat', height, rise = 2, segments = 24, points } = {}) {
  const base = shellHeight(shape, height);
  const half = shape.width / 2;
  const unit = (x, y) => /** @type {Point2} */ ([x / Math.hypot(x, y), y / Math.hypot(x, y)]);
  /** @type {Profile['normals']} */
  const normals = [];
  if (points) points = points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
  else if (kind === 'flat' || rise <= 0) points = [[-half, base], [half, base]];
  else if (kind === 'barrel') {
    const steps = Math.max(2, Math.round(segments));
    const axis = Array.from({ length: steps + 1 }, (_, i) => Math.PI * i / steps);
    points = axis.map((a) => [-half * Math.cos(a), base + rise * Math.sin(a)]);
    const directions = axis.map((a) => unit(Math.cos(a) / half, -Math.sin(a) / rise));
    for (let i = 0; i < steps; i++) normals.push([directions[i], directions[i + 1]]);
  } else {
    const steps = Math.max(1, Math.round(segments / 2));
    // Build a pointed ogive before scaling its height. Solving the circle at a
    // low rise would put the shoulders above the apex.
    const archRise = Math.max(rise, half * 1.12);
    const verticalScale = rise / archRise;
    const center = (archRise * archRise - half * half) / (2 * half);
    const radius = center + half;
    const apex = Math.atan2(archRise, -center);
    const axis = Array.from({ length: steps + 1 }, (_, i) => Math.PI + (apex - Math.PI) * i / steps);
    const side = axis.map((a) => /** @type {Point2} */ ([center + radius * Math.cos(a), base + radius * Math.sin(a) * verticalScale]));
    side[steps] = [0, base + rise];
    points = side.concat(side.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
    const directions = axis.map((a) => unit(-Math.cos(a), -Math.sin(a) / verticalScale));
    const mirrored = directions.map(([x, y]) => /** @type {Point2} */ ([-x, y])).reverse();
    for (const span of [directions, mirrored]) {
      for (let i = 0; i < steps; i++) normals.push([span[i], span[i + 1]]);
    }
  }
  if (points.length < 2) throw new Error('A ceiling profile needs two distinct points.');
  const arc = [0];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    arc.push(arc[i] + Math.hypot(dx, dy));
    if (!normals[i]) {
      const n = unit(dy, -dx);
      normals.push([n, n]);
    }
  }
  return { points, normals, arc, height: base };
}

/** Fill the tympanum over the end walls, leaving their openings intact.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material @param {Profile} profile
 * @param {{metres?: number, shade?: Shade}} [options]
 */
export function gables(room, shape, material, { points, height }, { metres = 1, shade = () => 0.83 } = {}) {
  if (points.every((p) => Math.abs(p[1] - height) < 1e-6)) return;
  const outline = new Shape();
  outline.moveTo(points[0][0], height);
  for (const [x, y] of points) outline.lineTo(x, y);
  outline.lineTo(points.at(-1)[0], height);
  outline.closePath();
  const geo = new ShapeGeometry(outline);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / metres, uv.getY(i) / metres);
  const batch = room.batch.of(material);
  batch.add(geo, undefined, shade);
  batch.add(geo, new Matrix4().makeScale(1, 1, -1).setPosition(0, 0, shape.length), shade);
}

/** Cover the room with a profile. UVs measure arc length across and distance along the room.
 * @param {RoomBuilder} room @param {RoomShape} shape @param {Material} material @param {Profile} profile
 * @param {{metres?: number, shade?: Shade}} [options]
 */
export function ceiling(room, shape, material, { points, normals, arc }, { metres = 1, shade } = {}) {
  const batch = room.batch.of(material);
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const [a, b] = normals[i];
    const n0 = V(a[0], a[1], 0);
    const n1 = V(b[0], b[1], 0);
    const l = shape.length;
    const u0 = arc[i] / metres;
    const u1 = arc[i + 1] / metres;
    batch.quad(V(x0, y0, 0), V(x1, y1, 0), V(x1, y1, l), V(x0, y0, l), n0.clone().add(n1), {
      normals: [n0, n1, n1, n0],
      uvs: [[u0, 0], [u1, 0], [u1, l / metres], [u0, l / metres]],
      shade: shade && [shade(x0, y0, 0), shade(x1, y1, 0), shade(x1, y1, l), shade(x0, y0, l)],
    });
  }
}

/** Ribs following a ceiling cross-section, with a face and two cheeks per segment.
 * @param {RoomBuilder} room @param {Material} material @param {Profile} profile @param {number[]} positions
 * @param {{width?: number, depth?: number, metres?: number}} [options]
 */
export function ribs(room, material, { points, normals, arc }, positions, { width = 0.26, depth = 0.18, metres = 1 } = {}) {
  const batch = room.batch.of(material);
  const offsets = points.map(([x, y], i) => {
    const a = normals[Math.max(0, i - 1)][i === 0 ? 0 : 1];
    const b = normals[Math.min(i, normals.length - 1)][i === normals.length ? 1 : 0];
    const scale = depth / Math.max(0.65, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * scale, y + (a[1] + b[1]) * scale];
  });
  for (const z of positions) {
    const za = z - width / 2;
    const zb = z + width / 2;
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const [ax, ay] = offsets[i];
      const [bx, by] = offsets[i + 1];
      const u = arc[i] / metres;
      const v = arc[i + 1] / metres;
      const strip = (size) => /** @type {Point2[]} */ ([[u, 0], [v, 0], [v, size / metres], [u, size / metres]]);
      const a = V(ax, ay, za);
      const b = V(bx, by, za);
      const c = V(bx, by, zb);
      const d = V(ax, ay, zb);
      const [n0, n1] = normals[i].map(([x, y]) => V(x, y, 0));
      batch.quad(a, b, c, d, n0.clone().add(n1), { uvs: strip(width), normals: [n0, n1, n1, n0] });
      batch.quad(V(x0, y0, za), V(x1, y1, za), b, a, far, { uvs: strip(depth) });
      batch.quad(V(x0, y0, zb), V(x1, y1, zb), c, d, near, { uvs: strip(depth) });
    }
  }
}
