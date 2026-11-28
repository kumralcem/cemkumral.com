import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  air, at, cached, canvasTexture, ceilingProfile, floor, gables, glow, hangWorks, lit, paintCloth,
  paintPlanks, reveal, ribs, rng, RoomBuilder, shellHeight, smooth, softDisc, speckle,
  surfaceTextures, walls, wallShade,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const forward = V(0, 0, 1);
const right = V(1, 0, 0);
const tau = Math.PI * 2;
const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
const silkRepeat = 0.29;
const flameY = 3.01;
const jambWidth = 0.16;

function runnerMap(size) {
  return canvasTexture(size, size, (g) => {
    g.scale(size / 512, size / 512);
    g.fillStyle = '#3b2d23';
    g.fillRect(0, 0, 512, 512);
    for (const side of [-1, 1]) {
      const x = (n) => side < 0 ? n : 512 - n;
      const stripe = (start, width, color) => {
        g.fillStyle = color;
        g.fillRect(Math.min(x(start), x(start + width)), 0, width, 512);
      };
      stripe(0, 4, '#665541');
      stripe(8, 2, '#756246');
      stripe(12, 38, '#343a2b');
      stripe(50, 3, '#716046');
      stripe(57, 1.8, '#685443');
      for (let y = 0; y <= 512; y += 32) {
        g.strokeStyle = '#786650';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(x(16), y);
        g.lineTo(x(30), y + 12);
        g.lineTo(x(44), y);
        g.lineTo(x(30), y - 12);
        g.closePath();
        g.stroke();
      }
    }
    for (let row = 0; row < 8; row++) {
      for (let x = row % 2 ? 135 : 95; x < 430; x += 80) {
        const y = row * 64 + 32;
        g.strokeStyle = '#645147';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(x, y - 10);
        g.lineTo(x + 13, y);
        g.lineTo(x, y + 10);
        g.lineTo(x - 13, y);
        g.closePath();
        g.stroke();
        g.fillStyle = '#6d5e4a';
        g.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    g.resetTransform();
    speckle(g, rng('love/runner'), { count: size * 28, size: 2, opacity: 0.15 });
  }, { repeat: true });
}

function paintSilk(g, options) {
  paintCloth(g, options);
  if (options.heightMap) return;

  const { width, height } = g.canvas;
  const sheen = g.createLinearGradient(0, 0, width, 0);
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    const warp = 0.5 + 0.5 * Math.cos(tau * (3 * u + 0.15 * Math.sin(tau * u)));
    sheen.addColorStop(u, `rgba(178,136,138,${0.065 * warp ** 2})`);
  }
  g.fillStyle = sheen;
  g.fillRect(0, 0, width, height);
}

function materials(lowPower) {
  return cached(`love/materials/${lowPower}`, () => {
    // Wine-dark aubergine for the walls; the canopy is a second, redder cloth so the room is not one hue.
    const silk = { color: 0x4e3644, felt: false, threads: 100, variation: 0.08, weave: 0.16 };
    const tent = { ...silk, color: 0x5a3136 };
    const cloth = surfaceTextures(paintSilk, {
      size: 512, lowPower, normal: lowPower ? 0 : 1.2, paint: silk,
    });
    const canopy = surfaceTextures(paintCloth, { size: 512, lowPower, paint: tent });
    const metal = (color, metalness, roughness) => new MeshStandardMaterial({ color, metalness, roughness, vertexColors: true });
    return {
      silk: new MeshStandardMaterial({ ...cloth, vertexColors: true, roughness: 0.87, normalScale: new Vector2(0.37, 0.37) }),
      canopy: new MeshBasicMaterial({ map: canopy.map, vertexColors: true }),
      timber: metal(0x30201c, 0.03, 0.72),
      cord: metal(0x8b6942, 0.31, 0.69),
      brass: metal(0x99724f, 0.36, 0.55),
      gilt: metal(0xbd9967, 0.36, 0.52),
      wax: metal(0xcab58d, 0, 0.89),
      flame: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      halo: glow(0xffa557, 0.30),
      floor: new MeshStandardMaterial({
        roughness: 0.61, normalScale: new Vector2(0.46, 0.46),
        ...surfaceTextures(paintPlanks, {
          size: 768, lowPower, normal: lowPower ? 0 : 1.1,
          paint: { color: 0x392820, boards: 12, courses: 1, grain: 0.16, seam: 0.019, seed: 91 },
        }),
      }),
      rug: new MeshStandardMaterial({ map: runnerMap(lowPower ? 512 : 768), roughness: 1 }),
      seat: new MeshStandardMaterial({ color: 0x3a4230, roughness: 0.96, vertexColors: true }),
      candlePool: lit(0xffc78c, 2.35),
      workWash: lit(0xfff4e7, 0.16),
      shadow: new MeshBasicMaterial({ color: 0x170b0a, map: softDisc(), transparent: true, opacity: 0.58, depthWrite: false }),
    };
  });
}

function pipe(points, radius, segments, sides = 6) {
  return new TubeGeometry(new CatmullRomCurve3(points), segments, radius, sides, false);
}

function forms(lowPower) {
  return cached(`love/forms/${lowPower}`, () => {
    const flame = new LatheGeometry([
      [0, 0], [0.013, 0.008], [0.021, 0.026], [0.017, 0.058], [0.008, 0.093], [0, 0.122],
    ].map(([x, y]) => new Vector2(x, y)), lowPower ? 5 : 6);
    const pos = flame.getAttribute('position');
    const colours = [];
    const amber = new Color(0xff902b).multiplyScalar(1.8);
    const light = new Color(0xffe9af).multiplyScalar(4.0);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const color = amber.clone().lerp(light, Math.sin(Math.PI * Math.min(1, y / 0.119)) ** 0.7);
      pos.setX(i, pos.getX(i) + 0.011 * (y / 0.122) ** 2);
      colours.push(color.r, color.g, color.b);
    }
    flame.setAttribute('color', new Float32BufferAttribute(colours, 3));
    const cushion = new RoundedBoxGeometry(0.476, 0.16, 1.866, lowPower ? 1 : 2, 0.064);
    return {
      flame,
      backplate: new LatheGeometry([[0.133, 0], [0.133, 0.014], [0.108, 0.034], [0, 0.034]]
        .map(([x, y]) => new Vector2(x, y)), lowPower ? 12 : 24),
      socket: new LatheGeometry([[0, -0.073], [0.038, -0.073], [0.079, -0.009],
        [0.073, 0.005], [0, 0.005]].map(([x, y]) => new Vector2(x, y)), lowPower ? 6 : 8),
      candle: new CylinderGeometry(0.028, 0.032, 1, lowPower ? 6 : 8),
      wick: new CylinderGeometry(0.0034, 0.004, 0.018, 3, 1, true),
      arm: pipe([V(0, 0, 0.018), V(0.101, -0.087, 0.11), V(0.213, -0.064, 0.223), V(0.235, 0.028, 0.28), V(0.235, 0.139, 0.28)], 0.015, lowPower ? 5 : 7, 4),
      cushion,
      // The seam follows the cushion's outline, including its rounded corners.
      piping: cushion.clone().scale(1.02, 0.06, 1.005),
      apron: new RoundedBoxGeometry(0.427, 0.062, 1.767, 1, 0.023),
      leg: new CylinderGeometry(0.035, 0.017, 0.316, 8),
      foot: new CylinderGeometry(0.021, 0.019, 0.036, 8),
    };
  });
}

function box(batch, x, y, z, width, height, depth) {
  const geometry = cached('love/box', () => new BoxGeometry());
  batch.add(geometry, at(x, y, z).scale(V(width, height, depth)));
}

function quadOn(builder, normal, point, a, b, bottom, top, uvs = uv) {
  builder.quad(point(a, bottom), point(b, bottom), point(b, top), point(a, top), normal, { uvs });
}

function floorFurnishings(room, ctx, m) {
  const { shape } = ctx;
  floor(room, shape, m.floor, { metres: 2.4, y: 0.006 });
  reveal(room, shape, m.timber, m.floor, { metres: 2.4, y: 0.006 });
  const half = Math.min(shape.width * 0.157, 1.32);
  const start = Math.min(0.6, shape.length * 0.09);
  const end = shape.length - start;
  const repeats = Math.max(1, Math.round((end - start) / 1.49));
  quadOn(room.floor(m.rug), up, (x, z) => V(x, 0.012, z), -half, half, start, end,
    [[0, 0], [1, 0], [1, repeats], [0, repeats]]);
  for (const z of [start, end]) box(room.floor(m.timber), 0, 0.01, z, half * 2, 0.008, 0.052);

  const { cushion, piping, apron, leg, foot } = forms(ctx.lowPower);
  const brass = room.batch.of(m.cord);
  const cloth = room.batch.of(m.seat);
  const timber = room.batch.of(m.timber);
  const shadow = room.passThrough(m.shadow);
  for (const { x, z } of ctx.benches) {
    const seat = at(x, 0.43, z);
    cloth.add(cushion, seat, () => 0.97);
    brass.add(piping, seat);
    timber.add(apron, at(x, 0.343, z));
    for (const dx of [-0.164, 0.164]) for (const dz of [-0.75, 0.75]) {
      timber.add(leg, at(x + dx, 0.174, z + dz));
      brass.add(foot, at(x + dx, 0.031, z + dz));
    }
    quadOn(shadow, up, (u, v) => V(u, 0.021, v), x - 0.58, x + 0.58, z - 1.2, z + 1.2);
  }
}

function wallLayouts(shape) {
  const half = shape.width / 2;
  const door = shape.door.width / 2;
  const ends = [[-half, -door], [door, half]];
  return [
    { spans: [[0, shape.length]], normal: V(1, 0, 0), rotation: Math.PI / 2, u: (p) => p.z, point: (u, y, d = 0) => V(-half + d, y, u), side: true },
    { spans: [[0, shape.length]], normal: V(-1, 0, 0), rotation: -Math.PI / 2, u: (p) => p.z, point: (u, y, d = 0) => V(half - d, y, u), side: true },
    { spans: ends, normal: V(0, 0, 1), rotation: 0, u: (p) => p.x, point: (u, y, d = 0) => V(u, y, d), opening: true },
    { spans: shape.exit ? ends : [[-half, half]], normal: V(0, 0, -1), rotation: Math.PI, u: (p) => p.x, point: (u, y, d = 0) => V(u, y, shape.length - d), opening: shape.exit },
  ].map((wall) => ({ ...wall, clear: [], lamps: [], paintings: [] }));
}

function overlap({ u, y, w, h }, x, height, halfWidth, halfHeight) {
  return Math.abs(u - x) < w + halfWidth && Math.abs(y - height) < h + halfHeight;
}

function curatorText(room, ctx, wall) {
  const { shape, wing, index, lowPower } = ctx;
  if (index !== 0 || !wing.wallText) return;
  const inset = shape.door.width / 2 + jambWidth + 0.25;
  const width = Math.min(2.04, shape.width / 2 - inset - 0.15);
  if (width <= 0) return;

  // The standard wall text's small body type softens at the end of this room.
  const size = lowPower ? 512 : 768;
  const words = wing.wallText.trim().split(/\s+/);
  const map = canvasTexture(size, size, (g) => {
    g.scale(size / 512, size / 512);
    g.fillStyle = '#f9e8c8';
    g.textBaseline = 'middle';
    g.font = 'italic 600 67px Georgia, serif';
    g.fillText(wing.title, 8, 45, 496);

    const wrap = () => {
      const lines = [];
      let line = '';
      for (const word of words) {
        const joined = line ? `${line} ${word}` : word;
        if (line && g.measureText(joined).width > 496) {
          lines.push(line);
          line = word;
        } else line = joined;
      }
      lines.push(line);
      return lines;
    };
    for (let font = 51; font >= 1; font -= 2) {
      g.font = `600 ${font}px Georgia, serif`;
      const lines = wrap();
      const step = font * 1.17;
      if (lines.length * step > 394 && font > 1) continue;
      lines.forEach((line, i) => g.fillText(line, 8, 109 + (i + 0.5) * step, 496));
      break;
    }
  });
  const text = new Mesh(new PlaneGeometry(width, width), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }));
  text.position.set(-inset - width / 2, 1.43, 0.045);
  room.add(text, { passThrough: true });
  wall.clear.push({ u: text.position.x, y: text.position.y, w: width / 2, h: width / 2 });
}

function hang(room, ctx, m, layout, height) {
  hangWorks(room, ctx, {
    wallHeight: height, frameMaterial: m.gilt, barWidth: ({ width, height: h }) => Math.min(0.073, 0.034 + Math.max(width, h) * 0.016),
    washGain: 0, poolGain: 0, falloff: 0.028, labelTint: 0xb9ad99,
    ornament(spot, { place, width, height: h, depth, label }) {
      const wall = layout[spot.wall === 'end' ? 3 : spot.normal.x > 0 ? 0 : 1];
      const picture = { u: wall.u(spot.position), y: spot.position.y, w: width / 2, h: h / 2 };
      wall.paintings.push(picture);
      wall.clear.push(picture, { u: wall.u(label.position), y: label.position.y, w: 0.165, h: 0.105 });
      quadOn(room.passThrough(m.workWash), spot.normal, (x, y) => V(x, y, 0).applyMatrix4(place(0, 0, depth + 0.001)),
        -spot.width / 2, spot.width / 2, -spot.height / 2, spot.height / 2);
    },
  });
  curatorText(room, ctx, layout[2]);
}

function wallShape(room, ctx, m, layout, height, phase) {
  const { shape, lowPower } = ctx;
  const cloth = room.batch.of(m.silk);
  const shadeWall = wallShade(height);
  for (const wall of layout) {
    const pleat = (u, y) => {
      const top = smooth((y - (height - 1.15)) / 1.11);
      const fall = 0.55 + 0.45 * smooth((y - 0.23) / 1.4);
      const fold = u * 3.23 + 0.18 * Math.sin(u * 5.1 + phase) + 0.078 * Math.sin(y * 1.37 + phase);
      const lap = 0.52 + 0.38 * Math.sin(tau * fold) + 0.10 * Math.sin(tau * (fold * 2 + 0.19));
      let relief = 1;
      for (const rect of wall.clear) {
        const distance = Math.max(Math.abs(u - rect.u) - rect.w, Math.abs(y - rect.y) - rect.h);
        relief = Math.min(relief, smooth((distance - 0.10) / 0.27));
      }
      return 0.002 + lap * fall * (0.004 + relief * (0.021 + top * 0.081));
    };
    const tint = (u, y) => {
      const base = shadeWall(0, y) * (0.69 + Math.sin(u * 20.3 + 0.25 * Math.sin(y * 1.3 + phase)) * 0.095);
      let candle = 0;
      let wash = 0;
      for (const lamp of wall.lamps) for (const dx of [-0.235, 0.235]) {
        const dy = y - flameY - 0.13;
        const spread = 0.39 + Math.abs(dy) * 0.39;
        candle += Math.exp(-(((u - lamp - dx) / spread) ** 2 + (dy / (dy > 0 ? 0.97 : 1.58)) ** 2)) * 0.77;
      }
      for (const p of wall.paintings) {
        const v = y - p.y - p.h * 0.51;
        wash += 0.40 * Math.exp(-(((u - p.u) / (p.w * 0.76 + 0.32)) ** 2 + (v / (p.h * 0.80 + 0.58)) ** 2));
      }
      return new Color().setRGB(base + wash + candle * 1.59, base + wash * 0.93 + candle * 1.13, base + wash * 0.90 + candle * 0.80);
    };
    const span = (a, b, bottom) => {
      const columns = Math.ceil((b - a) / (lowPower ? 0.13 : 0.095));
      const rows = Math.ceil((height - bottom) / (lowPower ? 0.72 : 0.59));
      const vertices = Array.from({ length: columns + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, j) => {
        const u = a + (b - a) * i / columns;
        const y = bottom + (height - bottom) * j / rows;
        const distance = pleat(u, y) * smooth(Math.min(u - a, b - u) / 0.10);
        const d = (pleat(u + 0.004, y) - pleat(u - 0.004, y)) / 0.008;
        const rise = (pleat(u, y + 0.01) - pleat(u, y - 0.01)) / 0.02;
        const normal = wall.normal.clone().addScaledVector(wall.side ? forward : right, -d * 0.64).addScaledVector(up, -rise).normalize();
        return { point: wall.point(u, y, distance), uv: [u / silkRepeat, y / silkRepeat], tint: tint(u, y), normal };
      }));
      for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
        const p = [vertices[i][j], vertices[i + 1][j], vertices[i + 1][j + 1], vertices[i][j + 1]];
        cloth.quad(p[0].point, p[1].point, p[2].point, p[3].point, wall.normal,
          { uvs: p.map((v) => v.uv), shade: p.map((v) => v.tint), normals: p.map((v) => v.normal) });
      }
    };
    for (const [a, b] of wall.spans) span(a, b, 0.16);
    if (wall.opening) span(-shape.door.width / 2, shape.door.width / 2, shape.door.height);
  }
  walls(room, shape, m.timber, { height, to: 0.168, inset: 0.022 });
  walls(room, shape, m.cord, { height, from: 0.158, to: 0.172, inset: 0.026 });
}

function candlesticks(room, ctx, m, layout, random) {
  const { shape, lowPower } = ctx;
  const metals = room.batch.of(m.brass);
  const wax = room.batch.of(m.wax);
  const wicks = room.batch.of(m.timber);
  const halo = room.passThrough(m.halo);
  const floorLight = room.passThrough(m.candlePool);
  const { arm, backplate, socket, candle, wick, flame: flameShape } = forms(lowPower);
  const emitters = [];
  const lights = [];
  for (const wall of layout) {
    const doorSide = shape.door.width / 2;
    const flank = Math.min(shape.width / 2 - 0.6, doorSide + 0.56);
    const candidates = wall.side ? shape.rhythm.filter((z) => z > 0.48 && z < shape.length - 0.48) : [-flank, flank];
    for (const u of candidates) {
      if (wall.clear.some((rect) => overlap(rect, u, 2.87, 0.42, 0.37))) continue;
      wall.lamps.push(u);
      const p = wall.point(u, 2.675, 0.017);
      const base = at(p.x, p.y, p.z, wall.rotation);
      lights.push(wall.point(u, flameY, 0.31));
      metals.add(backplate, at(0, 0, 0, 0, Math.PI / 2).premultiply(base));
      for (const side of [-1, 1]) {
        metals.add(arm, new Matrix4().makeScale(side, 1, 1).premultiply(base));
        const x = side * 0.235;
        const length = 0.191 + random() * 0.035;
        const z = 0.281;
        const y = 0.138;
        metals.add(socket, at(x, y, z).premultiply(base));
        wax.add(candle, at(x, y + length / 2, z).scale(V(1, length, 1)).premultiply(base));
        wicks.add(wick, at(x, y + length + 0.004, z).premultiply(base));
        const top = V(x, y + length + 0.011, z).applyMatrix4(base);
        emitters.push({ top, offset: random() * tau, rotation: wall.rotation });
        if (!lowPower) quadOn(halo, wall.normal, (a, b) => V(x + a, y + length + 0.06 + b, z - 0.08).applyMatrix4(base),
          -0.16, 0.16, -0.15, 0.15);
      }
      const left = Math.max(wall.side ? 0 : -shape.width / 2, u - 1.31);
      const right = Math.min(wall.side ? shape.length : shape.width / 2, u + 1.31);
      const depth = Math.min(wall.side ? shape.width : shape.length, 2.83);
      const s0 = (left - u + 1.31) / 2.62;
      const s1 = (right - u + 1.31) / 2.62;
      const t = (depth - 0.02) / 2.81;
      quadOn(floorLight, up, (a, b) => wall.point(a, 0.016, b), left, right, 0.02, depth,
        [[s0, 0], [s1, 0], [s1, t], [s0, t]]);
    }
  }
  if (lowPower) {
    const flame = room.passThrough(m.flame);
    for (const { top, rotation } of emitters) flame.add(flameShape, at(top.x, top.y, top.z, rotation));
  } else if (emitters.length) {
    const mesh = new InstancedMesh(flameShape, m.flame, emitters.length);
    const transform = new Matrix4();
    const scale = V(1, 1, 1);
    const write = (time) => {
      for (let i = 0; i < emitters.length; i++) {
        const { top, offset, rotation } = emitters[i];
        const pulse = Math.sin(time * 2.2 + offset);
        transform.makeRotationY(rotation + pulse * 0.17);
        transform.scale(scale.set(1 - 0.047 * pulse, 1 + 0.077 * pulse, 1 - 0.047 * pulse));
        transform.setPosition(top.x + 0.003 * Math.sin(time * 1.5 + offset), top.y, top.z);
        mesh.setMatrixAt(i, transform);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    write(0);
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 0.03;
    room.add(mesh, { passThrough: true, update: ({ time }) => write(time) });
  }
  if (lights.length) air(room, ctx, { size: 0.017, drift: 0.055, fall: 0.006, opacity: 0.29 }, {
    amount: lights.length * 8,
    height: flameY + 0.25,
    spawn(sample, i) {
      const p = lights[i % lights.length];
      return [p.x + (sample() - 0.5) * 0.36, 0.57 + sample() * 2.68, p.z + (sample() - 0.5) * 0.36];
    },
  });
  return lights;
}

function pavilion(room, ctx, m, height, lamps, phase) {
  const { shape, lowPower } = ctx;
  const half = shape.width / 2;
  const ridge = 1.99;
  const stations = [0, ...shape.rhythm.filter((z) => z > 0.25 && z < shape.length - 0.25), shape.length];
  const catenary = Math.cosh(1.6) - 1;
  const slack = (t) => (Math.cosh(1.6) - Math.cosh((2 * t - 1) * 1.6)) / catenary;
  const profileY = (s) => height + ridge * s - 0.40 * slack(s);
  const cross = Array.from({ length: 25 }, (_, i) => {
    const x = half * (i / 12 - 1);
    return [x, profileY(1 - Math.abs(x) / half)];
  });
  const profile = ceilingProfile(shape, { height, points: cross });
  gables(room, shape, m.canopy, profile, { metres: silkRepeat, shade: (_x, y) => Math.max(0.31, 0.59 - (y - height) * 0.15) });
  ribs(room, m.timber, profile, [0.032, ...stations.slice(1, -1), shape.length - 0.032], { width: 0.064, depth: 0.087 });
  const cloth = room.batch.of(m.canopy);
  const cord = room.batch.of(m.cord);
  const timber = room.batch.of(m.timber);
  box(timber, 0, height + ridge - 0.043, shape.length / 2, 0.071, 0.093, shape.length);
  for (const side of [-1, 1]) {
    box(timber, side * (half - 0.063), height - 0.006, shape.length / 2, 0.124, 0.101, shape.length);
  }

  for (let bay = 0; bay < stations.length - 1; bay++) {
    const a = stations[bay];
    const b = stations[bay + 1];
    const width = b - a;
    const waves = Math.max(2, Math.round(width * 1.35));
    // The longitudinal folds need more samples than the curve from eave to ridge.
    const along = waves * (lowPower ? 4 : 5);
    const across = lowPower ? 5 : 7;
    const canopyY = (s, t) => {
      const drape = slack(t) * Math.sin(Math.PI * s) ** 0.66;
      const fold = tau * (waves * t + 0.28 * Math.sin(s * 3.03 + phase * 0.21 + bay * 0.69) + 0.22 * s);
      const ripples = Math.cos(fold) * 0.115 + Math.cos(fold * 2 + 0.76) * 0.023;
      return profileY(s) - drape * (Math.min(0.57, width * 0.128) + ripples);
    };
    const localLights = lamps.filter((p) => p.z >= a - 2.3 && p.z <= b + 2.3);
    for (const side of [-1, 1]) {
      const vertices = Array.from({ length: across + 1 }, (_, i) => Array.from({ length: along + 1 }, (_, j) => {
        const s = i / across;
        const t = j / along;
        const x = side * half * (1 - s);
        const z = a + width * t;
        const y = canopyY(s, t);
        const s0 = Math.max(0, s - 0.004);
        const s1 = Math.min(1, s + 0.004);
        const t0 = Math.max(0, t - 0.004);
        const t1 = Math.min(1, t + 0.004);
        const normal = V((canopyY(s0, t) - canopyY(s1, t)) / (half * side * (s1 - s0)), -1,
          (canopyY(s, t1) - canopyY(s, t0)) / (width * (t1 - t0))).normalize();
        const point = V(x, y, z);
        let candle = 0;
        for (const light of localLights) {
          const direction = light.clone().sub(point);
          const range = direction.lengthSq();
          const incidence = Math.max(0, normal.dot(direction.normalize()));
          candle += 11.6 * incidence ** 2.8 / (range + 1.1) * Math.exp(-0.063 * range);
        }
        const bias = 0.30 + 0.19 * (1 - s) + 0.095 * Math.max(0, normal.z);
        const tint = new Color().setRGB(bias + candle * 1.18, bias + candle * 0.87, bias + candle * 0.73);
        return { point, uv: [x / silkRepeat, z / silkRepeat], tint, normal };
      }));
      for (let i = 0; i < across; i++) for (let j = 0; j < along; j++) {
        const p = [vertices[i][j], vertices[i + 1][j], vertices[i + 1][j + 1], vertices[i][j + 1]];
        cloth.quad(p[0].point, p[1].point, p[2].point, p[3].point, down,
          { uvs: p.map((v) => v.uv), shade: p.map((v) => v.tint), normals: p.map((v) => v.normal) });
      }
      const n = V(-side, 0, 0);
      const edge = (t, v) => {
        const fold = 0.013 * Math.cos(t * width * tau * 5.2);
        const drop = 0.135 + 0.165 * slack(t);
        return V(side * (half - 0.102 - fold * v - 0.026 * v), height - 0.025 - drop * v, a + t * width);
      };
      const hemSegments = Math.max(8, Math.round(width * (lowPower ? 5 : 8)));
      for (let j = 0; j < hemSegments; j++) {
        const t0 = j / hemSegments;
        const t1 = (j + 1) / hemSegments;
        cloth.quad(edge(t0, 0), edge(t1, 0), edge(t1, 1), edge(t0, 1), n, {
          uvs: [[t0 * width / silkRepeat, 1], [t1 * width / silkRepeat, 1], [t1 * width / silkRepeat, 0], [t0 * width / silkRepeat, 0]],
          shade: [0.70, 0.70, 0.91, 0.91],
        });
        const trim = (t, y) => edge(t, 1).addScaledVector(n, 0.006).addScaledVector(up, y);
        cord.quad(trim(t0, -0.009), trim(t1, -0.009), trim(t1, 0.009), trim(t0, 0.009), n,
          { shade: [0.72, 0.72, 1, 1] });
      }
    }
  }
}

function architraves(room, shape, m) {
  const wood = room.batch.of(m.timber);
  const fine = room.batch.of(m.cord);
  const { width, height } = shape.door;
  for (const z of shape.exit ? [0.063, shape.length - 0.063] : [0.063]) {
    box(wood, 0, height + 0.083, z, width + 2 * (jambWidth + 0.01), 0.166, 0.116);
    box(fine, 0, height + 0.022, z, width + 0.075, 0.018, 0.126);
    for (const side of [-1, 1]) {
      box(wood, side * (width / 2 + jambWidth / 2), height / 2, z, jambWidth, height, 0.116);
      box(fine, side * (width / 2 + 0.027), height / 2, z, 0.018, height, 0.124);
    }
  }
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0x191017, fogDensity: 0.029, exposure: 0.89, bloom: 0.24 },
  build(ctx) {
    const room = new RoomBuilder();
    const { shape, lowPower } = ctx;
    const m = materials(lowPower);
    const height = shellHeight(shape, shape.door.height + 0.43);
    const random = rng(`love/${ctx.wing.id}/${ctx.index}`);
    const phase = random() * tau;
    const layout = wallLayouts(shape);
    floorFurnishings(room, ctx, m);
    hang(room, ctx, m, layout, height);
    const lamps = candlesticks(room, ctx, m, layout, random);
    wallShape(room, ctx, m, layout, height, phase);
    pavilion(room, ctx, m, height, lamps, phase);
    architraves(room, shape, m);
    return room.finish();
  },
});
