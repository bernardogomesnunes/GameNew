import * as THREE from 'three';
import { Chunk } from '../world/World.js';
import { ChunkMesher } from '../world/ChunkMesher.js';

/** UNDER-4: how long a slide takes, in seconds. */
export const SLIDE_SECONDS = 0.8;
/** How long a Secret Lever's book is out. */
const BOOK_SECONDS = 0.45;
/** Room round the group inside its little chunk, so every face of it is drawn. */
const PAD = 2;

/** Starts and stops gently, as something heavy does. */
export const glide = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * UNDER-4: the blocks a Mover slides, on their way. The world already has them
 * where they are going (duilt/Movers.js); the chunk mesher leaves those cells
 * out while the slide runs (World.veil) and this draws the group between the
 * two places, with the same mesher and textures as the ground.
 */
export class MoverView {
  constructor(scene) {
    this.scene = scene;
    this.slides = [];
    this.books = [];
    this.arm = new THREE.Vector3();
  }

  /** Whether a cell belongs to a slide that is still running. */
  busy(x, y, z) {
    return this.slides.some((s) => s.cells.some((c) => c.x === x && c.y === y && c.z === z));
  }

  /** Every cell a running slide is filling. */
  veil() { return this.slides.flatMap((s) => s.cells); }

  /**
   * Draws `move.to` gliding in from where it was, over `move.seconds`. With
   * `move.roll` it turns on the way as a wheel does: { at: its middle, axis,
   * by: how far round, in radians }, and `move.to` is what it looks like at the end.
   */
  start(move) {
    const cells = move.to;
    const min = { x: Infinity, y: Infinity, z: Infinity };
    let top = 0;
    for (const c of cells) for (const k of ['x', 'y', 'z']) min[k] = Math.min(min[k], c[k]);
    for (const c of cells) top = Math.max(top, c.y - min.y);
    const chunk = new Chunk(0, 0, top + PAD * 2 + 1);
    // 12 blocks in a row fit the 16 of a chunk with the padding.
    for (const c of cells) chunk.set(c.x - min.x + PAD, c.y - min.y + PAD, c.z - min.z + PAD, c.id);
    const group = new THREE.Group();
    const mesher = new ChunkMesher(group);
    mesher.rebuild({ getChunk: (cx, cz) => (cx || cz ? null : chunk) }, chunk);
    this.scene.add(group);
    const s = { cells, group, mesher, at: 0, base: [min.x - PAD, min.y - PAD, min.z - PAD], by: move.step.map((v) => v * move.far), seconds: move.seconds ?? SLIDE_SECONDS };
    if (move.roll) {
      const { at, axis, by } = move.roll;
      s.roll = { by, axis: new THREE.Vector3(...axis), off: new THREE.Vector3(at[0] - s.base[0], at[1] - s.base[1], at[2] - s.base[2]) };
    }
    this.slides.push(s);
    this.place(s);
  }

  place(s) {
    const left = 1 - glide(s.at / s.seconds);
    s.group.position.set(s.base[0] - s.by[0] * left, s.base[1] - s.by[1] * left, s.base[2] - s.by[2] * left);
    if (!s.roll) return;
    // About its middle: turned there, then put back.
    s.group.quaternion.setFromAxisAngle(s.roll.axis, -s.roll.by * left);
    s.group.position.add(s.roll.off).sub(this.arm.copy(s.roll.off).applyQuaternion(s.group.quaternion));
  }

  /** The red book of the Secret Lever at (x, y, z) comes out of the face with this `normal`, and goes back. */
  pullBook(x, y, z, normal) {
    if (!normal || normal.y) return;
    this.bookGeo ??= new THREE.BoxGeometry(0.1, 0.34, 0.1);
    this.bookMat ??= new THREE.MeshLambertMaterial({ color: 0xb8392f });
    const mesh = new THREE.Mesh(this.bookGeo, this.bookMat);
    this.scene.add(mesh);
    this.books.push({ mesh, at: 0, x: x + 0.5, y: y + 0.71, z: z + 0.5, normal });
    this.placeBook(this.books.at(-1));
  }

  placeBook(b) {
    const out = 0.44 + 0.16 * Math.sin(Math.PI * Math.min(1, b.at / BOOK_SECONDS));
    b.mesh.position.set(b.x + b.normal.x * out, b.y, b.z + b.normal.z * out);
  }

  /** One frame. Returns the cells whose slide has just ended, or null. */
  update(dt) {
    for (const b of this.books) { b.at += dt; this.placeBook(b); }
    for (const b of this.books) if (b.at >= BOOK_SECONDS) this.scene.remove(b.mesh);
    this.books = this.books.filter((b) => b.at < BOOK_SECONDS);
    if (!this.slides.length) return null;
    let done = null;
    for (const s of this.slides) {
      s.at += dt;
      this.place(s);
      if (s.at < s.seconds) continue;
      s.mesher.clearAll();
      this.scene.remove(s.group);
      (done ??= []).push(...s.cells);
    }
    if (done) this.slides = this.slides.filter((s) => s.at < s.seconds);
    return done;
  }

  /** Drops everything: another world is being opened. */
  clear() {
    for (const s of this.slides) { s.mesher.clearAll(); this.scene.remove(s.group); }
    for (const b of this.books) this.scene.remove(b.mesh);
    this.slides = [];
    this.books = [];
  }
}

