import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FarTerrain } from '../src/render/FarTerrain.js';
const far = new FarTerrain({add(){},remove(){}});
let failed=0;
function check(name,fn){try{fn();console.log(`PASS ${name}`);}catch(e){failed++;console.error(`FAIL ${name}: ${e.message}`);}}
check('dense distant woods are rounded crowns of different heights, not one leaf slab',()=>{
  const wood={height:3,density:1,seed:42,colour:new THREE.Color(0x448844)};
  const tops=new Set(); let corners=0;
  for(let k=0;k<8;k++){
    const mesh={position:[],index:[],get count(){return this.position.length/3},vertex(x,y,z,nx,ny,nz){this.position.push(x,y,z);if(ny===1)tops.add(y.toFixed(2));}};
    far.clump(mesh,k*8,0,8,20,wood);
    corners+=mesh.count;
    assert.ok(mesh.index.length/3<=20,'a clump costs at most 20 triangles');
    assert.ok(mesh.index.every(i=>i<mesh.count));
  }
  assert.ok(tops.size>=6,`crowns of different heights (${tops.size})`);
  assert.ok(corners>0);
});
check('a distant roof is sampled into small columns instead of a whole-cell prism',()=>{
  far.gen={heightAt:()=>10,waterLevelAt:()=>0,biomeIndexAt:()=>0,beachAt:()=>false};
  far.builtAt=(x,z,step)=> x<8 && z<8 ? {top:20-x/2,water:false,colour:new THREE.Color(0xaa6633),side:new THREE.Color(0x886633),canopy:null} : null;
  const column=far.column(0,0,12,2);
  assert.ok(column.detail?.length>1);
  assert.ok(column.detail.some(c=>c.top<column.detail[0].top));
  assert.ok(column.detail.every(c=>c.size<=4));
});
check('open country retains the inexpensive coarse sampling',()=>{
  far.builtAt=()=>null;
  assert.equal(far.column(0,0,24,0).detail,undefined);
});
far.dispose();
process.exitCode=failed?1:0;
