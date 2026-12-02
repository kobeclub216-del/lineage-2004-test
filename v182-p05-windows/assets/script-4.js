
/* A10: report rejected entry after the asynchronous scene loader settles. */
(function(){
 const b=document.getElementById('enterGame');if(!b)return;
 b.addEventListener('click',async function(){
  while(villageEntryPending)await new Promise(resolve=>setTimeout(resolve,100));
  if(!worldEntered && !document.getElementById('characterSelect').hidden){
   const p=document.getElementById('characterSelect');
   let note=document.getElementById('a10EnterStatus');
   if(!note){note=document.createElement('div');note.id='a10EnterStatus';note.style.cssText='position:absolute;right:3%;bottom:1%;z-index:120;color:#ffe0a0;font:12px sans-serif;text-shadow:0 1px 2px black';p.appendChild(note)}
   note.textContent=document.getElementById('a11EntryStatus').textContent;
  }
 });
})();
