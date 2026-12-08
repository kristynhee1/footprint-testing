// The smallest building blocks. Everything in the world is made with these.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';

export const brickMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/**
 * Collects coloured parts, then merges them into ONE geometry (one draw call).
 * y is always the BOTTOM of a part, which makes stacking easy.
 */
export class BrickBuilder {
  parts = [];

  add(geometry, color, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    if (matrix) g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  /** A brick centred on (x, z), standing on y. */
  box(x, y, z, w, h, d, color) {
    const g = new THREE.BoxGeometry(w * 0.97, h * 0.96, d * 0.97);
    g.translate(x, y + h / 2, z);
    return this.add(g, color);
  }

  /** A brick with round studs on top. */
  studded(x, y, z, w, h, d, color) {
    this.box(x, y, z, w, h, d, color);
    const nx = Math.max(1, Math.floor(w)), nz = Math.max(1, Math.floor(d));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        this.cylinder(x - w / 2 + (i + 0.5) * w / nx, y + h, z - d / 2 + (j + 0.5) * d / nz,
          0.28, 0.28, 0.18, color, 8);
    return this;
  }

  cylinder(x, y, z, rTop, rBottom, h, color, sides = 10) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, sides);
    g.translate(x, y + h / 2, z);
    return this.add(g, color);
  }

  sphere(x, y, z, r, color) {
    const g = new THREE.SphereGeometry(r, 10, 8);
    g.translate(x, y, z);
    return this.add(g, color);
  }

  /** A thin bar between two points (for lattice towers and cables). */
  strut(a, b, thickness, color) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const g = new THREE.BoxGeometry(thickness, dir.length(), thickness);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(g, color, m);
  }

  geometry() {
    const merged = mergeGeometries(this.parts, false);
    this.parts.forEach(p => p.dispose());
    this.parts = [];
    return merged;
  }

  mesh() {
    const mesh = new THREE.Mesh(this.geometry(), brickMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
