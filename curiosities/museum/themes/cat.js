import {
  BoxGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SERIF } from 'gewolbetour';
import {
  air, at, Builder, cached, canvasTexture, ceiling, ceilingProfile, fibres, glow, hangWorks,
  lit, paintCloth, paintPlanks, reveal, ribs, rng, RoomBuilder, shellHeight, smooth, softDisc,
  surfaceTextures, valueNoise, walls, wallText, windowPatch,
} from './kit/index.js';

/** @typedef {import('gewolbetour').RoomContext} RoomContext */
/** @typedef {ReturnType<typeof materials>} Materials */
/** @typedef {import('./kit/geometry.js').Point2} Point2 */

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const right = V(1, 0, 0);
const left = V(-1, 0, 0);
const near = V(0, 0, 1);
const far = V(0, 0, -1);
/** @type {Point2[]} */
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const cube = new BoxGeometry();
const floorRepeat = 1.20;
const floorY = 0.007;
const rugY = 0.037;
const rugPile = 0.048;
const drop = 0.305;
const drift = 0.065;
const glassBottom = 1.39;
const depth = 0.32;
const splay = 0.19;
const rail = 0.38;

function box(builder, width, height, depth, x, y, z, shade = 1) {
  builder.add(cube, at(x, y, z).scale(V(width, height, depth)), () => shade);
}

function knitMap(size) {
  return canvasTexture(size, size, (g) => {
    g.scale(size / 128, size / 128);
    g.fillStyle = '#66513c';
    g.fillRect(0, 0, 128, 128);
    g.lineCap = 'round';
    for (let row = -1; row < 8; row++) for (let col = -1; col < 8; col++) {
      const x = col * 16;
      const y = row * 16;
      g.beginPath();
      g.moveTo(x + 2, y + 1);
      g.bezierCurveTo(x + 3, y + 8, x + 7, y + 12, x + 8, y + 17);
      g.bezierCurveTo(x + 9, y + 12, x + 13, y + 8, x + 14, y + 1);
      g.strokeStyle = '#8b7356';
      g.lineWidth = 6;
      g.stroke();
      g.strokeStyle = col % 2 ? '#ae9571' : '#b99c78';
      g.lineWidth = 2.8;
      g.stroke();
    }
    g.resetTransform();
    fibres(g, rng('cat/knit'), { count: size * 9, length: 3, opacity: 0.19 });
  }, { repeat: true });
}

function frameGrain() {
  const grain = valueNoise('cat/frame-grain', 3, 71);
  const drift = valueNoise('cat/frame-grain-drift', 4, 4);
  return canvasTexture(128, 256, (g, w, h) => {
    const image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const v = (y + 0.5) / h;
      const tone = 247 + 10 * (grain(u, v + 0.009 * drift(u, v)) - 0.5);
      image.data.set([tone, tone, tone, 255], (y * w + x) * 4);
    }
    g.putImageData(image, 0, 0);
  }, { repeat: [0.36, 2] });
}

function gardenGlass() {
  const greenery = valueNoise('cat/window-garden', 5, 4);
  return canvasTexture(128, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#dbe8f1');
    sky.addColorStop(0.63, '#fff3df');
    sky.addColorStop(1, '#f0e9d0');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const image = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const v = (y + 0.5) / h;
      const foliage = greenery(u * 0.82, v * 0.7);
      const alpha = smooth((v - 0.68 + 0.15 * (foliage - 0.5)) / 0.26);
      const i = (y * w + x) * 4;
      image.data[i] += alpha * (177 + 14 * foliage - image.data[i]);
      image.data[i + 1] += alpha * (189 + 14 * foliage - image.data[i + 1]);
      image.data[i + 2] += alpha * (154 + 15 * foliage - image.data[i + 2]);
    }
    g.putImageData(image, 0, 0);
  });
}

function materials(lowPower) {
  return cached(`cat/materials/${lowPower}`, () => {
    const timber = (color, seed, boards, { size = 512, repeat = 1, normal = 0, grain = 0.26, courses = 1 } = {}) => {
      const textures = surfaceTextures(paintPlanks, {
        size, lowPower, normal: lowPower ? 0 : normal,
        paint: { color, seed, boards, courses, grain, fineGrain: true, boardVariation: 0.065, seam: 0.012 },
      });
      textures.map.repeat.y = repeat;
      if (textures.normalMap) textures.normalMap.repeat.y = repeat;
      return new MeshStandardMaterial({
        roughness: 0.73, vertexColors: true, normalScale: new Vector2(0.43, 0.43), ...textures,
      });
    };
    const solid = (color, roughness = 0.75) => new MeshStandardMaterial({ color, roughness, vertexColors: true });
    const frame = new MeshStandardMaterial({
      color: 0x976644, roughness: 0.65, vertexColors: true, map: frameGrain(),
    });
    const wool = new MeshStandardMaterial({
      roughness: 1, vertexColors: true, normalScale: new Vector2(0.76, 0.76),
      ...surfaceTextures(paintCloth, {
        size: 768, lowPower, normal: lowPower ? 0 : 2.6,
        paint: { color: 0xc9a985, seed: 92, threads: 132, variation: 0.053, nap: 'fine' },
      }),
    });
    const rug = new MeshStandardMaterial({
      vertexColors: true, roughness: 1,
      map: canvasTexture(lowPower ? 256 : 512, lowPower ? 256 : 512, (g, w) => {
        paintCloth(g, { color: 0xc1b8a3, seed: 329, variation: 0.09, nap: 'fine' });
        fibres(g, rng('cat/flokati'), { count: w * 10, length: w * 0.09, width: 2.4, opacity: 0.33 });
      }, { repeat: true }),
    });
    const linen = surfaceTextures(paintCloth, {
      size: 256, lowPower, paint: { color: 0xd5c6aa, felt: false, threads: 64, variation: 0.07, weave: 0.09 },
    });
    linen.map.repeat.setScalar(5);
    const sun = windowPatch();
    const shaftMap = lowPower ? null : canvasTexture(96, 64, (g, w, h) => {
      const mask = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const edge = Math.sin(Math.PI * (y + 0.5) / h) ** 2;
        const falloff = (1 - 0.75 * smooth(x / w)) * (1 - smooth((x / w - 0.82) / 0.18));
        mask.data.set([255, 255, 255, Math.round(255 * edge * falloff)], i);
      }
      g.putImageData(mask, 0, 0);
    });
    const shaft = shaftMap && glow(0xffd59a, 0.044, shaftMap);
    if (shaft) {
      shaft.side = DoubleSide;
      shaft.forceSinglePass = true;
    }
    const sunPatch = lit(0xffdfae, 1.95, sun);
    const sunLift = glow(0xffd6a2, 0.15, sun);
    const bounce = glow(0xffedcf, 0.062, softDisc());
    for (const material of [sunPatch, sunLift, bounce]) material.vertexColors = true;
    return {
      wool, floor: timber(0x96734f, 83, 10, { size: 1024, repeat: 0.52, normal: 1.3 }),
      panel: timber(0x745031, 86, 8, { grain: 0.24 }),
      boards: timber(0x6b472f, 99, 9, { size: 768, repeat: 0.65 }),
      beam: solid(0x694329), trim: solid(0x805937), frame, sash: solid(0x46301f),
      reveal: solid(0xbc905e), glass: new MeshBasicMaterial({
        map: gardenGlass(), color: new Color(0xffffff).multiplyScalar(1.43), toneMapped: false,
      }),
      mat: new MeshStandardMaterial({ roughness: 1, ...linen }),
      rug, seat: new MeshStandardMaterial({ roughness: 1, vertexColors: true, ...surfaceTextures(paintCloth, {
        size: 256, lowPower, paint: { color: 0x98644c, seed: 28, variation: 0.09, nap: 'fine' },
      }) }),
      knit: new MeshStandardMaterial({ map: knitMap(lowPower ? 128 : 256), roughness: 1 }),
      sun: sunPatch, sunLift, shaft, bounce,
      shadow: new MeshBasicMaterial({ color: 0x21150e, map: softDisc(), transparent: true, opacity: 0.42, depthWrite: false }),
    };
  });
}

function pileMaterial(base, layers, length, frequency, rug) {
  const material = base.clone();
  material.alphaTest = 0.5;
  if (rug) material.defines = { ...material.defines, CAT_RUG: 1 };
  material.onBeforeCompile = (shader) => {
    const shared = 'varying float vLayer; varying vec3 vRoot, vPileNormal, vPileView;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + shared)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRoot = position;
        vPileNormal = normal;
        vLayer = float(gl_InstanceID) / ${layers.toFixed(1)};
        float undulation = .85 + .11 * sin(position.x * 17.0 + position.z * 12.0);
        transformed += normal * vLayer * ${length.toFixed(4)} * undulation;
        vPileView = -(modelViewMatrix * vec4(transformed, 1.0)).xyz;
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      ${shared}
      vec3 catTuft(vec2 cell) {
        vec3 h = fract(cell.xyx * vec3(.1031, .11369, .13787));
        h += dot(h, h.yzx + 19.19);
        return fract((h.xxy + h.yzz) * h.zyx);
      }
    `).replace('#include <alphatest_fragment>', `
      if (vLayer > 0.0) {
        vec3 n = abs(vPileNormal);
        vec2 strand = (n.y >= max(n.x, n.z) ? vRoot.xz : n.x > n.z ? vRoot.zy : vRoot.xy) * ${frequency.toFixed(1)};
        #ifdef CAT_RUG
          float nap = sin(vRoot.x * 9.4 + sin(vRoot.z * 6.8)) * cos(vRoot.z * 7.8 - vRoot.x * 4.1);
          vec2 comb = vec2(sin(vRoot.z * 9.6 + vRoot.x * 4.7), cos(vRoot.x * 8.3 - vRoot.z * 6.9));
          strand -= vLayer * vLayer * comb * (.78 + .37 * nap);
        #endif
        vec2 cell = floor(strand);
        vec3 tuft = catTuft(cell);
        #ifdef CAT_RUG
          vec2 lean = (tuft.yz - .5) * .67;
          float reach = .29 + .75 * tuft.z + .16 * nap;
          float tipLight = .08;
        #else
          vec2 lean = vec2(.25 + .19 * sin(strand.y * .13), .20 * cos(strand.x * .13)) + (tuft.yz - .5) * .51;
          float reach = .30 + .71 * tuft.z;
          float tipLight = .17;
        #endif
        vec2 center = .5 + (tuft.xy - .5) * .29 + vLayer * vLayer * lean;
        float facing = abs(dot(normalize(vPileView), normalize(vNormal)));
        float footprint = max(length(dFdx(strand)), length(dFdy(strand)));
        float edge = clamp(footprint * .15, .025, .22);
        float radius = (.54 - vLayer * .28) * (.80 + .22 * tuft.x);
        float coverage = 1.0 - smoothstep(radius - edge, radius + edge, length(fract(strand) - center));
        float tip = 1.0 - smoothstep(reach - .11, reach + .06, vLayer);
        float grazing = smoothstep(.035, .30, facing);
        diffuseColor.a *= coverage * tip * mix(.54 + .46 * tuft.y, 1.0, grazing);
        float fleece = sin(vRoot.x * 45.0 + sin(vRoot.z * 33.0)) * sin(vRoot.z * 38.0 + vRoot.x * 17.0);
        diffuseColor.rgb *= .96 + vLayer * tipLight + (tuft.z - .5) * .12 * grazing + .063 * fleece;
      }
      #include <alphatest_fragment>
    `);
  };
  material.customProgramCacheKey = () => `cat-pile/${layers}/${length}/${frequency}`;
  return material;
}

function addPile(room, builder, base, lowPower, rug) {
  if (builder.empty) return;
  const geometry = builder.build();
  if (lowPower) {
    room.add(new Mesh(geometry, base), { floor: rug });
    return;
  }
  const layers = rug ? 8 : 4;
  const length = rug ? rugPile : 0.012;
  const material = cached(`cat/pile/${rug}`, () => pileMaterial(base, layers, length, rug ? 91 : 188, rug));
  const mesh = new InstancedMesh(geometry, material, layers + 1);
  const identity = new Matrix4();
  for (let i = 0; i <= layers; i++) mesh.setMatrixAt(i, identity);
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += length * 2;
  room.add(mesh, { floor: rug });
}

function fringe(batch, random, width, length, z, radius) {
  // A staggered row of wool locks breaks the regular shell silhouette.
  for (const [half, end, alongX] of [[width / 2, length / 2, false], [length / 2, width / 2, true]]) {
    for (const side of [-1, 1]) for (let t = -end + radius; t < end - radius; t += 0.014 + random() * 0.009) {
      const root = half - random() * 0.044;
      const spread = 0.013 + random() * 0.045;
      const lay = Math.sin(t * 13 + z * 8);
      const lean = (random() - 0.5) * 0.043 + lay * 0.019;
      const lift = (0.014 + random() * 0.031) * (0.83 + 0.20 * lay);
      const ribbon = 0.003 + random() * 0.003;
      const point = (u, v, y) => alongX ? V(u, y, z + v * side) : V(v * side, y, z + u);
      const a = point(t - ribbon, root, rugY - 0.005);
      const b = point(t + ribbon, root, rugY - 0.005);
      const c = point(t + lean + ribbon * 0.7, root + spread * 0.82, rugY + lift);
      const d = point(t + lean - ribbon * 0.7, root + spread * 0.82, rugY + lift);
      const tip = point(t + lean * 1.25, root + spread, rugY + lift * 0.89);
      const tone = 0.86 + random() * 0.27;
      batch.quad(a, b, c, d, up, { shade: [0.85, 0.85, tone, tone] });
      batch.quad(d, c, tip, tip, up, { shade: [tone, tone, tone * 1.1, tone * 1.1] });
    }
  }
}

/** @param {RoomBuilder} room @param {RoomContext} ctx @param {Materials} m */
function rugs(room, ctx, m) {
  const { shape, lowPower } = ctx;
  const pile = new Builder();
  const locks = new Builder();
  const random = rng(`${ctx.wing.id}/${ctx.index}/rug`);
  const width = Math.min(shape.width * 0.34, 2.82);
  const footprints = [];
  for (let i = 0; i + 1 < shape.rhythm.length; i += 2) {
    const start = shape.rhythm[i];
    const bay = shape.rhythm[i + 1] - start;
    const center = start + bay / 2;
    const length = Math.min(5.45, bay + 0.75, 2 * Math.min(center - 0.32, shape.length - center - 0.32));
    if (length < 0.8) continue;
    const rug = new RoundedBoxGeometry(width, 0.029, length, 1, 0.014);
    const pos = rug.getAttribute('position');
    const uvMap = rug.getAttribute('uv');
    for (let j = 0; j < pos.count; j++) {
      uvMap.setXY(j, pos.getX(j) / 0.36, pos.getZ(j) / 0.36);
    }
    pile.add(rug, at(0, rugY - 0.0145, center), (x, y) => 0.73 + 0.12 * smooth(y / rugY) + 0.05 * (1 - Math.abs(x) / (width / 2)));
    if (!lowPower) fringe(locks, random, width, length, center, 0.06);
    footprints.push({ x0: -width / 2 + 0.009, x1: width / 2 - 0.009, z0: center - length / 2 + 0.009, z1: center + length / 2 - 0.009 });
  }
  addPile(room, pile, m.rug, lowPower, true);
  if (!locks.empty) room.add(new Mesh(locks.build(), m.rug), { passThrough: true });
  return footprints;
}

function throwOnBench(batch, x, z, lowPower) {
  const path = [[-0.246, 0.224], [-0.235, 0.316], [-0.243, 0.448], [-0.214, 0.489], [-0.17, 0.507],
    [-0.11, 0.512], [0.02, 0.515], [0.15, 0.510], [0.201, 0.491], [0.232, 0.462], [0.243, 0.415]];
  const folds = lowPower ? 8 : 20;
  const edge = ([px, y], i) => {
    const t = i / folds;
    const hang = 1 - smooth((y - 0.30) / 0.17);
    return V(x + px + Math.sin(t * Math.PI * 9) * 0.004,
      y + Math.sin(t * Math.PI * 9) * (0.004 + hang * 0.017),
      z + t * 0.55 + Math.cos(t * Math.PI * 4) * 0.013 + hang * (t - 0.5) * 0.06);
  };
  let u = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const v = u + Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]) * 5;
    for (let i = 0; i < folds; i++) {
      const [a, b, c, d] = [edge(path[k], i), edge(path[k + 1], i), edge(path[k + 1], i + 1), edge(path[k], i + 1)];
      batch.quad(a, b, c, d, V(a.y - b.y, b.x - a.x, 0), {
        uvs: [[u, i * 3 / folds], [v, i * 3 / folds], [v, (i + 1) * 3 / folds], [u, (i + 1) * 3 / folds]],
      });
    }
    u = v;
  }
}

/** @param {RoomBuilder} room @param {RoomContext} ctx @param {Materials} m */
function ottomans(room, ctx, m) {
  if (!ctx.benches.length) return;
  const seats = new Builder();
  const body = room.batch.of(m.beam);
  const seat = cached('cat/seat-shape', () => new RoundedBoxGeometry(0.454, 0.151, 1.83, 2, 0.069));
  const apron = cached('cat/apron-shape', () => new RoundedBoxGeometry(0.42, 0.29, 1.78, 1, 0.077));
  const shadow = room.passThrough(m.shadow);
  for (const [i, { x, z }] of ctx.benches.entries()) {
    box(body, 0.37, 0.115, 1.65, x, 0.087, z, 0.66);
    seats.add(apron, at(x, 0.25, z), (_x, y) => 0.55 + 0.27 * smooth((y - 0.14) / 0.2));
    seats.add(seat, at(x, 0.425, z), (_x, y) => 0.73 + 0.27 * smooth((y - 0.35) / 0.15));
    if (i % 2 === 0) throwOnBench(room.batch.of(m.knit), x, z - 0.64, ctx.lowPower);
    const y = ctx.lowPower ? rugY + 0.002 : rugY + rugPile;
    shadow.quad(V(x - 0.57, y, z - 1.15), V(x + 0.57, y, z - 1.15),
      V(x + 0.57, y, z + 1.15), V(x - 0.57, y, z + 1.15), up, { uvs: uv });
  }
  addPile(room, seats, m.seat, ctx.lowPower, false);
}

const barWidth = ({ width, height }) => Math.min(0.072, 0.038 + Math.max(width, height) * 0.011);
const matWidth = ({ width, height }) => Math.max(width, height) < 1.72 ? 0.054 : 0;

function clearOfWorks(ctx, side, from, to) {
  return ctx.spots.every((spot) => {
    if (Math.sign(spot.position.x) !== side || Math.abs(spot.normal.x) < 0.5) return true;
    const reach = spot.width / 2 + matWidth(spot) + barWidth(spot);
    const label = spot.normal.x > 0 ? -0.44 : 0.44;
    const left = spot.position.z - reach + Math.min(0, label);
    const right = spot.position.z + reach + Math.max(0, label);
    return right + 0.12 < from || left - 0.12 > to;
  });
}

function windowLayout(ctx, height) {
  const { shape } = ctx;
  const paneTop = height - 0.51;
  if (paneTop - glassBottom < 0.8) return [];
  const candidates = [];
  for (const [i, line] of shape.rhythm.entries()) {
    if (candidates.length && line - candidates.at(-1).line < 6.0) continue;
    let opening;
    for (const width of [1.42, 1.22, 0.98]) {
      const reach = width / 2 + splay + 0.065;
      for (const nudge of [0, 0.18, -0.18, 0.33, -0.33]) {
        const z = line + nudge;
        if (z - reach < 0.34 || z + reach + drift * shape.width > shape.length - 0.20) continue;
        if (!clearOfWorks(ctx, -1, z - reach, z + reach)) continue;
        opening = { z, line, width, top: paneTop };
        break;
      }
      if (opening) break;
    }
    if (opening && (i < shape.rhythm.length - 1 || !candidates.length)) candidates.push(opening);
  }
  return candidates;
}

function windowReveal(room, m, x, { z, width, top }) {
  const half = width / 2;
  const inner = (y, offset) => V(x, y, z + offset * half);
  const outer = (y, offset) => V(x + depth, y, z + offset * (half + splay));
  const bottom = glassBottom - 0.12;
  const head = top + 0.11;
  const bars = room.batch.of(m.sash);
  const lining = room.batch.of(m.reveal);
  const casing = room.batch.of(m.trim);
  room.batch.of(m.glass).quad(inner(glassBottom, -1), inner(glassBottom, 1), inner(top, 1), inner(top, -1), right, { uvs: uv });
  const height = top - glassBottom;
  const mid = (top + glassBottom) / 2;
  for (const side of [-1, 1]) {
    const facing = side > 0 ? far : near;
    lining.quad(inner(glassBottom, side), outer(bottom, side), outer(head, side), inner(top, side), facing,
      { shade: [1.45, 0.59, 0.52, 1.08] });
    // Close the backs of the splayed cheeks where they stand clear of the cloth.
    casing.quad(V(x, bottom, z + side * (half + splay)), outer(bottom, side), outer(head, side), V(x, head, z + side * (half + splay)),
      side > 0 ? near : far, { shade: [0.62, 0.85, 0.73, 0.52] });
    box(casing, 0.048, head - bottom + 0.04, 0.052, x + depth, (head + bottom) / 2, z + side * (half + splay + 0.018));
    box(bars, 0.055, height + 0.035, 0.046, x + 0.022, mid, z + side * half);
  }
  lining.quad(inner(glassBottom, -1), inner(glassBottom, 1), outer(bottom, 1), outer(bottom, -1), up,
    { shade: [1.65, 1.65, 0.83, 0.83] });
  lining.quad(inner(top, -1), inner(top, 1), outer(head, 1), outer(head, -1), down,
    { shade: [1.05, 1.05, 0.51, 0.51] });
  box(casing, depth + 0.071, 0.055, width + (splay + 0.066) * 2, x + depth / 2 + 0.023, bottom - 0.03, z);
  box(casing, depth + 0.046, 0.055, width + (splay + 0.041) * 2, x + depth / 2 + 0.014, head + 0.022, z, 0.76);
  for (const y of [glassBottom, top]) box(bars, 0.055, 0.046, width, x + 0.022, y, z);
  box(bars, 0.060, height, 0.052, x + 0.031, mid, z);
  box(bars, 0.052, 0.049, width, x + 0.028, glassBottom + height * 0.61, z);
}

/** Clip a patch in its source UVs so the mullion lines continue across receivers.
 * @param {Point2[]} polygon @param {(u: number, v: number) => number} distance
 * @returns {Point2[]}
 */
function clip(polygon, distance) {
  const result = [];
  for (const [i, b] of polygon.entries()) {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const da = distance(...a);
    const db = distance(...b);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (db >= 0) result.push(b);
  }
  return result;
}

function castPatch(batches, project, normal, bounds) {
  let polygon = uv;
  for (const [axis, min, max] of bounds) {
    polygon = clip(polygon, (u, v) => project(u, v)[axis] - min);
    polygon = clip(polygon, (u, v) => max - project(u, v)[axis]);
  }
  for (let i = 1; i + 1 < polygon.length; i++) {
    const corners = [polygon[0], polygon[i], polygon[i + 1]];
    const [a, b, c] = corners.map(([u, v]) => project(u, v));
    for (const batch of batches) batch.quad(a, b, c, c, normal, { uvs: [...corners, corners[2]] });
  }
}

function castWallPatch(batches, start, end, bottom, head, length, clearances) {
  const low = Math.max(start.y, bottom);
  const high = Math.min(end.y, head);
  const from = Math.max(start.z, 0);
  const to = Math.min(end.z, length);
  if (high <= low || to <= from) return;
  const feather = 0.18;
  const nearby = clearances.filter(({ y0, y1, z0, z1 }) =>
    y0 - feather < high && y1 + feather > low && z0 - feather < to && z1 + feather > from);
  const cuts = (min, max, axis) => {
    const edges = nearby.flatMap((work) => {
      const a = work[axis + '0'];
      const b = work[axis + '1'];
      return [a - feather, a, b, b + feather];
    });
    return [...new Set([min, max, ...edges.filter((edge) => edge > min && edge < max)])].sort((a, b) => a - b);
  };
  const ys = cuts(low, high, 'y');
  const zs = cuts(from, to, 'z');
  const point = (y, z) => V(start.x, y, z);
  const texcoord = ({ y, z }) => [(z - start.z) / (end.z - start.z), (y - start.y) / (end.y - start.y)];
  const intensity = ({ y, z }) => nearby.reduce((gain, { y0, y1, z0, z1 }) =>
    Math.min(gain, Math.max(0, y0 - y, y - y1, z0 - z, z - z1) / feather), 1);
  // Preserve the projected UVs and fade the light before the frame clearance.
  for (let i = 1; i < ys.length; i++) {
    const [a, b] = [ys[i - 1], ys[i]];
    for (let j = 1; j < zs.length; j++) {
      const [c, d] = [zs[j - 1], zs[j]];
      const corners = [point(a, c), point(a, d), point(b, d), point(b, c)];
      const shade = corners.map(intensity);
      if (shade.every((gain) => gain === 0)) continue;
      const uvs = corners.map(texcoord);
      for (const batch of batches) batch.quad(...corners, left, { uvs, shade });
    }
  }
}

/** @param {RoomBuilder} room @param {RoomContext} ctx @param {Materials} m */
function sunlight(room, ctx, m, openings, rugs, workClearances) {
  if (!openings.length) return;
  const { shape, lowPower } = ctx;
  const half = shape.width / 2;
  const x = -half + 0.008;
  const patches = [room.passThrough(m.sun), room.passThrough(m.sunLift)];
  const bounce = room.passThrough(m.bounce);
  for (const opening of openings) {
    windowReveal(room, m, x, opening);
    const { z, width, top } = opening;
    const h = top - glassBottom;
    const ray = (u, v, distance) => V(x + distance, glassBottom + h * v - drop * distance,
      z + (u - 0.5) * width + drift * distance);
    const onFloor = (y) => (u, v) => ray(u, v, (glassBottom + h * v - y) / drop);
    castPatch(patches, onFloor(floorY + 0.008), up, [['x', x + depth, half - 0.032], ['z', 0, shape.length]]);
    for (const { x0, x1, z0, z1 } of rugs) {
      const y = lowPower ? rugY + 0.002 : rugY + rugPile * 0.98;
      castPatch(patches, onFloor(y), up, [['x', x0, x1], ['z', z0, z1]]);
    }
    for (const [offset, bottom, head] of [[0.035, floorY, 0.077], [0.016, 0.077, rail - 0.018],
      [0.026, rail - 0.018, rail + 0.019], [0.010, rail + 0.019, top]]) {
      const distance = half - x - offset;
      castWallPatch(patches, ray(0, 0, distance), ray(1, 1, distance), bottom, head, shape.length, workClearances);
    }

    const landing = ray(0.5, 0.7, half - x);
    const y = Math.max(0.25, landing.y);
    const wa = Math.max(0, z - 1.55);
    const wb = Math.min(shape.length, z + 2.1);
    const wall = half - 0.006;
    const bounceBottom = Math.max(0, y - 1.4);
    castWallPatch([bounce], V(wall, bounceBottom, wa), V(wall, y + 1.95, wb),
      0, top, shape.length, workClearances);

    if (lowPower) continue;
    const shaft = room.passThrough(m.shaft);
    const distance = (v) => Math.min(half - x - 0.17, (glassBottom + h * v - 0.055) / drop);
    for (const [u, v] of [[0.22, 0.68], [0.52, 0.5], [0.79, 0.65]]) {
      const a = Math.max(0.04, v - 0.34);
      const b = Math.min(0.96, v + 0.27);
      shaft.quad(ray(u - 0.14, a, depth), ray(u - 0.14, a, distance(a)),
        ray(u + 0.14, b, distance(b)), ray(u + 0.14, b, depth), up, { uvs: uv });
    }
  }
  air(room, ctx, { size: 0.019, fall: 0.002, drift: 0.054, opacity: 0.45, twinkle: 0.33 }, {
    amount: openings.length * 44, height: openings[0].top + 0.35,
    spawn(random, i) {
      const { z, width, top } = openings[i % openings.length];
      const y = glassBottom + (top - glassBottom) * (0.12 + 0.77 * random());
      const d = 0.44 + (Math.min(half - x - 0.15, (y - 0.21) / drop) - 0.44) * random();
      return [x + d, y - drop * d, z + (random() - 0.5) * width * 0.89 + drift * d];
    },
  });
}

function architecture(room, ctx, m, height, openings) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const profile = ceilingProfile(shape, { height, points: [[-half, height], [-half * 0.65, height], [0, height], [half * 0.65, height], [half, height]] });
  const shade = (x, y, z) => {
    const corner = smooth(Math.min(z, shape.length - z, 1 + half - Math.abs(x)) / 2.1);
    const top = smooth((y - height + 2.15) / 2.15);
    const base = 0.71 + 0.29 * smooth(y / 1.36);
    return (0.59 + 0.38 * corner) * base * (1 - 0.63 * top);
  };
  // Narrow oak boards run down the room. The side aisles darken at the skirting.
  const oak = room.floor(m.floor);
  const cutsX = [-half, -half + 0.75, -half * 0.42, half * 0.40, half - 0.76, half];
  const cutsZ = [0, ...shape.rhythm, shape.length];
  for (let i = 1; i < cutsX.length; i++) for (let j = 1; j < cutsZ.length; j++) {
    const [a, b] = [cutsX[i - 1], cutsX[i]];
    const [c, d] = [cutsZ[j - 1], cutsZ[j]];
    const floorShade = (x, z) => (0.58 + 0.42 * smooth((half - Math.abs(x)) / 1.5))
      * (0.74 + 0.26 * smooth(Math.min(z, shape.length - z) / 3));
    oak.quad(V(a, floorY, c), V(b, floorY, c), V(b, floorY, d), V(a, floorY, d), up, {
      uvs: [[a / floorRepeat, c / floorRepeat], [b / floorRepeat, c / floorRepeat], [b / floorRepeat, d / floorRepeat], [a / floorRepeat, d / floorRepeat]],
      shade: [floorShade(a, c), floorShade(b, c), floorShade(b, d), floorShade(a, d)],
    });
  }

  walls(room, shape, m.wool, { height, from: rail - 0.04, metres: 0.44, shade });
  walls(room, shape, m.panel, { height, to: rail + 0.004, metres: 0.93, inset: 0.013, shade });
  walls(room, shape, m.beam, { from: 0, to: 0.077, inset: 0.032, shade });
  walls(room, shape, m.trim, { from: rail - 0.018, to: rail + 0.019, inset: 0.023, shade });
  walls(room, shape, m.beam, { from: height - 0.14, to: height, inset: 0.048, shade: () => 0.58 });
  reveal(room, shape, m.panel, m.floor, { metres: floorRepeat, y: floorY });
  ceiling(room, shape, m.boards, profile, { metres: 1.68, shade: (x) => 0.48 + 0.19 * (1 - Math.abs(x) / half) });
  const joists = shape.rhythm.slice(0, -1).map((z, i) => (z + shape.rhythm[i + 1]) / 2);
  ribs(room, m.beam, profile, [0.23, ...shape.rhythm, ...joists, shape.length - 0.29], { width: 0.138, depth: 0.20 });
  const battens = room.batch.of(m.trim);
  for (const side of [-1, 1]) for (const z of shape.rhythm) {
    if (!clearOfWorks(ctx, side, z - 0.08, z + 0.08) ||
        (side === -1 && openings.some((window) => Math.abs(window.z - z) < window.width / 2 + splay + 0.13))) continue;
    const x = side * (half - 0.018);
    const strips = [rail, 1.05, 2.45, height - 1.06, height - 0.14];
    for (let i = 1; i < strips.length; i++) {
      const [a, b] = [strips[i - 1], strips[i]];
      battens.quad(V(x, a, z - 0.034), V(x, a, z + 0.034), V(x, b, z + 0.034), V(x, b, z - 0.034), side > 0 ? left : right,
        { shade: [shade(x, a, z), shade(x, a, z), shade(x, b, z), shade(x, b, z)] });
    }
  }
  const jambs = room.batch.of(m.beam);
  for (const z of shape.exit ? [0.047, shape.length - 0.047] : [0.047]) {
    const { width, height: doorHeight } = shape.door;
    for (const side of [-1, 1]) box(jambs, 0.105, doorHeight, 0.094, side * (width / 2 + 0.0525), doorHeight / 2, z, 0.77);
    box(jambs, width + 0.21, 0.115, 0.094, 0, doorHeight + 0.0575, z, 0.76);
  }
}

function entranceText(room, ctx) {
  const textLeft = -ctx.shape.width / 2 + 0.05;
  const textRight = -ctx.shape.door.width / 2 - 0.105 - 0.25;
  const color = 0x30221b;
  const text = wallText(room, ctx, { color, width: Math.min(2.14, textRight - textLeft) });
  if (!text) return;
  text.position.set((textLeft + textRight) / 2, 1.99, 0.014);
  text.rotation.y = 0;

  // Set larger, heavier type in the kit's texture for the long view across the room.
  const map = text.material.map;
  const ink = map.image.getContext('2d');
  ink.clearRect(0, 0, map.image.width, map.image.height);
  ink.save();
  ink.scale(map.image.width / 1024, map.image.height / 820);
  ink.fillStyle = '#' + new Color(color).getHexString();
  ink.textBaseline = 'top';
  const wrap = (paragraph) => {
    const lines = [''];
    for (const word of paragraph.trim().split(/\s+/)) {
      const line = lines.at(-1);
      const next = line ? line + ' ' + word : word;
      if (line && ink.measureText(next).width > 980) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    return lines;
  };
  let y = 10;
  ink.font = `600 118px ${SERIF}`;
  for (const line of wrap(ctx.wing.title).slice(0, 2)) {
    ink.fillText(line, 12, y, 980);
    y += 123;
  }
  ink.fillRect(12, y + 8, 120, 5);
  y += 44;
  for (const size of [72, 64, 56, 50]) {
    ink.font = `600 ${size}px ${SERIF}`;
    const lines = wrap(ctx.wing.wallText);
    const step = size * 1.21;
    const limit = Math.floor((820 - y) / step);
    if (lines.length > limit && size > 50) continue;
    for (let i = 0; i < Math.min(limit, lines.length); i++) {
      const line = i === limit - 1 && lines.length > limit ? lines[i].replace(/\s*\S+$/, '…') : lines[i];
      ink.fillText(line, 12, y + i * step, 980);
    }
    break;
  }
  ink.restore();
  map.needsUpdate = true;
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0x82684f, fogDensity: 0.012, exposure: 0.93, bloom: 0.22 },
  build(ctx) {
    const room = new RoomBuilder();
    const m = materials(ctx.lowPower);
    const { shape } = ctx;
    const height = shellHeight(shape, shape.door.height + 0.26);
    const openings = windowLayout(ctx, height);
    architecture(room, ctx, m, height, openings);
    const rugFootprints = rugs(room, ctx, m);
    ottomans(room, ctx, m);
    const workClearances = [];
    hangWorks(room, ctx, {
      frameMaterial: m.frame, profile: 'bevelled', barWidth, mat: { material: m.mat, width: matWidth },
      wallHeight: height, labelTint: 0xeee6d8, washColor: 0xfff7eb, washGain: 0.54, poolGain: 0.10, falloff: 0.038,
      ornament(spot, { width, height, label }) {
        if (spot.normal.x >= -0.5) return;
        const { y, z } = spot.position;
        const { width: labelWidth, height: labelHeight } = label.geometry.parameters;
        const margin = 0.15;
        workClearances.push({
          y0: Math.min(y - height / 2, label.position.y - labelHeight / 2) - margin,
          y1: Math.max(y + height / 2, label.position.y + labelHeight / 2) + margin,
          z0: Math.min(z - width / 2, label.position.z - labelWidth / 2) - margin,
          z1: Math.max(z + width / 2, label.position.z + labelWidth / 2) + margin,
        });
      },
    });
    sunlight(room, ctx, m, openings, rugFootprints, workClearances);
    entranceText(room, ctx);
    return room.finish();
  },
});
