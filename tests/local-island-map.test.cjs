const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../v182-p05-windows/assets/local-island-map.js');
require('../v182-p05-windows/assets/script-2.js');

test('island pickup respects nonuniform frames and attack uses its existing cadence',()=>{
 const clips=require('../v182-p05-windows/assets/character-animations.json');
 const frame=lineageIslandMap.actionFrame;
 const pickup=clips['knight-pickup.json'],attack=clips['knight-attack.json'];
 assert.deepEqual([0,167,666,667,833].map(t=>frame(pickup,t)),[0,1,1,2,null]);
 assert.deepEqual([0,58,347,348].map(t=>frame(attack,t)),[0,1,5,null]);
});

test('Windows alignment preset requires a matching map manifest fingerprint',()=>{
 const anchor=require('../v182-p05-windows/assets/island-alignment.json');
 const map={width:16035,height:8017};
 assert.equal(lineageIslandMap.presetAlignment(map,anchor,'different'),null);
 assert.equal(lineageIslandMap.presetAlignment(map,anchor,null),null);
 assert.deepEqual(lineageIslandMap.presetAlignment(map,anchor,anchor.manifestSha256),anchor);
 assert.throws(()=>lineageIslandMap.presetAlignment({...map,width:1},anchor,anchor.manifestSha256),/不符/);
});

test('island alignment is scoped to map layout and directions follow the Classic projection',()=>{
 const map={mapId:0,width:100,height:80,tiles:[{path:'tiles/0_0.png',x:0,y:0,width:100,height:80}]};
 const anchor={mapId:0,width:100,height:80,worldX:32,worldY:64,pixelX:50,pixelY:40,scale:0.5};
 assert.deepEqual(lineageIslandMap.alignment(map,anchor),anchor);
 assert.throws(()=>lineageIslandMap.alignment(map,{...anchor,pixelX:100}),/不符/);
 assert.notEqual(lineageIslandMap.alignmentKey(map),lineageIslandMap.alignmentKey({...map,width:101}));
 const steps=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
 assert.deepEqual(steps.map(step=>lineageIslandMap.spriteDirection(...step)),
  ['NW','N','NE','E','SE','S','SW','W']);
});

test('Classic export projection round trips both world axes at PNG scale',()=>{
 const p=lineageIslandMap.projection({worldX:32768,worldY:32768,pixelX:100,pixelY:200,scale:.5});
 assert.deepEqual(p.project(32769,32768),{x:112,y:194});
 assert.deepEqual(p.project(32768,32769),{x:112,y:206});
 assert.deepEqual(p.pick(127,190),{x:32770,y:32768});
 assert.throws(()=>lineageIslandMap.projection({scale:0}),/Invalid/);
});

test('two known landmarks recover PNG scale and reject inconsistent orientations',()=>{
 const first={worldX:32500,worldY:32900,pixelX:6000,pixelY:4000};
 const second={worldX:32508,worldY:32904,pixelX:6144,pixelY:3976};
 const anchor=lineageIslandMap.calibrate(first,second);
 assert.equal(anchor.scale,0.5);
 assert.deepEqual(lineageIslandMap.projection(anchor).project(32508,32904),{x:6144,y:3976});
 assert.throws(()=>lineageIslandMap.calibrate(first,{...second,pixelY:4024}),/投影不符/);
 assert.throws(()=>lineageIslandMap.calibrate(first,first),/距離太近/);
});

test('DIR offsets, eight outgoing flags and covered blocks follow the viewer export',()=>{
 const {blockStart,collision}=lineageIslandMap;
 assert.equal(blockStart('7fff'),32704);
 assert.equal(blockStart('8000'),32768);
 const rows=Array.from({length:64},()=>Array(192).fill(255));
 const x=32710,y=32776;
 const blocks={'7fff8000':'seg','80018000':'s32'};
 const steps=[[0,1], [0,-1], [-1,0], [1,0], [-1,1], [-1,-1], [1,-1], [1,1]];
 for(const [index,[dx,dy]] of steps.entries()){
  rows[8][6]=1<<index;
  const map=collision(rows.map(row=>row.join(',')).join('\n'),blocks);
  assert.equal(map.canWalk(32768,y),false);
  for(const [target,[tx,ty]] of steps.entries())
   assert.equal(map.canStep(x,y,x+tx,y+ty),index===target);
  const player=new TalkingIslandMovementController({...map,scene:{},project(){}});
  player.spawn(x,y);
  assert.ok(player.moveTo(x+dx,y+dy));
  assert.ok(player.step());
  assert.deepEqual(player.position,{x:x+dx,y:y+dy});
 }
 assert.throws(()=>collision('255',blocks),/does not match/);
});

test('local slice manifest validates crop bounds and paths without deriving collision',()=>{
 const manifest={schemaVersion:1,mapId:0,width:16035,height:8017,
  tiles:[{path:'tiles/4_0.png',x:4096,y:0,width:1024,height:1024}]};
 assert.equal(lineageIslandMap.slices(manifest).length,1);
 manifest.tiles[0].x=16000;
 assert.throws(()=>lineageIslandMap.slices(manifest),/Invalid map slice/);
 manifest.tiles[0].x=0;
 manifest.tiles[0].path='../4_0.png';
 assert.throws(()=>lineageIslandMap.slices(manifest),/Invalid map slice/);
});
