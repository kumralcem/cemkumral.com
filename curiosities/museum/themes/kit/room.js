import { disposeTree } from 'gewolbetour';
import { Group, InstancedMesh, Sprite } from 'three';
import { Batch } from './geometry.js';

/** @typedef {import('three').Material} Material */
/** @typedef {import('three').Object3D} Object3D */
/** @typedef {(frame: import('gewolbetour').Frame) => void} Update */
/** @typedef {{dispose(): void}} Disposable */

const cache = new Map();
const shared = new Set();

function keep(value) {
  if (!value || typeof value !== 'object' || shared.has(value)) return;
  if (typeof value.dispose === 'function') {
    shared.add(value);
    if (value.isMaterial) {
      for (const property of Object.values(value)) if (property?.isTexture) keep(property);
      for (const uniform of Object.values(value.uniforms ?? {})) keep(uniform.value);
    }
  } else if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype) {
    for (const property of Object.values(value)) keep(property);
  }
}

/** Cache a reusable resource or a plain object of resources for the lifetime of the page.
 * Use bounded, theme-prefixed keys; include texture resolution when it varies.
 * @template T @param {string} key @param {() => T} create @returns {T}
 */
export function cached(key, create) {
  if (!cache.has(key)) {
    const value = create();
    keep(value);
    cache.set(key, value);
  }
  return cache.get(key);
}

/** Room-owned objects, geometry batches and update callbacks. */
export class RoomBuilder {
  group = new Group();
  batch = new Batch();
  #floors = new Batch();
  #passThrough = new Batch();
  /** @type {Update[]} */
  #updates = [];
  /** @type {Set<Disposable>} */
  #owned = new Set();
  #finished = false;

  /** Batch walkable geometry separately, even if its material is also used on walls.
   * @param {Material} material
   */
  floor(material) {
    return this.#floors.of(material);
  }

  /** Batch non-pickable geometry such as painted light.
   * @param {Material} material
   */
  passThrough(material) {
    return this.#passThrough.of(material);
  }

  /** @template {Object3D} T @param {T} object
   * @param {{ floor?: boolean, passThrough?: boolean, update?: Update }} [options]
   * @returns {T}
   */
  add(object, { floor, passThrough, update } = {}) {
    if (floor || passThrough) {
      object.traverse((child) => Object.assign(child.userData, { ...(floor && { floor }), ...(passThrough && { passThrough }) }));
    }
    this.group.add(object);
    if (update) this.#updates.push(update);
    return object;
  }

  /** Register a per-room resource that is held outside the scene tree, such as a render target.
   * @template {Disposable} T @param {T} resource @returns {T}
   */
  own(resource) {
    this.#owned.add(resource);
    return resource;
  }

  /** @returns {import('gewolbetour').Built} */
  finish() {
    if (this.#finished) throw new Error('A RoomBuilder can only finish once.');
    this.#finished = true;
    for (const mesh of this.batch.meshes()) this.group.add(mesh);
    for (const mesh of this.#floors.meshes()) this.add(mesh, { floor: true });
    for (const mesh of this.#passThrough.meshes()) this.add(mesh, { passThrough: true });
    // Release the CPU-side vertex arrays once the BufferGeometries own the data.
    this.batch = this.#floors = this.#passThrough = new Batch();

    const object = this.group;
    const updates = this.#updates;
    const owned = this.#owned;
    let disposed = false;
    return {
      object,
      update(frame) {
        for (let i = 0; i < updates.length; i++) updates[i](frame);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        // Three.js shares Sprite geometry globally. InstancedMesh has its own GPU buffers.
        const retain = new Set([...shared, ...owned]);
        object.traverse((node) => {
          if (node instanceof Sprite) retain.add(node.geometry);
          if (node instanceof InstancedMesh && !retain.has(node)) node.dispose();
        });
        disposeTree(object, retain);
        for (const resource of owned) if (!shared.has(resource)) resource.dispose();
        owned.clear();
        updates.length = 0;
        object.clear();
      },
    };
  }
}
