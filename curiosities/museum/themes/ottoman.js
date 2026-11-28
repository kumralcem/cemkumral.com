import {
  BoxGeometry, Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SERIF } from 'gewolbetour';
import {
  air, at, cached, canvasTexture, ceiling, ceilingProfile, endWalls, fibres, floor, gables, glow,
  hangWorks, lit, paintCloth, paintPlanks, paintPlaster, reveal, ribs, rng, RoomBuilder, scallop,
  shellHeight, sideWalls, softDisc, speckle, surfaceTextures, wallShade, walls,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const cube = new BoxGeometry();
const tau = 2 * Math.PI;
const floorY = 0.001;
const runnerY = 0.006;
const rugBorder = 30 / 256;
const rugRepeat = 1.45;
const lightY = 0.008;
const projectionDrop = 0.78;
const projectionDrift = 0.28;
const doorJambOffset = 0.16;
const doorCapitalWidth = 0.312;

function box(batch, x, y, z, w, h, d, shade = 1) {
  batch.add(cube, at(x, y, z).scale(V(w, h, d)), () => shade);
}

function bar(batch, a, b, width, depth, shade = 1) {
  const delta = b.clone().sub(a);
  const along = delta.clone().normalize();
  const across = Math.abs(along.x) < 0.92 ? V(1, 0, 0) : V(0, 0, 1);
  const front = across.clone().cross(along).normalize();
  across.crossVectors(along, front);
  const matrix = new Matrix4().makeBasis(across.multiplyScalar(width), delta, front.multiplyScalar(depth));
  matrix.setPosition(a.clone().lerp(b, 0.5));
  batch.add(cube, matrix, () => shade);
}

function path(g, points, close = false) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (const point of points.slice(1)) g.lineTo(...point);
  if (close) g.closePath();
}

function star(x, y, radius, inner, points = 8, phase = 0) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const angle = phase + i * Math.PI / points;
    const r = i % 2 ? radius * inner : radius;
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
  });
}

// The octagram traces the union of two equal squares rotated by 45 degrees.
// Large stars touch on the square grid and smaller stars close the diagonal gaps.
const octagramInner = 1 / (Math.SQRT2 * Math.cos(Math.PI / 8));
const diagonalRadius = (Math.SQRT2 - 1) / 2;
function lattice(cols, rows) {
  const segments = [];
  const add = (points) => points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const outside = (axis, bound, sign) => sign * (a[axis] - bound) > 0 && sign * (b[axis] - bound) > 0;
    if (!outside(0, 0, -1) && !outside(0, cols, 1) && !outside(1, 0, -1) && !outside(1, rows, 1)) {
      segments.push([a, b]);
    }
  });
  for (let y = -1; y <= rows; y++) for (let x = -1; x <= cols; x++) {
    add(star(x + 0.5, y + 0.5, 0.5, octagramInner));
    add(star(x, y, diagonalRadius, octagramInner));
  }
  return segments;
}

function drawLattice(g, cols, rows, lineWidth) {
  g.beginPath();
  for (const [a, b] of lattice(cols, rows)) {
    g.moveTo(...a);
    g.lineTo(...b);
  }
  g.lineWidth = lineWidth;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke();
}

function friezeMap(size) {
  return canvasTexture(size, size, (g) => {
    paintPlaster(g, { color: 0x1b362d, seed: 813, variation: 0.085 });
    g.save();
    g.scale(size, size);
    g.strokeStyle = '#4c4a35';
    drawLattice(g, 1, 1, 0.027);
    g.strokeStyle = '#796848';
    drawLattice(g, 1, 1, 0.011);
    g.restore();
    speckle(g, rng('ottoman/frieze-wear'), { count: size * 9, size: 2, opacity: 0.28 });
  }, { repeat: true });
}

function projectionMap(size) {
  return canvasTexture(size, Math.round(size * 2 / 3), (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.save();
    g.filter = `blur(${w * 0.012}px)`;
    g.globalCompositeOperation = 'destination-out';
    g.scale(w / 3, h / 2);
    drawLattice(g, 3, 2, 0.14);
    g.restore();

    // Feather the sides independently of the shadows cast by the screen.
    g.globalCompositeOperation = 'destination-in';
    for (const [x, y] of [[w, 0], [0, h]]) {
      const fade = g.createLinearGradient(0, 0, x, y);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(0.115, '#fff');
      fade.addColorStop(0.88, '#fff');
      fade.addColorStop(1, 'transparent');
      g.fillStyle = fade;
      g.fillRect(0, 0, w, h);
    }
  });
}

function rosetteMap(size) {
  return canvasTexture(size, size, (g) => {
    g.scale(size / 256, size / 256);
    for (const [radius, color] of [[119, '#29201b'], [114, '#796144'], [111, '#32291e'], [102, '#27352a']]) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(128, 128, radius, 0, tau);
      g.fill();
    }
    for (const [radius, color, line] of [[95, '#ac8754', 2.5], [83, '#7e6944', 1.7], [38, '#9b7850', 2.1]]) {
      path(g, star(128, 128, radius, octagramInner), true);
      g.strokeStyle = color;
      g.lineWidth = line;
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i + 0.5) * tau / 8;
      path(g, star(128 + 60 * Math.cos(angle), 128 + 60 * Math.sin(angle), 19, 0.38, 4, angle), true);
      g.fillStyle = '#83664a';
      g.fill();
    }
  });
}

function tileMap(size) {
  return canvasTexture(size, size / 2, (g, w, h) => {
    g.scale(w / 256, h / 128);
    g.fillStyle = '#a29a85';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#eee7d7';
    g.fillRect(1.5, 0, 253, 128);
    const cobalt = '#304f86';
    const turquoise = '#39847f';
    for (const y of [6, 118]) {
      g.fillStyle = cobalt;
      g.fillRect(1.5, y, 253, 4);
    }
    for (const y of [14, 112]) {
      g.fillStyle = turquoise;
      g.fillRect(1.5, y, 253, 2);
    }

    g.strokeStyle = cobalt;
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(120, 106);
    g.quadraticCurveTo(125, 83, 136, 67);
    g.stroke();

    for (const side of [-1, 1]) {
      g.save();
      g.translate(120, 102);
      g.scale(side, 1);
      g.beginPath();
      g.moveTo(1, 0);
      g.bezierCurveTo(24, -26, 53, -43, 86, -42);
      g.bezierCurveTo(63, -34, 63, -12, 31, -12);
      g.quadraticCurveTo(16, -12, 1, 0);
      g.closePath();
      g.fillStyle = turquoise;
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(92, -39);
      g.quadraticCurveTo(103, -53, 111, -50);
      g.quadraticCurveTo(109, -41, 92, -39);
      g.fillStyle = cobalt;
      g.fill();
      g.restore();
    }

    g.beginPath();
    g.moveTo(133, 71);
    g.bezierCurveTo(103, 61, 116, 42, 99, 31);
    g.quadraticCurveTo(118, 33, 129, 48);
    g.quadraticCurveTo(128, 32, 144, 22);
    g.quadraticCurveTo(151, 36, 146, 48);
    g.quadraticCurveTo(161, 37, 173, 38);
    g.bezierCurveTo(155, 50, 159, 65, 133, 71);
    g.fillStyle = cobalt;
    g.fill();
    g.beginPath();
    g.moveTo(135, 65);
    g.quadraticCurveTo(128, 54, 142, 34);
    g.quadraticCurveTo(147, 52, 135, 65);
    g.fillStyle = '#bd594d';
    g.fill();
  }, { repeat: true });
}

const medallion = [
  [0, -1], [0.32, -0.7], [0.58, -0.7], [0.58, -0.42], [0.83, -0.42], [1, 0],
  [0.83, 0.42], [0.58, 0.42], [0.58, 0.7], [0.32, 0.7], [0, 1], [-0.32, 0.7],
  [-0.58, 0.7], [-0.58, 0.42], [-0.83, 0.42], [-1, 0], [-0.83, -0.42], [-0.58, -0.42],
  [-0.58, -0.7], [-0.32, -0.7],
];

function rugMotif(g, x, y, rx, ry, color, outline) {
  path(g, medallion.map(([u, v]) => [x + u * rx, y + v * ry]), true);
  g.fillStyle = color;
  g.fill();
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = 0.85;
    g.stroke();
  }
}

function rugMap(size) {
  return canvasTexture(size, size / 2, (g) => {
    g.scale(size / 256, size / 256);
    const field = 256 * rugBorder;
    g.fillStyle = '#592b2c';
    g.fillRect(0, 0, 256, 128);
    g.save();
    g.beginPath();
    g.rect(field, 0, 256 - 2 * field, 128);
    g.clip();
    const cell = (256 - 2 * field) / 6;
    for (let row = -1; row <= 4; row++) {
      const y = row * 32;
      for (let col = -1; col <= 6; col++) {
        const x = field + cell * (col + (row & 1) * 0.5);
        rugMotif(g, x, y, 13.5, 12.8, '#382734');
        rugMotif(g, x, y, 10.9, 10.2, '#393748', '#765741');
        rugMotif(g, x, y, 5.8, 5.1, '#825f49');
        g.fillStyle = '#a88f74';
        g.fillRect(x - 1.3, y - 1.4, 2.6, 2.8);
        rugMotif(g, x + cell * 0.5, y, 3.6, 4.5, '#76474a');
        rugMotif(g, x, y + 15.9, 2.8, 3.5, '#7b5947');
      }
    }
    g.restore();

    // The same strip wraps around all four sides of the runner.
    for (const [start, width, color] of [
      [0, 2.7, '#3f282b'], [2.7, 1.2, '#8b684e'], [3.9, 3, '#693b38'],
      [6.9, 1, '#7d5f47'], [7.9, 15.2, '#302f41'], [23.1, 1, '#88674d'],
      [24.1, 3, '#6c3b39'], [27.1, 1.2, '#8b684e'], [28.3, 1.7, '#482d33'],
    ]) {
      g.fillStyle = color;
      g.fillRect(start, 0, width, 128);
    }
    for (let y = 0; y < 128; y += 32) {
      path(g, [[15.5, y], [11, y + 6], [11, y + 10], [20, y + 22], [20, y + 26], [15.5, y + 32]]);
      g.strokeStyle = '#785d4c';
      g.lineWidth = 1.25;
      g.stroke();
      rugMotif(g, 15.5, y + 16, 4.8, 6.5, '#6c3e42', '#89664d');
      g.fillStyle = '#a2866b';
      g.fillRect(14.7, y + 15, 1.6, 2);
      rugMotif(g, 18.3, y + 6, 2, 3.8, '#8c684e');
      rugMotif(g, 12.7, y + 26, 2, 3.8, '#8c684e');
    }

    g.resetTransform();
    const random = rng('ottoman/rug-weft');
    for (let y = 0; y < size / 2; y += 2) {
      g.fillStyle = random() < 0.5 ? 'rgba(16,9,13,0.12)' : 'rgba(231,212,187,0.065)';
      g.fillRect(0, y, size, 1);
    }
    fibres(g, random, { count: size * 15, length: 3.2, opacity: 0.14, width: 0.75, angle: 0, spread: 0.45 });
  }, { repeat: true });
}

function materials(lowPower) {
  return cached(`ottoman/materials/${lowPower}`, () => {
    const size = lowPower ? 512 : 768;
    const standard = (color, roughness, extras) => new MeshStandardMaterial({
      color, roughness, vertexColors: true, ...extras,
    });
    const timber = (color, seed, boards, courses, normal) => surfaceTextures(paintPlanks, {
      size, lowPower, normal: lowPower ? 0 : normal, paint: { color, seed, boards, courses, grain: 0.13, seam: 0.012 },
    });
    const screenMap = canvasTexture(192, 128, (g, w, h) => {
      const light = g.createRadialGradient(w * 0.57, h * 0.58, h * 0.06, w * 0.57, h * 0.58, w * 0.70);
      light.addColorStop(0, '#ffddb0');
      light.addColorStop(0.45, '#e9ae70');
      light.addColorStop(1, '#a8653d');
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
    });
    const lanternMap = canvasTexture(64, 128, (g, w, h) => {
      const glass = g.createLinearGradient(0, 0, 0, h);
      for (const [stop, color] of [
        [0, '#774529'], [0.23, '#d78c42'], [0.44, '#ffcf7d'], [0.60, '#fff1c4'],
        [0.73, '#edac61'], [0.9, '#af7141'], [1, '#926239'],
      ]) glass.addColorStop(stop, color);
      g.fillStyle = glass;
      g.fillRect(0, 0, w, h);
    });

    return {
      wall: standard(0xffffff, 0.97, surfaceTextures(paintPlaster, {
        size, lowPower, normal: lowPower ? 0 : 0.9, paint: { color: 0x1e4536, seed: 936, variation: 0.10 },
      })),
      timber: standard(0x3e2d22, 0.84),
      boards: standard(0xffffff, 0.85, timber(0x3e3024, 181, 10, 1, 0)),
      floor: standard(0xffffff, 0.62, timber(0x3c2f27, 912, 9, 1, 0.85)),
      green: standard(0x20392e, 0.8),
      gold: standard(0x927348, 0.68, { metalness: 0.22 }),
      frame: standard(0xd6a364, 0.38, { metalness: 0.35 }),
      frieze: standard(0xffffff, 0.93, { map: friezeMap(size) }),
      tile: standard(0xffffff, 0.42, { map: tileMap(256) }),
      carpet: standard(0xffffff, 0.98, { map: rugMap(size) }),
      rosette: new MeshBasicMaterial({ color: 0x978776, map: rosetteMap(lowPower ? 256 : 512), transparent: true, alphaTest: 0.4 }),
      cushion: standard(0xffffff, 0.98, surfaceTextures(paintCloth, {
        size: 256, lowPower, paint: { color: 0x4f6550, felt: false, threads: 62, variation: 0.10, weave: 0.14 },
      })),
      screen: standard(0x58412c, 0.76),
      glass: new MeshBasicMaterial({ color: new Color().setScalar(1.45), map: screenMap }),
      lantern: new MeshBasicMaterial({ color: new Color(0xffe8bc).multiplyScalar(1.8), map: lanternMap }),
      lampHalo: glow(0xffad5f, 0.16),
      windowPool: lit(0xffd398, 1.65, projectionMap(lowPower ? 256 : 512)),
      floorPool: lit(0xffd3a7, 1.15),
      doorPool: lit(0xffdaae, 2.05),
      pictureWash: lit(0xfff4e3, 1.9, scallop()),
      screenWash: lit(0xffd39b, 0.73),
      shadow: new MeshBasicMaterial({ color: 0x140f0a, map: softDisc(), transparent: true, opacity: 0.5, depthWrite: false }),
    };
  });
}

// Relative bearings on the circles meet at 120 degrees on each side.
// The short lower radius lets the arch rise steeply from the pier before
// sweeping inward on the longer radius, with a point where the sides meet.
function arch(halfWidth, spring, steps) {
  const lowerRadius = halfWidth * 0.2;
  const upperRadius = halfWidth * 2.65;
  const joint = tau / 3;
  const lowerX = lowerRadius - halfWidth;
  const upperX = lowerX + (lowerRadius - upperRadius) * Math.cos(joint);
  const upperY = spring + (lowerRadius - upperRadius) * Math.sin(joint);
  const apex = Math.acos(-upperX / upperRadius);
  const side = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = Math.PI + (joint - Math.PI) * i / steps;
    return [lowerX + lowerRadius * Math.cos(angle), spring + lowerRadius * Math.sin(angle)];
  });
  for (let i = 1; i <= steps; i++) {
    const angle = joint + (apex - joint) * i / steps;
    side.push([upperX + upperRadius * Math.cos(angle), upperY + upperRadius * Math.sin(angle)]);
  }
  side[0] = [-halfWidth, spring];
  side[side.length - 1][0] = 0;
  return side.concat(side.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
}

function panel(batch, point, normal, x0, y0, x1, y1, uvs = uv, shade) {
  batch.quad(point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1), normal, { uvs, shade });
}

function frieze(room, shape, m, height) {
  const bottom = height - 1.47;
  const top = height - 0.23;
  const left = -shape.width / 2;
  const right = -left;
  const cell = (top - bottom) / 2;
  const material = room.batch.of(m.frieze);
  const wood = room.batch.of(m.green);
  const gold = room.batch.of(m.gold);
  const band = (a, b, side) => {
    const x = side * right;
    const point = (z, y) => V(x - side * 0.178, y, z);
    panel(material, point, V(-side, 0, 0), a, bottom, b, top,
      [[a / cell, 0], [b / cell, 0], [b / cell, 2], [a / cell, 2]], [0.88, 0.88, 0.64, 0.64]);
  };
  const boundaries = [0, ...shape.rhythm, shape.length];
  const windowWidth = cell * 3;
  const openings = [];
  for (let i = 1; i < boundaries.length; i++) {
    const start = boundaries[i - 1];
    const end = boundaries[i];
    const center = (start + end) / 2;
    const landing = center + top / projectionDrop * projectionDrift;
    if (i % 2 === 0 && end - start > windowWidth + 0.54 && landing + windowWidth / 2 < shape.length - 0.1) {
      openings.push(center);
      band(start, center - windowWidth / 2, -1);
      band(center + windowWidth / 2, end, -1);
    } else {
      band(start, end, -1);
    }
  }
  band(0, shape.length, 1);
  for (const x of [left, right]) {
    const ix = x - Math.sign(x) * 0.102;
    const z = shape.length / 2;
    for (const y of [bottom - 0.034, top + 0.034]) {
      box(wood, ix, y, z, 0.204, 0.068, shape.length);
      box(gold, x - Math.sign(x) * 0.199, y, z, 0.012, 0.014, shape.length, 0.72);
    }
  }
  return { bottom, top, width: windowWidth, openings };
}

function screens(room, ctx, m, band) {
  const { shape } = ctx;
  const { bottom, top, width, openings } = band;
  const source = -shape.width / 2;
  const wood = room.batch.of(m.screen);
  const trim = room.batch.of(m.green);
  const gold = room.batch.of(m.gold);
  const bright = room.batch.of(m.glass);
  const patch = room.passThrough(m.windowPool);
  const wash = room.passThrough(m.screenWash);
  const facing = V(1, 0, 0);
  const inside = ([u, v]) => u >= -0.0001 && u <= 3.0001 && v >= -0.0001 && v <= 2.0001;
  const cells = lattice(3, 2).filter(([a, b]) => inside(a) && inside(b));
  for (const center of openings) {
    const left = center - width / 2;
    const right = center + width / 2;
    const pane = (z, y) => V(source + 0.012, y, z);
    panel(bright, pane, facing, left, bottom, right, top);
    for (const z of [left, right]) {
      box(trim, source + 0.104, (bottom + top) / 2, z, 0.174, top - bottom, 0.092);
      box(gold, source + 0.198, (bottom + top) / 2, z, 0.016, top - bottom, 0.015, 0.86);
    }
    box(trim, source + 0.133, bottom - 0.026, center, 0.266, 0.081, width + 0.18);
    const cell = width / 3;
    const vertex = ([u, v]) => V(source + 0.153, bottom + v * cell, left + u * cell);
    for (const [a, b] of cells) bar(wood, vertex(a), vertex(b), 0.055, 0.078);
    const ground = (u, v) => {
      const distance = (bottom + (top - bottom) * v) / projectionDrop;
      return V(source + distance, lightY, left + width * u + distance * projectionDrift);
    };
    const limit = Math.min(1, (shape.width * projectionDrop - bottom) / (top - bottom));
    if (limit > 0) {
      patch.quad(ground(0, 0), ground(1, 0), ground(1, limit), ground(0, limit), up, {
        uvs: [[0, 0], [1, 0], [1, limit], [0, limit]],
      });
    }
    panel(wash, (z, y) => V(source + 0.008, y, z), facing,
      left - 0.85, bottom - 1.35, right + 0.85, bottom + 0.31);
  }

  if (openings.length) {
    air(room, ctx, { size: 0.022, opacity: 0.38, drift: 0.075, fall: 0.007, color: 0xffdbac }, {
      height: top,
      amount: openings.length * 32,
      spawn(random, i) {
        const distance = 1.2 + random() * Math.min(4.2, shape.width - 1.4);
        const y = bottom + random() * (top - bottom) - distance * projectionDrop;
        return [source + distance, Math.max(0.16, y), openings[i % openings.length] + distance * projectionDrift + (random() - 0.5) * width];
      },
    });
  }
}

function architecture(room, ctx, m, profile) {
  const { shape, lowPower } = ctx;
  const { height, points } = profile;
  const half = shape.width / 2;
  const wood = room.batch.of(m.timber);
  const green = room.batch.of(m.green);
  const gold = room.batch.of(m.gold);
  const levels = wallShade(height);
  const lines = [0.24, ...shape.rhythm, shape.length - 0.24].filter((z, i, all) =>
    z > 0.18 && z < shape.length - 0.18 && (i === 0 || z - all[i - 1] > 0.34));
  ribs(room, m.timber, profile, lines, { width: 0.28, depth: 0.255, metres: 1.3 });

  const offsetArch = (distance) => points.map(([x, y], i) => {
    const before = profile.normals[Math.max(0, i - 1)][i === 0 ? 0 : 1];
    const after = profile.normals[Math.min(i, points.length - 2)][i === points.length - 1 ? 1 : 0];
    const scale = distance / (1 + before[0] * after[0] + before[1] * after[1]);
    return [x + (before[0] + after[0]) * scale, y + (before[1] + after[1]) * scale];
  });
  const insideEdge = offsetArch(0.179);
  const outsideEdge = offsetArch(0.157);
  const addArchEdge = (z, normal, inner, outer) => {
    const point = ([x, y]) => V(x, y, z);
    for (let i = 0; i < inner.length - 1; i++) {
      gold.quad(point(inner[i]), point(inner[i + 1]), point(outer[i + 1]), point(outer[i]), normal,
        { shade: [0.72, 0.72, 0.78, 0.78] });
    }
  };

  for (const z of lines) {
    addArchEdge(z - 0.141, V(0, 0, -1), insideEdge, outsideEdge);
    addArchEdge(z + 0.141, V(0, 0, 1), insideEdge, outsideEdge);
    for (const side of [-1, 1]) {
      const x = side * (half - 0.107);
      const bottom = 0.16;
      const top = height - 0.14;
      wood.add(cube, at(x, (bottom + top) / 2, z).scale(V(0.214, top - bottom, 0.254)), levels);
      box(green, x - side * 0.120, (bottom + top) / 2, z, 0.026, top - bottom - 0.41, 0.151, 0.88);
      box(green, x - side * 0.017, 0.18, z, 0.24, 0.34, 0.37, 0.7);
      box(wood, x - side * 0.024, 0.346, z, 0.252, 0.044, 0.382, 0.74);
      box(green, x - side * 0.031, height - 0.2, z, 0.268, 0.11, 0.388);
      box(wood, x - side * 0.035, height - 0.1, z, 0.275, 0.075, 0.402);
      box(gold, x - side * 0.111, (bottom + top) / 2, z - 0.1, 0.013, top - bottom, 0.012, 0.76);
      box(gold, x - side * 0.111, (bottom + top) / 2, z + 0.1, 0.013, top - bottom, 0.012, 0.76);
    }
  }

  const doorHalf = shape.door.width / 2 + doorJambOffset;
  const spring = shape.door.height + 0.045;
  const surround = arch(doorHalf, spring, lowPower ? 4 : 7);
  const raise = (rise) => surround.map(([x, y]) => [x, y + rise]);
  const tympanum = room.batch.of(m.frieze);
  for (const z of shape.exit ? [0, shape.length] : [0]) {
    const side = z === 0 ? 1 : -1;
    const normal = V(0, 0, side);
    const face = z + side * 0.128;
    for (let i = 0; i < surround.length - 1; i++) {
      const [ax, ay] = surround[i];
      const [bx, by] = surround[i + 1];
      wood.quad(V(ax, ay, face), V(bx, by, face), V(bx, by + 0.21, face), V(ax, ay + 0.21, face), normal);
      wood.quad(V(ax, ay, z), V(bx, by, z), V(bx, by, face), V(ax, ay, face), down);
      const panelZ = z + side * 0.044;
      const base = shape.door.height + 0.046;
      const va = Math.max(base + 0.001, ay);
      const vb = Math.max(base + 0.001, by);
      tympanum.quad(V(ax, base, panelZ), V(bx, base, panelZ), V(bx, vb, panelZ), V(ax, va, panelZ), normal, {
        uvs: [[ax * 1.9, 0], [bx * 1.9, 0], [bx * 1.9, (vb - base) * 1.9], [ax * 1.9, (va - base) * 1.9]],
        shade: [0.74, 0.74, 0.6, 0.6],
      });
    }
    addArchEdge(face + side * 0.003, normal, surround, raise(0.023));
    addArchEdge(face + side * 0.003, normal, raise(0.166), raise(0.178));
    for (const x of [-doorHalf, doorHalf]) {
      box(wood, x, spring / 2, z + side * 0.064, 0.277, spring, 0.128);
      box(gold, x, spring / 2, face + side * 0.004, 0.018, spring, 0.012);
      box(green, x, spring - 0.062, z + side * 0.082, doorCapitalWidth, 0.105, 0.164);
    }
    box(wood, 0, shape.door.height + 0.020, z + side * 0.064, shape.door.width + 0.18, 0.04, 0.128);
    panel(room.passThrough(m.doorPool), (x, k) => V(x, lightY, z + side * k), up, -2.05, 0, 2.05, 2.8,
      [[0, 0.47], [1, 0.47], [1, 1], [0, 1]]);
  }
}

function floorFurnishings(room, ctx, m) {
  const { shape, lowPower } = ctx;
  const runner = room.floor(m.carpet);
  const half = Math.min(1.48, shape.width * 0.2);
  const from = Math.min(1.05, shape.length * 0.1);
  const to = shape.length - from;
  const border = Math.min(2 * half * rugBorder, (to - from) / 4);
  const inner = half - border;
  const point = (x, z) => V(x, runnerY, z);
  const repeat = Math.max(1, Math.round((to - from - 2 * border) / rugRepeat));
  panel(runner, point, up, -inner, from + border, inner, to - border,
    [[rugBorder, 0.125], [1 - rugBorder, 0.125], [1 - rugBorder, repeat + 0.125], [rugBorder, repeat + 0.125]]);
  const strip = (a, b, c, d, length) => {
    const repeats = Math.max(0.25, Math.round(length / rugRepeat * 4) / 4);
    const start = 0.016; // Sample just inside the selvage to avoid blending with the other edge.
    runner.quad(a, b, c, d, up, {
      uvs: [[start, 0], [start, repeats], [rugBorder, repeats], [rugBorder, 0]],
    });
  };
  for (const side of [-1, 1]) {
    strip(point(side * half, from), point(side * half, to),
      point(side * inner, to - border), point(side * inner, from + border), to - from - border);
  }
  for (const [z, inset] of [[from, from + border], [to, to - border]]) {
    strip(point(-half, z), point(half, z), point(inner, inset), point(-inner, inset), 2 * half - border);
  }
  const wood = room.batch.of(m.timber);
  const gold = room.batch.of(m.gold);
  // The end bindings are floor (clicks on them walk there) and stand proud of the pile.
  for (const z of [from, to]) box(room.floor(m.timber), 0, 0.0055, z, half * 2, 0.007, 0.021);

  const padded = room.batch.of(m.cushion);
  const cushion = new RoundedBoxGeometry(0.464, 0.15, 1.86, lowPower ? 1 : 2, 0.063);
  const bolster = new RoundedBoxGeometry(0.427, 0.087, 0.126, lowPower ? 1 : 2, 0.041);
  const shadows = room.passThrough(m.shadow);
  for (const { x, z } of ctx.benches) {
    box(wood, x, 0.168, z, 0.428, 0.31, 1.806, 0.85);
    box(wood, x, 0.299, z, 0.478, 0.058, 1.866);
    for (const side of [-1, 1]) {
      box(gold, x + side * 0.217, 0.268, z, 0.012, 0.015, 1.81, 0.69);
      padded.add(bolster, at(x, 0.468, z + side * 0.796), () => 0.83);
    }
    padded.add(cushion, at(x, 0.369, z));
    panel(shadows, (x, z) => V(x, 0.014, z), up, x - 0.65, z - 1.37, x + 0.65, z + 1.37);
  }
  cushion.dispose();
  bolster.dispose();
}

function lamps(room, ctx, m, profile) {
  const { shape, lowPower } = ctx;
  const brass = room.batch.of(m.gold);
  const glass = room.batch.of(m.lantern);
  const ceilingDecor = room.batch.of(m.rosette);
  const wood = room.batch.of(m.timber);
  const halos = room.passThrough(m.lampHalo);
  const pools = room.passThrough(m.floorPool);
  const height = Math.max(...profile.points.map(([, y]) => y));
  const bridle = height - 1.10;
  const y = height - 1.96;
  const sides = lowPower ? 10 : 18;
  const vessel = new LatheGeometry([
    [0.062, -0.27], [0.108, -0.235], [0.195, -0.181], [0.253, -0.080], [0.237, 0.019],
    [0.180, 0.104], [0.137, 0.155], [0.165, 0.219], [0.234, 0.278], [0.249, 0.304],
  ].map(([x, y]) => new Vector2(x, y)), sides);
  const hoop = new CylinderGeometry(1, 1, 1, sides, 1, true);
  const backing = new CylinderGeometry(0.842, 0.842, 0.232, lowPower ? 18 : 36);
  const collar = new CylinderGeometry(0.107, 0.086, 0.052, sides);
  // Closes the vessel from below.
  const boss = new CylinderGeometry(0.077, 0.042, 0.034, sides);
  const link = lowPower ? null : new TorusGeometry(1, 0.20, 3, 5);
  const ring = (radius, length, y, z) => brass.add(hoop, at(0, y, z).scale(V(radius, length, radius)));
  for (const [i, a] of shape.rhythm.slice(0, -1).entries()) {
    const z = (a + shape.rhythm[i + 1]) / 2;
    const capY = height - 0.23;
    wood.add(backing, at(0, capY + 0.116, z));
    panel(ceilingDecor, (x, v) => V(x, capY - 0.002, v), down, -0.90, z - 0.9, 0.90, z + 0.9);
    glass.add(vessel, at(0, y, z));
    for (const [radius, length, offset] of [[0.251, 0.032, 0.299], [0.254, 0.022, -0.086], [0.075, 0.039, -0.261]]) {
      ring(radius, length, y + offset, z);
    }
    brass.add(collar, at(0, capY - 0.023, z));
    brass.add(boss, at(0, y - 0.289, z));
    ring(0.042, 0.052, bridle, z);
    if (link) {
      const count = 18;
      const pitch = (capY - bridle) / count;
      for (let j = 0; j < count; j++) {
        brass.add(link, at(0, capY - (j + 0.5) * pitch, z, 0.38 + j % 2 * Math.PI / 2)
          .scale(V(0.014, pitch * 0.62, 0.019)), () => 0.75);
      }
    } else {
      bar(brass, V(0, capY, z), V(0, bridle, z), 0.021, 0.021, 0.78);
    }
    for (let chain = 0; chain < 3; chain++) {
      const angle = 0.4 + chain * tau / 3;
      bar(brass, V(0.249 * Math.cos(angle), y - 0.035, z + 0.249 * Math.sin(angle)),
        V(0, bridle, z), 0.016, 0.016);
    }
    for (const dir of [-1, 1]) {
      panel(halos, (x, yy) => V(x, yy, z + dir * 0.27), V(0, 0, dir), -0.61, y - 0.58, 0.61, y + 0.64);
    }
    panel(pools, (x, v) => V(x, lightY, v), up, -2.75, z - 2.16, 2.75, z + 2.16);
  }
  vessel.dispose();
  hoop.dispose();
  backing.dispose();
  collar.dispose();
  link?.dispose();
}

function entranceText(room, { shape, wing, index, lowPower }) {
  if (index !== 0 || !wing.wallText) return;
  const left = -shape.width / 2 + 0.28; // Clear the corner pier when seen along the hall.
  const right = -shape.door.width / 2 - doorJambOffset - doorCapitalWidth / 2 - 0.25;
  const width = Math.min(2.05, right - left);
  if (width <= 0) return;

  const size = lowPower ? 512 : 1024;
  const map = canvasTexture(size, size, (g) => {
    g.scale(size / 1024, size / 1024);
    g.textBaseline = 'top';
    g.fillStyle = '#f9e8c9';
    g.font = `600 128px ${SERIF}`;
    g.fillText(wing.title, 0, 16, 1024);

    const words = wing.wallText.trim().split(/\s+/);
    const top = 180;
    for (let fontSize = 112; fontSize >= 4; fontSize -= 2) {
      g.font = `600 ${fontSize}px ${SERIF}`;
      const lines = [];
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (line && g.measureText(next).width > 1024) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      lines.push(line);
      const leading = fontSize * 1.1;
      if (top + leading * lines.length > 1024) continue;
      lines.forEach((line, i) => g.fillText(line, 0, top + i * leading, 1024));
      break;
    }
  });
  const text = new Mesh(new PlaneGeometry(width, width), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  text.position.set(right - width / 2, 2.12, 0.023);
  room.add(text, { passThrough: true });
}

export default {
  atmosphere: { fog: 0x0c1511, fogDensity: 0.019, exposure: 0.93, bloom: 0.34 },

  build(ctx) {
    const { shape, lowPower } = ctx;
    const room = new RoomBuilder();
    const m = materials(lowPower);
    const height = shellHeight(shape, Math.max(5.28, shape.door.height + 0.53));
    const profile = ceilingProfile(shape, { height, points: arch(shape.width / 2, height, lowPower ? 6 : 12) });
    floor(room, shape, m.floor, { metres: 2.1, y: floorY });
    reveal(room, shape, m.green, m.floor, { metres: 2.1, y: floorY });
    walls(room, shape, m.wall, { height, metres: 1.3 });
    gables(room, shape, m.wall, profile, { metres: 1.3, shade: () => 0.64 });
    ceiling(room, shape, m.boards, profile, { metres: 1.3, shade: () => 0.68 });
    walls(room, shape, m.green, { from: 0, to: 0.13, inset: 0.029, shade: false });
    for (const side of [-1, 1]) {
      const x = side * (shape.width / 2 - 0.020);
      panel(room.batch.of(m.tile), (z, y) => V(x, y, z), V(-side, 0, 0), 0, 0.13, shape.length, 0.30,
        [[0, 0], [shape.length / 0.34, 0], [shape.length / 0.34, 1], [0, 1]], [0.68, 0.68, 0.76, 0.76]);
    }
    sideWalls(room, shape, m.green, { from: 0.30, to: 0.335, inset: 0.033, shade: false });
    endWalls(room, shape, m.green, { from: height - 0.18, to: height - 0.098, inset: 0.037, shade: false });

    const band = frieze(room, shape, m, height);
    architecture(room, ctx, m, profile);
    screens(room, ctx, m, band);
    floorFurnishings(room, ctx, m);
    lamps(room, ctx, m, profile);
    const wash = room.passThrough(m.pictureWash);
    hangWorks(room, ctx, {
      profile: 'deep cove',
      frameMaterial: m.frame,
      barWidth: ({ width, height }) => Math.min(0.082, 0.038 + Math.max(width, height) * 0.012),
      labelTint: 0xc5b69c,
      washColor: 0xfff4e3,
      washGain: 0,
      poolGain: 0.96,
      falloff: 0.11,
      ornament(spot, { place, width, height: frameHeight }) {
        const top = Math.min(height - 0.14, spot.position.y + frameHeight / 2 + 0.72);
        const bottom = Math.max(0.34, spot.position.y - frameHeight / 2 - 0.5);
        if (top <= bottom) return;
        // Put the feathered wash behind the frame, picture and label.
        const transform = place(0, -spot.position.y, 0.006);
        const half = width / 2 + 0.66;
        panel(wash, (x, y) => V(x, y, 0).applyMatrix4(transform), spot.normal, -half, bottom, half, top);
      },
    });
    entranceText(room, ctx);
    return room.finish();
  },
};
