// Every building in the Buildings list has a small picture of itself, drawn
// from its own ready-made design (asked for in place of the emoji).
import assert from 'node:assert/strict';
import { STRUCTURES } from '../src/config/structures.js';
import { starterDesign, designsForStructure } from '../src/prefabs/HouseDesigns.js';
import { drawBuilding, ART_SIZE } from '../src/ui/buildingArt.js';

const pass = (m) => console.log('PASS', m);
const count = (d) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
const colours = (d) => { const s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); return s.size; };

const seen = new Map();
for (const s of STRUCTURES) {
  for (const design of [starterDesign(s.id), ...designsForStructure(s.id)]) {
    assert.ok(design, `${s.id} has a design to draw`);
    const { size, data } = drawBuilding(design);
    assert.equal(size, ART_SIZE);
    const part = count(data) / (size * size);
    assert.ok(part > 0.2 && part < 0.95, `${s.id}: fills ${(part * 100).toFixed(0)}% of its picture`);
    assert.ok(colours(data) > 6, `${s.id}: more than one flat colour`);
    const key = Buffer.from(data).toString('base64');
    assert.ok(!seen.has(key) || seen.get(key) === design.id, `${design.id} looks the same as ${seen.get(key)}`);
    seen.set(key, design.id);
  }
}
pass(`${seen.size} designs drawn, no two alike`);

// The front is the lit side on the left: a wall of one block is lighter there.
{
  const cube = { blocks: [{ dx: 0, dy: 0, dz: 0, type: 7 }] };
  const { size, data } = drawBuilding(cube);
  const sum = (x) => { let t = 0, n = 0; for (let y = size >> 1; y < size; y++) { const o = (y * size + x) * 4; if (data[o + 3] === 255) { t += data[o]; n++; } } return t / n; };
  assert.ok(sum(size >> 2) > sum((size * 3) >> 2) + 10, 'left side is lit, right side is in shade');
  pass('light falls on the front');
}

// The pen, the farm and the cellar are shown in use.
{
  const has = (id, test) => { const { data } = drawBuilding(starterDesign(id)); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255 && test(data[i], data[i + 1], data[i + 2])) n++; return n; };
  const green = (r, g, b) => g > r + 15 && g > b + 30;
  assert.ok(has('farm', green) > 100, 'the farm has a crop in');
  assert.ok(has('pen', green) > 100, 'the pen has grass');
  assert.ok(has('pen', (r, g, b) => r > g + 40 && r > 180 && b > 130) > 5, 'and a pig');
  assert.ok(has('cellar', (r, g, b) => r > b + 40) > 20, 'the cellar is open and has chests in it');
  pass('pen, farm and cellar are shown in use');
}
