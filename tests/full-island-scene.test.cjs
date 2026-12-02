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
