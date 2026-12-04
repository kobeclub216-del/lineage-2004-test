(function(root){
 'use strict';
 // Development encounters. Coordinates use the existing village-to-world bridge.
 // Orc HP/EXP: Lineage Compendium historical archive, monsters.html.
 const zones=[
  {key:'orc',x:32964,y:32586,aggressive:false,hp:6,xp:5},
  {key:'skeleton-archer',x:32967,y:32588,aggressive:true},
  {key:'zombie',x:32965,y:32591,aggressive:true},
  {key:'ogre',x:32923,y:32588,aggressive:false},
  {key:'gnoll',x:32919,y:32591,aggressive:true},
  {key:'imp',x:32922,y:32594,aggressive:false},
  {key:'dwarf',x:32917,y:32587,aggressive:false},
 ];
 let pack=null;
 async function load(plan,files){
  const loaded=await root.lineageLocalActors.load({...plan,candidates:plan.candidates.filter(row=>row.kind==='monster')},files);
  const sprites=root.lineageLocalHunt.rosterSprites(loaded.actors);
  if(!sprites.length){loaded.close();throw Error('沒有通過八方向與身分驗證的怪物動畫');}
  pack?.close();
  pack={sprites,close:loaded.close};
  return {count:sprites.length,rejected:loaded.rejected.length};
 }
 function clear(){pack?.close();pack=null;}
 function create(renderer,onAttack){
  if(!pack)return null;
  const byId=new Map(pack.sprites.map(sprite=>[sprite.entryId,sprite]));
  const selected=zones.flatMap(zone=>{
   const record=root.lineageHuntMonsterCatalog.find(row=>row.key===zone.key);
   const sprite=byId.get(record.listEntryId);
   return sprite&&renderer.canWalk(zone.x,zone.y)?[{zone,sprite}]:[];
  });
  const cells=selected.map(({zone})=>({x:zone.x,y:zone.y}));
  return root.lineageLocalHunt.create(renderer,selected.map(row=>row.sprite),cells,onAttack,
   {zones:selected.map(row=>row.zone)});
 }
 function draws(hunt,now){
  return hunt.actors.flatMap(actor=>{
   if(actor.action==='death'&&now-actor.started>=actor.deathDuration)return [];
   const frame=root.lineageLocalHunt.frame(actor,now);
   if(!frame)return [];
   const {image,width,height,x,y}=frame;
   return [{...actor.movement.position,image,width,height,offsetX:x+width/2,offsetY:y+height,actor}];
  });
 }
 root.lineageFullIslandHunt={load,clear,create,draws};
})(globalThis);
