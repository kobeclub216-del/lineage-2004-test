(function(root){
 'use strict';
 // Lineage Compendium, 2002-10-24. Normal scrolls; exact TW version unconfirmed.
 function scrollKind(entry){return entry?.slot==='shield'?'armor':entry?.slot;}
 function odds(entry,level){
  if(!['weapon','armor'].includes(scrollKind(entry))||!Number.isSafeInteger(entry.safeEnchant)||
     !Number.isSafeInteger(level)||level<0||level>=Number.MAX_SAFE_INTEGER)return null;
  if(entry.slot==='weapon'&&level>8)return null; // the archived examples end at +8 → +9
  return level<entry.safeEnchant?1:entry.slot==='weapon'?1/3:1/level;
 }
 function apply(character,index,kind,catalog,random=Math.random){
  const item=character.equipmentItems?.[index],entry=catalog.get(item?.id);
  const count=character.enchantScrolls?.[kind],level=item?.enchant??0;
  if(!Number.isInteger(index)||scrollKind(entry)!==kind||!Number.isSafeInteger(count)||count<1)return null;
  const chance=odds(entry,level);
  if(chance===null)return null;
  const success=chance===1||random()<chance;
  const equipmentItems=character.equipmentItems.slice();
  if(success)equipmentItems[index]={...item,enchant:level+1};
  else equipmentItems.splice(index,1);
  return {success,level:level+1,character:{...character,equipmentItems,
   enchantScrolls:{...character.enchantScrolls,[kind]:count-1}}};
 }
 root.lineageEnchant={odds,apply,scrollKind};
})(globalThis);
