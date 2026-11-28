import {
  BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import {
  air, at, Builder, cached, ceiling, ceilingProfile, endWalls, gables,
  hangWorks, lit, paintPlanks, reveal, ribs, rng, RoomBuilder, shellHeight,
  sideWalls, slabBenches, smooth, surfaceTextures, valueNoise, wallText,
} from './kit/index.js';

const tau = Math.PI * 2;
const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const red = new Color(0x963d2b);
const blue = new Color(0x394e75);
const drypoint = new Color(0xaa9677);
const prick = new Color(0x846e50);
const ultramarine = new Color(0x283e84);
const darkLapis = new Color(0x101d43);
const zodiacInk = new Color(0x17253a);
const vermilion = new Color(0x9b4934);
const chalk = new Color(0x6481a0);

function paintSurface(g, color, sample) {
  const { width, height } = g.canvas;
  const image = g.createImageData(width, height);
  const rgb = [color >> 16, (color >> 8) & 255, color & 255];
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const gain = sample((x + 0.5) / width, (y + 0.5) / height);
      image.data[i] = rgb[0] * gain;
      image.data[i + 1] = rgb[1] * gain;
      image.data[i + 2] = rgb[2] * gain;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
}

function paintVellum(g, { heightMap = false } = {}) {
  const cockle = valueNoise('almagest/cockle', 4, 5);
  const tooth = valueNoise('almagest/tooth', 41, 52);
  paintSurface(g, heightMap ? 0x999999 : 0xecd9af, (u, v) => {
    const swell = cockle(u, v) - 0.5;
    return 1 + swell * (heightMap ? 0.75 : 0.043) + (tooth(u, v) - 0.5) * 0.031;
  });
  if (heightMap) return;
  const random = rng('almagest/follicles');
  const size = g.canvas.width;
  for (let i = 0; i < size * 7; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.28 + 0.67 * random();
    g.fillStyle = `rgba(81,55,31,${0.026 + 0.063 * random()})`;
    g.beginPath();
    g.ellipse(x, y, radius, radius * 0.6, 0.75, 0, tau);
    g.fill();
  }
}

function paintSlate(g) {
  const strata = valueNoise('almagest/strata', 6, 22);
  const grain = valueNoise('almagest/slate-grain', 87, 128);
  paintSurface(g, 0x282f35, (u, v) => {
    const row = Math.floor(v * 4);
    const x = u * 3 + (row % 2) * 0.5;
    const y = v * 4;
    const seam = Math.min(x - Math.floor(x), Math.ceil(x) - x, y - row, row + 1 - y);
    const vein = Math.sin(tau * (2 * u + 4 * v + strata(u, v) * 0.3));
    const tone = 0.94 + 0.085 * (Math.floor(x + row * 2) % 3);
    return (0.68 + 0.32 * smooth(seam / 0.009)) * (tone + 0.20 * (grain(u, v) - 0.5) + 0.035 * vein);
  });
}

function paintLapis(g) {
  const mineral = valueNoise('almagest/lapis', 12, 15);
  const grain = valueNoise('almagest/lapis-grain', 83, 89);
  paintSurface(g, 0x263f5d, (u, v) => (
    1 + 0.13 * (mineral(u, v) - 0.5) + 0.08 * (grain(u, v) - 0.5)
  ));
  const random = rng('almagest/pyrite');
  const size = g.canvas.width;
  for (let i = 0; i < 42; i++) {
    const x = 5 + random() * (size - 10);
    const y = 5 + random() * (size - 10);
    const r = 0.7 + 2.2 * random() ** 2;
    g.fillStyle = 'rgba(161,127,67,0.65)';
    g.beginPath();
    g.moveTo(x - r, y + r * 0.2);
    g.lineTo(x - r * 0.35, y - r * 0.7);
    g.lineTo(x + r, y - r * 0.42);
    g.lineTo(x + r * 0.45, y + r * 0.65);
    g.fill();
    g.fillStyle = 'rgba(211,177,104,0.55)';
    g.fillRect(x - r * 0.35, y - r * 0.45, r * 0.75, r * 0.35);
  }
}

function materials(lowPower) {
  return cached(`almagest/materials/${lowPower}`, () => {
    const solid = (color, roughness = 0.76, metalness = 0) => new MeshStandardMaterial({
      color, roughness, metalness, vertexColors: true,
    });
    const leaf = new MeshStandardMaterial({
      color: 0xd7aa56, emissive: 0xa1783c, emissiveIntensity: 0.44,
      roughness: 0.42, metalness: 0.30, vertexColors: true,
    });
    if (!lowPower) {
      leaf.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          float burnish = smoothstep(1.58, 2.14, vColor.r);
          totalEmissiveRadiance += vec3(1.07, 0.78, 0.39) * burnish;
        `);
      };
    }
    const vellum = surfaceTextures(paintVellum, { size: 768, lowPower, normal: lowPower ? 0 : 8 });
    const lapis = surfaceTextures(paintLapis, { size: 512, lowPower });
    const slate = new MeshStandardMaterial({
      ...surfaceTextures(paintSlate, { size: 768, lowPower }),
      color: 0xd2dce9, vertexColors: true, roughness: 0.42, metalness: 0.08,
    });
    const satin = lowPower ? null : slate.clone();
    if (satin) {
      satin.transparent = true;
      satin.opacity = 0.79;
      satin.depthWrite = false;
    }
    return {
      vellum: new MeshStandardMaterial({
        ...vellum, vertexColors: true, roughness: 0.95, normalScale: new Vector2(0.62, 0.62),
      }),
      vault: new MeshBasicMaterial({ ...lapis, vertexColors: true }),
      slate,
      satin,
      ink: new MeshBasicMaterial({ vertexColors: true }),
      leaf,
      gold: solid(0xa68040, 0.52, 0.34),
      red: solid(0x71352c, 0.78),
      trim: solid(0x262226, 0.67),
      passage: solid(0x36323a, 0.77),
      oak: new MeshStandardMaterial({
        ...surfaceTextures(paintPlanks, {
          size: 384, lowPower,
          paint: { color: 0x3b281d, boards: 2, courses: 1, fineGrain: true, grain: 0.23, boardVariation: 0.07, seed: 191 },
        }),
        vertexColors: true, roughness: 0.70,
      }),
      armillary: new MeshStandardMaterial({
        color: 0xbc9854, emissive: 0x49321a, emissiveIntensity: 0.27,
        roughness: 0.36, metalness: 0.36, vertexColors: true,
      }),
      earth: new MeshStandardMaterial({
        color: 0x385681, emissive: 0x223758, emissiveIntensity: 0.35, roughness: 0.66,
      }),
      frame: new MeshStandardMaterial({
        color: 0xd3a048, roughness: 0.32, metalness: 0.26, vertexColors: true,
        emissive: 0x70411c, emissiveIntensity: 0.14,
      }),
      mat: solid(0xe7d6b2, 0.97),
      floorLight: lit(0xffe3bd, 0.55),
    };
  });
}

const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

function plane(point, normal) {
  return { point, normal };
}

function level(y) {
  return plane((u, v, relief) => V(u, y + relief, v), up);
}

// All widths and radii are measured in the drawing plane before projection.
function drawing(batch, surface, raised, tone = () => 1) {
  const { point, normal } = surface;
  const quad = (corners, shade) => {
    const emit = (patch, project) => {
      batch.quad(...patch.map(([u, v]) => project(u, v, raised)), normal, {
        shade: patch.map(([u, v]) => typeof shade === 'number' ? tone(u, v) * shade : shade),
      });
    };
    if (surface.facets) surface.facets(corners, emit);
    else emit(corners, point);
  };
  const band = (x, y, inner, outer, start, extent, shade, resolution = 64) => {
    const steps = Math.max(3, Math.ceil(resolution * Math.abs(extent) / tau));
    const ringPoint = (r, i) => {
      const [u, v] = polar(r, start + extent * i / steps);
      return [x + u, y + v];
    };
    for (let i = 0; i < steps; i++) {
      quad([ringPoint(inner, i), ringPoint(outer, i), ringPoint(outer, i + 1), ringPoint(inner, i + 1)], shade);
    }
  };
  return {
    band,
    circle(x, y, radius, width, shade = 1, resolution) {
      band(x, y, radius - width / 2, radius + width / 2, 0, tau, shade, resolution);
    },
    segment(a, b, width, shade = 1) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!length) return;
      const scale = width / (2 * length);
      const dx = (b[1] - a[1]) * scale;
      const dy = (a[0] - b[0]) * scale;
      quad([[a[0] - dx, a[1] - dy], [a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy], [b[0] - dx, b[1] - dy]], shade);
    },
    star(x, y, radius, rays, shade = 1, turn = 0) {
      for (let i = 0; i < 2 * rays; i++) {
        const a = turn + i * Math.PI / rays;
        const [u, v] = polar(i % 2 ? radius * 0.31 : radius, a);
        const [p, q] = polar(i % 2 ? radius : radius * 0.31, a + Math.PI / rays);
        const tinted = typeof shade === 'number' ? shade * (i % 2 ? 0.77 : 1.22) : shade;
        quad([[x, y], [x + u, y + v], [x + p, y + q], [x + p, y + q]], tinted);
      }
    },
    diamond(x, y, a, b, shade) {
      quad([[x - a, y], [x, y - b], [x + a, y], [x, y + b]], shade);
    },
    disc(x, y, radius, shade, resolution = 32) {
      // Cross-section strips keep the pigment flush with the curved vault.
      const steps = Math.ceil(resolution / 2);
      for (let i = 0; i < steps; i++) {
        const [a, b] = polar(radius, i * Math.PI / steps);
        const [c, d] = polar(radius, (i + 1) * Math.PI / steps);
        const low = [x + a, y - b];
        const high = [x + a, y + b];
        const next = [x + c, y - d];
        quad(i === steps - 1 ? [low, next, high, high] : [low, next, [x + c, y + d], high], shade);
      }
    },
    lune(x, y, radius, turn, shade) {
      const side = turn < Math.PI ? 1 : -1;
      const terminator = Math.cos(turn);
      const rim = (i) => {
        const a = Math.PI * i / 24;
        const u = side * Math.sin(a) * radius;
        const v = y + Math.cos(a) * radius;
        return [[x + u, v], [x + u * terminator, v]];
      };
      if (turn === 0) return;
      for (let i = 0; i < 24; i++) {
        const [a, b] = rim(i);
        const [c, d] = rim(i + 1);
        quad([a, c, d, b], shade);
      }
    },
  };
}

const pigments = (room, m, surface, raised) => drawing(room.batch.of(m.ink), surface, raised);
const gilding = (room, m, surface, raised) => drawing(room.batch.of(m.leaf), surface, raised,
  (u, v) => 0.96 + 0.14 * Math.sin(u * 12.9 + v * 8.9) + 0.072 * Math.cos(u * 31.1 - v * 9.3));

function box(batch, width, height, depth, x, y, z, shade = 1) {
  const cube = cached('almagest/unit-box', () => new BoxGeometry());
  batch.add(cube, at(x, y, z).scale(V(width, height, depth)), () => shade);
}

function walls(room, ctx, m, height) {
  const { shape } = ctx;
  const half = shape.width / 2;
  // Bake the cornice wash into the vellum so it has no edge across a frame or label.
  const shade = (y, edge) => {
    const foot = 0.42 * (1 - smooth(y / 1.55));
    const crown = 0.52 * smooth((y - 1.87) / (height - 2.17));
    return (1.08 - foot - crown) * (0.55 + 0.45 * smooth(edge / 3.15));
  };
  sideWalls(room, shape, m.vellum, {
    height, metres: 1.15, shade: (_x, y, z) => shade(y, Math.min(z, shape.length - z)),
  });
  endWalls(room, shape, m.vellum, {
    height, metres: 1.15, shade: (x, y) => shade(y, half - Math.abs(x)),
  });
  reveal(room, shape, m.passage, m.slate, { metres: 3.6 });

  const trim = room.batch.of(m.trim);
  const rubric = room.batch.of(m.red);
  const gold = room.batch.of(m.gold);
  for (const side of [-1, 1]) {
    const x = side * half;
    for (const [batch, y, width, depth, value] of [
      [trim, 0.099, 0.101, 0.198, 0.77],
      [gold, 0.205, 0.057, 0.013, 0.55],
      [trim, height - 0.132, 0.252, 0.264, 0.82],
      [rubric, height - 0.089, 0.30, 0.074, 1.1],
      [gold, height - 0.048, 0.321, 0.021, 0.97],
      [gold, height - 0.240, 0.267, 0.019, 0.83],
    ]) {
      box(batch, width, depth, shape.length, x - side * width / 2, y, shape.length / 2, value);
    }
    for (const z of shape.rhythm) {
      box(rubric, 0.18, 0.15, 0.15, x - side * 0.09, height - 0.26, z, 0.9);
      box(gold, 0.196, 0.018, 0.17, x - side * 0.098, height - 0.344, z);
    }
  }

  for (const [z, facing, door] of [[0, 1, true], [shape.length, -1, shape.exit]]) {
    const { width, height: doorHeight } = shape.door;
    if (door) {
      for (const side of [-1, 1]) {
        for (const [batch, offset, thickness, projection] of [
          [trim, 0.167, 0.334, 0.122], [rubric, 0.167, 0.21, 0.141],
          [gold, 0.075, 0.022, 0.155], [gold, 0.266, 0.014, 0.151],
        ]) {
          box(batch, thickness, doorHeight, projection, side * (width / 2 + offset), doorHeight / 2, z + facing * projection / 2);
          if (side === 1) box(batch, width + 2 * offset + thickness, thickness, projection, 0,
            doorHeight + offset, z + facing * projection / 2);
        }
      }
    }
    const foot = door ? width / 2 + 0.33 : 0;
    for (const side of [-1, 1]) {
      const span = half - foot;
      box(trim, span, 0.198, 0.068, side * (foot + span / 2), 0.099, z + facing * 0.034, 0.76);
      box(gold, span, 0.012, 0.075, side * (foot + span / 2), 0.205, z + facing * 0.0375, 0.56);
    }
    box(rubric, shape.width, 0.106, 0.143, 0, height, z + facing * 0.0715);
    box(gold, shape.width, 0.019, 0.161, 0, height + 0.059, z + facing * 0.0805, 1.04);
  }
}

const frameWidth = ({ width, height }) => Math.min(0.044, 0.025 + Math.max(width, height) * 0.010);
const matWidth = ({ width, height }) => Math.max(width, height) < 1.66 ? 0.061 : 0;

function workMargins(ctx, side) {
  return ctx.spots.filter((spot) => spot.normal.x * side < -0.5).flatMap((spot) => {
    const frame = frameWidth(spot) + matWidth(spot);
    const margin = 0.095;
    const w = spot.width / 2 + frame;
    const h = spot.height / 2 + frame + margin;
    const { y, z } = spot.position;
    const label = z + side * (w + 0.28);
    return [[z - w - margin, z + w + margin, y - h, y + h], [label - 0.24, label + 0.24, 1.12, 1.48]];
  });
}

function manuscriptWalls(room, ctx, m, height) {
  const { shape } = ctx;
  for (const side of [-1, 1]) {
    const surface = plane((z, y, d) => V(side * (shape.width / 2 - d), y, z), V(-side, 0, 0));
    const draw = pigments(room, m, surface, 0.005);
    const gold = gilding(room, m, surface, 0.011);
    const margins = workMargins(ctx, side);
    const clear = (z0, z1, lo, hi) => margins.every(([a, b, y0, y1]) => b < z0 || z1 < a || y1 < lo || hi < y0);
    const cuts = [0, ...shape.rhythm];
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1];
      const b = cuts[i];
      if (b - a < 1.05) continue;
      const top = height - 0.75;
      const base = 0.43;
      for (const [inset, width, tint] of [[0.13, 0.012, red], [0.178, 0.009, blue]]) {
        const left = a + inset;
        const right = b - inset;
        const lo = base + inset - 0.13;
        const hi = top - inset + 0.13;
        for (const y of [lo, hi]) {
          if (clear(left, right, y - width, y + width)) draw.segment([left, y], [right, y], width, tint);
        }
        for (const z of [left, right]) {
          if (clear(z - width, z + width, lo, hi)) draw.segment([z, lo], [z, hi], width, tint);
        }
      }
      for (const [z, direction] of [[a + 0.31, 1], [b - 0.31, -1]]) {
        const y = top - 0.22;
        if (!clear(z - 0.18, z + 0.18, y - 0.13, y + 0.13)) continue;
        draw.disc(z, y, 0.087, red, 24);
        draw.circle(z, y, 0.104, 0.009, blue, 24);
        gold.star(z, y, 0.077, 8, 0.94, Math.PI / 8);
        const sweep = direction > 0 ? -Math.PI / 2 : 0;
        draw.band(z + direction * 0.115, y + 0.09, 0.055, 0.064, sweep, Math.PI / 2, red, 28);
        gold.diamond(z + direction * 0.205, y + 0.089, 0.022, 0.014, 0.92);
      }
      for (const z of [a + 0.224, b - 0.224]) {
        for (let j = 0; j < 12; j++) {
          const y = base + 0.28 + j * (top - base - 0.81) / 11;
          if (clear(z - 0.022, z + 0.022, y - 0.01, y + 0.01)) {
            draw.diamond(z, y, 0.009, 0.006, prick);
            draw.segment([z - 0.026, y], [z + 0.026, y], 0.003, drypoint);
          }
        }
      }
      for (const y of [base + 0.09, top - 0.41]) {
        if (clear(a + 0.25, b - 0.25, y - 0.01, y + 0.01)) {
          draw.segment([a + 0.25, y], [b - 0.25, y], 0.005, drypoint);
        }
      }
    }

    if (side === -1) {
      const text = wallText(room, ctx, {
        width: 2.26, y: 2.25, color: 0x251916,
      });
      if (text) {
        const z = text.position.z + text.geometry.parameters.width / 2;
        draw.segment([z + 0.065, 1.68], [z + 0.065, 3.10], 0.022, red);
      }
    }
  }
}

function makeVault(shape, height, lowPower) {
  const half = shape.width / 2;
  const rise = Math.min(half * 0.78, 3.22);
  const radius = (half * half + rise * rise) / (2 * rise);
  const center = height + rise - radius;
  const maxAngle = Math.asin(half / radius);
  const steps = lowPower ? 40 : 72;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const a = maxAngle * (2 * i / steps - 1);
    return [radius * Math.sin(a), center + radius * Math.cos(a)];
  });
  points[0][1] = points[steps][1] = height;
  const profile = ceilingProfile(shape, { height, points });
  const facetAt = (u) => {
    const angle = Math.asin(Math.max(-half, Math.min(half, u)) / radius);
    return Math.min(steps - 1, Math.floor((angle / maxAngle + 1) * steps / 2));
  };
  const surface = {
    normal: down,
    facets(corners, emit) {
      const us = corners.map(([u]) => u);
      const first = facetAt(Math.min(...us));
      const last = facetAt(Math.max(...us));
      // Use the shell's own facets for every mark, including filled shapes and diagonal spokes.
      for (let i = first; i <= last; i++) {
        const [u0, y0] = points[i];
        const [u1, y1] = points[i + 1];
        const project = (u, z, relief) => V(u, y0 + (y1 - y0) * (u - u0) / (u1 - u0) - relief, z);
        if (first === last) {
          emit(corners, project);
          continue;
        }
        const patch = clipVaultMark(clipVaultMark(corners, u0, 1), u1, -1);
        for (let j = 1; j + 1 < patch.length; j++) {
          emit([patch[0], patch[j], patch[j + 1], patch[j + 1]], project);
        }
      }
    },
  };
  return { profile, surface, rise };
}

function clipVaultMark(polygon, edge, side) {
  const clipped = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const b = polygon[i];
    const da = (a[0] - edge) * side;
    const db = (b[0] - edge) * side;
    if (da * db < 0) clipped.push([edge, a[1] + (b[1] - a[1]) * da / (da - db)]);
    if (db >= 0) clipped.push(b);
  }
  return clipped;
}

function radialLine(draw, x, y, start, end, angle, width, shade) {
  const [a, b] = polar(start, angle);
  const [c, d] = polar(end, angle);
  draw.segment([x + a, y + b], [x + c, y + d], width, shade);
}

function spheres(gold, ink, x, y, r, rotation) {
  ink.band(x, y, r * 0.952, r * 0.995, 0, tau, vermilion, 78);
  ink.band(x, y, r * 0.856, r * 0.952, 0, tau, zodiacInk, 78);
  gold.circle(x, y, r * 0.988, r * 0.019, 1.12, 78);
  gold.circle(x, y, r * 0.952, r * 0.008, 0.72, 78);
  gold.circle(x, y, r * 0.849, r * 0.012, 0.96, 78);
  for (let i = 0; i < 12; i++) {
    const angle = rotation + i * tau / 12;
    radialLine(gold, x, y, r * 0.85, r * 0.951, angle, 0.015, 0.86);
    const [u, v] = polar(r * 0.901, angle + tau / 24);
    gold.star(x + u, y + v, r * 0.035, 6, i % 3 ? 0.80 : 1.17, angle);
  }
  for (let i = 0; i < 7; i++) {
    const radius = r * (0.17 + i * 0.103);
    gold.circle(x, y, radius, r * (i === 6 ? 0.014 : 0.008), 0.66 + i * 0.047, 28 + i * 5);
    if (i < 2) continue;
    const [u, v] = polar(radius, rotation + 1.72 * i);
    gold.circle(x + u, y + v, r * 0.068, 0.012, 0.78, 22);
    gold.star(x + u, y + v, r * 0.036, i % 2 ? 6 : 8, 1.01, i * 0.4);
  }
  for (let i = 0; i < 4; i++) {
    radialLine(ink, x, y, r * 0.11, r * 0.82, rotation + i * Math.PI / 2, 0.008, chalk);
  }
  gold.star(x, y, r * 0.115, 8, 1.40, Math.PI / 8);
}

function phase(gold, ink, x, y, radius, index) {
  ink.band(x, y, radius * 0.91, radius * 1.08, 0, tau, vermilion, 28);
  ink.disc(x, y, radius * 0.91, zodiacInk, 28);
  gold.circle(x, y, radius, 0.012, 0.85, 28);
  gold.lune(x, y, radius * 0.84, index * Math.PI / 4, 1.03);
}

function vault(room, ctx, m, height, { profile, surface, rise }) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const spring = new Color(0.95, 0.95, 0.95);
  const shadow = new Color(0.22, 0.29, 0.27);
  const lapisShade = (_x, y) => spring.clone().lerp(shadow, smooth((y - height) / rise));
  ceiling(room, shape, m.vault, profile, {
    metres: 1.82,
    shade: lapisShade,
  });
  gables(room, shape, m.vault, profile, {
    metres: 1.82,
    shade: (x, y) => lapisShade(x, y).multiplyScalar(0.68 + 0.16 * smooth((half - Math.abs(x)) / 2.6)),
  });
  // The timber faces are stepped under the leaf moulding.
  const ribLines = [0.075, ...shape.rhythm, shape.length - 0.075];
  ribs(room, m.red, profile, ribLines, { width: 0.15, depth: 0.098 });
  ribs(room, m.gold, profile, ribLines, { width: 0.071, depth: 0.114 });
  const ink = pigments(room, m, surface, 0.003);
  const gold = gilding(room, m, surface, 0.007);

  const cuts = [0, ...shape.rhythm, shape.length];
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1];
    const b = cuts[i];
    const span = b - a;
    if (span < 1) continue;
    const middle = (a + b) / 2;
    if (i % 2) {
      const r = Math.min(span * 0.30, 1.40, half * 0.39);
      spheres(gold, ink, 0, middle, r, (i % 3) * Math.PI / 12);
    } else {
      const step = Math.min(0.48, half * 0.13);
      const moon = Math.min(0.17, step * 0.35);
      for (let j = 0; j < 8; j++) {
        const x = (j - 3.5) * step;
        phase(gold, ink, x, middle, moon, j);
        if (j < 7) gold.segment([x + moon * 1.22, middle], [x + step - moon * 1.22, middle], 0.009, 0.72);
      }
    }
    for (const side of [-1, 1]) {
      const inner = side * half * 0.49;
      const outer = side * half * 0.88;
      const x = side * half * 0.68;
      const border = Math.min(0.23, span * 0.1);
      gold.segment([inner, a + border], [inner, b - border], 0.012, 0.65);
      gold.segment([outer, a + border], [outer, b - border], 0.014, 0.83);
      for (const z of [a + border, b - border]) {
        ink.segment([inner, z], [outer, z], 0.018, vermilion);
        gold.diamond(x, z, 0.093, 0.033, 0.93);
      }
    }
  }

  for (const facing of [1, -1]) {
    const z = facing === 1 ? 0 : shape.length;
    const end = plane((x, y, d) => V(facing * x, y, z + facing * d), V(0, 0, facing));
    tympanum(room, m, end, half, height, rise);
  }
}

function tympanum(room, m, surface, half, height, rise) {
  const r = Math.min(half * 0.40, rise * 0.466);
  const y = height + rise * 0.49;
  const bed = pigments(room, m, surface, 0.018);
  const ink = pigments(room, m, surface, 0.031);
  const gold = gilding(room, m, surface, 0.049);
  bed.disc(0, y, r, darkLapis, 96);
  ink.band(0, y, r * 0.951, r, 0, tau, vermilion, 96);
  ink.band(0, y, r * 0.87, r * 0.951, 0, tau, darkLapis, 96);
  gold.circle(0, y, r * 0.993, 0.029, 1.34, 96);
  gold.circle(0, y, r * 0.958, 0.014, 0.84, 96);
  gold.circle(0, y, r * 0.865, 0.022, 1.14, 96);
  for (let i = 0; i < 72; i++) {
    radialLine(gold, 0, y, r * (i % 6 ? 0.922 : 0.872), r * 0.952, i * tau / 72, i % 6 ? 0.012 : 0.022, 0.96);
  }

  // The off-centre ecliptic is carried by curved pointers on the rete.
  const tilt = Math.PI * 0.31;
  const [ox, oy] = polar(r * 0.213, tilt);
  const cx = ox;
  const cy = y + oy;
  const ecliptic = r * 0.594;
  ink.band(cx, cy, ecliptic - 0.059, ecliptic + 0.029, 0, tau, ultramarine, 72);
  gold.circle(cx, cy, ecliptic + 0.029, 0.027, 1.27, 72);
  gold.circle(cx, cy, ecliptic - 0.059, 0.013, 0.93, 72);
  for (let i = 0; i < 12; i++) {
    radialLine(gold, cx, cy, ecliptic - 0.058, ecliptic + 0.026, i * tau / 12, 0.015, 0.9);
  }
  for (let i = 0; i < 6; i++) {
    const a = tilt + i * tau / 6;
    const [sx, sy] = polar(r * 0.513, a + 0.40);
    const [kx, ky] = polar(r * 0.645, a + 0.57);
    gold.band(kx, y + ky, r * 0.225, r * 0.25, a + Math.PI - 0.33, 0.93, 1.09, 40);
    gold.star(sx, y + sy, r * 0.055, i % 2 ? 8 : 6, 1.39, i);
  }

  for (const scale of [0.17, 0.31, 0.45]) gold.circle(0, y, r * scale, 0.012, 0.65);
  for (let i = 0; i < 4; i++) radialLine(ink, 0, y, 0, r * 0.84, tilt + i * Math.PI / 2, 0.013, chalk);
  gold.star(0, y, r * 0.124, 8, 1.54, Math.PI / 8);
  for (const side of [-1, 1]) {
    const x = side * half * 0.62;
    const h = height + rise * 0.24;
    const s = half * 0.083;
    gold.star(x, h, s, 8, 1.21, Math.PI / 8);
    gold.circle(x, h, s * 1.25, 0.015, 0.79, 40);
    gold.diamond(x + side * s * 1.8, h, s * 0.28, s * 0.11, 0.79);
    gold.diamond(x - side * s * 1.8, h, s * 0.28, s * 0.11, 0.79);
  }
}

function paving(room, ctx, m) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const floor = room.floor(m.slate);
  const satin = m.satin && new Builder();
  const sheenY = 0.0054;
  const zones = [-half, -half + 0.8, -0.54, 0.54, half - 0.8, half];
  const shades = [0.65, 1.24, 0.78, 0.78, 1.24, 0.65];
  for (let i = 1; i < zones.length; i++) {
    const a = zones[i - 1];
    const b = zones[i];
    const z = shape.length;
    const surface = {
      uvs: [[a / 3.6, 0], [b / 3.6, 0], [b / 3.6, z / 3.6], [a / 3.6, z / 3.6]],
      shade: [shades[i - 1], shades[i], shades[i], shades[i - 1]],
    };
    floor.quad(V(a, 0, 0), V(b, 0, 0), V(b, 0, z), V(a, 0, z), up, surface);
    satin?.quad(V(a, sheenY, 0), V(b, sheenY, 0), V(b, sheenY, z), V(a, sheenY, z), up, surface);
  }
  if (satin) {
    if (shape.reveal > 0) {
      const door = shape.door.width / 2;
      const start = -shape.reveal;
      satin.quad(V(-door, sheenY, start), V(door, sheenY, start), V(door, sheenY, 0), V(-door, sheenY, 0), up, {
        uvs: [[-door / 3.6, start / 3.6], [door / 3.6, start / 3.6], [door / 3.6, 0], [-door / 3.6, 0]],
      });
    }
    // Lay the same stone over the engine's mirror to keep a faint grazing reflection.
    const sheen = new Mesh(satin.build(), m.satin);
    sheen.renderOrder = -5;
    room.add(sheen, { passThrough: true });
  }
  const light = room.passThrough(m.floorLight);
  const dial = drawing(room.passThrough(m.gold), level(0.006), 0, () => 1);
  dial.segment([0, -shape.reveal], [0, shape.length], 0.024, 1.14);
  for (let i = 1; i < shape.rhythm.length; i++) {
    const a = shape.rhythm[i - 1];
    const b = shape.rhythm[i];
    const halfBay = (b - a) * 0.5;
    for (const sign of [-1, 1]) {
      const x = sign * (half - 1.30);
      light.quad(V(x - 1.27, 0.008, a), V(x + 1.27, 0.008, a), V(x + 1.27, 0.008, b), V(x - 1.27, 0.008, b), up, { uvs: UV });
    }
    for (let j = 1; j < 8; j++) {
      const z = a + (b - a) * j / 8;
      const r = j === 4 ? 0.13 : 0.075;
      dial.segment([-r, z], [r, z], 0.013, 0.75);
    }
    const r = Math.min(0.28, halfBay * 0.25);
    dial.circle(0, a, r, 0.016, 1.09, 48);
    dial.circle(0, a, r * 0.75, 0.009, 0.85, 48);
    for (let j = 0; j < 12; j++) radialLine(dial, 0, a, r * 0.75, r, j * tau / 12, 0.011, 0.98);
    dial.star(0, a, r * 0.44, 4, 1.06, Math.PI / 2);
  }
}

function instrumentRing(radius, width, steps) {
  const batch = new Builder();
  const t = 0.0144;
  const half = width * 0.4;
  const section = [
    [radius - t, -half + 0.004, 0.50],
    [radius - t * 0.38, -half, 1.25],
    [radius, -half + 0.0072, 0.88],
    [radius, half - 0.0072, 0.78],
    [radius - t * 0.38, half, 1.38],
    [radius - t, half - 0.004, 0.50],
  ];
  const point = ([r, y], a) => V(r * Math.cos(a), y, r * Math.sin(a));
  const tones = [0.88, 0.97, 1.05, 1.10, 1.02, 0.91];
  for (let i = 0; i < steps; i++) {
    const a = i * tau / steps;
    const b = (i + 1) * tau / steps;
    const radial = V(Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2));
    for (let j = 0; j < section.length; j++) {
      const p = section[j];
      const q = section[(j + 1) % section.length];
      const normal = radial.clone().multiplyScalar(q[1] - p[1]);
      normal.y = p[0] - q[0];
      const sa = tones[i % tones.length];
      const sb = tones[(i + 1) % tones.length];
      batch.quad(point(p, a), point(p, b), point(q, b), point(q, a), normal,
        { shade: [p[2] * sa, p[2] * sb, q[2] * sb, q[2] * sa] });
    }
    if (i % 2 === 0) {
      const low = [radius + 0.0009, 0];
      const high = [radius + 0.0009, half * 0.7];
      batch.quad(point(low, a), point(low, a + 0.012), point(high, a + 0.012), point(high, a), radial,
        { shade: [1.70, 1.70, 1.15, 1.15] });
    }
  }
  return batch.build();
}

function armillary(room, ctx, m, height, rise) {
  if (ctx.index !== 0) return;
  const { shape, lowPower } = ctx;
  const x = 0;
  const bay = shape.rhythm.length >= 3 ? 1 : 0;
  const centerZ = ((shape.rhythm[bay] ?? 0) + (shape.rhythm[bay + 1] ?? shape.length)) / 2;
  const y = Math.max(3.6, height - 0.47);
  const group = new Group();
  group.position.set(x, y, centerZ);
  const shapes = cached(`almagest/armillary/${lowPower}`, () => ({
    rings: [[0.80, 0.105], [0.704, 0.077], [0.598, 0.086], [0.489, 0.063]]
      .slice(0, lowPower ? 3 : 4).map(([r, w]) => instrumentRing(r, w, lowPower ? 48 : 80)),
    ball: new SphereGeometry(0.133, lowPower ? 16 : 24, 16),
    equator: new TorusGeometry(0.133, 0.005, 4, 32),
    mount: new CylinderGeometry(1, 1, 1, 14),
  }));
  const bracket = room.batch.of(m.armillary);
  const rodBottom = y + 0.795;
  const rodTop = height + rise - 0.035;
  const rodLength = rodTop - rodBottom;
  bracket.add(shapes.mount, at(x, rodBottom + rodLength / 2, centerZ).scale(V(0.016, rodLength, 0.016)));
  for (const [h, r, size] of [[rodTop - 0.043, 0.105, 0.088], [rodBottom + 0.10, 0.054, 0.16]]) {
    bracket.add(shapes.mount, at(x, h, centerZ).scale(V(r, size, r)), () => 1.02);
  }
  const rings = shapes.rings.map((geometry, i) => {
    const mesh = new Mesh(geometry, m.armillary);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = [Math.PI / 2, 0.35, 1.15, 0.83][i];
    mesh.rotation.y = [0.06, 0.52, 0.76, -0.84][i];
    group.add(mesh);
    return mesh;
  });
  group.add(new Mesh(shapes.ball, m.earth));
  bracket.add(shapes.equator, at(x, y, centerZ, 0, Math.PI * 0.39), () => 0.82);
  bracket.add(shapes.mount, at(x, y, centerZ, Math.PI / 2 + 0.06, Math.PI / 2).scale(V(0.012, 1.58, 0.012)), () => 0.80);
  room.add(group, {
    update({ time }) {
      rings[1].rotation.y = 0.52 + time * 0.027;
      rings[2].rotation.y = 0.76 - time * 0.018;
      if (!lowPower) rings[3].rotation.y = -0.84 + time * 0.012;
    },
  });
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: 0x0a1022, fogDensity: 0.017, exposure: 0.92, bloom: 0.33 },
  build(ctx) {
    const room = new RoomBuilder();
    const m = materials(ctx.lowPower);
    const height = shellHeight(ctx.shape, ctx.shape.door.height + 0.32);
    const barrel = makeVault(ctx.shape, height, ctx.lowPower);

    walls(room, ctx, m, height);
    manuscriptWalls(room, ctx, m, height);
    vault(room, ctx, m, height, barrel);
    paving(room, ctx, m);
    slabBenches(room, ctx, m.oak, { width: 0.476, length: 1.82, thickness: 0.094 });
    armillary(room, ctx, m, height, barrel.rise);
    hangWorks(room, ctx, {
      frameMaterial: m.frame, barWidth: frameWidth, mat: { material: m.mat, width: matWidth },
      labelTint: 0xe7dbc6, washGain: 0, poolGain: 0, falloff: 0,
    });
    air(room, ctx, {
      size: 0.024, fall: 0.006, drift: 0.11, twinkle: 0, opacity: 0.33, color: 0xebc179,
    }, {
      amount: Math.round(ctx.shape.length * 0.5),
      min: [-ctx.shape.width * 0.31, height + 0.05, 0.45],
      max: [ctx.shape.width * 0.31, height + barrel.rise * 0.62, ctx.shape.length - 0.45],
    });
    return room.finish();
  },
});
