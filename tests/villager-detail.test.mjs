import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const ids=['settler',...Array.from({length:5},(_,i)=>`settler_${i+1}`),'citizen',...Array.from({length:3},(_,i)=>`citizen_${i+1}`)];
for(const id of ids) {
  const bytes=readFileSync(new URL(`../public/models/${id}.glb`,import.meta.url));
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const names=json.nodes.map(n=>n.name.replace(`${id}_`,''));
  for(const bone of ['body','head','leg_l','leg_r','arm_l','arm_r']) assert.ok(names.includes(bone),`${id} retains ${bone}`);
  // The boxes of a bone are one mesh (tools/mobs/pack.py): collars, pockets, pouches, noses and boot toes count as triangles.
  const triangles=json.meshes.flatMap(m=>m.primitives).reduce((s,p)=>s+json.accessors[p.indices].count/3,0);
  assert.ok(triangles>=240,`${id} keeps its details: ${triangles} triangles`);
  assert.ok(json.meshes.length<=6,`${id} is one mesh a bone`);
  assert.ok(bytes.length<100*1024,`${id} is small enough to instance on mobile`);
}
console.log('PASS ten detailed villager GLBs keep their bones and details, and stay below 100 KB each');
