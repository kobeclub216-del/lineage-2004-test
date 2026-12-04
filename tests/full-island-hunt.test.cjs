const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../v182-p05-windows/assets/script-2.js');
require('../v182-p05-windows/assets/hunt-monster-catalog.js');
require('../v182-p05-windows/assets/local-hunt.js');

const renderer={
 scene:{},project(){},
 canWalk:(x,y)=>x>=0&&x<24&&y>=0&&y<24,
 canStep(x,y,nx,ny){return this.canWalk(nx,ny)&&Math.max(Math.abs(x-nx),Math.abs(y-ny))===1;},
};
function fixture({aggressive=false,id=56,sourceName='orc',hp}={}){
 const sprite={entryId:id,spriteId:id,sourceName,kind:'monster',
  clips:{death:Array.from({length:8},()=>[{duration:3}])}};
 const attacks=[];
 const hunt=lineageLocalHunt.create(renderer,[sprite],[{x:10,y:10}],actor=>attacks.push(actor),
  {zones:[{aggressive,hp}],random:()=>0});
 return {hunt,actor:hunt.actors[0],attacks};
}
test('passive hunts roam near home and react only after a valid hit',()=>{
 const {hunt,actor,attacks}=fixture();
 hunt.step({x:11,y:10},0);
 assert.deepEqual(actor.movement.position,{x:9,y:9});
 assert.equal(actor.hostile,false);
 for(let time=1000;time<10000;time+=1000)hunt.step({x:11,y:10},time);
 assert.ok(Math.max(Math.abs(actor.movement.position.x-10),Math.abs(actor.movement.position.y-10))<=3);
 assert.equal(attacks.length,0);
 const {x,y}=actor.movement.position;
 assert.equal(hunt.strike(actor,{x:x+2,y},10000,8),false);
 assert.equal(hunt.strike(actor,{x:x+1,y},10000,8),true);
 assert.equal(actor.hostile,true);
});
test('aggressive ranged hunts attack from a distance and walk home outside the leash',()=>{
 const {hunt,actor,attacks}=fixture({aggressive:true,id:1096,sourceName:'skeleton archer'});
 hunt.step({x:14,y:10},0);
 assert.equal(actor.action,'attack');
 hunt.step({x:14,y:10},750);
 assert.equal(attacks.length,1);
 hunt.step({x:17,y:10},1500);
 assert.equal(actor.action,'walk');
 assert.notDeepEqual(actor.movement.position,actor.home);
 for(let time=1720;time<=2380;time+=220)hunt.step({x:23,y:10},time);
 assert.deepEqual(actor.movement.position,actor.home);
 assert.equal(actor.hostile,false);
});
test('a sourced HP record dies once and respawns with full health when the player leaves',()=>{
 const {hunt,actor}=fixture({hp:6});
 assert.equal(hunt.strike(actor,{x:11,y:10},0,8),true);
 assert.equal(actor.action,'death');
 assert.equal(hunt.strike(actor,{x:11,y:10},20,8),false);
 hunt.step({x:11,y:10},4500);
 assert.equal(actor.action,'death');
 hunt.step({x:14,y:10},4600);
 assert.equal(actor.action,'idle');
 assert.equal(actor.hp,6);
});
