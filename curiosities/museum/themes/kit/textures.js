import { CanvasTexture, Color, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { smooth } from './geometry.js';

/** @typedef {(g: CanvasRenderingContext2D, width: number, height: number) => void} Paint */
/** @typedef {import('three').ColorRepresentation} ColorValue */
/** @typedef {{color?: ColorValue, seed?: number, heightMap?: boolean}} SurfaceOptions */

const fract = (x) => x - Math.floor(x);
const wrap = (i, n) => ((i % n) + n) % n;
const mix = (a, b, t) => a + (b - a) * t;
const tau = 2 * Math.PI;

function canvas(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

/** @param {number} width @param {number} height @param {Paint} paint
 * @param {{repeat?: boolean | [number, number], anisotropy?: number, colorSpace?: import('three').ColorSpace}} [options]
 */
export function canvasTexture(width, height, paint, { repeat = false, anisotropy = 8, colorSpace = SRGBColorSpace } = {}) {
  const image = canvas(width, height);
  paint(image.getContext('2d'), width, height);
  const texture = new CanvasTexture(image);
  texture.colorSpace = colorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  if (Array.isArray(repeat)) texture.repeat.set(repeat[0], repeat[1]);
  return texture;
}

/** A stable unsigned hash for room ids and texture seeds.
 * @param {string | number} value
 */
export function seedOf(value) {
  if (typeof value === 'number') return value >>> 0;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

/** @param {string | number} seed */
export function rng(seed) {
  let state = seedOf(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Return a tileable value-noise sampler in normalized UVs. Periods are integer lattice sizes.
 * @param {string | number} seed
 */
export function valueNoise(seed, periodX = 8, periodY = periodX) {
  const random = rng(seed);
  const grid = Float32Array.from({ length: periodX * periodY }, random);
  const at = (x, y) => grid[wrap(y, periodY) * periodX + wrap(x, periodX)];
  return (u, v) => {
    const x = fract(u) * periodX;
    const y = fract(v) * periodY;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const sx = smooth(x - ix);
    const sy = smooth(y - iy);
    return mix(mix(at(ix, iy), at(ix + 1, iy), sx), mix(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
  };
}

/** Tileable fractal Brownian motion. Returns an approximately 0–1 sampler.
 * @param {string | number} seed
 * @param {{x?: number, y?: number, octaves?: number, persistence?: number}} [options]
 */
export function fbm(seed, { x = 4, y = x, octaves = 4, persistence = 0.5 } = {}) {
  let sum = 0;
  const layers = Array.from({ length: octaves }, (_, i) => {
    const weight = persistence ** i;
    sum += weight;
    return { sample: valueNoise(seedOf(seed) + i * 2539, x * 2 ** i, y * 2 ** i), weight };
  });
  return (u, v) => {
    let sumNoise = 0;
    for (const { sample, weight } of layers) sumNoise += weight * sample(u, v);
    return sumNoise / sum;
  };
}

/** Tileable pale and dark flecks.
 * @param {CanvasRenderingContext2D} g @param {() => number} random
 * @param {{count?: number, opacity?: number, size?: number}} [options]
 */
export function speckle(g, random, { count = 4500, opacity = 0.14, size = 2 } = {}) {
  const { width, height } = g.canvas;
  for (let i = 0; i < count; i++) {
    const x = random() * width;
    const y = random() * height;
    const span = (0.4 + random() * 0.6) * size;
    g.fillStyle = random() > 0.5 ? `rgba(255,255,255,${random() * opacity})` : `rgba(0,0,0,${random() * opacity})`;
    g.fillRect(x, y, span, span);
    if (x + span > width) g.fillRect(x - width, y, span, span);
    if (y + span > height) g.fillRect(x, y - height, span, span);
    if (x + span > width && y + span > height) g.fillRect(x - width, y - height, span, span);
  }
}

/** Tileable short, curved fibres. Sizes are in canvas pixels.
 * @param {CanvasRenderingContext2D} g @param {() => number} random
 * @param {{count?: number, length?: number, opacity?: number, width?: number, angle?: number, spread?: number}} [options]
 */
export function fibres(g, random, { count = 4000, length = 4, opacity = 0.20, width = 0.8, angle = 0, spread = Math.PI } = {}) {
  const image = g.canvas;
  g.save();
  g.lineWidth = width;
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = random() * image.width;
    const y = random() * image.height;
    const theta = angle + (random() - 0.5) * 2 * spread;
    const dx = Math.cos(theta) * length * (0.35 + random() * 0.65);
    const dy = Math.sin(theta) * length;
    const bend = (random() - 0.5) * 0.8;
    g.strokeStyle = random() > 0.5 ? `rgba(255,255,255,${random() * opacity})` : `rgba(11,5,1,${random() * opacity})`;
    const margin = length + width;
    const xx = x < margin ? [x, x + image.width] : x > image.width - margin ? [x, x - image.width] : [x];
    const yy = y < margin ? [y, y + image.height] : y > image.height - margin ? [y, y - image.height] : [y];
    for (const px of xx) for (const py of yy) {
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + dx * 0.55 - dy * bend, py + dy * 0.55 + dx * bend, px + dx, py + dy);
      g.stroke();
    }
  }
  g.restore();
}

/** @param {CanvasRenderingContext2D} g @param {ColorValue} color @param {boolean} heightMap
 * @param {(u: number, v: number) => number} sample
 */
function raster(g, color, heightMap, sample) {
  const { width, height } = g.canvas;
  const image = g.createImageData(width, height);
  const rgb = new Color(heightMap ? 0x999999 : color).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const { data } = image;
  let i = 0;
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const gain = sample((x + 0.5) / width, v) * 255;
      data[i++] = rgb.r * gain;
      data[i++] = rgb.g * gain;
      data[i++] = rgb.b * gain;
      data[i++] = 255;
    }
  }
  g.putImageData(image, 0, 0);
}

/** Felt or alternating warp and weft. `threads` is the repeat's thread count across.
 * @param {CanvasRenderingContext2D} g @param {SurfaceOptions & {felt?: boolean, threads?: number, variation?: number, weave?: number, nap?: 'fine'}} [options]
 */
export function paintCloth(g, { color = 0xb39a7f, seed = 14, heightMap = false, felt = true, threads = 96, variation = felt ? 0.44 : 0.18, weave = 0.31, nap } = {}) {
  const fine = felt && nap === 'fine';
  const detail = fbm(seed, { x: 12, octaves: 4, persistence: 0.8 });
  const threadCount = Math.max(2, Math.round(threads / 2) * 2);
  const grain = fine ? valueNoise(seed + 1, threadCount, Math.round(threadCount * 0.8)) : valueNoise(seed + 1, 139, 111);
  raster(g, color, heightMap, (u, v) => {
    if (felt) return 1 + (detail(u, v) - 0.49) * variation + (grain(u, v) - 0.5) * (fine && !heightMap ? 0.09 : 0.14);
    const x = u * threadCount;
    const y = v * threadCount;
    const warp = Math.sin(Math.PI * fract(x));
    const weft = Math.sin(Math.PI * fract(y));
    const thread = ((Math.floor(x) + Math.floor(y)) & 1) ? warp : weft;
    return 1 + weave * (thread - 0.74) + variation * (detail(u, v) - 0.5);
  });
  const size = g.canvas.width;
  const length = size * (fine ? 0.005 : felt ? 0.013 : 0.008);
  const opacity = heightMap ? 0.28 : fine ? 0.15 : 0.25;
  fibres(g, rng(seed + 5), { count: size * (felt ? 25 : 8), length, opacity });
}

/** Staggered ashlar courses with inset mortar and coarse stone grain.
 * @param {CanvasRenderingContext2D} g @param {SurfaceOptions & {columns?: number, rows?: number, mortar?: number}} [options]
 */
export function paintAshlar(g, { color = 0x9d9281, seed = 42, heightMap = false, columns = 3, rows = 6, mortar = 0.045 } = {}) {
  const r = rng(seed);
  const blocks = Float32Array.from({ length: columns * rows }, () => 0.86 + r() * 0.29);
  const grain = fbm(seed + 1, { x: 18, octaves: 3, persistence: 0.72 });
  raster(g, color, heightMap, (u, v) => {
    const y = v * rows;
    const row = Math.floor(y);
    const x = u * columns + (row & 1) * 0.5;
    const edge = Math.min(fract(x) * 2, (1 - fract(x)) * 2, fract(y), 1 - fract(y));
    const center = blocks[row * columns + wrap(Math.floor(x), columns)] + (grain(u, v) - 0.5) * 0.27;
    return mix(heightMap ? 0.29 : 0.61, center, smooth(edge / mortar));
  });
  speckle(g, rng(seed + 2), { count: g.canvas.width * 12, opacity: 0.19 });
}

/** Plaster mottle with fine sand. `variation` controls the breadth of the tonal shifts.
 * @param {CanvasRenderingContext2D} g @param {SurfaceOptions & {variation?: number}} [options]
 */
export function paintPlaster(g, { color = 0xcac0a9, seed = 51, heightMap = false, variation = 0.24 } = {}) {
  const mottle = fbm(seed, { x: 5, octaves: 5, persistence: 0.57 });
  raster(g, color, heightMap, (u, v) => 1 + (mottle(u, v) - 0.5) * variation);
  speckle(g, rng(seed + 1), { count: g.canvas.width * 14, opacity: heightMap ? 0.18 : 0.1 });
}

/** Boards run along V with staggered end joints and layered longitudinal grain.
 * @param {CanvasRenderingContext2D} g
 * @param {SurfaceOptions & {boards?: number, courses?: number, grain?: number, seam?: number, boardVariation?: number, fineGrain?: boolean}} [options]
 */
export function paintPlanks(g, {
  color = 0xa77a4f, seed = 97, heightMap = false, boards = 10, courses = 2, grain = 0.26, seam = 0.016,
  boardVariation = 0.28, fineGrain = false,
} = {}) {
  const r = rng(seed);
  const shifts = Float32Array.from({ length: boards }, r);
  const tones = Float32Array.from({ length: boards * courses }, () => 1 - boardVariation / 2 + r() * boardVariation);
  const wiggle = fineGrain ? valueNoise(seed + 1, 30, 4) : valueNoise(seed + 1, 35, 5);
  const texture = fineGrain ? valueNoise(seed + 2, 293, 18) : valueNoise(seed + 2, 127, 16);
  const frequency = fineGrain ? 191 : 111;
  raster(g, color, heightMap, (u, v) => {
    const x = u * boards;
    const board = Math.floor(x);
    const y = (v + shifts[board]) * courses;
    const tone = tones[board * courses + wrap(Math.floor(y), courses)];
    const bx = Math.min(fract(x), 1 - fract(x));
    const by = Math.min(fract(y), 1 - fract(y));
    const edge = Math.min(bx / seam, by / (seam * 0.28));
    const wave = Math.sin(tau * (u * frequency + wiggle(u, v) * 1.6));
    const grooves = texture(u, v) - 0.5;
    const filled = (heightMap ? 1 : tone) + grain * (wave * 0.17 + grooves * 0.95);
    return mix(heightMap ? 0.42 : 0.54, filled, smooth(edge));
  });
  fibres(g, rng(seed + 3), {
    count: g.canvas.width * 9, length: g.canvas.height * (fineGrain ? 0.085 : 0.055),
    opacity: fineGrain ? 0.075 : 0.1, angle: Math.PI / 2, spread: fineGrain ? 0.009 : 0.025,
  });
}

/** Build a linear tangent-space normal map from a height canvas. Keep UV repeat
 * and anisotropy the same as the colour texture.
 * @param {HTMLCanvasElement} source
 * @param {{strength?: number, repeat?: boolean | [number, number], anisotropy?: number}} [options]
 */
export function normalFromHeight(source, { strength = 4, repeat = true, anisotropy = 8 } = {}) {
  const { width, height } = source;
  const { data } = source.getContext('2d').getImageData(0, 0, width, height);
  const coord = (i, n) => repeat ? wrap(i, n) : Math.min(n - 1, Math.max(0, i));
  const h = (x, y) => data[(coord(y, height) * width + coord(x, width)) * 4] / 255;
  return canvasTexture(width, height, (g) => {
    const image = g.createImageData(width, height);
    let i = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const z = 1 / Math.hypot(dx, dy, 1);
      image.data[i++] = (dx * z * 0.5 + 0.5) * 255;
      image.data[i++] = (dy * z * 0.5 + 0.5) * 255;
      image.data[i++] = (z * 0.5 + 0.5) * 255;
      image.data[i++] = 255;
    }
    g.putImageData(image, 0, 0);
  }, { colorSpace: NoColorSpace, repeat, anisotropy });
}

/** Paint a repeating colour map and, optionally, its matching normal map. Cache the result.
 * @template {SurfaceOptions} T
 * @param {(g: CanvasRenderingContext2D, options: T) => void} painter
 * @param {{size?: number, lowPower?: boolean, normal?: number, paint?: T}} [options]
 */
export function surfaceTextures(painter, { size = 768, lowPower = false, normal = 0, paint } = {}) {
  size = Math.min(size, lowPower ? 512 : 1024);
  const anisotropy = lowPower ? 4 : 8;
  const map = canvasTexture(size, size, (g) => painter(g, paint), { repeat: true, anisotropy });
  if (!normal) return { map };
  const heightMap = canvas(size, size);
  painter(heightMap.getContext('2d'), { ...paint, heightMap: true });
  return { map, normalMap: normalFromHeight(heightMap, { strength: normal, anisotropy }) };
}
