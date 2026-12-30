import * as THREE from 'three';
import { PLANT_AT } from '../config/wildLand.js';
import { PLANT_SHEET, plantCell, plantTexture } from '../render/plantTiles.js';
import { withHeightFog } from '../render/atmosphere.js';
import { WATER_DIP } from '../render/WaterLook.js';

/**
 * The wild plants of a chunk as one mesh (LAND-2): each is its picture stood up
 * twice, crossed, so 4 triangles. They sway from the root, they are lit from
 * above like the ground they stand on, and they shrink away to nothing between
 * NEAR and FAR blocks from you. A chunk past FAR is not drawn at all (see
 * `showPlants`), so a wide meadow costs a phone only the part of it you can see.
 */
const SIZE = 16;
export const NEAR = 46, FAR = 66;
/** Seconds, for the wind. Shared with every plant. */
export const PLANT_WIND = { value: 0 };
const REACH = { value: new THREE.Vector2(NEAR, FAR) };

let material = null;
function plantMaterial() {
  if (material) return material;
  const mat = new THREE.MeshLambertMaterial({ map: plantTexture(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.plantWind = PLANT_WIND;
    shader.uniforms.plantReach = REACH;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 root;\nuniform float plantWind;\nuniform vec2 plantReach;')
      .replace('#include <begin_vertex>', `
        // root: where it stands, and how high this corner is over the ground.
        vec3 rootAt = ( modelMatrix * vec4( root.xyz, 1.0 ) ).xyz;
        float away = 1.0 - smoothstep( plantReach.x, plantReach.y, distance( rootAt, cameraPosition ) );
        vec3 transformed = root.xyz + ( position - root.xyz ) * away;
        float bend = root.w * root.w * 0.055 * away;
        float t = plantWind * 1.5 + rootAt.x * 0.5 + rootAt.z * 0.4;
        transformed.x += bend * ( sin( t ) + 0.5 * sin( t * 2.3 + rootAt.z ) );
        transformed.z += bend * 0.7 * cos( t * 0.8 + rootAt.x * 0.3 );`);
    // Lit from above on both sides, so the mesh carries no normals.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );');
  };
  mat.customProgramCacheKey = () => 'plants-v1';
  return material = withHeightFog(mat);
}

function hash(x, z, n) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((z | 0) + n * 7919, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const CELLS = new Map();
/** Plants that stand in a row keep to the middle of their cell, square to the row. */
const IN_ROW = new Set([762, 763]);
function dropArray() { this.array = null; }

/** The mesh of `list`: id, lx, ly, lz of each plant, flat. */
export function plantMeshOf(chunk, list) {
  const n = list.length / 4, verts = n * 8;
  const pos = new Float32Array(verts * 3), root = new Float32Array(verts * 4), uv = new Float32Array(verts * 2), col = new Uint8Array(verts * 3);
  const index = new Uint16Array(n * 12);
  const px = 1 / (32 * PLANT_SHEET.across), py = 1 / (32 * PLANT_SHEET.down);
  let low = Infinity, high = -Infinity;
  for (let k = 0; k < n; k++) {
    const id = list[k * 4], lx = list[k * 4 + 1], ly = list[k * 4 + 2], lz = list[k * 4 + 3], p = PLANT_AT.get(id);
    const x = chunk.cx * SIZE + lx, z = chunk.cz * SIZE + lz, row = IN_ROW.has(id);
    if (!CELLS.has(id)) CELLS.set(id, plantCell(id));
    const [u, v] = CELLS.get(id);
    const cx = lx + 0.5 + (row ? 0 : (hash(x, z, 1) - 0.5) * 0.5), cz = lz + 0.5 + (row ? 0 : (hash(x, z, 2) - 0.5) * 0.5);
    const size = row ? 1 : 0.8 + 0.42 * hash(x, z, 3), h = p.h * size, half = (p.w * size) / 2, turn = row ? Math.PI / 4 : hash(x, z, 4) * Math.PI;
    // A tone of its own: lighter or darker, warmer or cooler. Dark at the root.
    const tone = 0.9 + 0.2 * hash(x, z, 5), warm = (hash(x, z, 6) - 0.5) * 0.12;
    low = Math.min(low, ly - 0.2); high = Math.max(high, ly + h);
    if (p.flat) {
      // On the water: the picture laid flat, and a smaller one of it beside that.
      for (let q = 0; q < 2; q++) {
        const r = q ? half * 0.55 : half, a = turn + q * 2, mx = cx + (q ? Math.cos(a) * 0.6 : 0), mz = cz + (q ? Math.sin(a) * 0.6 : 0), dx = Math.cos(a) * r, dz = Math.sin(a) * r;
        for (let c = 0; c < 4; c++) {
          const i = k * 8 + q * 4 + c, s = c === 1 || c === 2 ? 1 : -1, t = c > 1 ? 1 : -1;
          pos[i * 3] = mx + dx * s - dz * t; pos[i * 3 + 1] = ly - WATER_DIP + 0.02 + q * 0.012; pos[i * 3 + 2] = mz + dz * s + dx * t;
          root[i * 4] = cx; root[i * 4 + 1] = ly - WATER_DIP + 0.02; root[i * 4 + 2] = cz; root[i * 4 + 3] = 0;
          uv[i * 2] = u + (s > 0 ? 31.5 : 0.5) * px; uv[i * 2 + 1] = v + (t > 0 ? 31.5 : 0.5) * py;
          col[i * 3] = Math.min(255, tone * 232 * (1 + warm)); col[i * 3 + 1] = Math.min(255, tone * 232); col[i * 3 + 2] = Math.min(255, tone * 232 * (1 - warm));
        }
        const o = k * 12 + q * 6, b = k * 8 + q * 4;
        index[o] = b; index[o + 1] = b + 1; index[o + 2] = b + 2; index[o + 3] = b; index[o + 4] = b + 2; index[o + 5] = b + 3;
      }
      continue;
    }
    for (let q = 0; q < 2; q++) {
      const a = turn + (q * Math.PI) / 2, dx = Math.cos(a) * half, dz = Math.sin(a) * half, flip = hash(x, z, 7 + q) < 0.5;
      for (let c = 0; c < 4; c++) {
        const right = c === 1 || c === 2, up = c > 1, i = k * 8 + q * 4 + c, s = right ? 1 : -1;
        pos[i * 3] = cx + dx * s; pos[i * 3 + 1] = ly + (up ? h : 0); pos[i * 3 + 2] = cz + dz * s;
        root[i * 4] = cx; root[i * 4 + 1] = ly; root[i * 4 + 2] = cz; root[i * 4 + 3] = up ? h : 0;
        uv[i * 2] = u + ((right !== flip ? 31.5 : 0.5) * px); uv[i * 2 + 1] = v + (up ? 30.5 : 0.02) * py;
        const t = tone * (up ? 1 : 0.74) * 232;
        col[i * 3] = Math.min(255, t * (1 + warm)); col[i * 3 + 1] = Math.min(255, t); col[i * 3 + 2] = Math.min(255, t * (1 - warm));
      }
      const o = k * 12 + q * 6, b = k * 8 + q * 4;
      index[o] = b; index[o + 1] = b + 1; index[o + 2] = b + 2; index[o + 3] = b; index[o + 4] = b + 2; index[o + 5] = b + 3;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('root', new THREE.BufferAttribute(root, 4));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(SIZE / 2, (low + high) / 2, SIZE / 2), Math.hypot(SIZE / 2 + 1, SIZE / 2 + 1, (high - low) / 2 + 0.5));
  for (const attr of Object.values(geo.attributes)) attr.onUpload(dropArray);
  geo.index.onUpload(dropArray);
  const mesh = new THREE.Mesh(geo, plantMaterial());
  mesh.position.set(chunk.cx * SIZE, 0, chunk.cz * SIZE);
  mesh.receiveShadow = true;
  mesh.userData.chunk = chunk;
  mesh.userData.plants = n;
  return mesh;
}

/** Draws only the chunks' plants within FAR of (x, z). `coarse` is a phone: a shorter reach. */
export function showPlants(chunks, x, z, coarse = false) {
  const far = coarse ? 54 : FAR;
  REACH.value.set(coarse ? 36 : NEAR, far);
  for (const c of chunks) {
    if (!c.plantMesh) continue;
    const dx = Math.max(c.cx * SIZE - x, 0, x - (c.cx + 1) * SIZE), dz = Math.max(c.cz * SIZE - z, 0, z - (c.cz + 1) * SIZE);
    c.plantMesh.visible = dx * dx + dz * dz < far * far;
  }
}
