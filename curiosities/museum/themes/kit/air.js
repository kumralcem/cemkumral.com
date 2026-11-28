import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, NormalBlending,
  Points, ShaderMaterial, Vector3,
} from 'three';
import { rng } from './textures.js';

/** @typedef {'dust'|'snow'|'embers'|'petals'|'fireflies'|'mist'} AirKind */
/** @typedef {[number, number, number]} Point3 */
/** @typedef {{count: number, size: number, fall: number, drift: number, twinkle: number, opacity: number, top: number, additive: boolean, shape: number, color: import('three').ColorRepresentation}} Recipe */

const vertexShader = /* glsl */ `
  uniform float uTime, uScale, uSize, uFall, uDrift, uTwinkle;
  uniform vec2 uY;
  attribute float seed;
  varying float vAlpha, vSeed;
  void main() {
    vec3 p = position;
    float speed = 0.5 + seed;
    p.y = uY.x + mod(p.y - uY.x - uTime * uFall * speed, uY.y - uY.x);
    p.x += sin(uTime * 0.23 * speed + seed * 54.0) * uDrift;
    p.z += cos(uTime * 0.19 * speed + seed * 67.0) * uDrift;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * uScale * (0.5 + seed) / max(0.1, -mv.z), 1.0, 256.0);
    float twinkle = 1.0 - uTwinkle * (0.5 - 0.5 * sin(uTime * (0.8 + seed * 2.2) + seed * 101.0));
    float edge = min(p.y - uY.x, uY.y - p.y);
    vAlpha = twinkle * smoothstep(0.0, min(0.45, (uY.y - uY.x) * 0.27), edge)
      * smoothstep(0.45, 1.65, -mv.z);
    vSeed = seed;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime, uOpacity, uShape;
  varying float vAlpha, vSeed;
  void main() {
    vec2 p = (gl_PointCoord - .5) * 2.0;
    if (uShape > 0.0) {
      float phase = uTime * (0.5 + vSeed) + vSeed * 83.0;
      float c = cos(phase), s = sin(phase);
      p = mat2(c, -s, s, c) * p;
      p.y *= 1.0 + abs(cos(phase * 0.72)) * uShape;
    }
    float a = 1.0 - smoothstep(0.15, 1.0, length(p));
    if (a <= 0.0) discard;
    gl_FragColor = vec4(uColor, a * a * vAlpha * uOpacity);
  }
`;

/** @type {Readonly<Record<AirKind, Readonly<Recipe>>>} */
export const airRecipes = Object.freeze({
  dust: Object.freeze({ count: 22, size: 0.027, fall: 0.012, drift: 0.18, twinkle: 0.55, opacity: 0.52, top: 1, additive: true, shape: 0, color: 0xffedc7 }),
  snow: Object.freeze({ count: 33, size: 0.062, fall: 0.28, drift: 0.51, twinkle: 0.2, opacity: 0.83, top: 1, additive: false, shape: 0, color: 0xf6f8ff }),
  embers: Object.freeze({ count: 6, size: 0.042, fall: -0.22, drift: 0.42, twinkle: 0.86, opacity: 0.68, top: 1, additive: true, shape: 0, color: 0xff9a49 }),
  petals: Object.freeze({ count: 7, size: 0.095, fall: 0.17, drift: 0.46, twinkle: 0.12, opacity: 0.85, top: 1, additive: false, shape: 2.2, color: 0xeabbac }),
  fireflies: Object.freeze({ count: 5, size: 0.08, fall: 0, drift: 0.65, twinkle: 0.97, opacity: 0.92, top: 0.72, additive: true, shape: 0, color: 0xffe79a }),
  mist: Object.freeze({ count: 3.5, size: 5, fall: 0, drift: 0.9, twinkle: 0.21, opacity: 0.092, top: 0.46, additive: false, shape: 0, color: 0xe0e5df }),
});

/** Add one deterministic particle cloud. Recipe count is per room metre;
 * `amount` sets an absolute count. A spawn hook can concentrate it in beams.
 * @param {import('./room.js').RoomBuilder} room @param {import('gewolbetour').RoomContext} ctx
 * @param {AirKind | Partial<Recipe>} kind
 * @param {{seed?: number | string, height?: number, min?: Point3, max?: Point3, amount?: number, spawn?: (random: () => number, i: number) => Point3}} [options]
 */
export function air(room, ctx, kind, {
  seed = `${ctx.wing.id}/${ctx.index}/air`, height = ctx.shape.minHeight, min, max, amount, spawn,
} = {}) {
  if (ctx.lowPower) return;
  const recipe = typeof kind === 'string' ? airRecipes[kind] : { ...airRecipes.dust, ...kind };
  const half = ctx.shape.width / 2;
  const low = new Vector3(...(min ?? [-half + 0.36, 0.12, 0.36]));
  const high = new Vector3(...(max ?? [half - 0.36, height * recipe.top, ctx.shape.length - 0.36]));
  const span = high.clone().sub(low);
  const count = Math.max(0, Math.round(amount ?? recipe.count * span.z));
  if (!count || Math.min(span.x, span.y, span.z) <= 0) return;
  const random = rng(seed);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set(spawn?.(random, i) ?? [
      low.x + random() * span.x, low.y + random() * span.y, low.z + random() * span.z,
    ], i * 3);
    seeds[i] = random();
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 1));
  const uniforms = {
    uTime: { value: 0 }, uScale: { value: 800 }, uSize: { value: recipe.size },
    uFall: { value: recipe.fall }, uDrift: { value: recipe.drift }, uTwinkle: { value: recipe.twinkle },
    uOpacity: { value: recipe.opacity }, uColor: { value: new Color(recipe.color) },
    uY: { value: [low.y, high.y] }, uShape: { value: recipe.shape },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    blending: recipe.additive ? AdditiveBlending : NormalBlending,
  });
  const points = new Points(geometry, material);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.center.y = (low.y + high.y) / 2;
  geometry.boundingSphere.radius += span.y + recipe.drift;
  return room.add(points, {
    passThrough: true,
    update(frame) {
      uniforms.uTime.value = frame.time;
      uniforms.uScale.value = frame.pixelScale;
    },
  });
}
