import { BufferGeometry, Float32BufferAttribute, Matrix3, Matrix4, Mesh, Vector3 } from 'three';

/** @typedef {[number, number]} Point2 */
/** @typedef {number | import('three').Color} Tint */
/** @typedef {(x: number, y: number, z: number) => Tint} Shade */

/** @param {number} t */
export function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

/** @param {number} height @returns {Shade} */
export function wallShade(height) {
  return (_x, y) => (0.74 + 0.26 * smooth(y / 1.5)) * (1 - 0.2 * smooth((y - height + 1.7) / 1.7));
}

/** Compose a room-space translation after a local X rotation and then a Y rotation.
 * @param {number} x @param {number} y @param {number} z
 */
export function at(x, y, z, ry = 0, rx = 0) {
  const matrix = new Matrix4().makeRotationY(ry);
  if (rx) matrix.multiply(new Matrix4().makeRotationX(rx));
  return matrix.setPosition(x, y, z);
}

const ab = new Vector3();
const ac = new Vector3();
const face = new Vector3();
const point = new Vector3();
const normal = new Vector3();
const normalMatrix = new Matrix3();
const forward = [0, 1, 2, 0, 2, 3];
const backward = [0, 3, 2, 0, 2, 1];

/** Accumulates unindexed triangles for one material. */
export class Builder {
  #positions = [];
  #normals = [];
  #uvs = [];
  #colors = [];

  /** @param {Vector3} p @param {Vector3} n @param {number} u @param {number} v @param {Tint} tint */
  #vertex(p, n, u, v, tint) {
    this.#positions.push(p.x, p.y, p.z);
    this.#normals.push(n.x, n.y, n.z);
    this.#uvs.push(u, v);
    if (typeof tint === 'number') this.#colors.push(tint, tint, tint);
    else this.#colors.push(tint.r, tint.g, tint.b);
  }

  /** Copy a triangle geometry. The source is reusable and stays caller-owned.
   * @param {BufferGeometry} geometry @param {Matrix4} [matrix] @param {Shade} [shade]
   */
  add(geometry, matrix, shade) {
    const pos = geometry.getAttribute('position');
    if (!pos) return this;
    const nor = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const color = geometry.getAttribute('color');
    const index = geometry.getIndex();
    const count = index?.count ?? pos.count;
    const mirrored = matrix && matrix.determinant() < 0;
    if (matrix) normalMatrix.getNormalMatrix(matrix);
    const vertexIndex = (i) => index ? index.getX(i) : i;
    for (let triangle = 0; triangle + 2 < count; triangle += 3) {
      const a = vertexIndex(triangle);
      const b = vertexIndex(triangle + 1);
      const c = vertexIndex(triangle + 2);
      if (!nor) {
        point.fromBufferAttribute(pos, a);
        ab.fromBufferAttribute(pos, b).sub(point);
        ac.fromBufferAttribute(pos, c).sub(point);
        face.crossVectors(ab, ac).normalize();
      }
      for (const i of mirrored ? [a, c, b] : [a, b, c]) {
        point.fromBufferAttribute(pos, i);
        if (nor) normal.fromBufferAttribute(nor, i);
        else normal.copy(face);
        if (matrix) {
          point.applyMatrix4(matrix);
          normal.applyNormalMatrix(normalMatrix);
        }
        const tint = shade?.(point.x, point.y, point.z) ?? 1;
        this.#vertex(point, normal, uv?.getX(i) ?? 0, uv?.getY(i) ?? 0, tint);
        if (color) {
          this.#colors[this.#colors.length - 3] *= color.getX(i);
          this.#colors[this.#colors.length - 2] *= color.getY(i);
          this.#colors[this.#colors.length - 1] *= color.getZ(i);
        }
      }
    }
    return this;
  }

  /** Wind a quad to face `hint`. Normals, UVs and shades are in corner order.
   * @param {Vector3} a @param {Vector3} b @param {Vector3} c @param {Vector3} d @param {Vector3} hint
   * @param {{ normals?: Vector3[], uvs?: Point2[], shade?: Tint[] }} [options]
   */
  quad(a, b, c, d, hint, { normals, uvs, shade } = {}) {
    face.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    if (!face.lengthSq()) return this;
    face.normalize();
    const flip = face.dot(hint) < 0;
    if (flip) face.negate();
    const corners = [a, b, c, d];
    for (const i of flip ? backward : forward) {
      this.#vertex(corners[i], normals?.[i] ?? face, uvs?.[i]?.[0] ?? 0, uvs?.[i]?.[1] ?? 0, shade?.[i] ?? 1);
    }
    return this;
  }

  get empty() {
    return this.#positions.length === 0;
  }

  /** Return a copy of the accumulated vertex data. */
  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.#uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    return geometry;
  }
}

export class Batch {
  /** @type {Map<import('three').Material, Builder>} */
  #parts = new Map();

  /** @param {import('three').Material} material */
  of(material) {
    let builder = this.#parts.get(material);
    if (!builder) this.#parts.set(material, builder = new Builder());
    return builder;
  }

  /** Emit one mesh per material. */
  meshes() {
    const meshes = [];
    for (const [material, builder] of this.#parts) {
      if (!builder.empty) meshes.push(new Mesh(builder.build(), material));
    }
    return meshes;
  }
}
