import * as THREE from 'three';

/**
 * The game's models: every animal, person and vehicle, built in Blender out of
 * pixel-textured boxes (tools/mobs, art/mobs) and shipped as .glb files in
 * public/models/, listed in its index.json.
 *
 * Each model is a tree of bones (a body, a head, legs, wheels...) with the
 * boxes on each bone merged into one geometry, and one material: the colour
 * atlas, lit, with its glowing pixels in an emission map so runes, eyes and
 * lamps shine at night. A model faces -z, one unit to a block, feet at y = 0.
 *
 * The views that draw many of one thing (animals, people) use a Crowd: one
 * instanced mesh per bone, so a herd of twenty cows is as many draw calls as
 * one. The views that draw a few (vehicles, guardians, siege engines) put a
 * copy of the model into their own group with dress(). Until the files have
 * loaded, and wherever there's no browser to load them in (the tests), a view
 * keeps drawing what it drew before.
 */

const kits = new Map();   // id → kit
/** A person's limbs: straight at rest whatever pose the model was saved in. */
const STRAIGHT_LIMBS = new Set(['leg_l', 'leg_r', 'arm_l', 'arm_r']);
let loading = null;

/** Gaps before each retry of a failed fetch or parse: 4 retries, 5 tries in all. */
export const RETRY_DELAYS = [1000, 3000, 8000, 20000];
/** Downloads in flight at once. 80 at once dropped requests on phones. */
export const MAX_PARALLEL = 6;

const ANIMALS = ['cow', 'moon_cow', 'sheep', 'pig', 'chicken', 'deer', 'boar', 'goat', 'rabbit', 'horse'];
const PEOPLE = /^(citizen|settler)(_\d+)?$|^(tribe|trader|merchant|hermit|explorer|messenger|crew|futurian)$/;
const LATE = /^(aurelion|umbra|dark_god|white_god|elder_dragon|fire_drake|frost_wyvern|storm_dragon|basilisk|seraph|shade|longneck|raptor|king|sky_king|warlord|fort_captain|fort_watch|fort_gate|hollow(_.*)?|keeper|cart|catapult|battering_ram|warbeast|glider|helix|train_engine|rail_car|tram|trike|flying_car(_\d+)?|goblin_.*|crucible_.*|carpentry_.*)$/;

/** 0 animals, 1 people, 2 other mobs, 3 bosses and vehicles: the order they are fetched in. */
export function loadRank(id) {
  if (ANIMALS.includes(id)) return 0;
  if (PEOPLE.test(id)) return 1;
  return LATE.test(id) ? 3 : 2;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Starts loading every model, once. Resolves when they're all in (or gave up).
 * Files are fetched at most MAX_PARALLEL at a time, animals and people first.
 * A fetch or parse that fails is tried again after RETRY_DELAYS, and a model
 * that arrives late is picked up by the views on their next frame.
 *
 * `opts` is for the tests: { fetch, makeLoader, makeKit, delays, limit, baseURI }.
 */
export function loadModels(base = 'models/', opts = {}) {
  const injected = !!opts.fetch;
  if (loading && !injected) return loading;
  if (!injected && (typeof document === 'undefined' || typeof fetch === 'undefined')) return (loading = Promise.resolve());
  const run = (async () => {
    const doFetch = opts.fetch ?? ((u, o) => fetch(u, o));
    const delays = opts.delays ?? RETRY_DELAYS;
    const limit = opts.limit ?? MAX_PARALLEL;
    const baseURI = opts.baseURI ?? document.baseURI;
    const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const loader = opts.makeLoader
      ? opts.makeLoader()
      : new (await import('three/examples/jsm/loaders/GLTFLoader.js')).GLTFLoader();
    const build = opts.makeKit ?? makeKit;
    const url = (f) => new URL(base + f, baseURI).href;

    const get = async (file, cache) => {
      const res = await doFetch(url(file), { cache });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    };

    // index.json is retried like a model: without it there are no models at all.
    let ids = null;
    for (let n = 0; ids === null; n++) {
      try {
        ids = await (await get('index.json', 'default')).json();
      } catch (e) {
        if (n >= delays.length) { console.warn('No models to load:', e.message); return; }
        await sleep(delays[n]);
      }
    }

    const parse = (buf) => new Promise((ok, fail) => {
      try { loader.parse(buf, '', ok, fail); } catch (e) { fail(e); }
    });
    // One try: fetch from the cache. If the bytes won't parse (a cached half
    // file), fetch once more past the cache.
    const attempt = async (id) => {
      const file = `${id}.glb`;
      let buf = await (await get(file, 'force-cache')).arrayBuffer();
      let gltf;
      try {
        gltf = await parse(buf);
      } catch {
        buf = await (await get(file, 'reload')).arrayBuffer();
        gltf = await parse(buf);
      }
      kits.set(id, build(id, gltf.scene, mergeGeometries));
    };

    const queue = ids.map((id, i) => ({ id, i, retries: 0 }))
      .sort((a, b) => loadRank(a.id) - loadRank(b.id) || a.i - b.i);
    await new Promise((done) => {
      let running = 0, left = queue.length;
      if (!left) return done();
      const finish = () => { left--; if (!left) done(); };
      const pump = () => {
        while (running < limit && queue.length) {
          const task = queue.shift();
          running++;
          attempt(task.id).then(finish, (e) => {
            if (task.retries >= delays.length) {
              console.warn(`Model ${task.id} didn't load after ${task.retries} retries:`, e.message);
              finish();
            } else {
              // Wait outside the slot, so a model backing off doesn't hold up the rest.
              sleep(delays[task.retries++]).then(() => { queue.push(task); pump(); });
            }
          }).finally(() => { running--; pump(); });
        }
      };
      pump();
    });
  })();
  if (!injected) loading = run;
  return run;
}

/** For tests: forget every model and the load in progress. */
export function resetModels() {
  kits.clear();
  loading = null;
}

/** A loaded model, or null while it isn't (yet). */
export function modelKit(id) {
  return kits.get(id) ?? null;
}

/** For tests: put a kit in by hand. */
export function addKit(id, kit) {
  kits.set(id, kit);
}

function pixelated(t) {
  if (!t) return t;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Bones, their merged geometry, and a lit material, from a loaded .glb scene. */
export function makeKit(id, scene, mergeGeometries) {
  const root = scene.getObjectByName(id) ?? scene.children[0] ?? scene;
  let source = null;
  root.traverse((o) => { if (o.isMesh && !source) source = o.material; });
  const material = new THREE.MeshLambertMaterial({
    map: pixelated(source?.map ?? null),
    emissiveMap: pixelated(source?.emissiveMap ?? null),
    emissive: source?.emissiveMap ? 0xffffff : 0x000000,
  });

  const short = (name) => (name.startsWith(id + '_') ? name.slice(id.length + 1) : name);
  const bones = [];
  const index = new Map();
  const walk = (node, parent) => {
    const i = bones.length;
    const name = node === root ? 'root' : short(node.name);
    const bone = {
      name, parent,
      // IMP-16: every person model was saved mid-stride (legs ±28°, arms
      // 14° and 22° about x), so standing still still looked like walking.
      // Their limbs rest straight; the walk swing is added on top (SettlerView).
      position: node.position.clone(), quaternion: STRAIGHT_LIMBS.has(name) ? new THREE.Quaternion() : node.quaternion.clone(), scale: node.scale.clone(),
      geometry: null,
    };
    bones.push(bone);
    index.set(node, i);
    const parts = [];
    for (const child of node.children) {
      if (child.isMesh) {
        child.updateMatrix();
        parts.push(child.geometry.clone().applyMatrix4(child.matrix));
        child.material = material;
      } else {
        walk(child, i);
      }
    }
    if (parts.length) {
      for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      bone.geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
    }
  };
  walk(root, -1);
  return { id, root, bones, material };
}

const WHITE = new THREE.Color(1, 1, 1);

/**
 * Many of one model, drawn instanced: begin(), add() each, end(). A pose is
 * { boneName: [x, y, z] } radians, turned on top of the bone's rest pose in
 * the model's own frame.
 */
export class Crowd {
  constructor(scene, kit, max) {
    this.kit = kit;
    this.max = max;
    this.n = 0;
    this.mats = kit.bones.map(() => new THREE.Matrix4());
    this.meshes = kit.bones.map((b) => {
      if (!b.geometry) return null;
      const m = new THREE.InstancedMesh(b.geometry, kit.material, max);
      m.frustumCulled = false;
      m.count = 0;
      m.setColorAt(0, WHITE);
      scene.add(m);
      return m;
    });
    this._local = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._e = new THREE.Euler();
  }

  begin() {
    this.n = 0;
  }

  /** One more of them, its feet at `base` (a world matrix), facing that matrix's -z. */
  add(base, pose = null, tint = null) {
    if (this.n >= this.max) return false;
    const { bones } = this.kit;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      const r = pose?.[b.name];
      this._q.copy(b.quaternion);
      if (r) this._q.multiply(this._q2.setFromEuler(this._e.set(r[0], r[1], r[2])));
      this._local.compose(b.position, this._q, b.scale);
      this.mats[i].multiplyMatrices(b.parent < 0 ? base : this.mats[b.parent], this._local);
      const mesh = this.meshes[i];
      if (mesh) {
        mesh.setMatrixAt(this.n, this.mats[i]);
        mesh.setColorAt(this.n, tint ?? WHITE);
      }
    }
    this.n++;
    return true;
  }

  end() {
    for (const m of this.meshes) {
      if (!m) continue;
      m.count = this.n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  setVisible(on) {
    for (const m of this.meshes) if (m) m.visible = on;
  }

  dispose() {
    for (const m of this.meshes) {
      if (!m) continue;
      m.removeFromParent();
      // InstancedMesh owns its instance buffers; geometry/material are shared
      // by the cached kit and must remain usable by other crowds.
      m.dispose();
    }
  }
}

/** A Crowd per model id, made the first time one is wanted. */
export class Crowds {
  constructor(scene, max) {
    this.scene = scene;
    this.max = max;
    this.byId = new Map();
    this.visible = true;
  }

  get(kit) {
    let c = this.byId.get(kit.id);
    if (!c) {
      c = new Crowd(this.scene, kit, this.max);
      c.setVisible(this.visible);
      this.byId.set(kit.id, c);
    }
    return c;
  }

  begin() { for (const c of this.byId.values()) c.begin(); }
  end() { for (const c of this.byId.values()) c.end(); }
  setVisible(on) { this.visible = on; for (const c of this.byId.values()) c.setVisible(on); }
  dispose() { for (const c of this.byId.values()) c.dispose(); this.byId.clear(); }
}

/**
 * Puts a copy of model `id` into `group` in place of what the group drew
 * before (its other children are hidden, all but lights and `keep`). Turned
 * by `turn` about y (a model faces -z; most views' things face +z), scaled,
 * and raised by `y`. Returns { root, bones, material }, or null until the
 * model has loaded. Safe to call every frame.
 */
export function dress(group, id, { turn = Math.PI, scale = 1, y = 0, keep = [], ownMaterial = false } = {}) {
  if (group.userData.dressed) return group.userData.dressed;
  const kit = modelKit(id);
  if (!kit) return null;
  for (const child of group.children) if (!child.isLight && !keep.includes(child)) child.visible = false;
  const root = kit.root.clone(true);
  root.rotation.y += turn;
  root.position.y += y;
  if (Array.isArray(scale)) root.scale.multiply(new THREE.Vector3(...scale));
  else root.scale.multiplyScalar(scale);
  let material = kit.material;
  if (ownMaterial) {
    material = kit.material.clone();
    root.traverse((o) => { if (o.isMesh) o.material = material; });
  }
  const bones = {};
  root.traverse((o) => {
    if (o.isMesh) return;
    const name = o === root ? 'root' : o.name.startsWith(id + '_') ? o.name.slice(id.length + 1) : o.name;
    o.userData.rest = { position: o.position.clone(), quaternion: o.quaternion.clone() };
    bones[name] = o;
  });
  group.add(root);
  return (group.userData.dressed = { root, bones, material });
}

const _e = new THREE.Euler(), _q = new THREE.Quaternion();
/** Turns a dressed bone by [x, y, z] radians from its rest pose. */
export function poseBone(bone, x = 0, y = 0, z = 0) {
  if (!bone) return;
  bone.quaternion.copy(bone.userData.rest.quaternion).multiply(_q.setFromEuler(_e.set(x, y, z)));
}

/**
 * CRAFT3D close-ups: a still copy of model `id`, one mesh per bone that has
 * boxes (a hearth or a saw is one draw call), with its own copy of the
 * material so a view can turn its glow up and down. Its geometry is the
 * kit's, shared: userData.sharedGeometry tells a view not to dispose it.
 * Null until the model has loaded.
 */
export function stillCopy(id) {
  const kit = modelKit(id);
  if (!kit) return null;
  const material = kit.material.clone();
  const nodes = kit.bones.map((b) => {
    const o = b.geometry ? new THREE.Mesh(b.geometry, material) : new THREE.Group();
    o.position.copy(b.position); o.quaternion.copy(b.quaternion); o.scale.copy(b.scale);
    o.name = b.name;
    if (o.isMesh) o.userData.sharedGeometry = true;
    return o;
  });
  kit.bones.forEach((b, i) => { if (b.parent >= 0) nodes[b.parent].add(nodes[i]); });
  const root = nodes[0];
  root.userData.material = material;
  return root;
}
