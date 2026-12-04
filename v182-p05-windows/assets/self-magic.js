(function(root){
 'use strict';
 // Original-era US archive (precise version unconfirmed), see docs/historical-self-magic.md.
 const spells=Object.freeze({
  light:Object.freeze({name:'日光術',mp:4,hp:0,duration:7200000}),
  shield:Object.freeze({name:'保護罩',mp:3,hp:5,duration:1800000,ac:-1}),
 });
 function knows(character,id){
  return Object.hasOwn(spells,id)&&Array.isArray(character?.learnedSpells)&&character.learnedSpells.includes(id);
 }
 function learn(character,id){
  const spell=Object.hasOwn(spells,id)&&spells[id];
  if(!spell||character.job!=='法師'||character.lv<4)return {message:'法師需達 4 級。'};
  if(knows(character,id))return {message:'已學會'+spell.name+'。'};
  const adena=character.adena??80;
  if(!Number.isSafeInteger(adena)||adena<100)return {message:'天幣不足。'};
  const learnedSpells=Array.isArray(character.learnedSpells)?character.learnedSpells:[];
  return {player:{...character,adena:adena-100,learnedSpells:[...learnedSpells,id]}};
 }
 function canCast(character,id){
  if(!knows(character,id))return false;
  const spell=spells[id];
  return Number.isFinite(character.mp)&&character.mp>=spell.mp&&Number.isFinite(character.hp)&&character.hp>spell.hp;
 }
 function cast(character,id,now){
  if(!canCast(character,id))return null;
  const spell=spells[id];
  return {...character,mp:character.mp-spell.mp,hp:character.hp-spell.hp,
   selfMagicUntil:{...character.selfMagicUntil,[id]:now+spell.duration}};
 }
 function active(character,id,now){
  const end=character?.selfMagicUntil?.[id];
  return Number.isFinite(end)&&end>now&&end-now<=spells[id].duration;
 }
 function recoverMp(character){
  const wis=character.stats?.[4];
  if(!Number.isInteger(wis)||wis<7||!Number.isFinite(character.mp)||!Number.isFinite(character.maxMp)||
     character.mp>=character.maxMp||character.hp<=0)return false;
  character.mp=Math.min(character.maxMp,character.mp+(wis>=17?3:wis>=15?2:1));
  return true;
 }
 root.lineageSelfMagic={spells,knows,learn,canCast,cast,active,recoverMp};
})(globalThis);
