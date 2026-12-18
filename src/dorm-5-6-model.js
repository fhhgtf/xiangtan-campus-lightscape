import * as THREE from 'three';
import { createVectorBuildings, VECTOR_SCALE, vectorToWorld } from './vector-buildings.js';

const angle=-12*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
const origin=[532,656],seam=9.2;
export const HALL_REFERENCE={source:'用户提供的宿舍连接处全景截图',wingFloors:6,hallHeight:4.2,hallToWingHeight:4.2/21.6,entranceSetback:3.8,hallToWingLength:1/5,hallWidthScale:1.5,
 status:'单层大厅、平屋顶、玻璃雨棚和阶梯可由照片确认；高度及分界按照片与SVG参照估算，不是实测米数。'};
export function planCoordinates([x,y]){x-=origin[0];y-=origin[1];return [c*x+s*y,-s*x+c*y];}
export function sourceCoordinates([u,v]){return [origin[0]+c*u-s*v,origin[1]+s*u+c*v];}
function clip(points,axis,value,less){const out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],da=a[axis]-value,db=b[axis]-value,insideA=less?da<=0:da>=0,insideB=less?db<=0:db>=0;if(insideA)out.push(a);if(insideA!==insideB){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;}
function rectangle(u0,u1,v0,v1){return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(sourceCoordinates);}
export function splitDormitory(points,widthScale=HALL_REFERENCE.hallWidthScale){
 const uv=points.map(planCoordinates),upper=clip(uv,1,-seam,true),lower=clip(uv,1,seam,false),hall=clip(clip(uv,1,-seam,false),1,seam,true);
 if(!upper.length||!lower.length||!hall.length)throw new Error('轮廓必须保留两侧宿舍与连接段');
 // Fit both wings together: shared front/back, shared thickness, mirrored
 // about v=0. Pixel steps are drawing noise, not real architectural corners.
 const minU=(Math.min(...upper.map(p=>p[0]))+Math.min(...lower.map(p=>p[0])))/2;
 const maxU=(Math.max(...upper.map(p=>p[0]))+Math.max(...lower.map(p=>p[0])))/2;
 const outerV=(-Math.min(...upper.map(p=>p[1]))+Math.max(...lower.map(p=>p[1])))/2;
 const hallFront=Math.min(...hall.map(p=>p[0]));
 const hallBack=Math.max(...hall.filter(([,v])=>Math.abs(v)<seam*.87).map(p=>p[0]));
 // Widen only the gap: translate intact wings away from the centreline.
 const halfSpan=seam*widthScale,outward=halfSpan-seam;
 return {upper:rectangle(minU,maxU,-outerV-outward,-halfSpan),lower:rectangle(minU,maxU,halfSpan,outerV+outward),hall:rectangle(hallFront,hallBack,-halfSpan,halfSpan)};
}
export function straightenAnnex(points){const uv=points.map(planCoordinates);return rectangle(Math.min(...uv.map(p=>p[0])),Math.max(...uv.map(p=>p[0])),Math.min(...uv.map(p=>p[1])),Math.max(...uv.map(p=>p[1])));}

export function createDorm56Model({root,main,annex,state,mats,box,instanced,sign}){
 const originalParts=splitDormitory(main.points),wingV=originalParts.upper.map(planCoordinates).map(p=>p[1]);
 const wingWidth=(Math.max(...wingV)-Math.min(...wingV))*VECTOR_SCALE;
 // The isolated study can match the left wing; campus templates keep their approved gap.
 const widthScale=state.hallWidthReference==='wing'?wingWidth/(2*seam*VECTOR_SCALE):HALL_REFERENCE.hallWidthScale;
 const parts=state.hallWidthReference==='wing'?splitDormitory(main.points,widthScale):originalParts;
 if(Object.values(parts).some(p=>p.length<3))throw new Error('轮廓必须保留上下两栋楼和中间大厅');
 // The photo correction places the entire lobby front behind both end walls.
 // Stairs remain inside that recess and span the gap, touching both wings.
 const originalHallUV=parts.hall.map(planCoordinates),originalFrontU=Math.min(...originalHallUV.map(p=>p[0]));
 const setback=HALL_REFERENCE.entranceSetback,frontU=originalFrontU+setback/VECTOR_SCALE;
 // Exclude narrow slivers cut from the full-height wings at the two seam
 // edges: only the actual low connector extends into the courtyard.
 const connectorBackU=Math.max(...originalHallUV.map(([u])=>u));
 const recessedHallUV=clip(clip(originalHallUV,0,frontU,false),0,connectorBackU,true);
 if(recessedHallUV.length<3)throw new Error('大厅进深不足，无法设置退后的入口');
 // User's dimensional rule: hallway depth = one fifth of the dormitory
 // wings' longitudinal length, not a multiplier of the old shallow lobby.
 const wingLengths=['upper','lower'].map(key=>{
  const u=parts[key].map(planCoordinates).map(p=>p[0]);
  return (Math.max(...u)-Math.min(...u))*VECTOR_SCALE;
 });
 const wingLength=(wingLengths[0]+wingLengths[1])/2;
 const baseHallDepth=(Math.max(...recessedHallUV.map(p=>p[0]))-frontU)*VECTOR_SCALE;
 const targetHallDepth=wingLength*HALL_REFERENCE.hallToWingLength;
 const hallDepthScale=targetHallDepth/baseHallDepth;
 // Anchor the recessed entrance line. Only the rear/courtyard-facing edge
 // moves, preserving the stairs, lobby width and both full-height wings.
 const extendedHallUV=recessedHallUV.map(([u,v])=>[frontU+(u-frontU)*hallDepthScale,v]);
 const visibleHall=extendedHallUV.map(sourceCoordinates);
 const group=new THREE.Group();group.name='dorm-5-6-photo-refined';root.add(group);
 const records=[],dorms=[],hue=new THREE.MeshLambertMaterial({color:0x6d829c}),glass=new THREE.MeshLambertMaterial({color:0x648897,transparent:true,opacity:.64,side:THREE.DoubleSide});
 const cube=new THREE.BoxGeometry(1,1,1);
 const wings=['upper','lower'].map((part,i)=>({...main,id:'dorm-5-6-wing-'+(i+1),key:'V50-'+part,name:i?'宿舍楼翼B':'宿舍楼翼A',points:parts[part],entrance:null}));
 createVectorBuildings({root:group,mats,box,instanced,sign,buildings:[...wings,...(state.hotwater?[{...annex,points:straightenAnnex(annex.points)}]:[])],buildingGroups:records,dorms,
  landmark(id,name,en,category,description,pos,focus,obj){group.add(obj);obj.traverse(o=>o.userData.landmarkId=id);return {id,name};}});
 const hallRoot=new THREE.Group();hallRoot.name='low-connecting-hall';hallRoot.position.set(...[main.x,0,main.z]);group.add(hallRoot);
 const local=p=>{const [x,z]=vectorToWorld(p);return [x-main.x,z-main.z];};
 const hallLocal=visibleHall.map(local),shape=new THREE.Shape(hallLocal.map(([x,z])=>new THREE.Vector2(x,-z)));
 function hallSolid(y,height,mat,name){const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geo,mat);mesh.position.y=y;mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;hallRoot.add(mesh);return mesh;}
 hallSolid(.06,.22,mats.curb,'hall-original-footprint');
 hallSolid(.3,state.hallHeight-.3,mats.wall,'single-storey-hall-body');
 hallSolid(state.hallHeight,.22,mats.trim,'hall-flat-roof');
 const hallTop=state.hallHeight+.22,parapets=[];
 for(let i=0;i<hallLocal.length;i++){const a=hallLocal[i],b=hallLocal[(i+1)%hallLocal.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.5)continue;parapets.push({x:(a[0]+b[0])/2,y:hallTop+.17,z:(a[1]+b[1])/2,w:len,h:.34,d:.14,ry:Math.atan2(-(b[1]-a[1]),b[0]-a[0])});}
 instanced(hallRoot,cube,hue,parapets,false).name='hall-low-roof-parapet';
 // Use the wing's exact plan axes for the stairs. Entrance angle controls
 // can still turn the glazed doorway without rotating steps into the wings.
 const entranceUV=[frontU,0],entrancePixel=sourceCoordinates(entranceUV),[doorX,doorZ]=local(entrancePixel);
 const stairFrame=new THREE.Group();stairFrame.name='hall-recessed-stair-frame';stairFrame.position.set(doorX,0,doorZ);stairFrame.rotation.y=Math.atan2(-c,-s);hallRoot.add(stairFrame);
 const entry=new THREE.Group();entry.name='hall-main-entrance';entry.rotation.y=THREE.MathUtils.degToRad(state.entry)-stairFrame.rotation.y;stairFrame.add(entry);
 const halfSpan=seam*widthScale,hallSpan=2*halfSpan*VECTOR_SCALE,doorWidth=Math.min(6.4,2*seam*VECTOR_SCALE*.7)*widthScale,doorHeight=Math.min(2.75,state.hallHeight-.9),base=.65;
 box(entry,0,base+doorHeight/2,.2,doorWidth,doorHeight,.1,mats.glass,false).name='hall-glazed-entrance';
 for(let i=0;i<=4;i++)box(entry,-doorWidth/2+i*doorWidth/4,base+doorHeight/2,.28,.065,doorHeight+.12,.09,mats.dark,false);
 for(const sy of [-1,1])box(entry,0,base+doorHeight/2+sy*doorHeight/2,.28,doorWidth,.075,.09,mats.dark,false);
 const canopyHeight=Math.min(state.hallHeight-.25,base+doorHeight+.25),canopyDepth=1.65;
 box(entry,0,canopyHeight,canopyDepth/2+.3,doorWidth+1.5*widthScale,.1,canopyDepth,glass,false).name='hall-glass-canopy';
 const canopyParts=[{x:0,y:canopyHeight-.08,z:canopyDepth+.3,w:doorWidth+1.6*widthScale,h:.1,d:.09}];
 const canopyBays=6;for(let i=0;i<=canopyBays;i++){const x=(-.5+i/canopyBays)*(doorWidth+1.3*widthScale);canopyParts.push({x,y:canopyHeight-.09,z:canopyDepth/2+.3,w:.065,h:.11,d:canopyDepth+.12});}
 instanced(entry,cube,mats.dark,canopyParts,false).name='hall-canopy-steel-frame';
 const landingDepth=.85,stairRun=2.25,stairCount=6;
 box(stairFrame,0,.325,landingDepth/2,hallSpan,.65,landingDepth,mats.curb,false).name='hall-entrance-landing';
 const steps=[];for(let i=0;i<stairCount;i++){const h=.65*(stairCount-i)/(stairCount+1),d=stairRun/stairCount;steps.push({x:0,y:h/2,z:landingDepth+(i+.5)*d,w:hallSpan,h,d});}
 instanced(stairFrame,cube,mats.concrete,steps,false).name='hall-broad-entrance-steps';
 const rails=[];for(const side of [-1,1]){const x=side*(hallSpan/2-.08);for(let i=0;i<=3;i++){const z=.3+i*.85,ground=Math.max(0,.65*(1-(z-landingDepth)/stairRun));rails.push({x,y:ground+.48,z,w:.05,h:.96,d:.05});if(i<3)rails.push({x,y:ground+.9,z:z+.425,w:.055,h:.055,d:.9,rx:Math.atan(.65/stairRun)});}}
 instanced(stairFrame,cube,mats.dark,rails,false).name='hall-entrance-handrails';
 stairFrame.userData.recess={setback,frontU,originalFrontU,outerStepU:frontU-(landingDepth+stairRun)/VECTOR_SCALE,stairWidth:hallSpan,sideFaces:[-halfSpan,halfSpan],alignment:'parallel to wing end walls; spans both inner sides'};
 sign(entry,'学生公寓',0,Math.min(state.hallHeight-.25,3.9),.29,4.6,.55);
 // Photo: blue-grey end-frame and horizontal spandrel bands over pale wall
 // panels; the lobby is NOT repeated on every storey of the connector.
 for(const record of records.filter(b=>b.id.startsWith('dorm-5-6-wing'))){
  const strips=[];const poly=record.points.map(p=>{const [x,z]=vectorToWorld(p);return [x-record.x,z-record.z];});
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<3)continue;
   for(let floor=0;floor<=state.floors;floor++)strips.push({x:(a[0]+b[0])/2,y:.32+floor*state.story,z:(a[1]+b[1])/2,w:length,h:.32,d:.16,ry:Math.atan2(-(b[1]-a[1]),b[0]-a[0])});
  }
  instanced(record.group,cube,hue,strips,false).name=record.id+'-blue-grey-floor-bands';
 }
 hallRoot.traverse(o=>o.userData.landmarkId='hall');group.updateMatrixWorld(true);
 group.userData.photoRefinement={wingHeight:main.height,hallBodyHeight:state.hallHeight,hallRoofHeight:hallTop+.34,parts,recessedHall:visibleHall,wingLengths,wingLength,hallToWingLength:HALL_REFERENCE.hallToWingLength,hallWidthScale:widthScale,hallWidth:hallSpan,wingWidth,hallWidthReference:state.hallWidthReference??'original-gap',wingOutwardShift:(halfSpan-seam)*VECTOR_SCALE,hallDepthScale,baseHallDepth,hallDepth:(Math.max(...extendedHallUV.map(p=>p[0]))-frontU)*VECTOR_SCALE,entrancePixel,entranceRecess:stairFrame.userData.recess,source:HALL_REFERENCE};
 return {group,wings:records.filter(b=>b.id.startsWith('dorm-5-6-wing')),hall:hallRoot,parts};
}
