import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  at, Builder, cached, canvasTexture, ceiling, ceilingProfile, endWalls, hangWorks,
  paintPlanks, reveal, rng, RoomBuilder, shellHeight, sideWalls, smooth, softDisc,
  surfaceTextures, wallText,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const towardEntrance = V(0, 0, -1);
const inward = V(-1, 0, 0);
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const unitBox = new BoxGeometry();
const floorY = 0.007;
const floorRepeat = 0.82;
const jambWidth = 0.033;
const seatWidth = 0.485;
const seatLength = 1.865;
const tuftSpacing = 0.303;
const tuftOffset = 0.102;
const roomColors = [0xb67f28, 0x354a80, 0x944e3e];

function box(batch, w, h, d, x, y, z, shade) {
  batch.add(unitBox, at(x, y, z).scale(V(w, h, d)), shade);
}

function quad(batch, corners, normal, shade, uvs = uv) {
  const [a, b, c, d] = corners;
  batch.quad(a, b, c, d, normal, {
    uvs, shade: shade && corners.map(({ x, y, z }) => shade(x, y, z)),
  });
}

function horizontal(batch, x0, x1, z0, z1, y, normal, shade, metresX = 1, metresZ = metresX) {
  quad(batch, [V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1)], normal, shade,
    [[x0 / metresX, z0 / metresZ], [x1 / metresX, z0 / metresZ],
      [x1 / metresX, z1 / metresZ], [x0 / metresX, z1 / metresZ]]);
}

function paintTerrazzo(g, size) {
  const random = rng('modern/terrazzo');
  const chips = ['#b5ad9e', '#c3b9a9', '#e6dece', '#b9a88e', '#bcb3a0',
    '#b3a794', '#e9e3d8', '#d6c1a0', '#a28559', '#94594d', '#5e5b53'];
  g.fillStyle = '#d7cfc0';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 6200; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = (0.0011 + random() ** 2.5 * 0.0058) * size / floorRepeat;
    const count = 4 + Math.floor(random() * 3);
    const angle = random() * Math.PI;
    const points = Array.from({ length: count }, (_, j) => {
      const a = angle + 2 * Math.PI * (j + random() * 0.4) / count;
      const r = radius * (0.59 + 0.47 * random());
      return [Math.cos(a) * r, Math.sin(a) * r * 0.76];
    });
    const ink = random();
    const color = ink < 0.95 ? Math.floor(ink / 0.95 * 8) : 8 + Math.floor((ink - 0.95) / 0.05 * 3);
    g.fillStyle = chips[color];
    const xs = x < radius ? [x, x + size] : x > size - radius ? [x, x - size] : [x];
    const ys = y < radius ? [y, y + size] : y > size - radius ? [y, y - size] : [y];
    for (const px of xs) for (const py of ys) {
      g.beginPath();
      for (const [dx, dy] of points) g.lineTo(px + dx, py + dy);
      g.closePath();
      g.fill();
    }
  }
}

function upholstery(g, w, h) {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.save();
  g.scale(w / seatWidth, h / seatLength);
  for (const dx of [-tuftOffset, tuftOffset]) for (let i = -2; i <= 2; i++) {
    const x = seatWidth / 2 + dx;
    const y = seatLength / 2 + i * tuftSpacing;
    const dimple = g.createRadialGradient(x, y, 0.004, x, y, 0.082);
    dimple.addColorStop(0, '#707070');
    dimple.addColorStop(0.30, '#a9a9a9');
    dimple.addColorStop(0.74, '#ededed');
    dimple.addColorStop(1, '#fff');
    g.fillStyle = dimple;
    g.fillRect(x - 0.082, y - 0.082, 0.164, 0.164);
  }
  g.restore();
}

function materials(lowPower) {
  return cached(`modern/materials/${lowPower}`, () => {
    const solid = (color, roughness = 0.78, props = {}) =>
      new MeshStandardMaterial({ color, roughness, vertexColors: true, ...props });
    const ash = surfaceTextures(paintPlanks, {
      size: 512, lowPower,
      paint: { color: 0xd6bd98, seed: 319, boards: 5, courses: 1, seam: 0.006,
        grain: 0.12, fineGrain: true, boardVariation: 0.068 },
    });
    const frame = surfaceTextures(paintPlanks, {
      size: 256, lowPower,
      paint: { color: 0xd2b48c, seed: 181, boards: 1, courses: 1, seam: 0.003,
        grain: 0.11, fineGrain: true, boardVariation: 0.025 },
    });
    frame.map.rotation = Math.PI / 2;
    frame.map.offset.x = 0.47;
    return {
      plaster: solid(0xf0ede4, 0.94),
      ash: solid(0xffffff, 0.68, ash),
      ashEdge: solid(0xc7ae89, 0.7),
      sash: solid(0x4e514c, 0.55),
      steel: solid(0x252825, 0.43, { metalness: 0.32 }),
      brass: solid(0xaa8654, 0.49, { metalness: 0.34 }),
      terrazzo: solid(0xffffff, 0.46, {
        map: canvasTexture(lowPower ? 512 : 768, lowPower ? 512 : 768, paintTerrazzo, {
          repeat: true, anisotropy: lowPower ? 4 : 8,
        }),
      }),
      frame: solid(0xffffff, 0.67, frame),
      mat: solid(0xf0ece2, 0.96),
      leather: solid(0x353330, 0.48, {
        map: canvasTexture(lowPower ? 64 : 128, lowPower ? 256 : 512, upholstery),
      }),
      buttons: solid(0x272623, 0.51),
      mobile: solid(0xffffff, 0.63, { side: DoubleSide }),
      sky: new MeshBasicMaterial({
        color: new Color(0xe2efff).multiplyScalar(1.58), vertexColors: true, toneMapped: false,
      }),
      benchShadow: new MeshBasicMaterial({
        color: 0x302c24, map: softDisc(), opacity: 0.32, transparent: true, depthWrite: false,
      }),
    };
  });
}

function dimensions(shape) {
  const half = shape.width / 2;
  const wall = shellHeight(shape, shape.door.height + 0.13);
  return {
    half, wall, slab: wall + 0.55, roof: wall + 1.60,
    edge: half - Math.min(1.69, shape.width * 0.25), glass: half - 0.085,
  };
}

function terrazzo(room, shape, m, { half }) {
  const floor = room.floor(m.terrazzo);
  const stops = [-half, -half * 0.9, -half * 0.47, 0, half * 0.44, half * 0.79, half * 0.94, half];
  const breaks = [0, ...shape.rhythm, shape.length];
  const shade = (x, _y, z) => {
    const daylight = 1 - smooth((x + half) / shape.width);
    const perimeter = smooth((half - Math.abs(x)) / 0.54);
    const ends = smooth(Math.min(z, shape.length - z) / 1.6);
    return (0.56 + 0.49 * daylight) * (0.88 + 0.12 * perimeter) * (0.89 + 0.11 * ends);
  };
  const strips = room.floor(m.brass);
  for (const [i, z1] of breaks.slice(1).entries()) {
    const z0 = breaks[i];
    for (const [j, x1] of stops.slice(1).entries()) {
      horizontal(floor, stops[j], x1, z0, z1, floorY, up, shade, floorRepeat);
    }
    if (i > 0) horizontal(strips, -half, half, z0 - 0.004, z0 + 0.004, floorY + 0.001, up, shade);
  }
  for (const x of [-half * 0.56, half * 0.62]) {
    horizontal(strips, x - 0.004, x + 0.004, 0, shape.length, floorY + 0.001, up, shade);
  }
}

const barWidth = ({ width, height }) => Math.min(0.043, 0.023 + Math.max(width, height) * 0.007);
const matWidth = ({ width, height }) => Math.max(width, height) <= 1.55 ? 0.064 : 0;

function clearOfHang(ctx, side, z, width) {
  const a = z - width / 2 - 0.11;
  const b = z + width / 2 + 0.11;
  return ctx.spots.every((spot) => {
    if (Math.sign(spot.position.x) !== side || Math.abs(spot.normal.x) < 0.5) return true;
    const frame = spot.width / 2 + matWidth(spot) + barWidth(spot) + 0.017;
    const label = -Math.sign(spot.normal.x) * 0.44;
    return b < spot.position.z - frame + Math.min(0, label) ||
      a > spot.position.z + frame + Math.max(0, label);
  });
}

function clerestoryAndWalls(room, ctx, m, d) {
  const { shape } = ctx;
  const { half, slab, roof, edge, glass } = d;
  const plasterShade = (x, y, z) => {
    const corner = smooth(Math.min(z, shape.length - z) / 2.4);
    const floorBounce = 0.79 + 0.21 * smooth(y / 0.63);
    // Light from the high north glass spreads across the opposite plaster.
    const daylight = smooth((y - 0.78) / (slab - 1.72));
    const ceilingJoint = smooth((y - slab + 0.91) / 0.91);
    const level = x < 0
      ? 0.72 + 0.46 * daylight - 0.14 * ceilingJoint
      // The wall under the glass is in shade but not dead: terrazzo bounce lifts it, fading toward the sill.
      : 1.0 - 0.11 * smooth((y - 1.0) / (slab - 1.9)) - 0.08 * ceilingJoint;
    return level * (0.89 + 0.11 * corner) * floorBounce;
  };
  sideWalls(room, shape, m.plaster, { height: slab, to: slab, shade: plasterShade });
  // The edge of the north wall is the sill of the light well.
  const glassBottom = slab + 0.047;
  const glazing = room.batch.of(m.sky);
  const z0 = 0.028;
  const z1 = shape.length - z0;
  quad(glazing, [V(glass, glassBottom, z0), V(glass, glassBottom, z1),
    V(glass, roof - 0.10, z1), V(glass, roof - 0.10, z0)], inward,
  (_x, y) => 0.81 + 0.20 * smooth((y - glassBottom) / (roof - glassBottom)));
  // A projecting sill and the raised roof give the glass a deep reveal.
  const liner = room.batch.of(m.plaster);
  const lip = half - 0.41;
  box(liner, half - lip, 0.106, shape.length, (half + lip) / 2, slab - 0.053, shape.length / 2,
    (x, y) => 0.77 + 0.40 * smooth((y - slab + 0.106) / 0.106) + 0.06 * smooth((x - lip) / (half - lip)));
  quad(liner, [V(lip, slab, 0), V(lip, slab, shape.length),
    V(glass, slab + 0.026, shape.length), V(glass, slab + 0.026, 0)], up,
  (x) => 1.07 + 0.23 * smooth((x - lip) / (glass - lip)));
  box(liner, half - edge, 0.15, shape.length, (half + edge) / 2, roof + 0.075, shape.length / 2, () => 0.86);
  quad(liner, [V(edge, slab, 0), V(edge, slab, shape.length),
    V(edge, roof, shape.length), V(edge, roof, 0)], V(1, 0, 0),
  (_x, y) => 0.83 + 0.18 * smooth((y - slab) / (roof - slab)));

  const trim = room.batch.of(m.sash);
  for (const y of [slab + 0.047, roof - 0.10]) {
    box(trim, 0.069, 0.060, shape.length, glass - 0.021, y, shape.length / 2);
  }
  const bars = [0.039, ...shape.rhythm.flatMap((z, i, lines) =>
    i + 1 < lines.length ? [z, (z + lines[i + 1]) / 2] : [z]), shape.length - 0.039];
  for (const z of bars) {
    box(trim, 0.096, roof - slab - 0.15, 0.035, glass - 0.028, (roof + slab - 0.06) / 2, z);
  }
  for (const z of shape.rhythm) {
    box(liner, glass - edge - 0.08, 0.078, 0.064, (glass + edge) / 2,
      roof - 0.052, z, () => 0.91);
  }

  const steel = room.batch.of(m.steel);
  const side = -1;
  const usable = shape.rhythm.filter((z) => z > 0.44 && z < shape.length - 0.38);
  // Keep the former pier bay open to preserve the steel upright layout.
  const openBays = usable.filter((z) => z > 1.1 && clearOfHang(ctx, side, z, 0.65));
  const openBay = openBays[ctx.index % 2] ?? openBays[0];
  for (const z of usable) {
    if (z === openBay || !clearOfHang(ctx, side, z, 0.12)) continue;
    const x = -half + 0.16;
    box(steel, 0.105, slab - floorY, 0.091, x, (slab + floorY) / 2, z);
    box(steel, 0.151, 0.024, 0.138, x, floorY + 0.012, z);
  }
}

function endPlanes(room, ctx, m, { half, slab, roof, edge }, pigment) {
  const { shape } = ctx;
  const { width, height } = shape.door;
  const endShade = (x, y, z) => {
    const north = smooth((x + half) / shape.width);
    const floorBounce = 0.79 + 0.21 * smooth(y / 0.57);
    const high = 1 - 0.17 * smooth((y - slab + 0.7) / 0.7);
    const shade = (0.70 + 0.26 * north) * floorBounce * high;
    return z > 0 ? pigment.clone().multiplyScalar(shade * 1.05) : shade;
  };
  endWalls(room, shape, m.plaster, { height: slab, shade: endShade });
  const plaster = room.batch.of(m.plaster);
  for (const z of [0, shape.length]) {
    quad(plaster, [V(edge, slab, z), V(half, slab, z), V(half, roof, z), V(edge, roof, z)],
      z > 0 ? towardEntrance : V(0, 0, 1),
      (_x, y) => z > 0 ? pigment.clone().multiplyScalar(1.05 + 0.13 * smooth((y - slab) / (roof - slab))) : 1.07);
  }
  reveal(room, shape, m.ashEdge, m.terrazzo, { y: floorY, metres: floorRepeat });

  // The steel angle leaves a slim dark joint where the timber lining meets plaster.
  const steel = room.batch.of(m.steel);
  for (const z of shape.exit ? [0.036, shape.length - 0.036] : [0.036]) {
    for (const sign of [-1, 1]) {
      box(steel, jambWidth, height, 0.072, sign * (width + jambWidth) / 2, height / 2, z);
    }
    box(steel, width + 2 * jambWidth, 0.040, 0.072, 0, height + 0.02, z);
  }
}

function roofSlabs(room, ctx, m, { half, slab, edge }) {
  const { shape } = ctx;
  const across = [0, 0.16, 0.32, 0.48, 0.64, 0.80, 0.90, 1].map((t) => -half + t * (edge + half));
  const profile = ceilingProfile(shape, { points: across.map((x) => [x, slab]) });
  ceiling(room, shape, m.plaster, profile, {
    shade: (x) => {
      const towardGlass = (x + half) / (edge + half);
      return 0.50 + 0.86 * smooth(towardGlass) + 0.10 * smooth((towardGlass - 0.80) / 0.20);
    },
  });
  const slabBatch = room.batch.of(m.plaster);
  // The thin exposed slab edge reads separately from the raised roof.
  quad(slabBatch, [V(edge + 0.036, slab, 0), V(edge + 0.036, slab, shape.length),
    V(edge + 0.036, slab + 0.22, shape.length), V(edge + 0.036, slab + 0.22, 0)],
  V(1, 0, 0), (_x, y) => 1.21 + 0.08 * smooth((y - slab) / 0.22));
  horizontal(slabBatch, edge, edge + 0.036, 0, shape.length, slab, down, () => 1.06);

  const seat = ctx.index === 0 ? ctx.benches[1] : ctx.benches[0];
  const bay = seat?.z ?? shape.length * 0.64;
  const depth = ctx.index === 0 ? Math.min(4.4, shape.length * 0.23) : Math.min(5.9, shape.length * 0.30);
  const start = Math.max(0.40, Math.min(bay - depth / 2, shape.length - depth - 0.40));
  const end = start + depth;
  const a = -half * 0.61;
  const b = half * 0.30;
  const y = slab - 0.56;
  const thickness = 0.12;
  const edgeBatch = room.batch.of(m.ashEdge);
  box(edgeBatch, b - a, thickness, depth, (a + b) / 2, y + thickness / 2, (start + end) / 2,
    (x, py) => 0.75 + 0.18 * smooth((x - a) / (b - a)) + 0.07 * smooth((py - y) / thickness));

  const ash = room.batch.of(m.ash);
  const grainShade = (x) => 0.65 + 0.27 * smooth((x - a) / (b - a));
  for (let i = 0; i < 4; i++) {
    const x0 = a + (b - a) * i / 4;
    const x1 = a + (b - a) * (i + 1) / 4;
    horizontal(ash, x0 + 0.004, x1 - 0.004, start + 0.009, end - 0.009, y - 0.001,
      down, grainShade, 1.16, 4.2);
  }
  const hangers = room.batch.of(m.steel);
  for (const z of [start + depth * 0.16, end - depth * 0.16]) {
    for (const x of [a + 0.19, b - 0.19]) {
      const top = y + thickness;
      box(hangers, 0.018, slab - top, 0.018, x, (slab + top) / 2, z);
    }
  }
}

function daybeds(room, ctx, m) {
  const { lowPower } = ctx;
  const steel = room.batch.of(m.steel);
  const seat = room.batch.of(m.leather);
  const cushion = cached(`modern/cushion/${lowPower}`, () => {
    const geometry = new RoundedBoxGeometry(seatWidth, 0.126, seatLength, lowPower ? 1 : 3, 0.051);
    const positions = geometry.getAttribute('position');
    const texcoords = geometry.getAttribute('uv');
    for (let i = 0; i < positions.count; i++) {
      texcoords.setXY(i, 0.5 + positions.getX(i) / seatWidth, 0.5 + positions.getZ(i) / seatLength);
    }
    return geometry;
  });
  const shadows = room.passThrough(m.benchShadow);
  for (const { x, z } of ctx.benches) {
    box(steel, 0.402, 0.032, 1.75, x, 0.355, z);
    for (const dz of [-0.722, 0.722]) {
      box(steel, 0.406, 0.027, 0.04, x, 0.348, z + dz);
      for (const dx of [-0.185, 0.185]) {
        box(steel, 0.024, 0.34, 0.026, x + dx, floorY + 0.17, z + dz);
      }
    }
    seat.add(cushion, at(x, 0.42, z), (_x, y) => 0.55 + 0.57 * smooth((y - 0.35) / 0.133));
    if (!lowPower) {
      const button = cached('modern/tuft-button', () => new CylinderGeometry(0.011, 0.013, 0.005, 9));
      const tuft = room.batch.of(m.buttons);
      for (const dx of [-tuftOffset, tuftOffset]) for (let i = -2; i <= 2; i++) {
        tuft.add(button, at(x + dx, 0.485, z + i * tuftSpacing));
      }
    }
    quad(shadows, [V(x - 0.67, floorY + 0.0035, z - 1.23), V(x - 0.67, floorY + 0.0035, z + 1.23),
      V(x + 0.67, floorY + 0.0035, z + 1.23), V(x + 0.67, floorY + 0.0035, z - 1.23)], up);
  }
}

function mobileParts() {
  return cached('modern/mobile-forms', () => {
    const forms = [
      new Shape().moveTo(-0.57, -0.21).quadraticCurveTo(-0.20, 0.12, 0.59, 0.03)
        .bezierCurveTo(0.38, -0.12, -0.25, -0.30, -0.57, -0.21),
      new Shape().moveTo(-0.52, 0.13).quadraticCurveTo(-0.08, -0.06, 0.58, 0.12)
        .bezierCurveTo(0.36, -0.27, -0.08, -0.27, -0.52, 0.13),
      new Shape().moveTo(-0.47, 0.10).lineTo(0.53, -0.035)
        .quadraticCurveTo(0.30, -0.06, -0.28, -0.24).quadraticCurveTo(-0.44, -0.21, -0.47, 0.10),
      new Shape().moveTo(-0.61, -0.08).quadraticCurveTo(-0.19, -0.09, 0.44, 0.17)
        .quadraticCurveTo(0.35, -0.16, 0.02, -0.21).quadraticCurveTo(-0.25, -0.23, -0.61, -0.08),
    ];
    return {
      sheets: forms.map((form) => new ShapeGeometry(form, 12)),
      wire: new CylinderGeometry(1, 1, 1, 6),
      black: new Color(0x20211f),
      enamel: [0x292b29, 0xb8422a, 0xd7a530, 0xeee9dc].map((color) => new Color(color)),
    };
  });
}

function suspendedMobile(room, ctx, m, { half, slab }) {
  if (ctx.index !== 0) return;
  const { shape, lowPower } = ctx;
  const random = rng(`modern/${ctx.wing.id}/${ctx.index}/mobile`);
  const { sheets, wire, black, enamel } = mobileParts();
  const short = ctx.benches.length < 2;
  const firstSeat = ctx.benches[0]?.z ?? shape.length * 0.38;
  const z = short ? Math.min(firstSeat, shape.length * 0.38) : firstSeat;
  const scale = Math.min(1, half / 3.4, (z - 0.19) / 3.15, (shape.length - z - 0.19) / 3.15);
  const root = slab - (short ? 0.70 : 0.34);
  const batch = new Builder();
  const arm = (builder, a, b, radius) => {
    const axis = b.clone().sub(a);
    const length = axis.length();
    const rotation = new Quaternion().setFromUnitVectors(up, axis.normalize());
    const transform = new Matrix4().compose(a.clone().lerp(b, 0.5), rotation, V(radius, length, radius));
    builder.add(wire, transform, () => black);
  };
  const x = -half * 0.09;
  arm(room.batch.of(m.steel), V(x, root, z), V(x, slab, z), 0.010);

  // Each arm branches at a different angle. The paint and silhouettes are part of one moving mesh.
  const ends = [
    [-1.5, -0.16, -0.26], [1.34, -0.095, 0.18],
    [-2.36, -0.52, -0.24], [-0.83, -0.64, -0.91],
    [0.52, -0.45, 0.75], [2.08, -0.46, 0.49],
    [-2.72, -0.89, 0.20], [-1.86, -0.99, -0.58],
    [-0.92, -1.14, -1.09], [0.10, -1.04, 0.84],
    [0.82, -0.86, 1.17], [2.53, -0.83, 0.41],
  ].map(([px, y, pz]) => V(px, y, pz).multiplyScalar(scale));
  const parents = [-1, -1, 0, 0, 1, 1, 2, 2, 3, 4, 4, 5];
  const inks = [0, 1, 2, 0, 3, 0, 1, 0, 3, 1, 2, 3];
  const origin = V(0, 0, 0);
  for (const [i, end] of ends.entries()) {
    if (lowPower && i > 5) break;
    const start = ends[parents[i]] ?? origin;
    const bend = start.clone().lerp(end, 0.52);
    bend.y += (i < 2 ? 0.092 : 0.033) * scale;
    arm(batch, start, bend, i < 2 ? 0.009 : 0.006);
    arm(batch, bend, end, 0.006);
    const size = (i < 2 ? 0.61 : 0.43 + random() * 0.24) * scale;
    const hang = end.clone().add(V(0, -0.17 * scale, 0));
    arm(batch, end, hang, 0.0048);
    const panel = at(hang.x, hang.y, hang.z, (random() - 0.5) * 0.72, (random() - 0.43) * 0.35);
    panel.multiply(new Matrix4().makeRotationZ((random() - 0.5) * 0.42));
    batch.add(sheets[i % sheets.length], panel.scale(V(size, size, size)), () => enamel[inks[i]]);
  }

  const sculpture = new Mesh(batch.build(), m.mobile);
  sculpture.position.set(x, root, z);
  const angle = 0.15 + random() * 0.32;
  sculpture.rotation.y = angle;
  room.add(sculpture, {
    update(frame) {
      sculpture.rotation.y = angle + frame.time * 0.014;
    },
  });
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0xeeeae1, fogDensity: 0.008, exposure: 1.02, bloom: 0.18 },
  build(ctx) {
    const room = new RoomBuilder();
    const m = materials(ctx.lowPower);
    const d = dimensions(ctx.shape);
    const pigment = new Color(roomColors[ctx.index % roomColors.length]);
    terrazzo(room, ctx.shape, m, d);
    clerestoryAndWalls(room, ctx, m, d);
    endPlanes(room, ctx, m, d, pigment);
    roofSlabs(room, ctx, m, d);
    daybeds(room, ctx, m);
    suspendedMobile(room, ctx, m, d);
    hangWorks(room, ctx, {
      profile: 'float', frameMaterial: m.frame, barWidth, mat: { material: m.mat, width: matWidth },
      wallHeight: d.wall, washGain: 0, poolGain: 0, falloff: 0,
    });
    const textLeft = ctx.shape.door.width / 2 + jambWidth + 0.25;
    const textRight = d.half - 0.06;
    const text = wallText(room, ctx, {
      color: 0x161714, width: Math.min(2.16, textRight - textLeft),
    });
    if (text) {
      text.rotation.y = 0;
      text.position.set((textLeft + textRight) / 2, 2.13, 0.014);
      const map = text.material.map;
      const ink = map.image.getContext('2d');
      const stroke = map.image.width / 512;
      ink.save();
      ink.globalAlpha = 0.65;
      ink.drawImage(map.image, stroke, 0);
      ink.drawImage(map.image, -stroke, 0);
      ink.restore();
      map.needsUpdate = true;
    }
    return room.finish();
  },
});
