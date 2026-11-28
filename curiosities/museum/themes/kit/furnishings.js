import { BoxGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import { wallLabelTexture, wallTextTexture } from 'gewolbetour';
import { at } from './geometry.js';
import { edgeFalloff, lit, scallop, softDisc } from './light.js';
import { cached } from './room.js';
import { shellHeight } from './shell.js';
import { canvasTexture } from './textures.js';

/** @typedef {import('gewolbetour').RoomContext} RoomContext */
/** @typedef {import('gewolbetour').Spot} Spot */
/** @typedef {import('three').Material} Material */
/** @typedef {import('three').ColorRepresentation} ColorValue */
/** @typedef {import('./room.js').RoomBuilder} RoomBuilder */
/** @typedef {import('./geometry.js').Builder} Builder */
/** @typedef {import('./geometry.js').Point2} Point2 */
/** @typedef {'flat'|'bevelled'|'deep cove'|'float'} FrameProfile */
/** @typedef {{
 *   profile?: FrameProfile,
 *   barWidth?: number | ((spot: Spot) => number),
 *   frameMaterial?: Material,
 *   mat?: false | { color?: ColorValue, width?: number | ((spot: Spot) => number), material?: Material },
 *   falloff?: number,
 *   washColor?: ColorValue,
 *   washGain?: number,
 *   poolGain?: number,
 *   labelTint?: ColorValue,
 *   wallHeight?: number,
 *   ornament?: (spot: Spot, layout: { place: (x: number, y: number, z: number) => Matrix4, width: number, height: number, depth: number, bar: number, label: Mesh }) => void,
 * }} HangOptions */

const V = (x, y, z) => new Vector3(x, y, z);
const flat = V(0, 0, 1);
const up = V(0, 1, 0);
const quadUV = /** @type {Point2[]} */ ([[0, 0], [1, 0], [1, 1], [0, 1]]);
const labelGeo = () => cached('kit/label-plane', () => new PlaneGeometry(0.32, 0.20));
const unitBox = new BoxGeometry();
const defaultFrame = () => cached('kit/default-frame', () => new MeshStandardMaterial({
  color: 0x704427, roughness: 0.59, vertexColors: true,
}));

/**
 * Four mitred strips. The frame material can use metre UVs or vertex colours.
 * @param {Builder} builder @param {Matrix4} transform
 * @param {number} w @param {number} h @param {number} bar
 * @param {Point2[]} levels
 */
function frameRings(builder, transform, w, h, bar, levels) {
  const normal = flat.clone().transformDirection(transform);
  const corner = (i, spread, z) => V(
    (i === 0 || i === 3 ? -1 : 1) * (w / 2 + spread),
    (i < 2 ? -1 : 1) * (h / 2 + spread), z,
  ).applyMatrix4(transform);
  for (let ring = 0; ring < levels.length - 1; ring++) {
    const [a, z0] = levels[ring];
    const [b, z1] = levels[ring + 1];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      // The two closing walls of the profile face the opening and the room respectively.
      const v = i === 0 || i === 2 ? V(0, i === 0 ? -1 : 1, 0) : V(i === 1 ? 1 : -1, 0, 0);
      const hint = a === b ? v.multiplyScalar(ring === 0 ? -1 : 1).transformDirection(transform) : normal;
      const span = (i % 2 ? h : w) + (a + b) * bar;
      const section = Math.hypot((b - a) * bar, z1 - z0);
      builder.quad(corner(i, a * bar, z0), corner(next, a * bar, z0), corner(next, b * bar, z1), corner(i, b * bar, z1), hint, {
        uvs: [[0, 0], [span, 0], [span, section], [0, section]],
        shade: [0.86 + a * 0.12, 0.86 + a * 0.12, 0.86 + b * 0.12, 0.86 + b * 0.12],
      });
    }
  }
}

/** @param {FrameProfile} profile @param {number} bar @returns {{picture: number, levels: Point2[]}} */
function frameSection(profile, bar) {
  if (profile === 'flat') return { picture: 0.03, levels: [[0, 0.012], [0, 0.048], [1, 0.048], [1, 0.008]] };
  if (profile === 'float') return { picture: 0.062, levels: [[0, 0.009], [0, 0.073], [1, 0.073], [1, 0.006]] };
  if (profile === 'deep cove') return { picture: 0.058, levels: [
    [0, 0.044], [0, 0.070], [0.13, 0.076], [0.4, 0.075 + bar * 0.13], [0.74, 0.078 + bar * 0.48],
    [0.9, 0.087 + bar * 0.51], [1, 0.073 + bar * 0.51], [1, 0.006],
  ] };
  return { picture: 0.04, levels: [[0, 0.026], [0, 0.052], [0.23, 0.049 + bar * 0.32], [0.83, 0.049 + bar * 0.32], [1, 0.051], [1, 0.006]] };
}

/** @param {Builder} builder @param {Matrix4} matrix @param {number} w @param {number} h */
function panel(builder, matrix, w, h) {
  const p = (x, y) => V(x * w, y * h, 0).applyMatrix4(matrix);
  builder.quad(p(-0.5, -0.5), p(0.5, -0.5), p(0.5, 0.5), p(-0.5, 0.5), flat.clone().transformDirection(matrix), { uvs: quadUV });
}

/** Frame and label every work, optionally adding a mat, edge falloff and painted light.
 * The picture remains in the museum's scene tree.
 * @param {RoomBuilder} room @param {RoomContext} ctx @param {HangOptions} [options]
 */
export function hangWorks(room, ctx, {
  profile = 'bevelled', barWidth, frameMaterial = defaultFrame(), mat = false, falloff = 0.1,
  washColor = 0xfff4e1, washGain = 0.23, poolGain = washGain * 0.42, labelTint = 0xf7f3ec,
  wallHeight, ornament,
} = {}) {
  const frame = room.batch.of(frameMaterial);
  const matMaterial = mat && (mat.material ?? new MeshStandardMaterial({ color: mat.color ?? 0xeee5d5, roughness: 0.97 }));
  const matBatch = matMaterial && room.batch.of(matMaterial);
  const wash = washGain > 0 && room.passThrough(lit(washColor, washGain, scallop()));
  const pool = poolGain > 0 && room.passThrough(lit(washColor, poolGain, softDisc()));
  const edge = falloff > 0 && room.passThrough(new MeshBasicMaterial({
    map: edgeFalloff(), transparent: true, depthWrite: false, opacity: falloff,
  }));
  const height = shellHeight(ctx.shape, wallHeight);
  for (const spot of ctx.spots) {
    const { width: w, height: h, position, normal, rotationY } = spot;
    const base = at(position.x, position.y, position.z, rotationY);
    const place = (x, y, z) => base.clone().multiply(new Matrix4().makeTranslation(x, y, z));
    const long = Math.max(w, h);
    const bar = Math.max(0, (typeof barWidth === 'function' ? barWidth(spot) : barWidth) ?? Math.min(0.1, Math.max(0.043, long * 0.041)));
    const margin = mat ? Math.max(0, (typeof mat.width === 'function' ? mat.width(spot) : mat.width) ?? Math.min(0.09, long * 0.055)) : 0;
    const gap = bar && profile === 'float' ? 0.017 : 0;
    const ow = w + 2 * (margin + gap);
    const oh = h + 2 * (margin + gap);
    const section = frameSection(profile, bar);
    const depth = bar ? section.picture : 0.03;
    if (bar) frameRings(frame, base, ow, oh, bar, section.levels);
    if (margin && matBatch) panel(matBatch, place(0, 0, depth - 0.004), w + margin * 2, h + margin * 2);

    spot.picture.position.copy(position).addScaledVector(normal, depth);
    if (edge) panel(edge, place(0, 0, depth + 0.002), w, h);
    if (wash) {
      const top = Math.min(height - 0.14, position.y + h / 2 + 1.3);
      const bottom = Math.max(0.12, position.y - h / 2 - 1.2);
      if (top > bottom) panel(wash, place(0, (top + bottom) / 2 - position.y, 0.006), ow + 2.6, top - bottom);
    }
    if (pool) {
      const matrix = place(0, 0.009 - position.y, 1.6).multiply(new Matrix4().makeRotationX(-Math.PI / 2));
      panel(pool, matrix, ow + 2.7, 3.6);
    }

    const label = new Mesh(labelGeo(), new MeshBasicMaterial({
      map: wallLabelTexture(spot.work), color: labelTint,
    }));
    label.applyMatrix4(place(ow / 2 + bar + 0.28, 1.3 - position.y, 0.013));
    room.add(label);
    ornament?.(spot, { place, width: ow + bar * 2, height: oh + bar * 2, depth, bar, label });
  }
}

/** A seat with two slab legs in the 0.50 × 1.90 m bench footprint.
 * @param {RoomBuilder} room @param {RoomContext} ctx @param {Material} material
 * @param {{width?: number, length?: number, height?: number, thickness?: number, shadow?: boolean}} [options]
 */
export function slabBenches(room, ctx, material, {
  width = 0.48, length = 1.87, height = 0.47, thickness = 0.1, shadow = true,
} = {}) {
  width = Math.min(0.5, width);
  length = Math.min(1.9, length);
  const batch = room.batch.of(material);
  const shade = shadow && room.passThrough(cached('kit/bench-shadow', () => new MeshBasicMaterial({
    color: 0x211608, map: softDisc(), opacity: 0.36, transparent: true, depthWrite: false,
  })));
  const box = (w, h, d, x, y, z) => batch.add(unitBox, at(x, y, z).scale(V(w, h, d)));
  for (const { x, z } of ctx.benches) {
    box(width, thickness, length, x, height - thickness / 2, z);
    for (const offset of [-0.33, 0.33]) {
      box(width * 0.76, height - thickness, 0.105, x, (height - thickness) / 2, z + length * offset);
    }
    if (shade) {
      const w = width / 2 + 0.39;
      const d = length / 2 + 0.24;
      shade.quad(V(x - w, 0.013, z - d), V(x + w, 0.013, z - d), V(x + w, 0.013, z + d), V(x - w, 0.013, z + d), up, { uvs: quadUV });
    }
  }
}

/** Hang engine-rendered wall text in the intro bay.
 * @param {RoomBuilder} room @param {RoomContext} ctx
 * @param {{ color?: number, width?: number, y?: number, side?: -1|1 }} [options]
 */
export function wallText(room, ctx, { color = 0x523a2b, width = 2.05, y = 2.04, side = -1 } = {}) {
  if (ctx.index !== 0 || !ctx.wing.wallText) return;
  const from = 0.36;
  const to = Math.min(ctx.shape.length, ctx.shape.rhythm[0] ?? 2.8) - 0.27;
  const w = Math.min(width, to - from);
  if (w <= 0) return;
  const original = wallTextTexture(ctx.wing.title, ctx.wing.wallText, color);
  const map = ctx.lowPower ? canvasTexture(512, 410, (g, a, b) => g.drawImage(original.image, 0, 0, a, b)) : original;
  if (map !== original) original.dispose();
  const mesh = new Mesh(new PlaneGeometry(w, w * 0.8), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.position.set(side * (ctx.shape.width / 2 - 0.02), y, (from + to) / 2);
  mesh.rotation.y = -side * Math.PI / 2;
  room.add(mesh, { passThrough: true });
  return mesh;
}
