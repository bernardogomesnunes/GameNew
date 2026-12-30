import * as THREE from 'three';
import { BLOCKS_BY_ID, shapeOf } from '../config/blocks.js';
import { withHeightFog } from './atmosphere.js';

/**
 * The places a spyglass looks at, past where the real blocks are drawn
 * (LAUNCH-40). The far land is bare ground, so without this a city 600 blocks
 * off would be an empty field with a name on it. Each place is one mesh of its
 * blocks' outer faces in their own colours, made the first time it is looked
 * at and thrown away when the spyglass is put down.
 *
 * It is drawn a second time over everything, in gold and half clear, so a place
 * behind a wood shines through the trees.
 */

/** Things too small to see from here: drawn as whole blocks they would look like walls. */
const SOLID = new Set(['cube', 'stair', 'slab', 'roof', 'pillar', 'log', 'wall']);
const seen = (id) => id && !BLOCKS_BY_ID.get(id)?.system && (SOLID.has(shapeOf(id)) || /^(roof|stair|slab)/.test(shapeOf(id)));
const FACES = [
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);

/** A place's blocks ([dx, dy, dz, id] each) as the faces that show from outside. */
export function sightFaces(blocks) {
  const at = new Map();
  for (const [x, y, z, id] of blocks) if (seen(id)) at.set(key(x, y, z), id); else at.delete(key(x, y, z));
  const position = [], normal = [], color = [], index = [], c = new THREE.Color();
  for (const [x, y, z, id] of blocks) {
    if (at.get(key(x, y, z)) !== id || y < 0) continue;
    c.set(BLOCKS_BY_ID.get(id)?.color ?? 0x888888);
    // A little unevenness, block by block, so a wall is not one flat colour.
    const lit = 0.94 + 0.12 * (((x * 7 + y * 13 + z * 5) & 3) / 3);
    for (const f of FACES) {
      if (at.has(key(x + f.n[0], y + f.n[1], z + f.n[2]))) continue;
      const i = position.length / 3;
      for (const p of f.c) { position.push(x + p[0], y + p[1], z + p[2]); normal.push(...f.n); color.push(c.r * lit, c.g * lit, c.b * lit); }
      index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  return { position, normal, color, index };
}

export class SightView {
  constructor(scene) {
    this.scene = scene;
    this.meshes = new Map();
    this.material = null;
  }

  /**
   * @param sights  what is in view (world/sights.js)
   * @param near  real blocks are drawn out to here, so nothing nearer needs a model
   */
  update(sights, near) {
    let made = false;
    const wanted = new Set();
    for (const s of sights) {
      // The Stone Kingdom and the Sky Plains are drawn by the far land itself.
      if (!s.place.blocks?.length || s.kind === 'kingdom' || s.far - s.place.half < near) continue;
      wanted.add(s.place);
      if (this.meshes.has(s.place) || made) continue; // one a frame
      made = true;
      const f = sightFaces(s.place.blocks), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(f.normal, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(f.color, 3));
      g.setIndex(f.index);
      this.material ??= withHeightFog(new THREE.MeshLambertMaterial({ vertexColors: true, fog: true }));
      this.depthOnly ??= new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
      this.shine ??= new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffe9bd, emissive: 0x7a4e12, fog: false, transparent: true, opacity: 0.8, depthWrite: false });
      const mesh = new THREE.Mesh(g, this.material), front = new THREE.Mesh(g, this.depthOnly), shine = new THREE.Mesh(g, this.shine);
      mesh.position.set(s.x, s.y, s.z);
      // Last of all, and each on its own: the depth of everything before it is wiped, so only its nearest faces are gilded.
      front.renderOrder = 900 + this.meshes.size * 2;
      shine.renderOrder = front.renderOrder + 1;
      front.onBeforeRender = (renderer) => renderer.clearDepth();
      mesh.add(front, shine);
      this.scene.add(mesh);
      this.meshes.set(s.place, mesh);
    }
    for (const [place, mesh] of this.meshes) mesh.visible = wanted.has(place);
  }

  clear() {
    for (const mesh of this.meshes.values()) { this.scene.remove(mesh); mesh.geometry.dispose(); }
    this.meshes.clear();
  }
}
