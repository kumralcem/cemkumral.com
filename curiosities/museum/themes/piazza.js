import {
  Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, MeshBasicMaterial,
  MultiplyBlending, RGBAFormat, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  at, Builder, cached, endWalls, floor, hangWorks, paintPlaster, reveal, rng, RoomBuilder,
  shellHeight, sideWalls, smooth, surfaceTextures, wallText,
} from './kit/index.js';

const V = (x, y, z) => new Vector3(x, y, z);
const up = V(0, 1, 0);
const down = V(0, -1, 0);
const east = V(1, 0, 0);
const west = V(-1, 0, 0);
const forward = V(0, 0, 1);
const back = V(0, 0, -1);
const horizon = 0xe8ac69;
const pavementY = 0.009;
const shadowY = 0.013;
const rakeX = 3.7;
const rakeZ = 6.15;
const sun = V(-rakeX, 1, -rakeZ).normalize();
const warm = new Color(0x918171);
const sunlitStucco = new Color(0xc79c62);
const cool = new Color(0x917c76);
const frameBar = 0.04;
const doorTrimWidth = 0.20;
const plinthWidth = 0.46;

function skyMaterial() {
  const samples = 256;
  const amber = new Color(0xe0b46b);
  const sunset = new Color(horizon);
  const stops = [
    [0.065, 0.265, new Color(0xb0b871)],
    [0.115, 0.4, new Color(0x579b7e)],
    [0.22, 0.58, new Color(0x287b77)],
    [0.43, 1, new Color(0x123f51)],
  ];
  // The gradient is linear in the horizon's north–south tint, so two rows suffice.
  const pixels = new Uint16Array(samples * 2 * 4);
  const color = new Color();
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < samples; i++) {
      const elevation = i / (samples - 1);
      color.copy(amber).lerp(sunset, row ? 1 : 0.04);
      for (const [low, high, tint] of stops) color.lerp(tint, smooth((elevation - low) / (high - low)));
      pixels.set([color.r, color.g, color.b, 1].map(DataUtils.toHalfFloat), (row * samples + i) * 4);
    }
  }
  const gradient = new DataTexture(pixels, samples, 2, RGBAFormat, HalfFloatType);
  gradient.minFilter = gradient.magFilter = LinearFilter;
  gradient.needsUpdate = true;
  return new ShaderMaterial({
    fog: false,
    uniforms: { gradient: { value: gradient } },
    vertexShader: /* glsl */ `
      varying vec3 vRay;
      void main() {
        vec3 ray = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        vRay = vec3(dot(ray, modelMatrix[0].xyz), ray.y, dot(ray, modelMatrix[2].xyz));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D gradient;
      varying vec3 vRay;
      void main() {
        vec3 ray = normalize(vRay);
        float u = (clamp(ray.y, 0.0, 1.0) * ${samples - 1}.0 + 0.5) / ${samples}.0;
        gl_FragColor = texture2D(gradient, vec2(u, 0.5 + ray.z * 0.25));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function materials(lowPower) {
  return cached(`piazza/materials/${lowPower}`, () => {
    const stucco = new MeshBasicMaterial({
      vertexColors: true,
      ...surfaceTextures(paintPlaster, { size: 512, lowPower, paint: {
        color: 0xf4eee3, seed: 829, variation: 0.05,
      } }),
    });
    const passage = stucco.clone();
    passage.color.setHex(0x9e8469);
    return {
      sky: cached('piazza/sky', skyMaterial), stucco, passage,
      flat: new MeshBasicMaterial({ vertexColors: true }),
      stone: new MeshBasicMaterial({
        vertexColors: true,
        ...surfaceTextures(paintPlaster, { size: 512, lowPower, paint: {
          color: 0xf0ebe1, seed: 636, variation: 0.065,
        } }),
      }),
      grout: new MeshBasicMaterial({ color: 0xb3a28c, vertexColors: true }),
      frame: new MeshBasicMaterial({ color: 0x342927, vertexColors: true }),
      shade: new MeshBasicMaterial({
        // Counter the warm paving tones so the shadow reads as green-black.
        color: new Color().setRGB(0.18, 0.25, 0.37), blending: MultiplyBlending,
        transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false,
      }),
    };
  });
}

function sky(room, shape, material, wallHeight) {
  const half = shape.width / 2;
  const length = shape.length;
  const low = wallHeight - 0.07;
  const high = Math.max(14.1, wallHeight + 8);
  const p = (side, y, end) => V(side * half, y, end * length);
  const backdrop = new Builder();
  // Keep the backdrop inside the footprint and visible only from its inward side.
  // A single directional gradient makes the five faces meet without seams.
  backdrop.quad(p(-1, low, 0), p(-1, low, 1), p(-1, high, 1), p(-1, high, 0), east);
  backdrop.quad(p(1, low, 0), p(1, low, 1), p(1, high, 1), p(1, high, 0), west);
  backdrop.quad(p(-1, low, 0), p(1, low, 0), p(1, high, 0), p(-1, high, 0), forward);
  backdrop.quad(p(-1, low, 1), p(1, low, 1), p(1, high, 1), p(-1, high, 1), back);
  backdrop.quad(p(-1, high, 0), p(1, high, 0), p(1, high, 1), p(-1, high, 1), down);
  // Let the walls and skyline fill depth first, including in the reflection pass.
  const mesh = new Mesh(backdrop.build(), material);
  mesh.renderOrder = 1;
  room.add(mesh, { passThrough: true });
}

function face(batch, a, b, c, d, normal, tint) {
  const width = a.distanceTo(b) / 1.5;
  const height = b.distanceTo(c) / 1.5;
  batch.quad(a, b, c, d, normal, {
    shade: [tint, tint, tint, tint],
    uvs: [[0, 0], [width, 0], [width, height], [0, height]],
  });
}

function block(batch, x, y, z, width, height, depth, color) {
  const x0 = x - width / 2;
  const x1 = x + width / 2;
  const y0 = y - height / 2;
  const y1 = y + height / 2;
  const z0 = z - depth / 2;
  const z1 = z + depth / 2;
  const tint = (gain) => color.clone().multiplyScalar(gain);
  const a = V(x0, y0, z0), b = V(x1, y0, z0), c = V(x1, y0, z1), d = V(x0, y0, z1);
  const e = V(x0, y1, z0), f = V(x1, y1, z0), g = V(x1, y1, z1), h = V(x0, y1, z1);
  face(batch, a, b, f, e, back, tint(0.91));
  face(batch, b, c, g, f, east, tint(0.52));
  face(batch, c, d, h, g, forward, tint(0.48));
  face(batch, d, a, e, h, west, tint(1));
  face(batch, e, f, g, h, up, tint(1.10));
  face(batch, a, b, c, d, down, tint(0.40));
}

function paving(room, ctx, m) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const columns = Math.max(1, Math.round(shape.width / 1.47));
  const courses = Math.max(1, Math.round(shape.length / 1.53));
  const width = shape.width / columns;
  const depth = shape.length / courses;
  const joint = 0.005;
  const random = rng(`piazza/${ctx.wing.id}/${ctx.index}/slabs`);
  const cream = new Color(0xd3c0a1);
  const ash = new Color(0xc3b29b);
  floor(room, shape, m.grout, { y: pavementY - 0.001 });
  const slabs = room.floor(m.stone);
  for (let row = 0; row < courses; row++) for (let col = 0; col < columns; col++) {
    const x0 = -half + col * width + (col > 0 ? joint : 0);
    const x1 = -half + (col + 1) * width - (col < columns - 1 ? joint : 0);
    const z0 = row * depth + (row > 0 ? joint : 0);
    const z1 = (row + 1) * depth - (row < courses - 1 ? joint : 0);
    const color = ((row + col) % 2 ? cream : ash).clone().multiplyScalar(0.965 + random() * 0.07);
    const corners = [V(x0, pavementY, z0), V(x1, pavementY, z0), V(x1, pavementY, z1), V(x0, pavementY, z1)];
    slabs.quad(...corners, up, {
      shade: corners.map(({ x, z }) => color.clone().multiplyScalar(
        (0.86 + 0.14 * smooth((x + half) / 3)) * (0.91 + 0.09 * smooth(z / 5)),
      )),
      uvs: corners.map(({ x, z }) => [x / 1.5, z / 1.5]),
    });
  }
}

function clipPolygon(polygon, distance) {
  const clipped = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const b = polygon[i];
    const da = distance(a);
    const db = distance(b);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (db >= 0) clipped.push(b);
  }
  return clipped;
}

function shadowPatches(batch) {
  const silhouettes = [];
  return (outline) => {
    if (outline.length < 3) return;
    // Subtract earlier silhouettes so a visitor sees one density where two shadows meet.
    let pieces = [outline];
    for (const prior of silhouettes) {
      pieces = pieces.flatMap((piece) => {
        const outside = [];
        let inside = piece;
        for (let i = 0; i < prior.length && inside.length >= 3; i++) {
          const [ax, az] = prior[i];
          const [bx, bz] = prior[(i + 1) % prior.length];
          if (Math.hypot(bx - ax, bz - az) < 1e-8) continue;
          const side = ([x, z]) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
          const cut = clipPolygon(inside, (p) => -side(p));
          if (cut.length >= 3) outside.push(cut);
          inside = clipPolygon(inside, side);
        }
        return inside.length >= 3 ? outside : [piece];
      });
    }
    silhouettes.push(outline);
    for (const piece of pieces) {
      const vertices = piece.map(([x, z]) => V(x, shadowY, z));
      for (let i = 1; i < vertices.length - 1; i++) {
        batch.quad(vertices[0], vertices[i], vertices[i + 1], vertices[i + 1], up);
      }
    }
  };
}

/** Project a caster onto the pavement, take its convex outline, and cut it at the walls. */
function cast(paint, shape, points) {
  const projected = points.map(({ x, y, z }) => [x + y * rakeX, z + y * rakeZ]);
  projected.sort(([ax, az], [bx, bz]) => ax - bx || az - bz);
  const chain = (vertices) => {
    const hull = [];
    for (const p of vertices) {
      while (hull.length > 1) {
        const a = hull[hull.length - 2];
        const b = hull[hull.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
        hull.pop();
      }
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  const half = shape.width / 2;
  let outline = chain(projected).concat(chain(projected.reverse()));
  for (const [axis, edge, sign] of [[0, -half, 1], [0, half, -1], [1, 0, 1], [1, shape.length, -1]]) {
    outline = clipPolygon(outline, (point) => (point[axis] - edge) * sign);
  }
  paint(outline);
}

function castBlock(paint, shape, transform, width, height, depth) {
  const corners = [];
  for (const x of [-width / 2, width / 2]) {
    for (const y of [-height / 2, height / 2]) {
      for (const z of [-depth / 2, depth / 2]) corners.push(V(x, y, z).applyMatrix4(transform));
    }
  }
  cast(paint, shape, corners);
}

function clearBay(ctx, side, z, width, clearance = 0.14) {
  const lo = z - width / 2 - clearance;
  const hi = z + width / 2 + clearance;
  if (lo < 0.18 || hi > ctx.shape.length - 0.23) return false;
  return ctx.spots.every((spot) => {
    if (spot.wall === 'end' || Math.sign(spot.position.x) !== side) return true;
    const half = spot.width / 2 + frameBar;
    // The kit places a 0.32 m label 0.28 m from the frame edge, centre to edge.
    const labelReach = side === -1 ? -0.44 : 0.44;
    return hi < spot.position.z - half + Math.min(0, labelReach)
      || lo > spot.position.z + half + Math.max(0, labelReach);
  });
}

function streetWalls(room, ctx, m, height, shade, sphereZ) {
  const { shape } = ctx;
  const half = shape.width / 2;
  const length = shape.length;
  sideWalls(room, shape, m.stucco, { height, metres: 1.5, shade(x, y, z) {
    const ground = 0.81 + 0.19 * smooth(y / 1.55);
    const corners = 0.89 + 0.11 * smooth(Math.min(z, length - z) / 3.2);
    const zenith = 1 - 0.12 * smooth((y - height + 0.7) / 0.7);
    // The hang band stays quiet; above the frames the wall catches the low sun.
    const tint = x > 0 ? warm.clone().lerp(sunlitStucco, smooth((y - 2.9) / 1.5)) : cool.clone();
    return tint.multiplyScalar(ground * corners * zenith);
  } });
  endWalls(room, shape, m.stucco, { height, metres: 1.5, shade(x, y, z) {
    const tint = z > length / 2 ? new Color(0x96735b) : new Color(0xae8263);
    return tint.multiplyScalar((0.81 + 0.19 * smooth(y / 1.7)) * (1.03 - x / shape.width * 0.13));
  } });
  reveal(room, shape, m.passage, m.grout, { metres: 1.5, y: pavementY });

  const stucco = room.batch.of(m.stucco);
  const trim = new Color(0xb59a81);
  // Two shallow courses close the top of the street walls and hide the sky seams.
  for (const side of [-1, 1]) {
    const tint = (side > 0 ? sunlitStucco : cool).clone();
    block(stucco, side * (half - 0.093), height - 0.19, length / 2, 0.186, 0.19, length, tint);
    block(stucco, side * (half - 0.16), height - 0.062, length / 2, 0.32, 0.124, length, trim);
    block(stucco, side * (half - 0.028), 0.075, length / 2, 0.056, 0.15, length,
      (side > 0 ? warm : cool).clone().multiplyScalar(0.75));

    const pier = new Color(side > 0 ? 0x9e8b76 : 0x927876);
    for (const z of shape.rhythm) {
      if (!clearBay(ctx, side, z, 0.40) || (side < 0 && z === sphereZ)) continue;
      const x = side * (half - 0.113);
      block(stucco, x, height / 2, z, 0.226, height, 0.30, pier);
      block(stucco, side * (half - 0.15), 0.13, z, 0.30, 0.26, 0.40, pier);
      castBlock(shade, shape, at(x, height / 2, z), 0.226, height, 0.30);
    }
  }
  for (const z of shape.exit ? [0.095, length - 0.095] : [0.095]) {
    const door = shape.door;
    for (const side of [-1, 1]) {
      block(stucco, side * (door.width / 2 + doorTrimWidth / 2), door.height / 2, z,
        doorTrimWidth, door.height, 0.19, trim);
    }
    block(stucco, 0, door.height + 0.10, z, door.width + 2 * doorTrimWidth, 0.20, 0.19, trim);
  }
  for (const z of [0.115, length - 0.115]) {
    block(stucco, 0, height - 0.065, z, shape.width, 0.13, 0.23, trim);
  }
}

function arcade(room, shape, m, height, lowPower) {
  const half = shape.width / 2;
  const batch = room.batch.of(m.stucco);
  const faceX = half - 1.02;
  const rearX = half - 0.03;
  const endRoof = height + 3.04;
  const sill = height + 0.12;
  const ochre = new Color(0xb99164);
  const recess = new Color(0x463e35);
  const lining = new Color(0x75634b);
  const lines = shape.rhythm.filter((z) => z < shape.length - 2.45);
  for (let i = 1; i < lines.length; i++) {
    const from = lines[i - 1];
    const to = lines[i];
    const center = (from + to) / 2;
    const radius = Math.min((to - from) * 0.355, 1.44);
    const spring = sill + 1.23;
    const left = center - radius;
    const right = center + radius;
    block(batch, (faceX + rearX) / 2, height + 0.06, center, rearX - faceX, 0.12, to - from, ochre);
    block(batch, rearX - 0.04, (endRoof + height) / 2, center, 0.08, endRoof - height, to - from, recess);
    for (const [lo, hi] of [[from, left], [right, to]]) {
      block(batch, (faceX + rearX) / 2, (height + endRoof) / 2, (lo + hi) / 2,
        rearX - faceX, endRoof - height, hi - lo, ochre);
    }
    const segments = lowPower ? 12 : 22;
    for (let j = 0; j < segments; j++) {
      const a = Math.PI * j / segments;
      const b = Math.PI * (j + 1) / segments;
      const za = center - radius * Math.cos(a);
      const zb = center - radius * Math.cos(b);
      const ya = spring + radius * Math.sin(a);
      const yb = spring + radius * Math.sin(b);
      face(batch, V(faceX, ya, za), V(faceX, yb, zb), V(faceX, endRoof, zb), V(faceX, endRoof, za), west, ochre);
      face(batch, V(faceX, ya, za), V(faceX, yb, zb), V(rearX, yb, zb), V(rearX, ya, za),
        V(0, -Math.sin((a + b) / 2), Math.cos((a + b) / 2)), lining.clone().multiplyScalar(0.53 + j / segments * 0.34));
    }
    // The spandrel is solid all the way back to the wall behind the openings.
    block(batch, (faceX + rearX) / 2, endRoof - 0.05, center, rearX - faceX, 0.12, to - from, ochre);
  }
  if (lines.length > 1) {
    const start = lines[0];
    const end = lines.at(-1);
    block(batch, (faceX + rearX - 0.10) / 2, endRoof + 0.045, (start + end) / 2,
      rearX - faceX + 0.10, 0.15, end - start, new Color(0x988267));
  }
}

function skyline(room, shape, m, height) {
  const { length, width } = shape;
  const half = width / 2;
  const stucco = room.batch.of(m.stucco);
  const solid = room.batch.of(m.flat);
  const ochre = new Color(0xbd925f);
  const rose = new Color(0x9a6e57);
  const dark = new Color(0x49423a);
  const towerDepth = 0.22;
  const z = length - 0.115;
  const x = half - 0.97;
  block(stucco, half - 1.39, height + 0.62, length - 0.08, 2.76, 1.40, 0.16, rose);
  // The shaft starts inside the solid end-wall parapet and its cap.
  block(stucco, x, height + 2.65, z, 1.77, 5.5, towerDepth, ochre);
  block(stucco, x, height + 5.46, z - 0.022, 1.91, 0.24, towerDepth + 0.044, ochre);
  for (const shift of [-0.32, 0.32]) {
    block(solid, x + shift, height + 4.64, z - towerDepth / 2 - 0.006, 0.28, 0.79, 0.024, dark);
  }
  block(solid, x, height + 6.22, z, 0.025, 1.32, 0.025, dark);
  const flag = new Color(0x823c31);
  const flagLight = new Color(0x9c5848);
  const a = V(x, height + 6.79, z), b = V(x + 0.32, height + 6.69, z + 0.08);
  const c = V(x + 0.70, height + 6.62, z + 0.02), d = V(x, height + 6.46, z);
  const e = V(x + 0.32, height + 6.40, z + 0.11);
  solid.quad(a, b, e, d, back, { shade: [flag, flag, flag, flag] });
  solid.quad(b, c, e, e, back, { shade: [flagLight, flagLight, flagLight, flagLight] });
  solid.quad(d, e, b, a, forward, { shade: [flag, flag, flag, flag] });
  solid.quad(e, c, b, b, forward, { shade: [flagLight, flagLight, flagLight, flagLight] });

  const chimneyX = -half + 0.415;
  const chimneyZ = length * 0.81;
  const brick = new Color(0x925443);
  block(stucco, -half + 0.44, height - 0.24, chimneyZ, 0.88, 0.65, 0.97, cool);
  block(stucco, -half + 0.31, height - 0.64, chimneyZ, 0.62, 0.28, 0.92, cool);
  block(stucco, chimneyX, height + 2.19, chimneyZ, 0.77, 4.38, 0.79, brick);
  block(stucco, -half + 0.44, height + 4.40, chimneyZ, 0.88, 0.17, 0.91, rose);
  block(stucco, chimneyX, height + 4.59, chimneyZ, 0.67, 0.23, 0.68, brick);
  for (let i = 1; i <= 17; i++) {
    const y = height + 0.244 * i;
    face(stucco, V(chimneyX + 0.386, y, chimneyZ - 0.395), V(chimneyX + 0.386, y, chimneyZ + 0.395),
      V(chimneyX + 0.386, y + 0.012, chimneyZ + 0.395), V(chimneyX + 0.386, y + 0.012, chimneyZ - 0.395), east, rose.clone().multiplyScalar(0.60));
    face(stucco, V(chimneyX - 0.385, y, chimneyZ - 0.396), V(chimneyX + 0.385, y, chimneyZ - 0.396),
      V(chimneyX + 0.385, y + 0.012, chimneyZ - 0.396), V(chimneyX - 0.385, y + 0.012, chimneyZ - 0.396), back, rose);
  }
}

function paintSolid(geometry, color) {
  const normal = geometry.getAttribute('normal');
  const values = [];
  const n = V(0, 0, 0);
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i);
    const direct = Math.max(0, n.dot(sun));
    const skylight = 0.49 + 0.25 * Math.max(0, n.y);
    values.push(color.r * (skylight * 0.91 + direct * 0.53),
      color.g * (skylight + direct * 0.46), color.b * (skylight * 1.03 + direct * 0.37));
  }
  geometry.setAttribute('color', normal.clone());
  geometry.getAttribute('color').array.set(values);
  return geometry;
}

function furnishings(room, ctx, m, shade, sphereZ) {
  const { shape } = ctx;
  const stone = room.batch.of(m.stone);
  const bench = cached('piazza/chamfered-bench', () =>
    paintSolid(new RoundedBoxGeometry(0.486, 0.455, 1.874, 1, 0.018), new Color(0xc6b197)));
  for (const { x, z } of ctx.benches) {
    const transform = at(x, pavementY + 0.226, z);
    stone.add(bench, transform);
    castBlock(shade, shape, transform, 0.486, 0.455, 1.874);
  }

  if (sphereZ === undefined) return;
  const x = -shape.width / 2 + 0.22;
  const plinth = new Color(0x9c8c7b);
  const radius = 0.195;
  const y = 0.781 + radius;
  block(stone, x, 0.36, sphereZ, 0.36, 0.72, 0.38, plinth);
  block(stone, x, 0.745, sphereZ, 0.44, 0.072, plinthWidth, plinth);
  castBlock(shade, shape, at(x, 0.36, sphereZ), 0.36, 0.72, 0.38);
  castBlock(shade, shape, at(x, 0.745, sphereZ), 0.44, 0.072, plinthWidth);
  const ball = cached(`piazza/limestone-sphere/${ctx.lowPower}`, () =>
    paintSolid(new SphereGeometry(radius, ctx.lowPower ? 16 : 32, ctx.lowPower ? 10 : 20), new Color(0xd9ccb5)));
  room.batch.of(m.flat).add(ball, at(x, y, sphereZ));
  const positions = ball.getAttribute('position');
  const points = Array.from({ length: positions.count }, (_, i) =>
    V(x + positions.getX(i), y + positions.getY(i), sphereZ + positions.getZ(i)));
  cast(shade, shape, points);
}

export default /** @type {import('gewolbetour').Theme} */ ({
  atmosphere: { fog: horizon, fogDensity: 0.0014, exposure: 0.98, bloom: 0.035 },
  build(ctx) {
    const { shape } = ctx;
    const room = new RoomBuilder();
    const m = materials(ctx.lowPower);
    const height = shellHeight(shape, 5.72);
    const shade = shadowPatches(room.passThrough(m.shade));
    const sphereZ = shape.rhythm.find((z) => z > shape.length * 0.21 && clearBay(ctx, -1, z, plinthWidth, 0.60));
    sky(room, shape, m.sky, height);
    paving(room, ctx, m);
    streetWalls(room, ctx, m, height, shade, sphereZ);
    arcade(room, shape, m, height, ctx.lowPower);
    skyline(room, shape, m, height);
    furnishings(room, ctx, m, shade, sphereZ);
    // A low block outside the arcade throws a shadow into the first stretch of street.
    const hidden = at(-shape.width / 2 - 0.86, 0.92, -2.9);
    castBlock(shade, shape, hidden, 0.55, 1.84, 0.83);
    hangWorks(room, ctx, {
      profile: 'flat', barWidth: frameBar, frameMaterial: m.frame, mat: false,
      washGain: 0, falloff: 0, labelTint: 0xd5cdbd,
      ornament({ picture }) {
        // Light the canvas itself with a near-neutral wash in linear colour.
        picture.material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            diffuseColor.rgb = diffuseColor.rgb * vec3(1.27, 1.26, 1.24) + vec3(0.008);
          `);
        };
      },
    });
    const textFrom = shape.door.width / 2 + doorTrimWidth + 0.25;
    const textTo = shape.width / 2 - 0.20;
    const text = wallText(room, ctx, {
      side: 1, color: 0x1e150f, y: 2.05,
      width: Math.min(2.04, textTo - textFrom),
    });
    if (text) {
      text.position.set(textFrom + text.geometry.parameters.width / 2, 2.05, 0.014);
      text.rotation.y = 0;
    }
    return room.finish();
  },
});
