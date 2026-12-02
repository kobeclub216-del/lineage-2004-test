'use strict';
const input=document.getElementById('islandFiles');
const statusLine=document.getElementById('islandStatus');
const canvas=document.getElementById('islandCanvas');
const context=canvas.getContext('2d');
let map, tiles=[], scale=1, x=0, y=0, drag;
let mapDigest;
let walker, walkProjection, walkTimer;
let walkCollision, marks=[], pendingMark;
let savedAnchor, atlases, stepAnimation, actionAnimation, animationRequest;
let facing='SE';
const stepMs=150;
const calibration=document.getElementById('islandCalibration');
const exportButton=document.getElementById('islandExport');
const actionButtons={attack:document.getElementById('islandAttack'),pickup:document.getElementById('islandPickup')};
function actionButtonsEnabled(enabled){
 for(const [action,button] of Object.entries(actionButtons))button.disabled=!enabled||!atlases?.[action];
}
let atlasLoad;
function loadAtlas(){
 if(!atlasLoad)atlasLoad=Promise.all(['character-animations.json','scene-assets.json'].map(async name=>{
  const response=await fetch('./assets/'+name);
  if(!response.ok)throw Error('無法載入人物素材');
  return response.json();
 })).then(async ([configs,paths])=>{
  async function load(action){
   const image=new Image();
   image.src=paths['knight-'+action+'.png'];
   await image.decode();
   return {image,config:configs['knight-'+action+'.json']};
  }
  const atlas=await load('atlas');
  const optional=await Promise.allSettled([load('attack'),load('pickup')]);
  return {atlas,attack:optional[0].value,pickup:optional[1].value};
 }).catch(error=>{atlasLoad=null;throw error;});
 return atlasLoad;
}

function draw(){
 context.clearRect(0,0,canvas.width,canvas.height);
 for(const tile of tiles){
  const left=x+tile.x*scale,top=y+tile.y*scale;
  const w=tile.width*scale,h=tile.height*scale;
  if(left+w>0&&left<canvas.width&&top+h>0&&top<canvas.height)
   context.drawImage(tile.image,left,top,w,h);
 }
 if(walker){
  const elapsed=stepAnimation?performance.now()-stepAnimation.started:stepMs;
  const progress=Math.min(1,elapsed/stepMs);
  const destination=walker.position;
  const position=stepAnimation?{
   x:stepAnimation.from.x+(destination.x-stepAnimation.from.x)*progress,
   y:stepAnimation.from.y+(destination.y-stepAnimation.from.y)*progress,
  }:destination;
  const spot=walkProjection.project(position.x,position.y);
  const {image,config}=atlases[actionAnimation?.kind??'atlas'];
  const sw=image.naturalWidth/config.columns,sh=image.naturalHeight/8;
  const row=config.directions.indexOf(facing);
  const actionElapsed=actionAnimation?performance.now()-actionAnimation.started:0;
  const col=actionAnimation?(lineageIslandMap.actionFrame(config,actionElapsed)??config.columns-1):
   progress<1?config.walkStartsAt+Math.min(config.columns-config.walkStartsAt-1,
   Math.floor(progress*(config.columns-config.walkStartsAt))):0;
  const h=config.drawHeight*savedAnchor.scale*scale,w=h*sw/sh;
  context.imageSmoothingEnabled=false;
  context.drawImage(image,col*sw,row*sh,sw,sh,x+spot.x*scale-w/2,
   y+spot.y*scale-h*config.footAnchorY,w,h);
 }
}
function center(next){
 if(!map)return;
 scale=next;x=(canvas.width-map.width*scale)/2;y=(canvas.height-map.height*scale)/2;
 draw();
}
function fit(){return Math.min(canvas.width/map.width,canvas.height/map.height);}
input.onchange=async()=>{
 input.disabled=true;
 const next=[];
 try{
  const files=Array.from(input.files);
  const manifest=files.find(file=>file.name==='map-manifest.json');
  if(!manifest)throw Error('資料夾缺少 map-manifest.json');
  const bytes=await manifest.arrayBuffer();
  const candidate=JSON.parse(new TextDecoder().decode(bytes));
  const digest=globalThis.crypto?.subtle
   ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
   : null;
  const prefix=manifest.webkitRelativePath.slice(0,-manifest.name.length);
  const paths=new Map(files.map(file=>[file.webkitRelativePath,file]));
  for(const tile of lineageIslandMap.slices(candidate)){
   const file=paths.get(prefix+tile.path);
   if(!file)throw Error('缺少切片 '+tile.path);
   const image=await createImageBitmap(file);
   next.push({...tile,image});
   if(image.width!==tile.width||image.height!==tile.height)throw Error('切片尺寸不符 '+tile.path);
  }
  for(const tile of tiles)tile.image.close();
  clearInterval(walkTimer);
  cancelAnimationFrame(animationRequest);
  savedAnchor=null;exportButton.disabled=true;
  actionAnimation=null;actionButtonsEnabled(false);
  walker=null;walkCollision=null;marks=[];pendingMark=null;calibration.hidden=true;tiles=next;map=candidate;mapDigest=digest;
  center(fit());
  const blocks=Object.keys(map.coverage?.selected??{}).length;
  statusLine.textContent='已載入 '+tiles.length+' 張切片，來源清單有 '+blocks+' 個區塊。此圖層使用圖片座標。';
 }catch(error){
  for(const tile of next)tile.image.close();
  statusLine.textContent=error.message;
 }finally{input.disabled=false;}
};
document.getElementById('islandWalk').onchange=async event=>{
 const field=event.currentTarget;
 if(input.disabled)return;
 field.disabled=true;
 input.disabled=true;
 try{
  if(!map)throw Error('請先載入地圖');
  const files=new Map(Array.from(field.files,file=>[file.name,file]));
  async function read(name){
   if(!files.has(name))throw Error('缺少 '+name);
   return files.get(name).text();
  }
  const [blockText,dirText,anchorText]=await Promise.all([
   read('island-blocks.json'),read('passability.txt'),files.has('island-alignment.json')?read('island-alignment.json'):null,
  ]);
  const {mapId,blocks}=JSON.parse(blockText);
  const expected=map.coverage?.selected??{};
  if(mapId!==0||Object.keys(expected).length!==64||Object.keys(blocks).length!==64||
     Object.keys(blocks).some(id=>blocks[id]!==expected[id]))
   throw Error('通行表的區塊與圖像來源不符');
  let anchor=anchorText?JSON.parse(anchorText):null;
  if(!anchor){
   try{anchor=JSON.parse(localStorage.getItem(lineageIslandMap.alignmentKey(map)));}catch{}
  }
  if(!anchor&&mapDigest){
   try{
    const response=await fetch('./assets/island-alignment.json');
    if(response.ok)anchor=lineageIslandMap.presetAlignment(map,await response.json(),mapDigest);
   }catch{}
  }
  if(anchor)lineageIslandMap.alignment(map,anchor);
  walkCollision=lineageIslandMap.collision(dirText,blocks);
  atlases=await loadAtlas();
  clearInterval(walkTimer);
  cancelAnimationFrame(animationRequest);
  walker=null;actionAnimation=null;actionButtonsEnabled(false);marks=[];pendingMark=null;calibration.hidden=false;
  draw();
  if(anchor)startWalk(anchor);
  else statusLine.textContent='64 區塊通行表已載入，請選兩個已知對位點。';
 }catch(error){statusLine.textContent=error.message;}
 finally{field.disabled=false;input.disabled=false;}
};
function startWalk(anchor){
 const record=lineageIslandMap.alignment(map,{mapId:map.mapId,width:map.width,height:map.height,...anchor});
 const project=lineageIslandMap.projection(record);
 const next=new TalkingIslandMovementController({...walkCollision,scene:map,project:project.project,maxNodes:100000});
 next.spawn(anchor.worldX,anchor.worldY);
 clearInterval(walkTimer);
 cancelAnimationFrame(animationRequest);
 savedAnchor=record;exportButton.disabled=false;
 let saved=true;
 try{localStorage.setItem(lineageIslandMap.alignmentKey(map),JSON.stringify(record));}catch{saved=false;}
 facing='SE';stepAnimation=null;actionAnimation=null;actionButtonsEnabled(true);
 walker=next;walkProjection=project;
 scale=Math.min(2,Math.max(fit(),1));
 function follow(){
  const p=project.project(walker.position.x,walker.position.y);
  x=canvas.width/2-p.x*scale;y=canvas.height/2-p.y*scale;
  draw();
 }
 follow();
 walkTimer=setInterval(()=>{
  const from=walker.position;
  if(!walker.step())return;
  facing=lineageIslandMap.spriteDirection(walker.position.x-from.x,walker.position.y-from.y);
  stepAnimation={from,started:performance.now()};
  cancelAnimationFrame(animationRequest);
  function animate(now){
   const t=Math.min(1,(now-stepAnimation.started)/stepMs);
   const p=project.project(from.x+(walker.position.x-from.x)*t,from.y+(walker.position.y-from.y)*t);
   x=canvas.width/2-p.x*scale;y=canvas.height/2-p.y*scale;
   draw();
   if(t<1)animationRequest=requestAnimationFrame(animate);
  }
  animationRequest=requestAnimationFrame(animate);
 },stepMs);
 statusLine.textContent='通行測試｜點地面尋路。'+(saved?'對位參數已保存。':'可用「匯出對位檔」保存。');
}
exportButton.onclick=()=>{
 if(!savedAnchor)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(savedAnchor,null,2)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download='island-alignment.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};
for(const [kind,button] of Object.entries(actionButtons)){
 button.onclick=()=>{
  if(!walker||walker.moving||actionAnimation||
     (stepAnimation&&performance.now()-stepAnimation.started<stepMs))return;
  const {config}=atlases[kind];
  actionAnimation={kind,started:performance.now()};
  actionButtonsEnabled(false);
  cancelAnimationFrame(animationRequest);
  function animate(now){
   if(lineageIslandMap.actionFrame(config,now-actionAnimation.started)===null){
    actionAnimation=null;
    actionButtonsEnabled(true);
   }else animationRequest=requestAnimationFrame(animate);
   draw();
  }
  animationRequest=requestAnimationFrame(animate);
 };
}
document.getElementById('islandMark').onclick=()=>{
 const worldX=document.getElementById('islandWorldX').valueAsNumber;
 const worldY=document.getElementById('islandWorldY').valueAsNumber;
 if(!walkCollision?.canWalk(worldX,worldY)){
  statusLine.textContent='請輸入可行走的整數世界格。';
  return;
 }
 pendingMark={worldX,worldY};
 statusLine.textContent='請點選地圖上對應的位置。';
};
document.getElementById('islandResetMarks').onclick=()=>{
 marks=[];pendingMark=null;
 statusLine.textContent='對位點已清除。';
};
document.getElementById('islandFit').onclick=()=>{if(map)center(fit());};
document.getElementById('islandZoom').onclick=()=>center(1);
function point(event){
 const rect=canvas.getBoundingClientRect();
 return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height];
}
canvas.onpointerdown=event=>{
 if(!map||drag)return;
 drag={id:event.pointerId,point:point(event),moved:false};
 canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove=event=>{
 if(drag?.id!==event.pointerId)return;
 const next=point(event);
 drag.moved=drag.moved||next[0]!==drag.point[0]||next[1]!==drag.point[1];
 x+=next[0]-drag.point[0];y+=next[1]-drag.point[1];drag.point=next;draw();
};
canvas.onpointerup=event=>{
 if(drag?.id!==event.pointerId||drag.moved)return;
 const [px,py]=point(event);
 if(pendingMark){
  const pixelX=(px-x)/scale,pixelY=(py-y)/scale;
  if(pixelX<0||pixelX>=map.width||pixelY<0||pixelY>=map.height)return;
  marks.push({...pendingMark,pixelX,pixelY});pendingMark=null;
  if(marks.length===1){statusLine.textContent='已記錄第一點，請選第二點。';return;}
  try{startWalk(lineageIslandMap.calibrate(...marks,Math.max(1,1/scale)));}
  catch(error){statusLine.textContent=error.message;}
  marks=[];
  return;
 }
 if(!walker||actionAnimation)return;
 const cell=walkProjection.pick((px-x)/scale,(py-y)/scale);
 if(!walker.moveTo(cell.x,cell.y))statusLine.textContent='此格無法到達。';
};
canvas.onlostpointercapture=event=>{if(drag?.id===event.pointerId)drag=null;};
canvas.addEventListener('wheel',event=>{
 if(!map)return;
 event.preventDefault();
 const [px,py]=point(event);
 const next=Math.max(fit(),Math.min(2,scale*(event.deltaY<0?1.2:1/1.2)));
 x=px-(px-x)*next/scale;y=py-(py-y)*next/scale;scale=next;draw();
},{passive:false});
