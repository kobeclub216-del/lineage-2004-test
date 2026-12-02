
/* A12: desktop entry trace; visible regardless of game panel position. */
(function(){
 const b=document.getElementById('enterGame');if(!b)return;
 const diag=document.createElement('div');diag.id='a12Diagnostics';diag.setAttribute('role','status');diag.style.cssText='position:fixed;left:10px;top:10px;z-index:2147483647;background:#15100ef2;border:1px solid #b18a43;color:#ffe5a5;padding:8px;font:14px sans-serif;max-width:90vw;display:none;pointer-events:none';document.body.appendChild(diag);
 function report(t){diag.style.display='block';diag.textContent='A12 診斷：'+t;}
 b.addEventListener('pointerdown',()=>report('按鈕已接收滑鼠/觸控事件'),true);
 b.addEventListener('click',async()=>{
  report('正在載入場景');
  while(villageEntryPending)await new Promise(resolve=>setTimeout(resolve,100));
  const panel=document.getElementById('characterSelect');
  if(worldEntered&&panel.hidden){report('已進入遊戲');return;}
  report(document.getElementById('a11EntryStatus').textContent||'角色尚未進入');
 });
 window.addEventListener('error',e=>report('程式錯誤：'+e.message));
 window.addEventListener('unhandledrejection',e=>report('執行錯誤：'+String(e.reason)));
})();
