(function(root){
 'use strict';
 const directions=['NW','N','NE','E','SE','S','SW','W'];
 const interval=220;
 const range=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const roster=new Map(root.lineageHuntMonsterCatalog.map(record=>[record.listEntryId,record]));
 function identify(sprite){
  const record=roster.get(sprite.entryId);
  return sprite.kind==='monster'&&record?.spriteId===sprite.spriteId&&
   record.english===sprite.sourceName?.trim().toLowerCase()?record:null;
 }
 function rosterSprites(sprites){
  return sprites.filter(identify);
 }
 function create(renderer, sprites, cells, onAttack, field=null){
  const actors=rosterSprites(sprites)
   .slice(0,cells.length).map((sprite,index)=>{
    const movement=new root.TalkingIslandMovementController(renderer), home=cells[index];
    movement.spawn(home.x,home.y);
    const identity=identify(sprite);
    return {sprite,home,movement,identity,name:identity.twName??identity.english+'（待核實）',
     zone:field?.zones[index],reach:identity.key==='skeleton-archer'?4:1,
     action:'idle',started:0,until:0,hits:0,hp:field?.zones[index]?.hp,hostile:false,respawnAt:0};
   });
  function animate(actor,action,now,until=0){
   if(actor.action!==action||action==='hit'||action==='attack') actor.started=now;
   actor.action=action;
   actor.until=until;
  }
  function clearShot(from,to){
   const distance=range(from,to);
   if(!distance) return false;
   let x=from.x,y=from.y;
   for(let i=1;i<=distance;i++){
    const nx=Math.round(from.x+(to.x-from.x)*i/distance);
    const ny=Math.round(from.y+(to.y-from.y)*i/distance);
    if(!renderer.canStep(x,y,nx,ny))return false;
    x=nx;y=ny;
   }
   return true;
  }
  function strike(actor,player,now,damage,reach=1){
   if(!actors.includes(actor)||actor.action==='death'||range(actor.movement.position,player)>reach||
      !clearShot(player,actor.movement.position))return false;
   actor.movement.face(player.x,player.y);
   actor.hostile=true;
   actor.hits++;
   if(actor.hp!==undefined)actor.hp=Math.max(0,actor.hp-damage);
   if(actor.hp===undefined?actor.hits===2:actor.hp===0){
    animate(actor,'death',now);
    actor.deathDuration=field?actor.sprite.clips.death[directions.indexOf(actor.movement.getScreenFacing())]
     .reduce((total,frame)=>total+frame.duration*40,0):1500;
    actor.respawnAt=now+Math.max(4500,actor.deathDuration);
   }else animate(actor,'hit',now,now+interval);
   return true;
  }
  function fieldMove(actor,destination,player){
   const {movement,home}=actor;
   if(!movement.moveTo(destination.x,destination.y))return false;
   const cell=movement.route[0];
   if(!cell||range(cell,home)>8||!range(cell,player)||occupied(cell,actor))return false;
   return movement.step();
  }
  function occupied(cell,actor){
   return actors.some(other=>other!==actor&&other.action!=='death'&&!range(cell,other.movement.position));
  }
  function roam(actor,player,now){
   const {movement,home}=actor;
   const position=movement.position;
   if(now<(actor.roamAt??0))return false;
   actor.roamAt=now+1000;
   const offset=Math.floor((field.random??Math.random)()*8);
   const neighbors=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
   return neighbors.slice(offset).concat(neighbors.slice(0,offset)).some(([dx,dy])=>{
    const cell={x:position.x+dx,y:position.y+dy};
    return range(cell,home)<=3&&renderer.canStep(position.x,position.y,cell.x,cell.y)&&fieldMove(actor,cell,player);
   });
  }
  function step(player,now){
   for(const actor of actors){
    const movement=actor.movement;
    const position=movement.position;
    if(actor.action==='death'){
     if(now<actor.respawnAt||range(player,actor.home)<2||
        occupied(actor.home,actor))continue;
     movement.spawn(actor.home.x,actor.home.y);
     actor.hits=0;actor.hp=actor.zone?.hp;actor.hostile=false;actor.returning=false;
     animate(actor,'idle',now);
     continue;
    }
    if(now<actor.until) continue;
    const distance=range(position,player);
    const canAttack=distance<=actor.reach&&clearShot(position,player);
    if(field){
     if(range(player,actor.home)>8)actor.returning=Boolean(actor.hostile||actor.returning);
     if(actor.returning){
      actor.hostile=false;
      if(!range(position,actor.home))actor.returning=false;
      else{
       animate(actor,fieldMove(actor,actor.home,player)?'walk':'idle',now);
       continue;
      }
     }
     if(actor.zone.aggressive&&distance<=4&&range(player,actor.home)<=8)actor.hostile=true;
     if(!actor.hostile){
      animate(actor,distance<=12&&roam(actor,player,now)?'walk':'idle',now);
      continue;
     }
    }
    if(actor.action==='attack'&&canAttack)onAttack(actor);
    if(!actor.hostile&&distance>6){animate(actor,'idle',now);continue;}
    if(canAttack){
     movement.face(player.x,player.y);
     animate(actor,'attack',now,now+750);
     continue;
    }
    if(field){
     animate(actor,fieldMove(actor,player,player)?'walk':'idle',now);
     continue;
    }
    if(movement.moveTo(player.x,player.y)){
     const next=movement.route[0];
     if(next&&range(next,player)>0&&actors.every(other=>other===actor||range(next,other.movement.position)>0)){
      movement.step();
      animate(actor,'walk',now);
      continue;
     }
    }
    animate(actor,'idle',now);
   }
  }
  return {actors,strike,step,clearShot};
 }
 function frame(actor,now){
  const direction=directions.indexOf(actor.movement.getScreenFacing());
  return root.lineageLocalActors.select(actor.sprite,actor.action,direction,(now-actor.started)/40);
 }
 root.lineageLocalHunt={create,frame,interval,rosterSprites};
})(globalThis);
