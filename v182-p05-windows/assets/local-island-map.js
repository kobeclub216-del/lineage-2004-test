(function(root){
 'use strict';
 const key=(x,y)=>x+','+y;
 const directions=new Map([
  ['0,1',1],['0,-1',2],['-1,0',4],['1,0',8],
  ['-1,1',16],['-1,-1',32],['1,-1',64],['1,1',128],
 ]);
 // L1MapViewer 364fcff, L1MapSeg and export-passability --dir.
 function blockStart(hex){
  if(!/^[0-9a-f]{4}$/i.test(hex))throw Error('Invalid map block coordinate');
  return (parseInt(hex,16)-0x7fff)*64+0x7fff-63;
 }
 // Classic MapExporter uses +24,+24 across the two world axes and -12,+12 vertically.
 // The exported PNG must provide an independently known anchor and uniform scale.
 function projection(anchor){
  const {worldX,worldY,pixelX,pixelY,scale}=anchor;
  if(![worldX,worldY,pixelX,pixelY,scale].every(Number.isFinite)||scale<=0)
   throw Error('Invalid calibrated map anchor');
  return {
   project(x,y){return {x:pixelX+(x-worldX+y-worldY)*24*scale,y:pixelY+(y-worldY-x+worldX)*12*scale};},
   pick(x,y){
    const a=(x-pixelX)/(24*scale),b=(y-pixelY)/(12*scale);
    return {x:Math.round(worldX+(a-b)/2),y:Math.round(worldY+(a+b)/2)};
   },
  };
 }
 function calibrate(first,second,tolerance=1){
  const points=[first,second];
  if(points.some(p=>![p.worldX,p.worldY].every(Number.isSafeInteger)||
    ![p.pixelX,p.pixelY].every(Number.isFinite)))throw Error('對位點格式錯誤');
  const dx=second.worldX-first.worldX,dy=second.worldY-first.worldY;
  const a=24*(dx+dy),b=12*(dy-dx);
  const u=second.pixelX-first.pixelX,v=second.pixelY-first.pixelY;
  if(a*a+b*b<96*96)throw Error('對位點距離太近');
  const scale=(a*u+b*v)/(a*a+b*b);
  if(scale<=0||Math.hypot(u-a*scale,v-b*scale)>tolerance)
   throw Error('兩點與 Classic 投影不符，請重新確認座標');
  return {...first,scale};
 }
 function alignment(map,anchor){
  if(anchor.mapId!==0||anchor.width!==map.width||anchor.height!==map.height||
     ![anchor.worldX,anchor.worldY].every(Number.isSafeInteger)||
     anchor.pixelX<0||anchor.pixelX>=map.width||anchor.pixelY<0||anchor.pixelY>=map.height)
   throw Error('對位資料與圖片輸出不符');
  projection(anchor);
  return anchor;
 }
 function presetAlignment(map,anchor,digest){
  if(!digest||anchor.manifestSha256!==digest)return null;
  return alignment(map,anchor);
 }
 function alignmentKey(map){
  const blocks=Object.entries(map.coverage?.selected??{}).sort();
  const tiles=map.tiles.map(({path,x,y,width,height})=>[path,x,y,width,height]);
  return 'lineage.island.alignment.v1:'+JSON.stringify([map.mapId,map.width,map.height,blocks,tiles]);
 }
 function spriteDirection(dx,dy){
  return ({'0,-1':'NW','1,-1':'N','1,0':'NE','1,1':'E',
   '0,1':'SE','-1,1':'S','-1,0':'SW','-1,-1':'W'})[key(dx,dy)];
 }
 function actionFrame(config,elapsed){
  const ends=config.frameEnds;
  if(elapsed>=(ends?.at(-1)??config.columns*config.frameDuration))return null;
  return ends?ends.findIndex(end=>elapsed<end):Math.floor(elapsed/config.frameDuration);
 }
 function collision(text,blocks){
  const coordinates=Object.keys(blocks).map(id=>{
   if(!/^[0-9a-f]{8}$/i.test(id))throw Error('Invalid block ID');
   return [blockStart(id.slice(0,4)),blockStart(id.slice(4))];
  });
  if(!coordinates.length)throw Error('Missing map blocks');
  const minX=Math.min(...coordinates.map(p=>p[0])),minY=Math.min(...coordinates.map(p=>p[1]));
  const maxX=Math.max(...coordinates.map(p=>p[0]))+64,maxY=Math.max(...coordinates.map(p=>p[1]))+64;
  const coverage=new Set(coordinates.map(([x,y])=>key(x,y)));
  const rows=text.trim().split(/\r?\n/).map(row=>row.split(',').map(value=>{
   if(!/^\d+$/.test(value.trim()))throw Error('Invalid directional cell');
   const n=Number(value);
   if(!Number.isSafeInteger(n))throw Error('Invalid directional cell');
   return n&255;
  }));
  if(rows.length!==maxY-minY||rows.some(row=>row.length!==maxX-minX))
   throw Error('Directional table does not match selected blocks');
  function at(x,y){
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<minX||x>=maxX||y<minY||y>=maxY)return 0;
   const bx=minX+Math.floor((x-minX)/64)*64,by=minY+Math.floor((y-minY)/64)*64;
   return coverage.has(key(bx,by))?rows[y-minY][x-minX]:0;
  }
  return {bounds:{minX,minY,maxX,maxY},canWalk(x,y){return at(x,y)!==0;},
   canStep(x,y,nx,ny){
    const bit=directions.get(key(nx-x,ny-y));
    return Boolean(bit&&at(nx,ny)&&(at(x,y)&bit));
   }};
 }
 function slices(manifest){
  if(manifest.schemaVersion!==1||manifest.mapId!==0||
     ![manifest.width,manifest.height].every(n=>Number.isSafeInteger(n)&&n>0)||
     !Array.isArray(manifest.tiles)||!manifest.tiles.length)throw Error('Invalid Map 0 manifest');
  const paths=new Set();
  return manifest.tiles.map(tile=>{
   const {path,x,y,width,height}=tile;
   if(!/^tiles\/\d+_\d+\.png$/.test(path)||paths.has(path)||
      ![x,y,width,height].every(Number.isSafeInteger)||x<0||y<0||width<1||height<1||
      x+width>manifest.width||y+height>manifest.height)throw Error('Invalid map slice: '+path);
   paths.add(path);
   return tile;
  });
 }
 root.lineageIslandMap={blockStart,collision,slices,projection,calibrate,alignment,presetAlignment,alignmentKey,spriteDirection,actionFrame};
})(globalThis);
