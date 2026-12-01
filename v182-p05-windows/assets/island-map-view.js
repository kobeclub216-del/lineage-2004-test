'use strict';
const input=document.getElementById('islandFiles');
const statusLine=document.getElementById('islandStatus');
const canvas=document.getElementById('islandCanvas');
const context=canvas.getContext('2d');
let map, tiles=[], scale=1, x=0, y=0, drag;

function draw(){
 context.clearRect(0,0,canvas.width,canvas.height);
 for(const tile of tiles){
  const left=x+tile.x*scale,top=y+tile.y*scale;
  const w=tile.width*scale,h=tile.height*scale;
  if(left+w>0&&left<canvas.width&&top+h>0&&top<canvas.height)
   context.drawImage(tile.image,left,top,w,h);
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
  tiles=next;map=candidate;
  center(fit());
  const blocks=Object.keys(map.coverage?.selected??{}).length;
  statusLine.textContent='已載入 '+tiles.length+' 張切片，來源清單有 '+blocks+' 個區塊。此圖層使用圖片座標。';
 }catch(error){
  for(const tile of next)tile.image.close();
  statusLine.textContent=error.message;
 }finally{input.disabled=false;}
};
document.getElementById('islandFit').onclick=()=>{if(map)center(fit());};
document.getElementById('islandZoom').onclick=()=>center(1);
function point(event){
 const rect=canvas.getBoundingClientRect();
 return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height];
}
canvas.onpointerdown=event=>{
 if(!map||drag)return;
 drag={id:event.pointerId,point:point(event)};
 canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove=event=>{
 if(drag?.id!==event.pointerId)return;
 const next=point(event);
 x+=next[0]-drag.point[0];y+=next[1]-drag.point[1];drag.point=next;draw();
};
canvas.onlostpointercapture=event=>{if(drag?.id===event.pointerId)drag=null;};
canvas.addEventListener('wheel',event=>{
 if(!map)return;
 event.preventDefault();
 const [px,py]=point(event);
 const next=Math.max(fit(),Math.min(2,scale*(event.deltaY<0?1.2:1/1.2)));
 x=px-(px-x)*next/scale;y=py-(py-y)*next/scale;scale=next;draw();
},{passive:false});
