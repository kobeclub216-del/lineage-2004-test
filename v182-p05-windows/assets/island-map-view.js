'use strict';
const input=document.getElementById('islandFiles');
const statusLine=document.getElementById('islandStatus');
const canvas=document.getElementById('islandCanvas');
const context=canvas.getContext('2d');
let map, tiles=[], scale=1, x=0, y=0, drag;
let walker, walkProjection, walkTimer;
let walkCollision, marks=[], pendingMark;
const calibration=document.getElementById('islandCalibration');

function draw(){
 context.clearRect(0,0,canvas.width,canvas.height);
 for(const tile of tiles){
  const left=x+tile.x*scale,top=y+tile.y*scale;
  const w=tile.width*scale,h=tile.height*scale;
  if(left+w>0&&left<canvas.width&&top+h>0&&top<canvas.height)
   context.drawImage(tile.image,left,top,w,h);
 }
 if(walker){
  const spot=walkProjection.project(walker.position.x,walker.position.y);
  context.fillStyle='#7ad7ff';
  context.beginPath();
  context.arc(x+spot.x*scale,y+spot.y*scale,4,0,2*Math.PI);
  context.fill();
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
  const candidate=JSON.parse(await manifest.text());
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
  walker=null;walkCollision=null;marks=[];pendingMark=null;calibration.hidden=true;tiles=next;map=candidate;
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
 field.disabled=true;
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
  const anchor=anchorText?JSON.parse(anchorText):null;
  if(anchor&&(anchor.mapId!==0||anchor.width!==map.width||anchor.height!==map.height))
   throw Error('對位資料與圖片輸出不符');
  walkCollision=lineageIslandMap.collision(dirText,blocks);
  clearInterval(walkTimer);
  walker=null;marks=[];pendingMark=null;calibration.hidden=false;
  draw();
  if(anchor)startWalk(anchor);
  else statusLine.textContent='64 區塊通行表已載入，請選兩個已知對位點。';
 }catch(error){statusLine.textContent=error.message;}
 finally{field.disabled=false;}
};
function startWalk(anchor){
 const project=lineageIslandMap.projection(anchor);
 const next=new TalkingIslandMovementController({...walkCollision,scene:map,project:project.project,maxNodes:100000});
 next.spawn(anchor.worldX,anchor.worldY);
 clearInterval(walkTimer);
 walker=next;walkProjection=project;
 scale=Math.min(2,Math.max(fit(),1));
 function follow(){
  const p=project.project(walker.position.x,walker.position.y);
  x=canvas.width/2-p.x*scale;y=canvas.height/2-p.y*scale;
  draw();
 }
 follow();
 walkTimer=setInterval(()=>{if(walker.step())follow();},150);
 statusLine.textContent='通行測試｜點地面尋路。藍點代表測試角色。';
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
 if(!walker)return;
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
