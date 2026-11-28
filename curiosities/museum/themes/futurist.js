import {
  BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SERIF } from 'gewolbetour';
import {
  Batch, Builder, RoomBuilder, at, cached, canvasTexture, endWalls,
  fibres, floor, hangWorks, lit, paintPlaster, reveal, rng, sideWalls, smooth, softDisc,
  surfaceTextures, wallShade,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const near = V(0, 0, 1);
const far = V(0, 0, -1);
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const ink = {
  coal: new Color(0x242729),
  black: new Color(0x33393c),
  steel: new Color(0x676f72),
  silver: new Color(0xaab0ac),
  cream: new Color(0xe3d8bf),
  red: new Color(0xe84a28),
  oxide: new Color(0xaf341e),
  finRed: new Color(0xb54e3b),
  teal: new Color(0x327775),
};
const thresholdX = -0.74;
const inlayY = 0.006;
const lightY = 0.011;
const propellerHeight = 0.50;
const casingWidth = 0.24;

function materials(lowPower) {
  return cached(`futurist/materials/${lowPower ? 'small' : 'full'}`, () => {
    const concrete = surfaceTextures(paintPlaster, {
      size: 512, lowPower, normal: lowPower ? 0 : 0.46,
      paint: { color: 0xd8d3c7, seed: 114, variation: 0.085 },
    });
    const brushed = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#c2c7c6';
      g.fillRect(0, 0, w, h);
      fibres(g, rng('futurist/brushed-aluminium'), {
        count: 6600, width: 0.7, length: 25, angle: 0, spread: 0.015, opacity: 0.16,
      });
    }, { repeat: true, anisotropy: lowPower ? 4 : 8 });
    brushed.repeat.set(1.25, 3.2);
    const solid = (color, roughness, metalness = 0) => new MeshStandardMaterial({
      color, roughness, metalness, vertexColors: true,
    });
    const daylight = canvasTexture(128, 128, (g, width, height) => {
      const pixels = g.createImageData(width, height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width;
        const v = 1 - (y + 0.5) / height;
        const a = smooth(Math.min(u, 1 - u) / 0.075)
          * smooth(v / 0.29) * (1 - 0.35 * v) * smooth((1 - v) / 0.05);
        pixels.data.set([255, 255, 255, 255 * a], (y * width + x) * 4);
      }
      g.putImageData(pixels, 0, 0);
    }, { anisotropy: 8 });
    const concreteFloor = solid(0x343739, 0.44, 0.08);
    const floorCoat = lowPower ? null : concreteFloor.clone();
    if (floorCoat) {
      floorCoat.transparent = true;
      floorCoat.opacity = 0.64;
      floorCoat.depthWrite = false;
    }
    return {
      wall: new MeshStandardMaterial({ ...concrete, roughness: 0.94, vertexColors: true }),
      floor: concreteFloor,
      floorCoat,
      paint: solid(0xffffff, 0.82),
      inlay: solid(0xffffff, 0.48),
      iron: solid(0xffffff, 0.43, 0.48),
      passage: solid(ink.black, 0.43, 0.48),
      frame: new MeshStandardMaterial({ map: brushed, color: 0xbfc3c3, roughness: 0.56, metalness: 0.64, vertexColors: true }),
      light: new MeshBasicMaterial({ color: new Color(0xfffbf1).multiplyScalar(1.3), toneMapped: false }),
      slot: new MeshBasicMaterial({ color: new Color(0xeef8fb).multiplyScalar(1.2), toneMapped: false }),
      shaft: lit(0xf7fbff, 1.15, daylight),
      shadow: new MeshBasicMaterial({ color: 0x14171a, map: softDisc(), opacity: 0.53, transparent: true, depthWrite: false }),
      geometry: {
        box: new BoxGeometry(),
        tube: new CylinderGeometry(1, 1, 1, lowPower ? 8 : 12),
        cushion: new RoundedBoxGeometry(0.472, 0.09, 1.86, lowPower ? 1 : 2, 0.042),
      },
    };
  });
}

function box(batch, geometry, [x, y, z], [w, h, d], color) {
  batch.add(geometry, at(x, y, z).scale(V(w, h, d)), () => color);
}

function member(batch, geometry, a, b, width, depth, color) {
  const axis = b.clone().sub(a);
  const length = axis.length();
  const rotation = new Quaternion().setFromUnitVectors(up, axis.divideScalar(length));
  const matrix = new Matrix4().compose(a.clone().lerp(b, 0.5), rotation, V(width, length, depth));
  batch.add(geometry, matrix, () => color);
}

function quad(batch, points, normal, color) {
  batch.quad(...points, normal, { shade: [color, color, color, color] });
}

function polygon(batch, points, transform, color, depth = 0) {
  const outline = new Shape();
  outline.moveTo(...points[0]);
  for (const point of points.slice(1)) outline.lineTo(...point);
  outline.closePath();
  const geometry = depth ? new ExtrudeGeometry(outline, {
    depth, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1,
  }) : new ShapeGeometry(outline);
  batch.add(geometry, transform, () => color);
  geometry.dispose();
}

function shell(room, ctx, m, height, belt) {
  const { shape } = ctx;
  const { width, length, door, exit } = shape;
  const half = width / 2;
  const baseShade = wallShade(height);
  const shade = (x, y, z) => baseShade(x, y, z)
    * (0.70 + 0.23 * smooth(y / 1.45) - 0.20 * smooth((y - belt + 0.8) / 0.8))
    * (0.83 + 0.17 * smooth((x + half) / width));
  sideWalls(room, shape, m.wall, { height, to: belt, metres: 1.65, shade });
  const endShade = (_x, y, z) => (0.54 + 0.36 * smooth(y / 1.5) - 0.27 * smooth((y - belt) / (height - belt)))
    * (z < length / 2 ? 0.86 : 1);
  endWalls(room, shape, m.wall, { height, metres: 1.65, shade: endShade });
  floor(room, shape, m.floor);
  reveal(room, shape, m.passage, m.floor, { y: 0 });
  if (m.floorCoat) {
    // Let some of the engine's grazing reflection show through the satin finish.
    const coat = new Builder();
    const y = 0.0048;
    coat.quad(V(-half, y, 0), V(half, y, 0), V(half, y, length), V(-half, y, length), up);
    if (shape.reveal > 0) {
      const jamb = door.width / 2;
      coat.quad(V(-jamb, y, -shape.reveal), V(jamb, y, -shape.reveal),
        V(jamb, y, 0), V(-jamb, y, 0), up);
    }
    const mesh = new Mesh(coat.build(), m.floorCoat);
    mesh.renderOrder = -5; // After the mirror and before the painted light.
    room.add(mesh, { passThrough: true });
  }
  sideWalls(room, shape, m.paint, { from: 0, to: 0.11, inset: 0.019, shade: () => ink.coal });
  endWalls(room, shape, m.paint, { from: 0, to: 0.11, inset: 0.019, shade: () => ink.coal });

  const steel = room.batch.of(m.iron);
  const paint = room.batch.of(m.paint);
  const doorColor = exit ? ink.oxide : ink.silver;
  for (const z of exit ? [0.09, length - 0.09] : [0.09]) {
    for (const sign of [-1, 1]) {
      box(steel, m.geometry.box, [sign * (door.width / 2 + casingWidth / 2), door.height / 2, z],
        [casingWidth, door.height, 0.18], ink.black);
    }
    box(steel, m.geometry.box, [0, door.height + 0.14, z], [door.width + 2 * casingWidth, 0.28, 0.18], ink.black);
    box(paint, m.geometry.box, [0, door.height + 0.295, z], [door.width + 2 * casingWidth, 0.030, 0.18], doorColor);
  }
}

function raceStripe(room, { shape, lowPower }, m) {
  const { width, length, reveal } = shape;
  const route = room.floor(m.inlay);
  const count = lowPower ? 24 : 54;
  const lane = (t) => thresholdX - width * 0.37 * Math.sin(Math.PI * t) ** 2
    * (0.57 + 0.43 * Math.cos(2 * Math.PI * (t - 0.30)));
  for (const [from, to, color] of [[-0.08, 0.08, ink.oxide], [0.11, 0.13, ink.cream]]) {
    const p = (t, offset) => V(lane(t) + offset, inlayY, length * t);
    for (let i = 0; i < count; i++) {
      const a = i / count;
      const b = (i + 1) / count;
      quad(route, [p(a, from), p(a, to), p(b, to), p(b, from)], up, color);
    }
    if (reveal > 0) {
      const a = p(0, from);
      const b = p(0, to);
      quad(route, [a.clone().setZ(-reveal), b.clone().setZ(-reveal), b, a], up, color);
    }
  }
}

function clerestory(room, ctx, m, belt, height, hangTop) {
  const { shape } = ctx;
  const { length, width } = shape;
  const half = width / 2;
  const paint = room.batch.of(m.paint);
  const steel = room.batch.of(m.iron);
  const luminous = room.passThrough(m.slot);
  const light = room.passThrough(m.shaft);
  const wallTop = belt - 0.01;
  // Leave the whole hang zone clear, including the tops of the labels.
  const wallBottom = Math.max(hangTop + 0.16, wallTop - 1);
  const bands = (sign, points, color, inset = 0.012) => quad(paint,
    points.map(([z, y]) => V(sign * (half - inset), y, z)), V(-sign, 0, 0), color);

  for (const sign of [-1, 1]) {
    const base = sign === -1 ? ink.black : ink.steel;
    bands(sign, [[0, belt], [length, belt], [length, height], [0, height]], base);
    bands(sign, [[0, height - 0.31], [length, height - 0.85], [length, height - 0.12], [0, height - 0.04]],
      sign === 1 ? ink.cream : ink.coal, 0.020);
    bands(sign, [[0, belt + 0.035], [length, belt + 0.035], [length, belt + 0.315], [0, belt + 0.125]],
      sign === 1 ? ink.red : ink.silver, 0.025);
    bands(sign, [[0, belt + 0.15], [length, belt + 0.35], [length, belt + 0.414], [0, belt + 0.18]],
      sign === 1 ? ink.coal : ink.teal, 0.026);
  }

  // The aperture is recessed behind a projecting head and sill.
  const slots = [0.18, ...shape.rhythm.filter((z) => z > 1 && z < length - 1), length - 0.18];
  for (let i = 0; i < slots.length - 1; i++) {
    const a = slots[i];
    const span = slots[i + 1] - a;
    if (span < 1.05) continue;
    const s0 = a + span * 0.10;
    const s1 = a + span * 0.67;
    const y = belt + 0.59;
    const x = -half + 0.033;
    luminous.quad(V(x, y - 0.10, s0), V(x, y - 0.10, s1), V(x, y + 0.10, s1),
      V(x, y + 0.10, s0), V(1, 0, 0));
    box(steel, m.geometry.box, [x + 0.098, y + 0.125, (s0 + s1) / 2], [0.25, 0.050, s1 - s0 + 0.18], ink.black);
    box(steel, m.geometry.box, [x + 0.098, y - 0.125, (s0 + s1) / 2], [0.25, 0.050, s1 - s0 + 0.18], ink.silver);
    const z0 = a + span * 0.05;
    const z1 = a + span * 0.65;
    const w = span * 0.24;
    const floorEdge = half - 0.016;
    const wallEdge = half - 0.009;
    light.quad(V(-half * 0.61, lightY, z0), V(-half * 0.61, lightY, z0 + w),
      V(floorEdge, lightY, z1 + w), V(floorEdge, lightY, z1), up, { uvs: [[0, 0], [1, 0], [1, 0.62], [0, 0.62]] });
    if (wallBottom >= wallTop) continue;
    const zTop = z0 + span * 0.34;
    const zBottom = zTop + (z1 - zTop) * (wallTop - wallBottom) / (wallTop - lightY);
    light.quad(V(wallEdge, wallBottom, zBottom), V(wallEdge, wallBottom, zBottom + w),
      V(wallEdge, wallTop, zTop + w), V(wallEdge, wallTop, zTop), V(-1, 0, 0), { uvs: uv });
  }
}

function hangarRoof(room, ctx, m, height) {
  const { shape, lowPower } = ctx;
  const { width, length } = shape;
  const half = width / 2;
  const paint = room.batch.of(m.paint);
  const steel = room.batch.of(m.iron);
  const boxGeo = m.geometry.box;
  const slope = (z) => 1.92 - 0.49 * z / length;
  const roof = (x, z) => height + slope(z) * (1 - Math.abs(x) / half);
  const slot = 0.13;
  const ceilingPoint = (x, z, drop = 0) => V(x, roof(x, z) - drop, z);

  // The long folded sheets narrow vertically toward the far gable.
  for (const sign of [-1, 1]) {
    for (const [a, b, color] of [[slot, half * 0.43, ink.black], [half * 0.43, half * 0.82, ink.cream],
      [half * 0.82, half, ink.steel]]) {
      quad(paint, [ceilingPoint(sign * a, 0), ceilingPoint(sign * b, 0),
        ceilingPoint(sign * b, length), ceilingPoint(sign * a, length)], down, color);
    }
    member(steel, boxGeo, ceilingPoint(sign * 0.21, 0.012, 0.08),
      ceilingPoint(sign * 0.21, length - 0.012, 0.08), 0.13, 0.19, ink.coal);
  }
  quad(room.passThrough(m.light), [ceilingPoint(-slot, 0), ceilingPoint(slot, 0),
    ceilingPoint(slot, length), ceilingPoint(-slot, length)], down, ink.cream);

  // Close both gables with their individually pitched cross-section.
  for (const z of [0, length]) {
    polygon(paint, [[-half, height], [0, roof(0, z)], [half, height]],
      at(0, 0, z, z === 0 ? 0 : Math.PI), ink.black);
  }

  // Rolled-steel portals rake forward, with the roof blades staggered between them.
  const portal = (x, z) => ceilingPoint(x, z + 0.49, 0.13);
  for (const z of shape.rhythm) {
    if (z < 0.32 || z + 0.62 >= length) continue;
    for (const sign of [-1, 1]) {
      const x = sign * (half - 0.105);
      const foot = V(x, 0.08, z);
      const eave = portal(x, z);
      const clear = ctx.spots.every((spot) => Math.sign(spot.position.x) !== sign || spot.wall === 'end'
        || Math.abs(spot.position.z - (z + 0.22)) > spot.width / 2 + 0.74);
      const start = clear ? foot : V(x, height - 0.75, z + 0.43);
      member(steel, boxGeo, start, eave, 0.20, 0.29, ink.black);
      if (clear) box(steel, boxGeo, [x, 0.069, z], [0.21, 0.138, 0.46], ink.steel);
      const crown = ceilingPoint(sign * 0.26, z + 0.49, 0.055);
      member(steel, boxGeo, eave, crown, 0.18, 0.26, ink.black);
    }
  }

  const spacing = shape.rhythm.length > 1 ? shape.rhythm[1] - shape.rhythm[0] : 4.6;
  const count = Math.max(3, Math.round(length / spacing * (lowPower ? 1.6 : 2.1)));
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const z = 0.22 + (length - 1.30) * (1.22 * t - 0.22 * t * t);
    const rake = Math.min(1.12 - t * 0.35, length - z - 0.45);
    const depth = 0.93 - 0.20 * t;
    const red = i % 2 === 1;
    for (const sign of [-1, 1]) {
      const outer = ceilingPoint(sign * (half - 0.012), z);
      const inner = ceilingPoint(sign * 0.28, z + rake, 0.035);
      const innerLip = ceilingPoint(sign * 0.28, z + rake + 0.35, 0.24);
      const knee = ceilingPoint(sign * half * 0.65, z + rake * 0.76, depth);
      const end = ceilingPoint(sign * (half - 0.012), z + 0.35, 0.15);
      quad(paint, [outer, inner, innerLip, knee], down, red ? ink.finRed : ink.cream);
      quad(paint, [outer, knee, end, end], down, red ? ink.oxide : ink.silver);
      quad(paint, [end, knee, innerLip, innerLip.clone().setY(innerLip.y + 0.19)], near, ink.black);
    }
  }
}

function arc(batch, matrix, cx, cy, rx, ry, from, to, thickness, color, steps) {
  const p = (angle, scale) => V(cx + rx * scale * Math.cos(angle), cy + ry * scale * Math.sin(angle), 0)
    .applyMatrix4(matrix);
  for (let i = 0; i < steps; i++) {
    const a = from + (to - from) * i / steps;
    const b = from + (to - from) * (i + 1) / steps;
    quad(batch, [p(a, 1), p(b, 1), p(b, 1 - thickness), p(a, 1 - thickness)], far, color);
  }
}

function mural(room, ctx, m, height, belt) {
  const { shape, lowPower } = ctx;
  const { width, length } = shape;
  const half = width / 2;
  const endTop = ctx.spots.reduce((top, spot) => spot.wall === 'end'
    ? Math.max(top, spot.position.y + spot.height / 2) : top, 0);
  const low = Math.max(belt + 0.18, endTop + 0.55, shape.exit ? shape.door.height + 0.39 : 0);
  const span = height - low;
  const paint = room.batch.of(m.paint);
  const layer = (offset) => at(0, low, length - offset, Math.PI);
  const plane = (x, y) => [x * half, y * span];
  const patch = (points, offset, color) => polygon(paint, points.map(([x, y]) => plane(x, y)), layer(offset), color);
  patch([[-1, 0.06], [0.23, 0.38], [1, 0.95], [1, 1.01], [-0.18, 1.01], [-1, 0.51]], 0.016, ink.coal);
  patch([[-1, 0.17], [-0.16, 0.50], [1, 0.78], [1, 0.90], [-0.24, 0.72], [-1, 0.35]], 0.020, ink.red);
  patch([[-1, 0.68], [-0.43, 0.39], [0.19, 0.36], [1, 0.57], [1, 0.66], [0.17, 0.53], [-0.48, 0.60], [-1, 0.95]],
    0.023, ink.cream);
  patch([[-1, 0.075], [0.34, 0.26], [1, 0.53], [1, 0.56], [0.34, 0.32], [-1, 0.11]], 0.027, ink.teal);

  const final = ctx.index === ctx.count - 1;
  const center = final ? 0 : 0.18 * half;
  const radiusX = Math.min(half * 0.40, 1.70);
  const radiusY = final ? 0.74 : 0.80;
  const y = final ? span + propellerHeight
    : Math.max(span * 0.82, shape.door.height + 0.27 + radiusY - low);
  const detail = lowPower ? 16 : 28;
  // A propeller disc: each track is three unequal arcs, turned well past the last
  // so no gap runs through all three (aligned gaps read as a letter).
  const tracks = [[1, 0.18, ink.oxide], [0.76, 0.15, ink.cream], [0.58, 0.32, ink.red]];
  const discPlane = layer(0.032);
  for (const [i, [radius, thickness, color]] of tracks.entries()) {
    const turn = 0.35 + i * 2.2;
    for (const [from, to] of [[0, 2.45], [2.8, 4.15], [4.55, 5.9]]) {
      arc(paint, discPlane, center, y, radiusX * radius, radiusY * radius,
        turn + from, turn + to, thickness, color, detail);
    }
  }
  if (final) arc(paint, layer(0.041), center, y, radiusX * 0.33, radiusY * 0.36, 0, Math.PI * 2, 1, ink.coal, detail);
}

function propeller(room, ctx, m, height) {
  if (ctx.index !== ctx.count - 1) return;
  const { shape, lowPower } = ctx;
  const z = shape.length - 0.29;
  const center = height + propellerHeight;
  const rotor = new Batch();
  const blades = rotor.of(m.iron);
  const blade = [[0.09, -0.07], [0.33, -0.14], [0.68, -0.13], [0.87, 0.01],
    [0.79, 0.115], [0.47, 0.145], [0.13, 0.065]];
  for (let i = 0; i < 3; i++) {
    const transform = new Matrix4().makeRotationZ(i * 2 * Math.PI / 3).multiply(new Matrix4().makeRotationY(Math.PI));
    polygon(blades, blade, transform, ink.silver, 0.023);
    polygon(blades, [[0.66, -0.13], [0.68, -0.13], [0.87, 0.01], [0.79, 0.115], [0.70, 0.124]],
      transform.clone().setPosition(0, 0, -0.028), ink.oxide);
  }
  const mount = room.batch.of(m.iron);
  const drum = new CylinderGeometry(1, 1, 1, lowPower ? 20 : 40);
  for (const [diameter, depth, offset, color] of [[0.61, 0.18, 0.19, ink.black],
    [0.43, 0.15, 0.06, ink.steel], [0.16, 0.09, -0.065, ink.silver]]) {
    mount.add(drum, at(0, center, z + offset, 0, Math.PI / 2).scale(V(diameter, depth, diameter)), () => color);
  }
  drum.dispose();
  const group = new Group();
  group.position.set(0, center, z);
  group.add(...rotor.meshes());
  room.add(group, { update(frame) { group.rotation.z = frame.time * 0.15 + 0.13; } });
}

function benches(room, ctx, m) {
  const steel = room.batch.of(m.iron);
  const seat = room.batch.of(m.paint);
  const shadow = room.passThrough(m.shadow);
  const { tube, cushion } = m.geometry;
  const leather = new Color(0x562920);
  for (const { x, z } of ctx.benches) {
    seat.add(cushion, at(x, 0.427, z), (_x, y) => y > 0.43 ? leather : ink.coal);
    for (const side of [-1, 1]) {
      const edge = x + side * 0.168;
      const foot = V(edge, 0.035, z - 0.61);
      const tail = V(edge, 0.035, z + 0.60);
      const top = V(edge, 0.366, z - 0.40);
      member(steel, tube, foot, tail, 0.027, 0.027, ink.steel);
      member(steel, tube, tail, top, 0.030, 0.030, ink.silver);
      member(steel, tube, V(edge, 0.366, z - 0.78), V(edge, 0.366, z + 0.79), 0.033, 0.033, ink.black);
    }
    shadow.quad(V(x - 0.63, lightY + 0.002, z - 1.18), V(x + 0.63, lightY + 0.002, z - 1.18),
      V(x + 0.63, lightY + 0.002, z + 1.18), V(x - 0.63, lightY + 0.002, z + 1.18), up, { uvs: uv });
  }
}

function entranceText(room, { shape, wing, index, lowPower }) {
  const blurb = wing.wallText?.trim();
  if (index !== 0 || !blurb) return;
  const casingEdge = shape.door.width / 2 + casingWidth;
  const wallEdge = shape.width / 2;
  const inset = 0.32;
  const width = Math.min(2.04, wallEdge - casingEdge - 2 * inset);
  if (width <= 0) return;

  const size = lowPower ? 512 : 1024;
  const map = canvasTexture(size, size, (g) => {
    g.scale(size / 1024, size / 1024);
    g.fillStyle = '#181b1d';
    g.textBaseline = 'top';
    g.font = `600 164px ${SERIF}`;
    g.fillText(wing.title, 8, 8, 1008);
    g.fillRect(8, 176, 120, 4);

    const words = blurb.split(/\s+/);
    const layout = (fontSize) => {
      g.font = `600 ${fontSize}px system-ui, sans-serif`;
      const lines = [words[0]];
      for (const word of words.slice(1)) {
        const i = lines.length - 1;
        const next = `${lines[i]} ${word}`;
        if (g.measureText(next).width > 1008) lines.push(word);
        else lines[i] = next;
      }
      return lines;
    };
    const top = 222;
    let fontSize = 108;
    let lines = layout(fontSize);
    while (lines.length * fontSize * 1.17 > 1024 - top && fontSize > 48) {
      fontSize -= 4;
      lines = layout(fontSize);
    }
    const leading = fontSize * 1.17;
    const maxLines = Math.floor((1024 - top) / leading);
    if (lines.length > maxLines) {
      lines.length = maxLines;
      lines[maxLines - 1] += '…';
    }
    for (const [i, line] of lines.entries()) {
      g.fillText(line, 8, top + i * leading, 1008);
    }
  });
  const text = new Mesh(new PlaneGeometry(width, width), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false,
  }));
  text.position.set((wallEdge + casingEdge) / 2, 1.99, 0.019);
  room.add(text, { passThrough: true });
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0xc3c6c5, fogDensity: 0.006, exposure: 1.02, bloom: 0.17 },
  build(ctx) {
    const room = new RoomBuilder();
    const { shape } = ctx;
    const sideTop = ctx.spots.reduce((top, spot) => spot.wall === 'end'
      ? top : Math.max(top, spot.position.y + spot.height / 2), 0);
    const belt = Math.max(3.52, sideTop + 0.42);
    const height = Math.max(shape.minHeight, shape.door.height + 0.95, belt + 1.22);
    const m = materials(ctx.lowPower);
    shell(room, ctx, m, height, belt);
    raceStripe(room, ctx, m);
    let hangTop = 0;
    hangWorks(room, ctx, {
      profile: 'flat', barWidth: 0.028, frameMaterial: m.frame, labelTint: 0xf3eee3,
      wallHeight: height, washColor: 0xfffcf6, washGain: 0.44, poolGain: 0, falloff: 0.035,
      ornament(spot, { height: frameHeight, label }) {
        if (spot.wall === 'end') return;
        const labelTop = label.position.y + label.geometry.parameters.height / 2;
        hangTop = Math.max(hangTop, spot.position.y + frameHeight / 2, labelTop);
      },
    });
    clerestory(room, ctx, m, belt, height, hangTop);
    hangarRoof(room, ctx, m, height);
    mural(room, ctx, m, height, belt);
    propeller(room, ctx, m, height);
    benches(room, ctx, m);
    entranceText(room, ctx);
    return room.finish();
  },
});
