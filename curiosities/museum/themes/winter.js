import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, LatheGeometry, MeshBasicMaterial,
  MeshStandardMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  air, airRecipes, at, cached, canvasTexture, fibres, glow, hangWorks,
  paintCloth, paintPlanks, reveal, rng, RoomBuilder, shellHeight, smooth, softDisc, surfaceTextures,
  wallText,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const front = V(0, 0, 1);
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const floorY = 0.007;
const pineRepeat = 1.96;
const sashColumns = [1 / 3, 2 / 3];
const sashRows = [0.205, 0.41, 0.61, 0.805];
const doorCasing = .119;
const workLightMargin = .15;
const stoveHalfWidth = .65;
const stoveDepth = .444;
const stoveNicheHeight = 3.36;
const barWidth = (spot) => Math.min(0.055, 0.027 + Math.max(spot.width, spot.height) * 0.011);
const matWidth = (spot) => Math.max(spot.width, spot.height) < 1.55 ? 0.067 : 0;

const shapes = () => cached('winter/shapes', () => ({
  box: new BoxGeometry(),
  cushion: new RoundedBoxGeometry(0.462, 0.087, 1.81, 2, 0.036),
  stem: new CylinderGeometry(1, 1, 1, 12),
  pear: new SphereGeometry(1, 12, 8),
  drift: new SphereGeometry(1, 8, 5),
  leg: lathe([[0, 0], [.023, 0], [.022, .023], [.015, .046], [.022, .255], [.036, .304],
    [.038, .324], [.029, .343], [.029, .383], [0, .383]], 10),
}));

function lathe(profile, segments = 40) {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);
}

function block(batch, w, h, d, x, y, z, shade = 1, ry = 0) {
  batch.add(shapes().box, at(x, y, z, ry).scale(V(w, h, d)), typeof shade === 'number' ? () => shade : shade);
}

function distemper(lowPower) {
  const size = lowPower ? 256 : 512;
  return canvasTexture(size, size, (g) => {
    g.fillStyle = '#c2c6bf';
    g.fillRect(0, 0, size, size);
    fibres(g, rng('winter/distemper'), {
      count: size * 15, length: size * 0.062, width: 1.05, opacity: 0.036, angle: Math.PI / 2, spread: 0.055,
    });
  }, { repeat: true });
}

function fabric(lowPower, runner) {
  const size = lowPower ? 256 : 512;
  return canvasTexture(size, size, (g) => {
    paintCloth(g, { color: 0xe4dfd0, seed: 140, felt: false, threads: 110, variation: 0.08, weave: 0.18 });
    const stripe = (color, x, y, w, h) => {
      g.fillStyle = color;
      g.fillRect(x * size, y * size, w * size, h * size);
    };
    if (runner) {
      const palette = ['#566c78', '#a2b0b2', '#8499a1', '#617884', '#98abb1', '#d7d8ce'];
      const bands = [
        [0, .102, 2], [.104, .112, 0], [.113, .135, 5], [.137, .165, 3], [.168, .267, 1],
        [.270, .278, 0], [.281, .360, 3], [.363, .384, 5], [.387, .445, 2],
        [.449, .520, 4], [.525, .533, 0], [.537, .579, 1], [.582, .619, 5], [.622, .730, 2],
        [.734, .754, 3], [.757, .842, 1], [.845, .857, 0], [.860, .891, 5], [.894, 1, 4],
      ];
      g.globalAlpha = 0.93;
      for (const [a, b, color] of bands) stripe(palette[color], 0, a, 1, b - a);
      g.globalAlpha = 0.50;
      for (const x of [0, 0.977]) stripe('#536470', x, 0, .023, 1);
      for (const x of [.032, .965]) stripe('#eeeade', x, 0, .003, 1);
    } else {
      g.globalAlpha = 0.62;
      for (let i = 0; i < 14; i++) {
        stripe('#54738a', i / 14, 0, .47 / 14, 1);
        stripe('#54738a', 0, i / 14, 1, .47 / 14);
      }
    }
    g.globalAlpha = 1;
    fibres(g, rng(runner ? 'winter/rags' : 'winter/check'), {
      count: size * 22, length: size * 0.014, opacity: 0.18, width: 1, angle: 0, spread: 0.08,
    });
  }, { repeat: true });
}

function ceramic(lowPower) {
  const size = lowPower ? 384 : 768;
  return canvasTexture(size, size, (g) => {
    const random = rng('winter/celadon');
    const cols = 12;
    const rows = 12;
    const pitch = size / cols;
    const joint = size / 768;
    g.fillStyle = '#aaa99c';
    g.fillRect(0, 0, size, size);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = col * pitch + joint;
      const y = row * pitch + joint;
      const edge = pitch - 2 * joint;
      const tone = Math.round(215 + random() * 8);
      g.fillStyle = `rgb(${tone - 5}, ${tone}, ${tone - 14})`;
      g.fillRect(x, y, edge, edge);
      g.fillStyle = 'rgba(255,253,232,0.48)';
      g.fillRect(x, y, edge, 2 * joint);
      g.fillRect(x, y + 2 * joint, 2 * joint, edge - 2 * joint);
      g.fillStyle = 'rgba(68,89,75,0.17)';
      g.fillRect(x + edge - joint, y + 2 * joint, joint, edge - 2 * joint);
      g.fillRect(x, y + edge - joint, edge, joint);
    }
  }, { repeat: true });
}

function landscape(lowPower) {
  const size = lowPower ? 384 : 768;
  return canvasTexture(size, size, (target, w, h) => {
    const source = document.createElement('canvas');
    source.width = w;
    source.height = h;
    const g = source.getContext('2d');
    const random = rng('winter/garden');
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#e6eef0');
    sky.addColorStop(.42, '#e0e7e8');
    sky.addColorStop(.77, '#ccd8db');
    sky.addColorStop(1, '#dae5e6');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // The trees are seen across a field in falling snow. Layered marks soften into the sky.
    const slope = (x) => h * (.771 + .022 * Math.sin(x / w * Math.PI * 2.1) + x / w * .014);
    for (let i = 0; i < 66; i++) {
      const x = random() * w;
      const y = slope(x) + (random() - .5) * h * .025;
      const rise = (.035 + random() ** 2 * .14) * h;
      g.strokeStyle = `rgba(115,132,136,${.07 + random() * .14})`;
      g.lineWidth = .0018 * w + rise * .012;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (random() - .5) * rise * .34, y - rise);
      g.stroke();
    }

    function branch(x, y, length, angle, thickness, level) {
      const tx = x + Math.cos(angle) * length;
      const ty = y + Math.sin(angle) * length;
      g.lineWidth = thickness;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (tx - x) * .59, y + (ty - y) * .41, tx, ty);
      g.stroke();
      if (!level) return;
      const bias = random() > .42 ? 1 : -1;
      branch(tx, ty, length * (.62 + random() * .13), angle + bias * (.16 + random() * .30), thickness * .64, level - 1);
      branch(x + (tx - x) * .74, y + (ty - y) * .74, length * (.46 + random() * .23),
        angle - bias * (.39 + random() * .42), thickness * .52, level - 1);
    }
    for (const [u, v, scale] of [[.15, .814, .185], [.37, .81, .132], [.68, .827, .215], [.85, .805, .145]]) {
      g.strokeStyle = 'rgba(88,104,105,0.58)';
      g.lineCap = 'round';
      branch(w * u, h * v, h * scale, -Math.PI / 2 + (random() - .5) * .38, w * scale * .029, 6);
    }
    for (const [y, color, lift] of [[.839, '#dfe7e8', .032], [.918, '#d3e0e2', .043], [.955, '#e7eceb', .027]]) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h * y);
      g.bezierCurveTo(w * .31, h * (y - lift), w * .67, h * (y + lift), w, h * (y - lift * .5));
      g.lineTo(w, h + 3);
      g.lineTo(0, h + 3);
      g.fill();
    }
    const overscan = Math.ceil(size * .005);
    target.filter = `blur(${size * .0017}px)`;
    target.drawImage(source, -overscan, -overscan, w + 2 * overscan, h + 2 * overscan);
  });
}

function frostMap() {
  return canvasTexture(192, 192, (g, w, h) => {
    const random = rng('winter/frost');
    for (const [x, y] of [[0, h], [w, h], [0, 0], [w, 0]]) {
      g.save();
      g.translate(x, y);
      g.scale(x ? -1 : 1, y ? -1 : 1);
      const veil = g.createRadialGradient(0, 0, 0, 0, 0, w * .29);
      veil.addColorStop(0, 'rgba(247,253,255,.66)');
      veil.addColorStop(.46, 'rgba(237,248,251,.22)');
      veil.addColorStop(1, 'rgba(227,246,251,0)');
      g.fillStyle = veil;
      g.fillRect(0, 0, w / 2, h / 2);
      for (let i = 0; i < 6; i++) {
        const length = w * (.10 + random() * .21);
        const angle = .17 + random() * 1.30;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(dx * length * .49, dy * length * .57, dx * length, dy * length);
        for (let j = 2; j <= 8; j++) {
          const t = j / 10;
          const l = length * (1 - t) * (.14 + random() * .18);
          for (const a of [-.66, .72]) {
            g.moveTo(dx * length * t, dy * length * t);
            g.lineTo(dx * length * t + Math.cos(angle + a) * l, dy * length * t + Math.sin(angle + a) * l);
          }
        }
        g.strokeStyle = `rgba(248,253,255,${.16 + random() * .24})`;
        g.lineWidth = .68;
        g.stroke();
      }
      g.restore();
    }
  });
}

function daylightMask() {
  return canvasTexture(192, 256, (g, w, h) => {
    const pixels = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + .5) / w;
      const v = 1 - (j + .5) / h;
      const fade = smooth(Math.min(u, 1 - u) / .19) * smooth(Math.min(v, 1 - v) / .13);
      const bars = [sashColumns, sashRows].reduce((value, lines, axis) => {
        const distance = Math.min(...lines.map((line) => Math.abs(line - (axis ? v : u))));
        return value * (.64 + .36 * smooth(distance / (axis ? .042 : .064)));
      }, 1);
      const index = (j * w + i) * 4;
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = 255;
      pixels.data[index + 3] = Math.round(255 * fade * bars);
    }
    g.putImageData(pixels, 0, 0);
  });
}

function materials(lowPower) {
  return cached(`winter/materials/${lowPower}`, () => {
    const solid = (color, roughness = .77, metalness = 0) => new MeshStandardMaterial({
      color, roughness, metalness, vertexColors: true,
    });
    const wood = surfaceTextures(paintPlanks, {
      size: 1024, lowPower, normal: lowPower ? 0 : 1.1,
      paint: { color: 0xbdb3a2, seed: 519, boards: 8, courses: 2, grain: .14, seam: .011, boardVariation: .12, fineGrain: true },
    });
    wood.map.repeat.y = .42;
    if (wood.normalMap) wood.normalMap.repeat.y = .42;
    const warm = glow(0xffbd76, .48, softDisc());
    const halo = glow(0xffba7b, .50, softDisc());
    halo.side = DoubleSide;
    halo.forceSinglePass = true;
    return {
      wall: new MeshStandardMaterial({ map: distemper(lowPower), roughness: .94, vertexColors: true }),
      floor: new MeshStandardMaterial({ ...wood, roughness: .91, vertexColors: true, normalScale: new Vector2(.28, .36) }),
      trim: solid(0xbcc3bc), sash: solid(0xcbd0c3, .59),
      ceiling: new MeshBasicMaterial({ color: 0xe2e1da, vertexColors: true }),
      joinery: solid(0x9ea9a0),
      seat: new MeshStandardMaterial({ map: fabric(lowPower, false), roughness: 1, vertexColors: true }),
      rug: new MeshStandardMaterial({ map: fabric(lowPower, true), roughness: 1, vertexColors: true }),
      tile: new MeshStandardMaterial({ map: ceramic(lowPower), roughness: .46, vertexColors: true }),
      enamel: solid(0xdce3cf, .27),
      brass: solid(0xad8652, .35, .58),
      mirror: solid(0x8e9b98, .25, .59),
      frame: solid(0xbab5a8, .41, .42),
      mat: solid(0xe5e3d9, 1),
      wax: solid(0xf1deb9),
      iron: solid(0x483025, .66),
      snow: solid(0xf1f5f3, .98),
      sky: new MeshBasicMaterial({ map: landscape(lowPower), vertexColors: true }),
      frost: lowPower ? null : new MeshBasicMaterial({
        map: frostMap(), color: new Color().setScalar(1.12), transparent: true, depthWrite: false,
      }),
      flame: new MeshBasicMaterial({ color: new Color(0xffd896).multiplyScalar(3.2), toneMapped: false }),
      ember: new MeshBasicMaterial({ color: new Color(0xed8b42).multiplyScalar(1.46), toneMapped: false }),
      day: glow(0xe1f0ff, .25, daylightMask()),
      bounce: glow(0xe8f5ff, .14, softDisc()),
      warm, halo,
      shadow: new MeshBasicMaterial({
        color: 0x43382c, map: softDisc(), opacity: .36, transparent: true, depthWrite: false,
      }),
    };
  });
}

// Wall-local coordinates keep the same joinery usable on a side wall or the gable.
function wallFaces(shape) {
  const half = shape.width / 2;
  return {
    left: { lo: 0, hi: shape.length, normal: V(1, 0, 0), angle: Math.PI / 2, point: (u, y, d) => V(-half + d, y, u) },
    right: { lo: 0, hi: shape.length, normal: V(-1, 0, 0), angle: -Math.PI / 2, point: (u, y, d) => V(half - d, y, u) },
    entrance: { lo: -half, hi: half, normal: front, angle: 0, point: (u, y, d) => V(u, y, d) },
    end: { lo: -half, hi: half, normal: V(0, 0, -1), angle: Math.PI, point: (u, y, d) => V(u, y, shape.length - d) },
  };
}

function rect(a, b, c, d) {
  return { a, b, c, d };
}

function quad(batch, wall, area, depth, shade, uvs = uv) {
  const { a, b, c, d } = area;
  if (b <= a || d <= c) return;
  const corners = [wall.point(a, c, depth), wall.point(b, c, depth), wall.point(b, d, depth), wall.point(a, d, depth)];
  batch.quad(...corners, wall.normal, { uvs, shade: shade && corners.map((p) => shade(p.x, p.y, p.z)) });
}

function workBounds(ctx, wall) {
  const axis = wall === 'end' ? 'x' : 'z';
  return ctx.spots.filter((spot) => {
    if (wall === 'end') return spot.normal.z < -.5;
    return wall === 'right' ? spot.normal.x < -.5 : spot.normal.x > .5;
  }).map((spot) => {
    const extent = barWidth(spot) + matWidth(spot);
    const reach = spot.width / 2 + extent;
    const label = wall === 'right' ? .44 : -.44;
    const u = spot.position[axis];
    const y = spot.position.y;
    return rect(u - reach + Math.min(0, label) - .09, u + reach + Math.max(0, label) + .09,
      Math.min(1.19, y - spot.height / 2 - extent) - .055, Math.max(1.41, y + spot.height / 2 + extent) + .055);
  });
}

function clear(area, blocks) {
  return blocks.every((other) => area.b <= other.a || area.a >= other.b || area.d <= other.c || area.c >= other.d);
}

function wallFootprint(wall, a, b, depth) {
  const p = wall.point(a, 0, 0);
  const q = wall.point(b, 0, depth);
  return rect(Math.min(p.x, q.x), Math.max(p.x, q.x), Math.min(p.z, q.z), Math.max(p.z, q.z));
}

function stovePlacement(ctx, walls, bounds, windowWall) {
  const { shape } = ctx;
  const opposite = windowWall === 'right' ? 'left' : 'right';
  const works = Object.entries(bounds).flatMap(([name, areas]) =>
    areas.map(({ a, b }) => wallFootprint(walls[name], a, b, .07)));
  const fits = (name, u) => {
    const footprint = wallFootprint(walls[name], u - stoveHalfWidth, u + stoveHalfWidth, stoveDepth);
    return works.every((work) => Math.hypot(
      Math.max(0, footprint.a - work.b, work.a - footprint.b),
      Math.max(0, footprint.c - work.d, work.c - footprint.d),
    ) >= 1.2);
  };
  for (const z of shape.rhythm) {
    for (const offset of [0, -.18, .18, -.36, .36, -.54, .54]) {
      const u = z + offset;
      if (u > stoveHalfWidth + .35 && u < shape.length - stoveHalfWidth - .35 && fits(opposite, u)) {
        return { wall: opposite, u };
      }
    }
  }

  const flank = (shape.width - shape.door.width) / 2;
  if (flank / 2 < stoveHalfWidth + .25) return;
  const center = (shape.width + shape.door.width) / 4;
  const preferred = windowWall === 'right' ? -center : center;
  if (fits('entrance', preferred)) return { wall: 'entrance', u: preferred };
  if ((ctx.index || !ctx.wing.wallText) && fits('entrance', -preferred)) {
    return { wall: 'entrance', u: -preferred };
  }
}

function layout(ctx) {
  const { shape } = ctx;
  const height = shellHeight(shape, shape.door.height + .86);
  const bounds = { left: workBounds(ctx, 'left'), right: workBounds(ctx, 'right'), end: workBounds(ctx, 'end') };
  const candidates = (wall) => {
    const windows = [];
    for (const line of shape.rhythm) {
      if (windows.length && line - windows.at(-1).line < 3.1) continue;
      const c = .99;
      const d = height - .81;
      let opening;
      for (const width of [1.62, 1.38, 1.14, .93]) {
        for (const shift of [0, .20, -.20, .38, -.38]) {
          const u = line + shift;
          const frame = rect(u - width / 2 - .26, u + width / 2 + .26, .61, d + .17);
          if (frame.a < .26 || frame.b > shape.length - .22 || !clear(frame, bounds[wall])) continue;
          opening = { wall, line, a: u - width / 2, b: u + width / 2, c, d };
          break;
        }
        if (opening) break;
      }
      if (opening) windows.push(opening);
    }
    return windows;
  };
  const right = candidates('right');
  const left = candidates('left');
  if (right.length || left.length) return { height, bounds, windows: right.length >= left.length ? right : left };

  const worksTop = Math.max(0, ...bounds.end.map((item) => item.d));
  const c = Math.max(shape.exit ? shape.door.height + .24 : 2.76, worksTop + .18);
  return {
    height: Math.max(height, c + 1.93), bounds,
    windows: [{ wall: 'end', a: -shape.width * .21, b: shape.width * .21, c, d: c + 1.56 }],
  };
}

const sorted = (items) => [...new Set(items)].sort((a, b) => a - b);

function shellWall(batch, wall, height, holes, shade) {
  const columns = sorted([wall.lo, wall.hi, ...holes.flatMap(({ a, b }) => [a, b])]);
  const rows = sorted([0, height, .54, 1.18, 2.1, 3.15, height - .53, ...holes.flatMap(({ c, d }) => [c, d])]);
  for (let i = 1; i < columns.length; i++) {
    const x = columns[i - 1];
    const span = columns[i] - x;
    const pieces = Math.ceil(span / .91);
    for (let j = 1; j < rows.length; j++) {
      const c = rows[j - 1];
      const d = rows[j];
      if (!clear(rect(x, columns[i], c, d), holes)) continue;
      for (let k = 0; k < pieces; k++) {
        const a = x + span * k / pieces;
        const b = x + span * (k + 1) / pieces;
        quad(batch, wall, rect(a, b, c, d), 0, shade, [[a, c], [b, c], [b, d], [a, d]].map(([u, v]) => [u / .77, v / .77]));
      }
    }
  }
}

// A mitred cross-section shades the lower bevel and catches the window light along the lip.
function moulding(batch, wall, area, profile, shade, firstEdge = 0) {
  const { a, b, c, d } = area;
  if (b - a < .15 || d - c < .15) return;
  const point = ([s, depth], corner) => wall.point(corner === 0 || corner === 3 ? a - s : b + s,
    corner < 2 ? Math.max(0, c - s) : d + s, depth);
  for (let i = 1; i < profile.length; i++) for (let edge = firstEdge; edge < 4; edge++) {
    const next = (edge + 1) % 4;
    const p = [point(profile[i - 1], edge), point(profile[i - 1], next), point(profile[i], next), point(profile[i], edge)];
    const first = profile[i - 1][2];
    const second = profile[i][2];
    const lip = edge === 0 ? .92 : edge === 2 ? 1.07 : 1;
    batch.quad(...p, wall.normal, {
      shade: p.map(({ x, y, z }, k) => shade(x, y, z) * lip * (k < 2 ? first : second)),
    });
  }
}

function trimBar(batch, wall, area, depth, shade) {
  const p = wall.point((area.a + area.b) / 2, (area.c + area.d) / 2, depth / 2);
  block(batch, area.b - area.a, area.d - area.c, depth, p.x, p.y, p.z, shade, wall.angle);
}

function shutterLeaf(batch, rail, wall, a, b, low, high, depthA, depthB, shade) {
  const start = wall.point(a, (low + high) / 2, depthA);
  const end = wall.point(b, start.y, depthB);
  const width = start.distanceTo(end);
  const angle = Math.atan2(start.z - end.z, end.x - start.x);
  const center = start.clone().lerp(end, .5);
  block(batch, width, high - low, .022, center.x, center.y, center.z, shade, angle);
  for (const x of [.056, .944]) {
    const stile = start.clone().lerp(end, x);
    block(rail, .023, high - low, .032, stile.x, stile.y, stile.z, shade * 1.04, angle);
  }
  for (const y of [low + .013, (low + high) / 2, high - .016]) {
    block(rail, width, .044, .031, center.x, y, center.z, shade * 1.08, angle);
  }
}

function ceilingPlaster(room, shape, material, height, windowWall) {
  const batch = room.batch.of(material);
  const half = shape.width / 2;
  const neutral = new Color(0xffffff);
  const cool = new Color(0xe2f1ff);
  const shade = (p, cove = 1) => {
    const along = windowWall === 'end' ? p.z / shape.length
      : .5 + (windowWall === 'right' ? p.x : -p.x) / shape.width;
    const light = smooth(along);
    return neutral.clone().lerp(cool, .55 * light).multiplyScalar((.70 + .30 * light) * cove);
  };
  const down = V(0, -1, 0);
  const corners = (inset, rise) => [
    V(-half + inset, height + rise, inset), V(half - inset, height + rise, inset),
    V(half - inset, height + rise, shape.length - inset), V(-half + inset, height + rise, shape.length - inset),
  ];
  const profile = [[0, 0, .87], [.035, .088, .91], [.115, .166, .96], [.229, .213, .985], [.354, .23, 1]];
  for (let i = 1; i < profile.length; i++) {
    const [outer, inner] = [corners(...profile[i - 1]), corners(...profile[i])];
    for (let edge = 0; edge < 4; edge++) {
      const next = (edge + 1) % 4;
      for (let j = 0; j < 8; j++) {
        const a = j / 8;
        const b = (j + 1) / 8;
        const points = [outer[edge].clone().lerp(outer[next], a), outer[edge].clone().lerp(outer[next], b),
          inner[edge].clone().lerp(inner[next], b), inner[edge].clone().lerp(inner[next], a)];
        batch.quad(...points, down, { shade: points.map((p, k) => shade(p, profile[k < 2 ? i - 1 : i][2])) });
      }
    }
  }
  const [inset, rise] = profile.at(-1);
  const alongZ = windowWall === 'end';
  for (let i = 0; i < 8; i++) {
    const a = i / 8;
    const b = (i + 1) / 8;
    const points = corners(inset, rise);
    if (alongZ) {
      points[0].z = points[1].z = inset + a * (shape.length - 2 * inset);
      points[2].z = points[3].z = inset + b * (shape.length - 2 * inset);
    } else {
      points[0].x = points[3].x = -half + inset + a * (shape.width - 2 * inset);
      points[1].x = points[2].x = -half + inset + b * (shape.width - 2 * inset);
    }
    batch.quad(...points, down, { shade: points.map((p) => shade(p)) });
  }
}

function architecture(room, ctx, m, walls, design) {
  const { shape } = ctx;
  const { height, windows, bounds, stoveSite } = design;
  const side = windows[0].wall === 'right' ? 1 : windows[0].wall === 'left' ? -1 : 0;
  const half = shape.width / 2;
  const dim = (x, y, z) => {
    const top = smooth((y - height + 1.82) / 1.82);
    const base = .78 + .22 * smooth(y / 1.47);
    const recess = .88 + .12 * smooth(Math.min(z, shape.length - z) / 1.5);
    const window = windows.reduce((light, item) => {
      const middle = (item.a + item.b) / 2;
      const delta = item.wall === 'end' ? x - middle : z - middle;
      return Math.max(light, Math.exp(-.45 * delta ** 2));
    }, 0);
    return base * recess * (1 - .27 * top) * (.79 + .10 * side * x / half + .25 * window * smooth(y / 1.45));
  };
  const neutral = new Color(0xffffff);
  const cool = new Color(0xe1ebf5);
  const wallShade = (x, y, z) => neutral.clone()
    .lerp(cool, .25 + .62 * smooth((y - 2.7) / 2.6)).multiplyScalar(dim(x, y, z));

  const wainscot = room.batch.of(m.trim);
  const wallBatch = room.batch.of(m.wall);
  const polished = room.batch.of(m.sash);
  const panel = [[0, .001, .73], [.014, .014, .89], [.030, .027, 1.10], [.040, .028, 1.05], [.057, .005, .99]];
  for (const [name, wall] of Object.entries(walls)) {
    const isSide = name === 'left' || name === 'right';
    const door = name === 'entrance' || (name === 'end' && shape.exit);
    const doorEdge = shape.door.width / 2;
    const openings = windows.filter((item) => item.wall === name);
    const holes = door ? [...openings, rect(-doorEdge, doorEdge, 0, shape.door.height)] : openings;
    shellWall(wallBatch, wall, height, holes, wallShade);

    const sides = door ? [[wall.lo, -doorEdge - .105], [doorEdge + .105, wall.hi]] : [[wall.lo, wall.hi]];
    const niche = stoveSite?.wall === name && rect(stoveSite.u - stoveHalfWidth, stoveSite.u + stoveHalfWidth, 0, stoveNicheHeight);
    const rails = niche ? sides.flatMap(([a, b]) => niche.b <= a || niche.a >= b ? [[a, b]]
      : [[a, niche.a], [niche.b, b]]) : sides;
    for (const [a, b] of rails) {
      trimBar(wainscot, wall, rect(a, b, .006, .142), .042, (x, y, z) => dim(x, y, z) * .74);
      trimBar(wainscot, wall, rect(a, b, .141, .164), .051, dim);
      trimBar(wainscot, wall, rect(a, b, .454, .508), .031, dim);
      trimBar(polished, wall, rect(a, b, .494, .517), .042, (x, y, z) => dim(x, y, z) * .98);
    }
    trimBar(wainscot, wall, rect(wall.lo, wall.hi, height - .216, height - .178), .046, dim);
    trimBar(wainscot, wall, rect(wall.lo, wall.hi, height - .173, height - .053), .076, (x, y, z) => dim(x, y, z) * .87);
    trimBar(polished, wall, rect(wall.lo, wall.hi, height - .067, height), .116, dim);

    if (door) moulding(wainscot, wall, rect(-doorEdge, doorEdge, 0, shape.door.height),
      [[0, .001, .78], [.018, .06, .89], [.041, .084, 1.12], [.087, .084, 1], [doorCasing, .012, .89]], dim, 1);

    if (niche) {
      const back = rect(niche.a + .036, niche.b - .036, .006, niche.d - .015);
      quad(room.batch.of(m.joinery), wall, back, .012, (x, y, z) => dim(x, y, z) * .77);
      moulding(wainscot, wall, rect(niche.a + .055, niche.b - .055, 0, niche.d - .055),
        [[0, .012, .68], [.018, .094, .86], [.027, .106, 1.10], [.04, .107, 1.03], [.055, .006, .91]], dim, 1);
      moulding(wainscot, wall, rect(niche.a + .22, niche.b - .22, 2.99, niche.d - .14),
        [[0, .013, .76], [.014, .032, .89], [.025, .035, 1.03], [.034, .013, .94]], dim);
    }
    const openingEdges = openings.map(({ a, b, c, d }) => rect(a - .23, b + .23, c - .2, d + .1));
    if (niche) openingEdges.push(niche);
    const breaks = isSide ? [wall.lo, ...shape.rhythm, wall.hi] : [wall.lo, -.1, wall.hi];
    for (const [a, b] of sides) {
      const divisions = sorted([a, b, ...breaks.filter((x) => x > a && x < b), ...openingEdges.flatMap((r) => [r.a, r.b]).filter((x) => x > a && x < b)]);
      for (let i = 1; i < divisions.length; i++) {
        const lo = divisions[i - 1];
        const hi = divisions[i];
        const nearOpening = openingEdges.some((r) => r.a < hi && r.b > lo);
        const bottom = Math.min(.63, ...(bounds[name] ?? []).filter((r) => r.a < hi && r.b > lo).map((r) => r.c - .08));
        const area = rect(lo + .13, hi - .13, Math.max(.531, bottom), height - .39);
        const protectedAreas = [...(bounds[name] ?? []), ...openingEdges];
        const edges = [rect(area.a - .06, area.b + .06, area.c - .06, area.c + .016),
          rect(area.a - .06, area.a + .016, area.c, area.d),
          rect(area.b - .016, area.b + .06, area.c, area.d),
          rect(area.a - .06, area.b + .06, area.d - .016, area.d + .06)];
        if (!nearOpening && hi - lo > .82 && edges.every((edge) => clear(edge, protectedAreas))) {
          moulding(wainscot, wall, area, panel, dim);
        } else if (isSide && !nearOpening && hi - lo > 1.36) {
          const worksTop = Math.max(2.91, ...(bounds[name] ?? []).filter((r) => r.a < hi && r.b > lo).map((r) => r.d));
          moulding(wainscot, wall, rect(area.a, area.b, worksTop + .16, height - .51), panel, dim);
        }

        if (hi - lo < .49 || niche && niche.a < hi && niche.b > lo || name === 'entrance' && !ctx.index) continue;
        const leaves = Math.max(1, Math.round((hi - lo) / 1.44));
        for (let leaf = 0; leaf < leaves; leaf++) {
          const p = lo + (hi - lo) * leaf / leaves;
          const q = lo + (hi - lo) * (leaf + 1) / leaves;
          moulding(wainscot, wall, rect(p + .098, q - .098, .231, .405),
            [[0, .001, .75], [.009, .012, .93], [.021, .016, 1.06], [.032, .003, .94]], dim);
        }
      }
    }
  }
  ceilingPlaster(room, shape, m.ceiling, height, windows[0].wall);
  reveal(room, shape, m.wall, m.floor, { metres: pineRepeat, y: floorY });
}

function joinery(room, ctx, m, walls, windows) {
  const lining = room.batch.of(m.trim);
  const sash = room.batch.of(m.sash);
  const shutters = room.batch.of(m.joinery);
  const outside = room.batch.of(m.sky);
  const frost = m.frost && room.passThrough(m.frost);
  const snow = room.batch.of(m.snow);
  const random = rng(`${ctx.wing.id}/${ctx.index}/window`);
  for (const item of windows) {
    const { a, b, c, d } = item;
    const wall = walls[item.wall];
    const wide = b - a;
    const tall = d - c;
    const base = tall > 2;
    const mirror = random() < .5;
    const leftEdge = random() * .15;
    const rightEdge = 1 - random() * .15;
    quad(outside, wall, item, .002, (_x, y) => .69 + .27 * smooth((y - c) / tall),
      uv.map(([u, v]) => [leftEdge + (mirror ? 1 - u : u) * (rightEdge - leftEdge), v]));

    const glass = .103;
    const lip = .297;
    const spread = .09;
    const sill = c - .062;
    const head = d + .068;
    const point = wall.point;
    for (const edge of [-1, 1]) {
      const inside = edge < 0 ? a : b;
      const outer = inside + edge * spread;
      const tangent = point(inside - edge, c, glass).sub(point(inside, c, glass)).normalize();
      lining.quad(point(inside, c, glass), point(outer, sill, lip), point(outer, head, lip), point(inside, d, glass),
        tangent, { shade: [1.38, .76, .65, 1.26] });
      trimBar(lining, wall, rect(Math.min(inside, outer), Math.max(inside, outer), sill, head), .278, .72);
      trimBar(sash, wall, rect(inside - .031, inside + .031, c, d), .146, 1.03);
      const fold = outer + edge * .108;
      shutterLeaf(shutters, lining, wall, outer + edge * .023, fold, sill + .035, head - .025, .277, .171, .85);
      shutterLeaf(shutters, lining, wall, fold, outer + edge * .142, sill + .035, head - .025, .171, .261, .72);
      trimBar(lining, wall, rect(outer - .035, outer + .035, sill, head), lip + .027, .94);
    }
    lining.quad(point(a, c, glass), point(b, c, glass), point(b + spread, sill, lip), point(a - spread, sill, lip),
      up, { shade: [1.57, 1.57, .93, .93] });
    lining.quad(point(a, d, glass), point(b, d, glass), point(b + spread, head, lip), point(a - spread, head, lip),
      V(0, -1, 0), { shade: [1.22, 1.22, .65, .65] });
    trimBar(lining, wall, rect(a - .119, b + .119, head, head + .061), .33, 1.04);
    trimBar(lining, wall, rect(a - .144, b + .144, sill - .081, sill), base ? .41 : .36, .95);
    trimBar(sash, wall, rect(a - .146, b + .146, sill - .027, sill + .009), base ? .435 : .37, 1.06);
    if (base) {
      trimBar(lining, wall, rect(a - .061, b + .061, .522, sill - .079), .188, .80);
      moulding(lining, wall, rect(a + .05, b - .05, .627, sill - .169),
        [[0, .190, .65], [.014, .198, .79], [.026, .215, 1.04], [.038, .19, 1]], () => .93);
    }

    for (const f of sashColumns) {
      const x = a + wide * f;
      const p = point(x, (c + d) / 2, glass + .022);
      block(sash, .032, tall, .041, p.x, p.y, p.z, 1.07, wall.angle);
    }
    for (const f of [0, ...sashRows, 1]) {
      const t = f === .41 ? .063 : f === 0 || f === 1 ? .045 : .029;
      const p = point((a + b) / 2, c + tall * f, glass + .026);
      block(sash, wide, t, .042, p.x, p.y, p.z, f === 0 ? 1.24 : 1.08, wall.angle);
    }

    for (let i = 0; i < (ctx.lowPower ? 12 : 25); i++) {
      const u = a + (.03 + random() * .94) * wide;
      const p = point(u, c + .018, .053);
      const radius = .022 + random() * .036;
      snow.add(shapes().drift, at(p.x, p.y, p.z, wall.angle).scale(V(radius * 1.8, radius * .46, .027)), () => 1.22);
    }

    if (frost) {
      const cols = [0, ...sashColumns, 1];
      const rows = [0, ...sashRows, 1];
      for (let i = 1; i < cols.length; i++) for (let j = 1; j < rows.length; j++) {
        if (j > 2 && i === 2) continue;
        quad(frost, wall, rect(a + cols[i - 1] * wide, a + cols[i] * wide,
          c + rows[j - 1] * tall, c + rows[j] * tall), glass + .006, undefined);
      }
    }
  }
  if (ctx.lowPower) return;
  const { c, d } = windows[0];
  const half = ctx.shape.width / 2;
  air(room, ctx, {
    ...airRecipes.snow, size: .065, fall: .125, drift: .020, twinkle: .05, opacity: .94, color: 0xffffff,
  }, {
    amount: windows.length * 138,
    min: [-half, c + .04, 0],
    max: [half, d - .045, ctx.shape.length],
    spawn(pick, i) {
      const item = windows[i % windows.length];
      const u = item.a + .09 + pick() * (item.b - item.a - .18);
      const y = c + .05 + pick() * (d - c - .105);
      return walls[item.wall].point(u, y, .027 + pick() * .04).toArray();
    },
  });
}

function pool(batch, shape, x, z, w, l, y = .013) {
  const half = shape.width / 2;
  const x0 = Math.max(-half, x - w / 2);
  const x1 = Math.min(half, x + w / 2);
  const z0 = Math.max(0, z - l / 2);
  const z1 = Math.min(shape.length, z + l / 2);
  const corners = [V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1)];
  batch.quad(...corners, up, { uvs: corners.map((p) => [.5 + (p.x - x) / w, .5 + (p.z - z) / l]) });
}

function floorboards(room, ctx, m, windows) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const wood = room.floor(m.floor);
  const side = windows[0].wall === 'right' ? 1 : windows[0].wall === 'left' ? -1 : 0;
  const woodShade = (x, _y, z) => {
    const edgelight = .80 + .20 * smooth((half - Math.abs(x)) / 1.65);
    const light = windows.reduce((a, w) => {
      const distance = w.wall === 'end' ? shape.length - z : z - (w.a + w.b) / 2;
      return Math.max(a, Math.exp(-.27 * distance ** 2));
    }, 0);
    return edgelight * (.80 + .12 * x / half * side + .16 * light);
  };
  const xs = [-half, -half * .78, -half * .43, 0, half * .43, half * .78, half];
  const lengthDivisions = Math.ceil(shape.length / .9);
  for (let i = 1; i < xs.length; i++) for (let j = 1; j <= lengthDivisions; j++) {
    const a = xs[i - 1];
    const b = xs[i];
    const c = (j - 1) * shape.length / lengthDivisions;
    const d = j * shape.length / lengthDivisions;
    const corners = [V(a, floorY, c), V(b, floorY, c), V(b, floorY, d), V(a, floorY, d)];
    wood.quad(...corners, up, {
      uvs: corners.map((p) => [p.x / pineRepeat, p.z / pineRepeat]),
      shade: corners.map((p) => woodShade(p.x, p.y, p.z)),
    });
  }

  const rug = room.floor(m.rug);
  const width = Math.min(2.18, shape.width * .27);
  const count = Math.max(1, Math.round(shape.length / 13));
  const usable = shape.length - 1.23;
  if (usable <= .5) return;
  const random = rng(`${ctx.wing.id}/${ctx.index}/runners`);
  for (let i = 0; i < count; i++) {
    const a = .64 + usable * i / count + .07;
    const b = .64 + usable * (i + 1) / count - .07;
    const phase = random();
    const segments = Math.ceil((b - a) / .9);
    for (let j = 0; j < segments; j++) {
      const c = a + (b - a) * j / segments;
      const d = a + (b - a) * (j + 1) / segments;
      const corners = [V(-width / 2, .012, c), V(width / 2, .012, c), V(width / 2, .012, d), V(-width / 2, .012, d)];
      rug.quad(...corners, up, {
        uvs: corners.map((p) => [p.x / width + .5, p.z / 1.48 + phase]),
        shade: corners.map((p) => .89 * woodShade(p.x, p.y, p.z)),
      });
    }
    if (ctx.lowPower) continue;
    for (const z of [a, b]) {
      const outward = z === a ? -1 : 1;
      for (let j = 0; j < 106; j++) {
        const x = -width / 2 + (j + .4 * random()) * width / 106;
        const l = (.017 + .039 * random()) * outward;
        const w = .0028 + .0046 * random();
        const drift = (random() - .5) * .019;
        rug.quad(V(x, .012, z), V(x + w, .012, z), V(x + w + drift, .009, z + l), V(x + drift, .009, z + l), up,
          { uvs: [[.23, .12], [.27, .12], [.27, .14], [.23, .14]], shade: [.82, .83, .70, .71] });
      }
    }
  }
}

function daylight(room, ctx, m, walls, { windows, bounds }) {
  const { shape } = ctx;
  const batch = room.passThrough(m.day);
  const ambient = room.passThrough(m.bounce);
  const half = shape.width / 2;
  for (const item of windows) {
    const { a, b, c, d } = item;
    const wall = walls[item.wall];
    const gable = item.wall === 'end';
    const width = b - a;
    const height = d - c;
    const middle = (a + b) / 2;
    const travel = (gable ? shape.length : shape.width) - .008;
    const drop = gable ? .78 : .365;
    const sway = gable ? 0 : .103;
    const receiverName = item.wall === 'right' ? 'left' : item.wall === 'left' ? 'right' : 'entrance';
    const receiver = walls[receiverName];
    const reach = (t) => width * (1 + t * .115);
    const center = (t) => middle + t * sway;
    const limits = (t) => [
      Math.max(wall.lo + .006, center(t) - reach(t) / 2),
      Math.min(wall.hi - .006, center(t) + reach(t) / 2),
    ];
    const lightUV = (u, y, t) => [.5 + (u - center(t)) / reach(t), (y + drop * t - c) / height];
    const y = .018;
    const start = (c - y) / drop;
    const end = Math.min(travel, (d - y) / drop);
    if (start < end) {
      const count = Math.ceil((end - start) / .68);
      for (let i = 0; i < count; i++) {
        const s = start + (end - start) * i / count;
        const t = start + (end - start) * (i + 1) / count;
        const [lo, hi] = limits(s);
        const [p, q] = limits(t);
        batch.quad(wall.point(lo, y, s), wall.point(hi, y, s), wall.point(q, y, t), wall.point(p, y, t), up,
          { uvs: [lightUV(lo, y, s), lightUV(hi, y, s), lightUV(q, y, t), lightUV(p, y, t)] });
      }
    }

    const low = Math.max(floorY, c - travel * drop);
    const high = d - travel * drop;
    if (high <= low) continue;
    const [lo, hi] = limits(travel);
    const workLimit = (a, b, top) => Math.min(top, ...(bounds[receiverName] ?? [])
      .filter((work) => a < work.b + workLightMargin && b > work.a - workLightMargin)
      .map((work) => work.c - workLightMargin));
    const patchTop = workLimit(lo, hi, high);
    const wallUV = (u, y) => {
      const [s, t] = lightUV(u, y, travel);
      return [s, patchTop < high ? (y - low) / (patchTop - low) : t];
    };
    const surfaces = [[.01, .164, .053], [.164, .454, .008], [.454, .517, .044], [.517, patchTop, .008]];
    for (const [bottom, top, depth] of surfaces) {
      const from = Math.max(low, bottom);
      const to = Math.min(patchTop, top);
      if (to <= from) continue;
      quad(batch, receiver, rect(lo, hi, from, to), depth, undefined,
        [wallUV(lo, from), wallUV(hi, from), wallUV(hi, to), wallUV(lo, to)]);
    }
    const a0 = Math.max(receiver.lo, lo - .64);
    const b0 = Math.min(receiver.hi, hi + .64);
    quad(ambient, receiver, rect(a0, b0, .01, workLimit(a0, b0, high + 1.25)), .005, undefined);
  }
}

function benches(room, ctx, m) {
  const wood = room.batch.of(m.joinery);
  const textile = room.batch.of(m.seat);
  const shadow = room.passThrough(m.shadow);
  const base = shapes();
  for (const { x, z } of ctx.benches) {
    block(wood, .449, .058, 1.84, x, .407, z, 1.04);
    for (const dx of [-.176, .176]) {
      block(wood, .053, .089, 1.72, x + dx, .353, z, .84);
      for (const dz of [-.765, .765]) wood.add(base.leg, at(x + dx, .013, z + dz), (_x, y) => .69 + .35 * smooth(y / .38));
    }
    for (const dz of [-.805, .805]) block(wood, .31, .083, .055, x, .356, z + dz, .91);
    textile.add(base.cushion, at(x, .469, z), (_x, y) => .75 + .25 * smooth((y - .423) / .09));
    pool(shadow, ctx.shape, x, z, 1.25, 2.38, .015);
  }
}

function archedPlate() {
  const outline = new Shape();
  outline.moveTo(-.5, -.5);
  outline.lineTo(.5, -.5);
  outline.lineTo(.5, .08);
  outline.quadraticCurveTo(.48, .44, 0, .5);
  outline.quadraticCurveTo(-.48, .44, -.5, .08);
  outline.closePath();
  return new ShapeGeometry(outline, 10);
}

function stove(room, ctx, m, face, u) {
  const tile = room.batch.of(m.tile);
  const enamel = room.batch.of(m.enamel);
  const brass = room.batch.of(m.brass);
  const dark = room.batch.of(m.iron);
  const doorPlate = cached('winter/stove-door', archedPlate);
  const bottom = .26;
  const top = 2.58;
  const half = .429;
  const frontDepth = .362;
  const tileUV = (a, b) => [[a / 12, 0], [b / 12, 0], [b / 12, 1], [a / 12, 1]];
  const shade = (_x, y) => .91 + .12 * smooth(y / top);
  quad(tile, face, rect(u - half, u + half, bottom, top), frontDepth, shade, tileUV(2, 7));
  for (const side of [-1, 1]) {
    const edge = u + side * half;
    const near = face.point(edge, bottom, frontDepth);
    const back = face.point(edge, bottom, .012);
    const normal = face.point(edge + side, bottom, frontDepth).sub(near).normalize();
    const a = side < 0 ? back : near;
    const b = side < 0 ? near : back;
    tile.quad(a, b, b.clone().setY(top), a.clone().setY(top), normal, {
      uvs: side < 0 ? tileUV(0, 2) : tileUV(7, 9),
      shade: side < 0 ? [.79, .90, .99, .86] : [.90, .79, .86, .99],
    });
  }
  for (const [start, end, width, depth, tone] of [
    [.007, .042, .98, stoveDepth, .95], [.042, .137, .94, .422, .93],
    [.137, .176, .916, .408, 1.03], [.176, .22, .876, .379, .92], [.22, bottom, .888, .392, .99],
    [top, 2.62, .89, .383, .93], [2.62, 2.65, .925, .407, 1.01],
    [2.65, 2.68, .93, .411, .91], [2.68, 2.712, .985, stoveDepth, 1.09],
    [2.712, 2.76, .993, .44, .97], [2.76, 2.787, .957, .42, 1.04],
    [2.787, 2.855, .852, .357, .94], [2.855, 2.88, .902, .381, 1],
  ]) {
    trimBar(enamel, face, rect(u - width / 2, u + width / 2, start, end), depth, tone);
  }

  const plate = (batch, width, height, y, depth, tone) => {
    const p = face.point(u, y, frontDepth + depth);
    batch.add(doorPlate, at(p.x, p.y, p.z, face.angle).scale(V(width, height, 1)), () => tone);
  };
  plate(dark, .384, .445, .93, .006, .87);
  plate(brass, .357, .413, .93, .014, 1.34);
  plate(dark, .303, .354, .93, .020, .84);
  plate(brass, .283, .327, .933, .026, 1.16);
  const p = face.point(u, .902, frontDepth + .030);
  block(room.batch.of(m.ember), .018, .226, .006, p.x, p.y, p.z, 1, face.angle);
  plate(brass, .223, .112, .586, .011, 1.16);
  for (const du of [-.112, .112]) {
    const knob = face.point(u + du, .908, frontDepth + .046);
    brass.add(shapes().pear, at(knob.x, knob.y, knob.z, face.angle).scale(V(.035, .022, .024)), () => 1.5);
  }

  const center = face.point(u, floorY, frontDepth / 2);
  const hearth = face.point(u, floorY, frontDepth + .28);
  const { shape } = ctx;
  pool(room.passThrough(m.shadow), shape, center.x, center.z, 1.49, 1.49);
  pool(room.passThrough(m.warm), shape, hearth.x, hearth.z, 2.26, 2.32, .022);
  quad(room.passThrough(m.halo), face, rect(u - .34, u + .34, .65, 1.22), frontDepth + .058, undefined);
}

function sconces(room, ctx, m, walls, { bounds, windows, stoveSite }) {
  const { shape } = ctx;
  const wallName = windows[0].wall === 'right' ? 'left' : 'right';
  const face = walls[wallName];
  const brass = room.batch.of(m.brass);
  const mirror = room.batch.of(m.mirror);
  const wax = room.batch.of(m.wax);
  const flame = room.passThrough(m.flame);
  const halo = room.passThrough(m.halo);
  const warm = room.passThrough(m.warm);
  const base = shapes();
  const works = bounds[wallName];
  for (const [i, u] of shape.rhythm.slice(0, -1).entries()) {
    if (stoveSite?.wall === wallName && Math.abs(u - stoveSite.u) < stoveHalfWidth + .26) continue;
    if (i % (ctx.lowPower ? 3 : 2) || !clear(rect(u - .26, u + .26, 1.88, 3.08), works)) continue;
    const y = 2.37;
    const mount = face.point(u, y, .047);
    brass.add(base.pear, at(mount.x, mount.y, mount.z, face.angle).scale(V(.153, .219, .047)), () => 1.34);
    const glass = face.point(u, y + .025, .079);
    mirror.add(base.pear, at(glass.x, glass.y, glass.z, face.angle).scale(V(.119, .176, .022)), () => 1.2);
    const stem = face.point(u, y - .126, .158);
    block(brass, .038, .038, .242, stem.x, stem.y, stem.z, 1.18, face.angle);
    const candle = face.point(u, y, .25);
    for (const [r, dy, h] of [[.078, -.102, .033], [.036, -.062, .06]]) {
      brass.add(base.stem, at(candle.x, y + dy, candle.z).scale(V(r, h, r)), () => 1.42);
    }
    wax.add(base.stem, at(candle.x, y + .062, candle.z).scale(V(.02, .207, .02)), () => 1.22);
    flame.add(base.pear, at(candle.x, y + .207, candle.z).scale(V(.014, .037, .014)));
    for (const [batch, span, low, high, depth] of [
      [halo, .265, y - .036, y + .46, .261],
      [warm, .91, y - 1.11, y + 1.16, .005],
    ]) {
      // Resize around the candle so the soft mask goes to zero before it reaches a work.
      const reach = Math.min(span, u - face.lo, face.hi - u, ...works
        .filter((work) => work.c - workLightMargin < high && work.d + workLightMargin > low)
        .map((work) => Math.max(work.a - u, u - work.b) - workLightMargin));
      if (reach > .12) quad(batch, face, rect(u - reach, u + reach, low, high), depth, undefined);
    }
  }
}

export default {
  atmosphere: { fog: 0xd0dde4, fogDensity: .0105, exposure: 1, bloom: .30 },
  build(ctx) {
    const room = new RoomBuilder();
    const m = materials(ctx.lowPower);
    const walls = wallFaces(ctx.shape);
    const design = layout(ctx);
    const stoveSite = stovePlacement(ctx, walls, design.bounds, design.windows[0].wall);
    design.stoveSite = stoveSite;
    architecture(room, ctx, m, walls, design);
    floorboards(room, ctx, m, design.windows);
    joinery(room, ctx, m, walls, design.windows);
    daylight(room, ctx, m, walls, design);
    benches(room, ctx, m);
    if (stoveSite) stove(room, ctx, m, walls[stoveSite.wall], stoveSite.u);
    sconces(room, ctx, m, walls, design);

    hangWorks(room, ctx, {
      frameMaterial: m.frame, barWidth, mat: { material: m.mat, width: matWidth }, profile: 'bevelled',
      wallHeight: design.height, labelTint: 0xf0eee5, washColor: 0xfff9ef, washGain: .20, poolGain: 0, falloff: .018,
    });
    // Wall text is the curator's: none configured means none hung.
    const textCtx = ctx;
    const { shape } = ctx;
    const flank = (shape.width - shape.door.width) / 2;
    const textInset = doorCasing + .25;
    const width = Math.min(1.98, flank - textInset - .14);
    const text = wallText(room, textCtx, { width, color: 0x3d4544, y: 1.89 });
    if (text) {
      const textSide = design.windows[0].wall === 'right' ? 1 : -1;
      const fromCenter = shape.door.width / 2 + Math.max(flank / 2, textInset + text.geometry.parameters.width / 2);
      text.position.set(textSide * fromCenter, 1.89, .012);
      text.rotation.y = 0;
    }
    return room.finish();
  },
};
