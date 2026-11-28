import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, Vector2, Vector3,
} from 'three';
import {
  air, airRecipes, at, Builder, cached, canvasTexture, ceiling, ceilingProfile, endWalls, floor,
  glow, hangWorks, lit, rng, RoomBuilder, shellHeight, sideWalls, slabBenches, smooth,
  softDisc, speckle, surfaceTextures, valueNoise, wallShade, wallText,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const { cube, pin, basket, flamePlane } = cached('fantasy/geometry', () => ({
  cube: new BoxGeometry(),
  pin: new CylinderGeometry(0.5, 0.5, 1, 8),
  basket: new CylinderGeometry(0.5, 0.28, 1, 12, 1, true),
  flamePlane: new PlaneGeometry(1, 1),
}));
const wallMetres = 3;
const wallCourses = 10;
const floorMetres = 3.75;
const pavingY = 0.007;
const clerestoryInset = 0.57;

function frameBar({ width, height }) {
  return Math.min(0.105, 0.048 + Math.max(width, height) * 0.019);
}

function box(batch, w, h, d, x, y, z, shade = 1) {
  batch.add(cube, at(x, y, z).scale(V(w, h, d)), () => shade);
}

function member(batch, a, b, width, depth, geometry = cube, shade = 1) {
  const axis = b.clone().sub(a);
  const center = a.clone().lerp(b, 0.5);
  const scale = V(width, axis.length(), depth);
  const turn = new Quaternion().setFromUnitVectors(up, axis.normalize());
  batch.add(geometry, new Matrix4().compose(center, turn, scale), () => shade);
}

function stonePainter({ rows, columns, tone, seed, joint }) {
  return (g, { heightMap = false } = {}) => {
    const random = rng(seed);
    const edgeGrain = valueNoise(seed + 4, 77, 71);
    const faceGrain = valueNoise(seed + 2, 37, 49);
    const grain = valueNoise(seed + 1, 151, 139);
    const steps = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: columns }, (_, col) => col + (row % 2) * 0.5 + (random() - 0.5) * 0.37));
    const tones = steps.map((row) => row.map(() => (random() - 0.5) * 9));
    const { width, height } = g.canvas;
    const image = g.createImageData(width, height);
    let i = 0;
    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height;
      const row = Math.floor(v * rows);
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width;
        const n = (edgeGrain(u, v) - 0.5) * 0.027;
        const edgeY = Math.min(v * rows - row, 1 + row - v * rows) / rows + n / rows;
        const breaks = steps[row];
        const span = (u * columns - breaks[0] + columns) % columns + breaks[0];
        let col = columns - 1;
        while (col > 0 && span < breaks[col]) col--;
        const next = breaks[col + 1] ?? breaks[0] + columns;
        const edgeX = Math.min(span - breaks[col], next - span) / columns + n / columns;
        const depth = smooth(Math.min(edgeX, edgeY) / joint);
        const detail = (faceGrain(u, v) - 0.5) * 8 + (grain(u, v) - 0.5) * 8;
        const brightness = heightMap ? 104 + depth * (65 + detail) : tone + tones[row][col] + detail - 17 * (1 - depth);
        const warmth = tones[row][col] * 0.31;
        image.data[i++] = brightness + (heightMap ? 0 : 1 + warmth);
        image.data[i++] = brightness + (heightMap ? 0 : 2);
        image.data[i++] = brightness + (heightMap ? 0 : 7 - warmth);
        image.data[i++] = 255;
      }
    }
    g.putImageData(image, 0, 0);
  };
}

function oakMap(size) {
  return canvasTexture(size, size, (g, w, h) => {
    const image = g.createImageData(w, h);
    const curl = valueNoise(100, 6, 11);
    const grain = valueNoise(101, 24, 105);
    let i = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const v = (y + 0.5) / h;
      const streak = Math.sin(Math.PI * 2 * (v * 38 + curl(u, v) * 1.2));
      const level = (grain(u, v) - 0.5) * 25 + streak * 3;
      image.data[i++] = 97 + level;
      image.data[i++] = 71 + level * 0.79;
      image.data[i++] = 51 + level * 0.59;
      image.data[i++] = 255;
    }
    g.putImageData(image, 0, 0);
  }, { repeat: true });
}

const charges = [
  'M195 226l61-49 61 49-12 14-49-39-49 39z',
  'M210 178l101 55-9 17-101-55z',
  'M217 240v-56h14v10h17v-10h16v10h17v-10h14v56z M249 240v-19h14v19z',
  'M244 174h24v77h-24z',
];

function heraldry(size) {
  return canvasTexture(size, size, (g) => {
    g.scale(size / 1024, size / 1024);
    const fields = ['#49302e', '#303a31', '#393431', '#303337'];
    const tinctures = ['#937d55', '#928a77', '#907a56', '#8d8571'];
    for (let i = 0; i < fields.length; i++) {
      g.save();
      g.translate(i % 2 * 512, Math.floor(i / 2) * 512);
      g.fillStyle = fields[i];
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = tinctures[i];
      g.fill(new Path2D(charges[i]), 'evenodd');
      const wear = g.createRadialGradient(208, 169, 38, 240, 220, 355);
      wear.addColorStop(0, '#c5b59b18');
      wear.addColorStop(1, '#100d102f');
      g.fillStyle = wear;
      g.fillRect(0, 0, 512, 512);
      g.restore();
    }
    g.resetTransform();
    speckle(g, rng('fantasy/weave'), { count: size * 19, size: 1.35, opacity: 0.158 });
  });
}

function leadedGlass(grisaille) {
  return canvasTexture(grisaille ? 256 : 128, 512, (g, w, h) => {
    g.fillStyle = grisaille ? '#444e49' : '#48566b';
    g.fillRect(0, 0, w, h);
    const random = rng(grisaille ? 'fantasy/grisaille' : 'fantasy/moon');
    const clear = ['#b4caff', '#a6c4f0', '#cbdcf6', '#b4cee7', '#91acd7'];
    const colors = grisaille ? ['#a6b7ae', '#c9c7b5'] : clear;
    const polygon = (points, color) => {
      g.beginPath();
      g.moveTo(...points[0]);
      for (const p of points.slice(1)) g.lineTo(...p);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.lineWidth = grisaille ? 3.2 : 2.3;
      g.strokeStyle = grisaille ? '#586660' : '#6e829f';
      g.stroke();
    };
    const dx = w / (grisaille ? 4 : 3);
    const dy = h / (grisaille ? 13 : 11);
    for (let j = -1; j < h / dy + 1; j++) for (let i = -1; i < w / dx + 1; i++) {
      const x = dx * (i + (j % 2 ? 0.5 : 0));
      const y = dy * j;
      const index = Math.floor(random() * colors.length);
      polygon([[x - dx / 2, y], [x, y - dy], [x + dx / 2, y], [x, y + dy]], colors[index]);
    }
    speckle(g, random, { count: 3300, opacity: 0.14, size: 2.4 });
  });
}

function fireMap() {
  return canvasTexture(128, 256, (g, w, h) => {
    g.scale(w / 128, h / 256);
    const tongue = (path, stops, top, bottom) => {
      const grad = g.createLinearGradient(0, top, 0, bottom);
      for (const [offset, color] of stops) grad.addColorStop(offset, color);
      g.fillStyle = grad;
      g.fill(new Path2D(path));
    };
    g.filter = 'blur(3px)';
    tongue('M64 233C19 235 13 203 25 172C35 144 18 121 43 93C35 121 56 142 54 145C53 119 81 103 73 67C74 45 95 39 91 11C122 50 89 94 102 122C124 153 128 201 101 220C89 233 75 235 64 233Z',
      [[0, '#ff692600'], [0.45, '#ff76268a'], [0.81, '#ff9b34df'], [1, '#ff571e00']], 10, 236);
    tongue('M65 232C30 236 21 208 41 182C49 169 45 151 57 130C54 156 69 158 69 166C72 145 98 120 86 81C111 104 93 136 107 168C127 211 94 237 65 232Z',
      [[0, '#ff8e2920'], [0.51, '#ffa936dc'], [0.82, '#ffc25bee'], [1, '#f68c3350']], 80, 235);
    g.filter = 'blur(1.5px)';
    tongue('M69 224C45 222 43 202 56 188C65 179 78 169 75 151C96 165 90 185 95 200C100 216 83 228 69 224Z',
      [[0, '#ffc15700'], [0.64, '#ffc56cbb'], [0.91, '#ffd077de'], [1, '#fed07600']], 150, 225);
  });
}

function materials(lowPower) {
  return cached(`fantasy/materials/${lowPower}`, () => {
    const matte = (options) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...options });
    const stone = (kind, size, normal) => matte({
      ...surfaceTextures(stonePainter(kind), { size, lowPower, normal }),
      normalScale: new Vector2(1.05, 1.05),
    });
    const oak = oakMap(lowPower ? 256 : 512);
    const glass = (grisaille) => new MeshBasicMaterial({
      map: leadedGlass(grisaille), color: new Color(0xffffff).multiplyScalar(1.95),
      toneMapped: false,
    });
    const wall = stone({ rows: wallCourses, columns: 4, tone: 92, seed: 421, joint: 0.0046 }, 1024, 2);
    const clerestory = wall.clone();
    clerestory.normalScale.multiplyScalar(1.39);
    clerestory.color.setHex(0xe1e3ed);
    return {
      wall, clerestory,
      floor: stone({ rows: 5, columns: 4, tone: 62, seed: 919, joint: 0.004 }, 1024, 1.35),
      timber: matte({ map: oak, color: 0x9495a0, roughness: 0.78 }),
      roof: matte({ map: oak, color: 0x69656e }),
      frame: matte({ color: new Color(0xb0adb3).multiply(new Color(0x614733)), roughness: 0.72 }),
      iron: matte({ color: 0x34302e, roughness: 0.55, metalness: 0.35 }),
      flags: matte({ map: heraldry(lowPower ? 512 : 1024), side: DoubleSide }),
      moon: glass(false),
      grisaille: glass(true),
      flame: glow(0xfff6e3, 0.95, fireMap()),
      moonPatch: lit(0xa0baf1, 1.86, moonMask()),
      halo: glow(0xff8e49, 0.08),
    };
  });
}

function moonMask() {
  return canvasTexture(128, 256, (g, w, h) => {
    const image = g.createImageData(w, h);
    let i = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const v = 1 - (y + 0.5) / h;
      const crown = 1 - Math.abs(u - 0.5) * 0.69;
      const edge = Math.min(u * 0.84, (1 - u) * 0.84, v, crown - v);
      const lead = 0.73 + 0.27 * smooth(Math.abs(Math.sin((u * 3 + v * 6) * Math.PI)) * 4.8)
        * smooth(Math.abs(Math.sin((u * 3 - v * 6) * Math.PI)) * 4.8);
      image.data[i++] = 255;
      image.data[i++] = 255;
      image.data[i++] = 255;
      image.data[i++] = 255 * smooth(edge / 0.195) * lead * (0.64 + 0.36 * (1 - v));
    }
    g.putImageData(image, 0, 0);
  });
}

function stoneQuad(batch, a, b, c, d, normal, shade) {
  const points = [a, b, c, d];
  const side = Math.abs(normal.x) > 0.4;
  const horizontal = Math.abs(normal.y) > 0.5;
  batch.quad(a, b, c, d, normal, {
    uvs: points.map((p) => [(side ? p.z : p.x) / wallMetres, (horizontal ? p.z : p.y) / wallMetres]),
    shade: points.map((p) => shade(p.x, p.y, p.z)),
  });
}

function stoneBlock(batch, w, h, d, x, y, z, shade = 1) {
  const point = (a, b, c) => V(x + a * w / 2, y + b * h / 2, z + c * d / 2);
  const tint = () => shade;
  for (const s of [-1, 1]) {
    stoneQuad(batch, point(s, -1, -1), point(s, -1, 1), point(s, 1, 1), point(s, 1, -1), V(s, 0, 0), tint);
    stoneQuad(batch, point(-1, -1, s), point(1, -1, s), point(1, 1, s), point(-1, 1, s), V(0, 0, s), tint);
    stoneQuad(batch, point(-1, s, -1), point(1, s, -1), point(1, s, 1), point(-1, s, 1), V(0, s, 0), tint);
  }
}

function stoneSpan(batch, point, normal, from, to, bottom, top, shade) {
  if (to <= from) return;
  const steps = Math.max(1, Math.ceil((to - from) / 0.6));
  const heightAt = (edge, p) => typeof edge === 'function' ? edge(p) : edge;
  for (let i = 0; i < steps; i++) {
    const u = from + (to - from) * i / steps;
    const v = from + (to - from) * (i + 1) / steps;
    stoneQuad(batch, point(u, heightAt(bottom, u)), point(v, heightAt(bottom, v)),
      point(v, heightAt(top, v)), point(u, heightAt(top, u)), normal, shade);
  }
}

function passage(room, shape, m) {
  if (shape.reveal <= 0) return;
  const { width, height } = shape.door;
  const half = width / 2;
  const start = -shape.reveal;
  const stone = room.batch.of(m.wall);
  for (const sign of [-1, 1]) {
    stoneSpan(stone, (z, y) => V(sign * half, y, z), V(-sign, 0, 0), start, 0, 0, height,
      (_x, y) => 0.75 + 0.12 * y / height);
  }
  stoneQuad(stone, V(-half, height, start), V(half, height, start), V(half, height, 0), V(-half, height, 0),
    down, (_x, _y, z) => 0.85 + 0.11 * z / shape.reveal);
  floor(room, shape, m.floor, { metres: floorMetres, y: pavingY, x0: -half, x1: half, z0: start, z1: 0 });
}

function lancet(half, sill, peak, n) {
  const shoulder = peak - half * 1.62;
  const radius = half * 1.78;
  const center = radius - half;
  const rise = Math.sqrt(radius * radius - center * center);
  const cornice = Array.from({ length: n * 2 + 1 }, (_, i) => {
    const x = (i / n - 1) * half;
    const y = Math.sqrt(Math.max(0, radius * radius - (Math.abs(x) + center) ** 2));
    return [x, shoulder + (peak - shoulder) * y / rise];
  });
  return { sill, peak, cornice, edge: [[-half, sill], ...cornice, [half, sill]] };
}

function lancetWindow(room, m, point, normal, from, to, bottom, top, opening, shade) {
  const { center, width, sill, peak, depth, grisaille, steps } = opening;
  const face = (u, y) => point(center + u, y, 0);
  const openingFace = lancet(width / 2, sill, peak, steps);
  const outer = lancet(width / 2 + 0.085, sill - 0.067, peak + 0.092, steps);
  const inner = lancet(width * 0.27, sill + 0.25, peak - 0.31, steps);
  const stone = room.batch.of(m.clerestory);
  const glass = room.batch.of(grisaille ? m.grisaille : m.moon);
  const outerHalf = outer.cornice.at(-1)[0];
  stoneSpan(stone, (u, y) => point(u, y, 0), normal, from, center - outerHalf, bottom, top, shade);
  stoneSpan(stone, (u, y) => point(u, y, 0), normal, center + outerHalf, to, bottom, top, shade);
  stoneSpan(stone, face, normal, -outerHalf, outerHalf, bottom, outer.sill, shade);
  for (let i = 0; i < outer.cornice.length - 1; i++) {
    const [x, y] = outer.cornice[i];
    const [nx, ny] = outer.cornice[i + 1];
    const high = (u) => typeof top === 'function' ? top(center + u) : top;
    stoneQuad(stone, face(x, y), face(nx, ny), face(nx, high(nx)), face(x, high(x)), normal, shade);
  }

  const placed = ([u, y], inset) => point(u + center, y, inset);
  const corner = (p, cut) => Math.abs(p.y - cut) < 0.001;
  const cheek = (a, b, axis) => V(-axis.x * (b.y - a.y), b.x - a.x, -axis.z * (b.y - a.y));
  const along = point(center + 1, sill, 0).sub(point(center, sill, 0));
  for (let i = 0; i < outer.edge.length; i++) {
    const j = (i + 1) % outer.edge.length;
    const a = placed(outer.edge[i], 0);
    const b = placed(outer.edge[j], 0);
    const c = placed(openingFace.edge[j], 0.034);
    const d = placed(openingFace.edge[i], 0.034);
    stoneQuad(stone, a, b, c, d, normal, (x, y, z) => shade(x, y, z) * 1.08);
    const backA = placed(inner.edge[i], -depth);
    const backB = placed(inner.edge[j], -depth);
    const [u0, y0] = openingFace.edge[i];
    const [u1, y1] = openingFace.edge[j];
    const toward = cheek({ x: u0, y: y0 }, { x: u1, y: y1 }, along).negate();
    if (corner(c, sill) && corner(d, sill)) toward.copy(up);
    stone.quad(d, c, backB, backA, toward, {
      uvs: [[u0, y0], [u1, y1], [u1 + 0.23, y1 + 0.19], [u0 + 0.23, y0 + 0.19]],
      shade: [0.75, 0.75, 0.39, 0.39],
    });
  }

  const half = width * 0.27;
  for (let i = 0; i < inner.cornice.length - 1; i++) {
    const [x, y] = inner.cornice[i];
    const [nx, ny] = inner.cornice[i + 1];
    const a = (x + half) / (half * 2);
    const b = (nx + half) / (half * 2);
    glass.quad(placed([x, inner.sill], -depth), placed([nx, inner.sill], -depth),
      placed([nx, ny], -depth), placed([x, y], -depth), normal,
      { uvs: [[a, 0], [b, 0], [b, (ny - inner.sill) / (inner.peak - inner.sill)], [a, (y - inner.sill) / (inner.peak - inner.sill)]] });
  }
}

function masonry(room, ctx, m, height, rise, windows) {
  const { shape, lowPower } = ctx;
  const half = shape.width / 2;
  const spring = shellHeight(shape) + 0.055;
  const depth = clerestoryInset;
  const stone = room.batch.of(m.clerestory);
  const shadeBase = wallShade(height);
  const shade = (x, y, z) => shadeBase(x, y, z) * (0.83 + 0.16 * smooth(y / 1.8)
    - 0.43 * smooth((y - 3.12) / 4));
  sideWalls(room, shape, m.wall, { height, to: spring, metres: wallMetres, shade });
  endWalls(room, shape, m.wall, { height, to: spring, metres: wallMetres, shade });
  for (const sign of [-1, 1]) {
    const normal = V(-sign, 0, 0);
    const side = (z, y, inset = 0) => V(sign * (half - depth - inset), y, z);
    stone.quad(side(0, spring, -depth), side(shape.length, spring, -depth),
      side(shape.length, spring), side(0, spring), down, {
        uvs: [[0, 0], [shape.length / 3, 0], [shape.length / 3, 0.2], [0, 0.2]],
        shade: [0.48, 0.48, 0.81, 0.81],
      });
    const panes = windows.filter((pane) => pane.sign === sign);
    let from = 0;
    for (let i = 0; i < panes.length; i++) {
      const pane = panes[i];
      const to = panes[i + 1] ? (pane.z + panes[i + 1].z) / 2 : shape.length;
      lancetWindow(room, m, side, normal, from, to, spring, height, {
        center: pane.z, width: 1.28, sill: spring + 0.29, peak: height - 0.28, depth: depth - 0.046,
        steps: lowPower ? 4 : 8,
      }, shade);
      from = to;
    }
    if (!panes.length) stoneSpan(stone, side, normal, 0, shape.length, spring, height, shade);
    stoneBlock(stone, 0.065, 0.102, shape.length, sign * (half - depth + 0.01), spring + 0.015, shape.length / 2, 0.62);
    const plinth = room.batch.of(m.wall);
    const footing = (z, y) => V(sign * (half - 0.08), y, z);
    const course = wallMetres / wallCourses;
    const bevel = 0.036;
    stoneSpan(plinth, footing, normal, 0, shape.length, 0, course - bevel, () => 0.71);
    stoneQuad(plinth, footing(0, course - bevel), footing(shape.length, course - bevel),
      V(sign * half, course, shape.length), V(sign * half, course, 0), V(-sign * bevel, 0.08, 0), () => 0.43);
  }
  const gable = (x) => height + rise * Math.max(0, 1 - Math.abs(x) / (half - depth));
  const cap = (x, y) => V(x, y, 0);
  const back = (x, y, inset = 0) => V(x, y, shape.length - inset - (shape.exit ? 0 : depth));
  const near = V(0, 0, 1);
  const far = V(0, 0, -1);
  const gableSpan = (point, normal) => {
    for (const s of [-1, 1]) stoneSpan(stone, point, normal, s < 0 ? -half : 0, s < 0 ? 0 : half, spring, gable, shade);
  };
  gableSpan(cap, near);
  if (shape.exit) gableSpan(back, far);
  else {
    lancetWindow(room, m, back, far, -half, half, spring, gable, {
      center: 0, width: 2.04, sill: spring + 0.31, peak: height + rise * 0.63,
      depth: depth - 0.03, grisaille: true, steps: lowPower ? 5 : 11,
    }, shade);
    stone.quad(V(-half, spring, shape.length), V(half, spring, shape.length),
      back(half, spring), back(-half, spring), down, { uvs: uv, shade: [0.51, 0.51, 0.74, 0.74] });
  }
}

function portal(room, shape, m) {
  const stone = room.batch.of(m.wall);
  const half = shape.door.width / 2;
  const h = shape.door.height;
  const archWidth = half + 0.16;
  for (const z of shape.exit ? [0.005, shape.length - 0.005] : [0.005]) {
    const sign = z < shape.length / 2 ? 1 : -1;
    const normal = V(0, 0, sign);
    const face = (x, y) => V(x, y, z + sign * 0.027);
    for (const s of [-1, 1]) {
      stoneBlock(stone, 0.245, h, 0.178, s * (half + 0.1225), h / 2, z + sign * 0.089, 0.91);
      stoneBlock(stone, 0.28, 0.22, 0.20, s * (half + 0.14), 0.11, z + sign * 0.10, 0.68);
      stoneBlock(stone, 0.30, 0.16, 0.214, s * (half + 0.15), h - 0.072, z + sign * 0.11, 0.97);
    }
    stoneBlock(stone, shape.door.width + 0.5, 0.15, 0.17, 0, h + 0.077, z + sign * 0.085, 0.89);
    const voussoir = (t, w, rise) => face(Math.cos(t) * w, h + 0.14 + Math.sin(t) * rise);
    const back = (p) => V(p.x, p.y, z);
    for (let i = 0; i < 15; i++) {
      const a = (i + 0.02) / 15 * Math.PI;
      const b = (i + 0.98) / 15 * Math.PI;
      const first = voussoir(a, archWidth, 0.57);
      const next = voussoir(b, archWidth, 0.57);
      const outerNext = voussoir(b, archWidth + 0.24, 0.81);
      const outerFirst = voussoir(a, archWidth + 0.24, 0.81);
      stoneQuad(stone, first, next, outerNext, outerFirst, normal, () => 0.82 + (i % 3) * 0.07);
      stone.quad(first, next, back(next), back(first), V(-first.x, h - first.y, 0), { uvs: uv, shade: [0.78, 0.78, 0.62, 0.62] });
      stone.quad(outerNext, outerFirst, back(outerFirst), back(outerNext), V(outerFirst.x, outerFirst.y - h, 0), { uvs: uv });
    }
  }
}

function roof(room, ctx, m, height, rise) {
  const { shape, lowPower } = ctx;
  const half = shape.width / 2 - clerestoryInset;
  const profile = ceilingProfile(shape, { height, points: [[-half, height], [0, height + rise], [half, height]] });
  ceiling(room, shape, m.roof, profile, { metres: 1.9, shade: (x) => 0.39 + 0.21 * Math.abs(x) / half });
  const timber = room.batch.of(m.timber);
  const stone = room.batch.of(m.wall);
  const iron = room.batch.of(m.iron);
  const L = shape.length;
  const slope = (x) => height + rise * (1 - Math.abs(x) / half);
  const trusses = [...shape.rhythm.filter((z) => z > 0.27 && z < L - 0.27)];
  if (trusses[0] > 2.4) trusses.unshift(0.36);
  if (!trusses.length) trusses.push(L / 2);
  const lean = Math.atan2(rise, half);
  const rail = (x, y, w, h, shade) =>
    timber.add(cube, at(x, y, L / 2).multiply(new Matrix4().makeRotationZ(-Math.sign(x) * lean)).scale(V(w, h, L)), () => shade);
  rail(0, height + rise - 0.17, 0.18, 0.26, 0.78);
  for (const s of [-1, 1]) {
    for (const f of lowPower ? [0.47, 0.974] : [0.38, 0.69, 0.974]) rail(s * half * f, slope(half * f) - 0.15, 0.17, 0.22, 0.77);
    const eave = s * half;
    const hammer = s * half * 0.62;
    const seat = height - 1.03;
    for (let b = 0; b < trusses.length; b++) {
      const z = trusses[b];
      member(timber, V(eave - s * 0.13, height - 0.05, z), V(0, height + rise - 0.25, z), 0.27, 0.29, cube, 0.88);
      const side = s * (half + 0.37);
      box(timber, Math.abs(side - hammer) + 0.24, 0.28, 0.29, (hammer + side) / 2, seat, z, 0.99);
      member(timber, V(hammer, seat, z), V(hammer, slope(hammer) - 0.26, z), 0.25, 0.235, cube, 0.84);
      const foot = V(side - s * 0.11, height - 2.7, z);
      const bracePath = (t) => V(foot.x + (hammer - foot.x) * t ** 1.62, foot.y + (seat - foot.y) * (1 - (1 - t) ** 1.62), z);
      curveBrace(timber, bracePath, 0.22, 0.226, lowPower ? 5 : 10);
      const tail = s * (half + 0.33);
      box(timber, 0.237, seat - foot.y, 0.25, tail, (seat + foot.y) / 2, z, 0.84);
      stoneBlock(stone, 0.44, 0.14, 0.48, s * (half + 0.30), foot.y - 0.065, z, 0.84);
      stoneBlock(stone, 0.30, 0.17, 0.38, s * (half + 0.42), foot.y - 0.21, z, 0.71);
      stoneBlock(stone, 0.20, 0.15, 0.29, s * (half + 0.47), foot.y - 0.36, z, 0.66);
      const tie = s * half * 0.265;
      const head = height + rise * 0.68;
      const upperPath = (t) => V(hammer + (tie - hammer) * t ** 1.36,
        seat + 0.63 + (head - seat - 0.63) * (1 - (1 - t) ** 1.55), z);
      curveBrace(timber, upperPath, 0.19, 0.211, lowPower ? 5 : 10);
      if (!lowPower) {
        for (const d of [-1, 1]) {
          member(iron, V(hammer, seat + 0.018, z + d * 0.146),
            V(hammer, seat + 0.018, z + d * 0.164), 0.046, 0.046, pin, 1.2);
        }
      }
    }
  }
  for (const z of trusses) {
    const collarY = height + rise * 0.677;
    box(timber, half * 0.61, 0.225, 0.26, 0, collarY, z, 0.86);
    member(timber, V(0, collarY, z), V(0, height + rise - 0.21, z), 0.16, 0.18, cube, 0.74);
  }
  if (!lowPower) {
    for (const s of [-1, 1]) for (let z = 0.82; z < L - 0.34; z += 0.85) {
      member(timber, V(s * (half - 0.11), height - 0.031, z), V(0, height + rise - 0.112, z), 0.088, 0.082, cube, 0.62);
    }
  }
}

function curveBrace(batch, path, width, depth, steps) {
  const tangent = (i) => path(Math.min(1, (i + 0.04) / steps)).sub(path(Math.max(0, (i - 0.04) / steps))).normalize();
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const p = path(i / steps);
    const d = tangent(i);
    const offset = V(-d.y * width / 2, d.x * width / 2, 0);
    return [p.clone().add(offset), p.clone().sub(offset)];
  });
  for (let i = 0; i < steps; i++) {
    const prev = points[i];
    const next = points[i + 1];
    const ring = (row, face, sign) => row[face].clone().add(V(0, 0, sign * depth / 2));
    const grain = (v) => [[i / steps * 1.6, 0], [(i + 1) / steps * 1.6, 0],
      [(i + 1) / steps * 1.6, v], [i / steps * 1.6, v]];
    for (const side of [-1, 1]) batch.quad(ring(prev, 0, side), ring(next, 0, side),
      ring(next, 1, side), ring(prev, 1, side), V(0, 0, side), { uvs: grain(width), shade: [1, 1, 0.82, 0.82] });
    const d = tangent(i + 0.5);
    for (const face of [0, 1]) batch.quad(ring(prev, face, -1), ring(next, face, -1),
      ring(next, face, 1), ring(prev, face, 1), V(-d.y, d.x, 0).multiplyScalar(face === 0 ? 1 : -1), { uvs: grain(depth) });
  }
}

function flag(room, ctx, m, height, bays, windows, random) {
  const { shape, lowPower } = ctx;
  const timber = room.batch.of(m.timber);
  const banner = new Builder();
  const half = shape.width / 2;
  const phaseByFlag = [];
  const hangTop = ctx.spots.reduce((top, spot) => spot.wall === 'end' ? top
    : Math.max(top, spot.position.y + spot.height / 2 + 0.16), 3.05);
  const top = height - 0.87;
  const drop = Math.min(2.58, top - hangTop - 0.42);
  if (drop < 1.25) return;
  const span = 1.34;
  const ribs = lowPower ? 10 : 18;
  for (let i = 0; i < bays.length; i++) {
    const z = bays[i];
    // The lancets alternate sides. Keep one pair of opposing banners in each four bays.
    if (i % 4 === 1 || i % 4 === 2 || z < span / 2 + 0.4 || z > shape.length - span / 2 - 0.4) continue;
    const window = windows.find((pane) => pane.z === z);
    const side = window ? -window.sign : (i % 2 ? -1 : 1);
    const x = side * (half - 0.75);
    const tint = (phaseByFlag.length + ctx.index * 2) % 4;
    const base = [(tint % 2) / 2, tint < 2 ? 0.5 : 0];
    const inwards = V(-side, 0, 0);
    const dir = -side;
    const edge = (u, v) => {
      const fold = Math.sin(u * Math.PI * 4.1 + 0.8) * (0.022 + 0.031 * v);
      const point = (v ** 6) * (Math.abs(u * 2 - 1) ** 1.54) * 0.32;
      return V(x + dir * (fold + v * 0.028), top - v * drop + point, z - side * (u - 0.5) * span);
    };
    const start = phaseByFlag.at(-1)?.end ?? 0;
    for (let u = 0; u < ribs; u++) for (let v = 0; v < 5; v++) {
      const a = u / ribs;
      const b = (u + 1) / ribs;
      const c = v / 5;
      const d = (v + 1) / 5;
      const map = (s, t) => [base[0] + 0.005 + s * 0.49, base[1] + 0.495 - t * 0.49];
      const shade = (s) => 0.75 + 0.25 * Math.sin(s * Math.PI * 4.1 - 0.68);
      banner.quad(edge(a, c), edge(b, c), edge(b, d), edge(a, d), inwards, {
        uvs: [map(a, c), map(b, c), map(b, d), map(a, d)],
        shade: [shade(a), shade(b), shade(b), shade(a)],
      });
    }
    phaseByFlag.push({ start, end: start + ribs * 5 * 6, phase: random() * Math.PI * 2, side });
    member(timber, V(x, top + 0.019, z - 0.79), V(x, top + 0.019, z + 0.79), 0.054, 0.054, pin);
    for (const k of [-1, 1]) {
      box(timber, 0.21, 0.072, 0.052, x + side * 0.078, top + 0.032, z + k * 0.745, 0.84);
      box(timber, 0.074, 0.076, 0.068, x, top + 0.022, z + k * 0.803, 1.1);
    }
  }
  if (banner.empty) return;
  const geo = banner.build();
  const mesh = new Mesh(geo, m.flags);
  if (lowPower) {
    room.add(mesh);
    return;
  }
  const position = geo.getAttribute('position').setUsage(DynamicDrawUsage);
  const rest = position.array.slice();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 0.12;
  room.add(mesh, {
    update({ time }) {
      for (let flag = 0; flag < phaseByFlag.length; flag++) {
        const { start, end, phase, side } = phaseByFlag[flag];
        const swing = Math.sin(time * 0.78 + phase) * 0.032 + Math.sin(time * 1.24 + phase * 2) * 0.014;
        for (let i = start; i < end; i++) {
          const p = i * 3;
          const sag = (top - rest[p + 1]) / drop;
          position.array[p] = rest[p] + side * sag * sag * swing;
        }
      }
      position.needsUpdate = true;
    },
  });
}

function windowLight(room, shape, m, windows) {
  const half = shape.width / 2;
  const patch = room.passThrough(m.moonPatch);
  for (const { sign, z } of windows) {
    const drift = z < shape.length * 0.5 ? 1 : -1;
    const nearX = sign * (half - 2.08);
    const farX = -sign * (half - 0.57);
    const nearZ = z + drift * 0.64;
    const farZ = z + drift * 2.13;
    patch.quad(V(nearX, 0.011, nearZ - 0.55), V(nearX, 0.011, nearZ + 0.55),
      V(farX, 0.011, farZ + 0.73), V(farX, 0.011, farZ - 0.73), up, { uvs: uv });
  }
}

function cressets(room, ctx, m, random) {
  const { shape, lowPower } = ctx;
  const iron = room.batch.of(m.iron);
  const stone = room.batch.of(m.wall);
  const half = shape.width / 2;
  const fires = [];
  const wallGlow = room.passThrough(m.halo);
  const shelf = 2.62;
  const workSpans = ctx.spots.filter(({ wall }) => wall !== 'end').map((spot) => {
    const { x, z } = spot.position;
    const sign = Math.sign(x);
    const frame = spot.width / 2 + frameBar(spot);
    const margin = 0.15;
    // hangWorks sets the label 0.28 m past the bar, with 0.16 m on either side of its centre.
    return {
      sign, z, width: spot.width,
      left: z - frame - margin - (sign < 0 ? 0.44 : 0),
      right: z + frame + margin + (sign > 0 ? 0.44 : 0),
    };
  });
  for (const sign of [-1, 1]) for (const [i, z] of shape.rhythm.entries()) {
    if (z < 0.55 || z > shape.length - 0.53 || (lowPower && (i + (sign > 0 ? 1 : 0)) % 3 === 2)) continue;
    let left = Math.max(0, z - 1.82);
    let right = Math.min(shape.length, z + 1.82);
    for (const span of workSpans) {
      if (span.sign !== sign) continue;
      if (Math.abs(span.z - z) < span.width / 2 + 0.68) {
        left = right = z;
        break;
      }
      if (span.z < z) left = Math.max(left, span.right);
      else right = Math.min(right, span.left);
    }
    const clearance = Math.min(z - left, right - z);
    if (clearance < 0.24) continue;
    const atWall = sign * half;
    const wall = (d, y, u = 0) => V(atWall - sign * d, y, z + u);
    const x = wall(0.45, shelf).x;
    stoneBlock(stone, 0.22, 3.7, 0.33, wall(0.11, 0).x, 1.85, z, 0.79);
    stoneBlock(stone, 0.29, 0.19, 0.47, wall(0.145, 0).x, 0.135, z, 0.74);
    stoneBlock(stone, 0.26, 0.125, 0.41, wall(0.13, 0).x, 3.69, z, 0.84);
    box(iron, 0.044, 0.45, 0.14, wall(0.242, 0).x, shelf - 0.19, z, 1.21);
    member(iron, wall(0.245, shelf - 0.34), wall(0.43, shelf - 0.13), 0.045, 0.05, cube, 1.5);
    member(iron, wall(0.245, shelf - 0.055), wall(0.46, shelf - 0.073), 0.042, 0.051, cube, 1.28);
    iron.add(basket, at(x, shelf - 0.04, z).scale(V(0.23, 0.115, 0.23)), () => 1.38);
    iron.add(pin, at(x, shelf + 0.026, z).scale(V(0.25, 0.026, 0.25)), () => 1.6);
    if (!lowPower) for (let k = 0; k < 6; k++) {
      const angle = k * Math.PI / 3;
      const a = V(Math.cos(angle), 0, Math.sin(angle));
      member(iron, V(x, shelf - 0.097, z).addScaledVector(a, 0.057),
        V(x, shelf + 0.056, z).addScaledVector(a, 0.129), 0.02, 0.02, pin, 1.38);
    }
    const fire = { x, z, sign, left, right, phase: random() * Math.PI * 2 };
    fires.push(fire);
    const halo = Math.min(clearance, 0.47);
    wallGlow.quad(wall(0.225, shelf - 0.55, -halo), wall(0.225, shelf - 0.55, halo),
      wall(0.225, shelf + 0.99, halo), wall(0.225, shelf + 0.99, -halo), V(-sign, 0, 0), { uvs: uv });
  }
  if (!fires.length) return;
  flickerLight(room, shape, fires, 'wall', shelf, lowPower, m.wall.normalMap);
  flickerLight(room, shape, fires, 'floor', shelf, lowPower);

  const flame = new InstancedMesh(flamePlane, m.flame, fires.length);
  flame.frustumCulled = false;
  flame.instanceMatrix.setUsage(DynamicDrawUsage);
  const inverse = new Matrix4();
  const camera = V(0, 0, 0);
  const trail = new Matrix4();
  const update = ({ time, camera: eye }) => {
    camera.copy(eye.position).applyMatrix4(inverse.copy(room.group.matrixWorld).invert());
    for (let i = 0; i < fires.length; i++) {
      const { x, z, phase } = fires[i];
      const angular = Math.atan2(camera.x - x, camera.z - z);
      const scale = 1 + 0.15 * wave(time, phase);
      const slip = Math.sin(time * 2.1 + phase) * 0.026;
      trail.makeRotationY(angular).scale(cameraScale.set(0.30, 0.54 * scale, 1))
        .setPosition(x + slip, shelf + 0.245 * scale, z - slip * 0.4);
      flame.setMatrixAt(i, trail);
    }
    flame.instanceMatrix.needsUpdate = true;
  };
  const cameraScale = V(1, 1, 1);
  room.add(flame, { passThrough: true, update });
  air(room, ctx, { ...airRecipes.embers, size: 0.019, fall: -0.31, drift: 0.095, opacity: 0.73 }, {
    amount: fires.length * 8, min: [-half, shelf + 0.15, 0], max: [half, shelf + 1.45, shape.length],
    spawn(random, i) {
      const f = fires[i % fires.length];
      return [f.x + (random() - 0.5) * 0.11, shelf + 0.16 + random() ** 1.65 * 1.22, f.z + (random() - 0.5) * 0.13];
    },
  });
}

function wave(time, phase) {
  return 0.61 * Math.sin(time * 2.27 + phase) + 0.28 * Math.sin(time * 4.17 + phase * 2.27)
    + 0.11 * Math.sin(time * 1.31 + phase * 4.19);
}

function flickerLight(room, shape, fires, type, shelf, lowPower, normalMap) {
  const wall = type === 'wall';
  const batch = new Builder();
  const material = room.own(lit(wall ? 0xffa859 : 0xffb873, wall ? 3.1 : 1.55, softDisc()));
  material.vertexColors = true;
  const half = shape.width / 2;
  if (wall && !lowPower) {
    // The wash shares the wall's metric UVs, so the flame catches the edges of the joints.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uMasonryNormal = { value: normalMap };
      shader.vertexShader = 'varying vec2 vMasonry;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vMasonry = position.zy / ${wallMetres.toFixed(1)};
      `);
      shader.fragmentShader = 'uniform sampler2D uMasonryNormal; varying vec2 vMasonry;\n'
        + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 bevel = texture2D(uMasonryNormal, vMasonry).rgb * 2.0 - 1.0;
          vec3 ray = normalize(vec3((0.5 - vMapUv.x) * 3.64,
            ${shelf.toFixed(2)} - vMasonry.y * ${wallMetres.toFixed(1)}, 0.46));
          float facing = max(0.0, dot(bevel, ray));
          diffuseColor.rgb *= 0.68 + 0.73 * facing;
        `);
    };
    material.customProgramCacheKey = () => 'fantasy/torch-on-stone';
  }
  for (const { sign, z, left, right } of fires) {
    if (wall) {
      const x = sign * (half - 0.004);
      const top = shellHeight(shape) + 0.052;
      const lo = Math.max(0, shelf - 1.09);
      // Feather each half all the way to its boundary so the wash ends softly before the hang.
      for (const [a, b, u, v] of [[left, z, 0, 0.5], [z, right, 0.5, 1]]) {
        batch.quad(V(x, lo, a), V(x, lo, b), V(x, top, b), V(x, top, a), V(-sign, 0, 0),
          { uvs: [[u, 0], [v, 0], [v, 1], [u, 1]] });
      }
    } else {
      const radius = 2.2;
      const a = Math.max(0, z - radius);
      const b = Math.min(shape.length, z + radius);
      const u = (a - z + radius) / (2 * radius);
      const v = (b - z + radius) / (2 * radius);
      const x = sign * (half - 0.23);
      const other = sign * Math.max(0.08, half - 3.6);
      batch.quad(V(x, 0.010, a), V(x, 0.010, b), V(other, 0.010, b), V(other, 0.010, a), up,
        { uvs: [[u, 0], [v, 0], [v, 1], [u, 1]] });
    }
  }
  const geo = batch.build();
  const color = geo.getAttribute('color');
  const stride = wall ? 36 : 18;
  if (!lowPower) color.setUsage(DynamicDrawUsage);
  room.add(new Mesh(geo, material), {
    passThrough: true,
    update: lowPower ? undefined : ({ time }) => {
      for (let i = 0; i < fires.length; i++) {
        const gain = 1 + 0.144 * wave(time, fires[i].phase);
        color.array.fill(gain, i * stride, (i + 1) * stride);
      }
      color.needsUpdate = true;
    },
  });
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0x222737, fogDensity: 0.021, exposure: 0.93, bloom: 0.46 },
  build(ctx) {
    const room = new RoomBuilder();
    const { shape, lowPower } = ctx;
    const m = materials(lowPower);
    const height = shellHeight(shape, Math.max(shape.minHeight, shape.door.height) + 2.44);
    const rise = Math.min(3.65, shape.width * 0.435, 13.5 - height);
    const random = rng(`fantasy/${ctx.wing.id}/${ctx.index}`);
    const bays = shape.rhythm.slice(0, -1).map((z, i) => (z + shape.rhythm[i + 1]) / 2);
    const windows = bays.filter((z) => z > 1.05 && z < shape.length - 1.05)
      .map((z, i) => ({ sign: (i + ctx.index) % 2 ? 1 : -1, z }));
    floor(room, shape, m.floor, { metres: floorMetres, y: pavingY });
    passage(room, shape, m);
    masonry(room, ctx, m, height, rise, windows);
    portal(room, shape, m);
    roof(room, ctx, m, height, rise);
    windowLight(room, shape, m, windows);
    flag(room, ctx, m, height, bays, windows, random);
    cressets(room, ctx, m, random);
    slabBenches(room, ctx, m.timber, { length: 1.88, width: 0.49, height: 0.49, thickness: 0.125 });
    const bench = room.batch.of(m.timber);
    for (const { x, z } of ctx.benches) {
      box(bench, 0.10, 0.123, 1.48, x, 0.196, z, 0.73);
      for (const d of [-1, 1]) box(bench, 0.46, 0.079, 0.168, x, 0.048, z + d * 0.62, 0.69);
    }
    hangWorks(room, ctx, {
      frameMaterial: m.frame, profile: 'bevelled',
      barWidth: frameBar,
      washColor: 0xfff4e6, washGain: 0.59, poolGain: 0.13,
      falloff: 0.057, wallHeight: height, labelTint: 0xbbb19d,
      ornament(spot, { place, bar }) {
        if (lowPower || Math.max(spot.width, spot.height) < 2.05) return;
        const iron = room.batch.of(m.iron);
        for (const x of [-1, 1]) for (const y of [-1, 1]) {
          const stud = place(x * (spot.width / 2 + bar * 0.58), y * (spot.height / 2 + bar * 0.58), 0.055 + bar * 0.32);
          stud.multiply(new Matrix4().makeRotationX(Math.PI / 2)).scale(V(0.022, 0.010, 0.022));
          iron.add(pin, stud, () => 1.7);
        }
      },
    });
    const textFrom = -shape.width / 2 + 0.15;
    const textTo = -shape.door.width / 2 - 0.55;
    const text = wallText(room, ctx, { color: 0xf4ebdb, width: Math.min(2, textTo - textFrom) });
    if (text) {
      text.position.set(textTo - text.geometry.parameters.width / 2, 2.04, 0.022);
      text.rotation.y = 0;
      // An oak board behind the lettering keeps the mortar joints from crossing it.
      const { width, height } = text.geometry.parameters;
      box(room.batch.of(m.timber), width + 0.28, height + 0.2, 0.016, text.position.x, text.position.y, 0.008, 0.62);
    }
    return room.finish();
  },
});
