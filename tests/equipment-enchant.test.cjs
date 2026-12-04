const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../v182-p05-windows/assets/equipment-enchant.js');
const {odds,apply}=lineageEnchant;
const catalog=new Map([['dagger',{slot:'weapon',safeEnchant:6}],['jacket',{slot:'armor',safeEnchant:4}]]);
function character(level=0){
 return {equipmentItems:[{id:'dagger',equipped:true,enchant:level},{id:'jacket',equipped:true}],
  enchantScrolls:{weapon:2,armor:2}};
}
test('normal scrolls respect item type and the sourced safe level',()=>{
 const input=character(5);
 assert.equal(apply(input,0,'armor',catalog),null);
 const result=apply(input,0,'weapon',catalog,()=>{throw Error('safe attempts do not roll');});
 assert.equal(result.character.enchantScrolls.weapon,1);
 assert.equal(result.character.equipmentItems[0].enchant,6);
 assert.equal(input.equipmentItems[0].enchant,5);
});
test('over-enchant uses the archived probability and destroys only the selected item on failure',()=>{
 const input=character(6);
 assert.equal(odds(catalog.get('jacket'),4),.25);
 assert.equal(odds(catalog.get('jacket'),5),.20);
 assert.equal(odds(catalog.get('dagger'),9),null);
 assert.equal(apply(input,0,'weapon',catalog,()=>.32).character.equipmentItems[0].enchant,7);
 const result=apply(input,0,'weapon',catalog,()=>1/3);
 assert.equal(result.success,false);
 assert.deepEqual(result.character.equipmentItems,[input.equipmentItems[1]]);
 assert.deepEqual(result.character.enchantScrolls,{weapon:1,armor:2});
});
