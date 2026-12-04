const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../v182-p05-windows/assets/self-magic.js');
const {learn,cast,active,recoverMp}=lineageSelfMagic;
const mage={job:'法師',lv:4,hp:12,mp:7,adena:250,learnedSpells:['energy-bolt']};

test('self spells preserve old light bolt learning and charge once',()=>{
 assert.equal(learn({...mage,lv:3},'light').player,undefined);
 const learned=learn(mage,'light').player;
 assert.deepEqual(learned.learnedSpells,['energy-bolt','light']);
 assert.equal(learned.adena,150);
 assert.equal(learn(learned,'light').player,undefined);
});
test('shield cannot kill the caster and renews one timed effect',()=>{
 const player=learn(mage,'shield').player;
 assert.equal(cast({...player,hp:5},'shield',0),null);
 const first=cast(player,'shield',100);
 assert.equal(first.hp,7);
 assert.equal(first.mp,4);
 const twice=cast(first,'shield',200);
 assert.equal(twice.hp,2);
 assert.deepEqual(twice.selfMagicUntil,{shield:1800200});
 assert.equal(active(twice,'shield',1800199),true);
 assert.equal(active(twice,'shield',1800200),false);
});
test('mana recovery uses base wisdom bands and respects caps and death',()=>{
 for(const [wis,expected] of [[14,1],[15,2],[17,3]]){
  const p={hp:1,mp:0,maxMp:8,stats:[0,0,0,0,wis]};
  assert.equal(recoverMp(p),true);
  assert.equal(p.mp,expected);
 }
 const p={hp:1,mp:7,maxMp:8,stats:[0,0,0,0,18]};
 recoverMp(p);
 assert.equal(p.mp,8);
 assert.equal(recoverMp({...p,mp:0,hp:0}),false);
});
