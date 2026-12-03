const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../v182-p05-windows/assets/script-2.js');
require('../v182-p05-windows/assets/full-island-scene.js');

test('full island extends existing village coordinates and keeps the calibrated sprite anchor',()=>{
 const anchor={worldX:32581,worldY:32926,pixelX:100,pixelY:200,scale:.5};
 const spawn={x:32945,y:32575};
 const bounds={minX:32256,minY:32768,maxX:32768,maxY:33280};
 const canWalk=(x,y)=>x>=bounds.minX&&x<bounds.maxX&&y>=bounds.minY&&y<bounds.maxY;
 const collision={bounds,canWalk,canStep:(x,y,nx,ny)=>canWalk(nx,ny)};
 const region=lineageFullIsland.bridge(spawn,anchor,collision);
 assert.deepEqual(region.world(32951,32561),{x:32595,y:32932});
 assert.deepEqual(region.world(32953,32569),{x:32587,y:32934});
 const renderer={setScene(scene){this.scene=scene;}};
 const tile={x:20,y:40,width:100,height:200,image:{}};
 lineageFullIsland.mount(renderer,{anchor,collision,tiles:[tile]},spawn,[{x:32951,y:32561}]);
 const item=renderer.scene.layers[0].images[0];
 assert.deepEqual([item.width,item.height,item.offsetX-item.width/2,item.offsetY-item.height],
  [200,400,-160,-320]);
 assert.equal(renderer.canWalk(32953,32569),true);
 assert.equal(renderer.canWalk(0,0),false);
});

test('the full island bridge matches native pixel projection in all eight directions',()=>{
 require('../v182-p05-windows/assets/local-island-map.js');
 require('../v182-p05-windows/assets/script-1.js');
 const anchor=require('../v182-p05-windows/assets/island-alignment.json');
 const {spawn,tileSize}=require('../v182-p05-windows/assets/shop-scene.json');
 const region=lineageFullIsland.bridge(spawn,anchor,{bounds:{minX:32256,minY:32768,maxX:32768,maxY:33280}});
 const native=lineageIslandMap.projection(anchor);
 const renderer=new TalkingIslandLayerRenderer({width:800,getContext:()=>({})},
  {tileWidth:tileSize.width,tileHeight:tileSize.height});
 const origin=renderer.project(spawn.x,spawn.y);
 for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
  const p=renderer.project(spawn.x+dx,spawn.y+dy);
  const world=region.world(spawn.x+dx,spawn.y+dy);
  const pixel=native.project(world.x,world.y);
  assert.ok(Math.abs(pixel.x-anchor.pixelX-(p.x-origin.x)*anchor.scale)<1e-9);
  assert.ok(Math.abs(pixel.y-anchor.pixelY-(p.y-origin.y)*anchor.scale)<1e-9);
  assert.deepEqual(native.pick(pixel.x,pixel.y),world);
 }
});

test('full island respawn waits for loot, cooldown, and distance',()=>{
 const {canRespawn}=lineageFullIsland;
 const trial={phase:'defeated',deathStartedAt:1000,position:{x:10,y:10}};
 assert.equal(canRespawn(trial,{x:14,y:10},16000),true);
 assert.equal(canRespawn(trial,{x:13,y:10},16000),false);
 assert.equal(canRespawn(trial,{x:14,y:10},15999),false);
 assert.equal(canRespawn({...trial,dropAvailable:true},{x:14,y:10},16000),false);
 assert.equal(canRespawn({...trial,pickup:true},{x:14,y:10},16000),false);
 assert.equal(canRespawn({...trial,phase:'dying'},{x:14,y:10},16000),false);
});
