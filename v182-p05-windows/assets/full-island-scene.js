(function(root){
 'use strict';
 // Walkable plaza south-east of the shop on the calibrated Map 0 export.
 // This is a scene placement, not a historical NPC spawn record.
 const merchantPosition=Object.freeze({x:32961,y:32562});
 // Scenario timing for the existing test encounter; never replace unclaimed loot.
 function canRespawn(trial,player,now){
  return trial.phase==='defeated'&&!trial.dropAvailable&&!trial.pickup&&
   now-trial.deathStartedAt>=15000&&
   Math.max(Math.abs(player.x-trial.position.x),Math.abs(player.y-trial.position.y))>=4;
 }
 function bridge(spawn,anchor,collision){
  function world(x,y){return {x:anchor.worldX+spawn.y-y,y:anchor.worldY+x-spawn.x};}
  function canWalk(x,y){const a=world(x,y);return collision.canWalk(a.x,a.y);}
  function canStep(x,y,nx,ny){
   const a=world(x,y),b=world(nx,ny);
   return collision.canStep(a.x,a.y,b.x,b.y);
  }
  const b=collision.bounds;
  const bounds={
   minX:spawn.x+b.minY-anchor.worldY,maxX:spawn.x+b.maxY-anchor.worldY,
   minY:spawn.y+anchor.worldX-b.maxX+1,maxY:spawn.y+anchor.worldX-b.minX+1,
  };
  return {world,canWalk,canStep,bounds};
 }
 async function load(mapFiles,collisionFiles){
  const manifestFile=mapFiles.find(file=>file.name==='map-manifest.json');
  const metadata=collisionFiles.find(file=>file.name==='island-blocks.json');
  const passability=collisionFiles.find(file=>file.name==='passability.txt');
  if(!manifestFile||!metadata||!passability)throw Error('需要地圖切片資料夾及兩份通行資料');
  const bytes=await manifestFile.arrayBuffer();
  const map=JSON.parse(new TextDecoder().decode(bytes));
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const response=await fetch('./assets/island-alignment.json');
  if(!response.ok)throw Error('載入全島對位資料失敗');
  const anchor=lineageIslandMap.presetAlignment(map,await response.json(),digest);
  if(!anchor)throw Error('此地圖與已驗收的全島對位不符');
  const {mapId,blocks}=JSON.parse(await metadata.text());
  if(mapId!==0||Object.keys(blocks).length!==64||
     Object.keys(blocks).some(id=>blocks[id]!==map.coverage?.selected[id]))
   throw Error('通行區塊與全島地圖不符');
  const collision=lineageIslandMap.collision(await passability.text(),blocks);
  const prefix=manifestFile.webkitRelativePath.slice(0,-manifestFile.name.length);
  const files=new Map(mapFiles.map(file=>[file.webkitRelativePath,file]));
  const tiles=[];
  try{
   for(const tile of lineageIslandMap.slices(map)){
    const file=files.get(prefix+tile.path);
    if(!file)throw Error('缺少切片 '+tile.path);
    const image=await createImageBitmap(file);
    tiles.push({...tile,image});
    if(image.width!==tile.width||image.height!==tile.height)throw Error('切片尺寸不符 '+tile.path);
   }
  }catch(error){for(const tile of tiles)tile.image.close();throw error;}
  return {anchor,collision,tiles};
 }
 function mount(renderer,pack,spawn,required){
  const {anchor,collision,tiles}=pack;
  const region=bridge(spawn,anchor,collision);
  const check=new root.TalkingIslandMovementController({...region,scene:{},project(){}});
  check.spawn(spawn.x,spawn.y);
  for(const point of required){
   if(!check.moveTo(point.x,point.y))throw Error('全島測試落點無法到達');
  }
  renderer.setScene({bounds:region.bounds,layers:[{id:'ground',depth:0,images:tiles.map(tile=>({
   x:spawn.x,y:spawn.y,image:tile.image,width:tile.width/anchor.scale,height:tile.height/anchor.scale,
   offsetX:(tile.x-anchor.pixelX+tile.width/2)/anchor.scale,
   offsetY:(tile.y-anchor.pixelY+tile.height)/anchor.scale,
  }))}]});
  renderer.canWalk=region.canWalk;
  renderer.canStep=region.canStep;
  return region;
 }
 root.lineageFullIsland={bridge,load,mount,merchantPosition,canRespawn};
})(globalThis);
