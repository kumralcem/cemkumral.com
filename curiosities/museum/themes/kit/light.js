import { AdditiveBlending, Color, CustomBlending, DstColorFactor, MeshBasicMaterial, OneFactor } from 'three';
import { smooth } from './geometry.js';
import { cached } from './room.js';
import { canvasTexture } from './textures.js';

/** @typedef {import('three').ColorRepresentation} ColorValue */
/** @typedef {import('three').Texture} Texture */

function mask(key, width, height, alpha, color = 255) {
  return cached(`kit/mask/${key}`, () => canvasTexture(width, height, (g) => {
    const image = g.createImageData(width, height);
    let i = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      image.data[i++] = color;
      image.data[i++] = color;
      image.data[i++] = color;
      image.data[i++] = 255 * alpha((x + 0.5) / width, 1 - (y + 0.5) / height);
    }
    g.putImageData(image, 0, 0);
  }, { anisotropy: 4 }));
}

/** A white radial light mask. */
export function softDisc() {
  return mask('disc', 128, 128, (u, v) => {
    const distance = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.exp(-4.3 * distance * distance) * (1 - smooth((distance - 0.65) / 0.35));
  });
}

/** A wall-wash mask with a tighter top and a feathered lower spread. */
export function scallop() {
  return mask('scallop', 128, 128, (u, v) => {
    const distance = Math.abs(u - 0.5) * 2 / (1 - v * 0.48);
    return Math.exp(-2.7 * distance * distance) * (1 - smooth((distance - 0.75) / 0.25))
      * smooth(v / 0.55) * smooth((1 - v) / 0.24);
  });
}

/** A feathered rectangular projection split by one mullion and one transom. */
export function windowPatch() {
  return mask('window', 128, 256, (u, v) => {
    const edge = smooth(Math.min(u, 1 - u) / 0.079) * smooth(Math.min(v, 1 - v) / 0.077);
    const mullion = 0.26 + 0.74 * smooth(Math.abs(u - 0.5) / 0.05);
    const transom = 0.31 + 0.69 * smooth(Math.abs(v - 0.61) / 0.035);
    return edge * mullion * transom;
  });
}

/** A transparent-centred black mask for edge falloff on a work. */
export function edgeFalloff() {
  return mask('falloff', 128, 128, (u, v) => {
    const distance = Math.hypot((u - 0.5) * 1.45, (v - 0.57) * 1.35);
    return smooth((distance - 0.25) / 0.67);
  }, 0);
}

/** Painted light multiplies the destination by (1 + colour × gain × mask).
 * Add its meshes through `room.passThrough(material)`.
 * @param {ColorValue} color @param {number} gain @param {Texture} [map]
 */
export function lit(color, gain, map = softDisc()) {
  return new MeshBasicMaterial({
    map,
    color: new Color(color).multiplyScalar(gain),
    transparent: true,
    premultipliedAlpha: true,
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: OneFactor,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
}

/** Additive emission for lamp halos or flame sprites.
 * @param {ColorValue} color @param {number} gain @param {Texture} [map]
 */
export function glow(color, gain, map = softDisc()) {
  return new MeshBasicMaterial({
    map,
    color: new Color(color).multiplyScalar(gain),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}
