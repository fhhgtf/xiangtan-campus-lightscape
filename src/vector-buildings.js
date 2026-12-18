import * as THREE from 'three';
import { VECTOR_BUILDINGS, vectorToWorld, VECTOR_SCALE } from './building-data.js';
export { VECTOR_BUILDINGS, vectorToWorld, VECTOR_SCALE, LIBRARY_SCALE_REFERENCE } from './building-data.js';
import { restoreLibraryAppearance } from './library-appearance.js';
import { createTrainingCourtyardHalf } from './training-courtyard.js';
import { createJishiyuPhotoModel, createTrackGrandstand } from './photo-landmarks.js';
import { straightenArchitecturalFootprint } from './straight-building-footprints.js';
import { createTeachingBuilding, teachingTemplate } from './teaching-3-model.js';
import { createPanoBuilding } from './pano-buildings.js';

function nearestEdge(point,rings) {
 let best=null;
 for(const ring of rings)for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
  if(l<1)continue;
  const t=THREE.MathUtils.clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dy)/l,.12,.88),p=[a[0]+dx*t,a[1]+dy*t];
  const d=Math.hypot(p[0]-point[0],p[1]-point[1]);if(!best||d<best.distance)best={point:p,distance:d,tangent:[dx/Math.sqrt(l),dy/Math.sqrt(l)]};
 }return best;
}

// Custom photo models and approved dormitory templates keep their existing mesh data.
const straightenedBuildings=new Map(VECTOR_BUILDINGS.filter(b=>!b.id.startsWith('dorm')&&!b.courtyardPlan&&!['library','training','east-long-building'].includes(b.id)).map(b=>[b,straightenArchitecturalFootprint(b)]));

function localPoint(spec,p){
 const [x,z]=vectorToWorld(p);return [x-spec.x,z-spec.z];
}
const thirdParcel=straightenedBuildings.get(VECTOR_BUILDINGS.find(b=>b.id==='teaching3'));
const toThirdLocal=p=>localPoint(thirdParcel,p);
const teachingPlan=teachingTemplate(thirdParcel.points.map(toThirdLocal),
 thirdParcel.holes.map(ring=>ring.map(toThirdLocal)),thirdParcel.entrance[1]);
const fifthParcel=straightenedBuildings.get(VECTOR_BUILDINGS.find(b=>b.id==='teaching5'));
const fifthLocal=p=>localPoint(fifthParcel,p);
// The entrance faces the nearest dormitory side; use its mapped residence hall
// anchor rather than the old perimeter-edge assumption for V05.
const fifthHall=vectorToWorld(fifthParcel.entrance[0]);
const residenceHalls=VECTOR_BUILDINGS.filter(b=>b.id.startsWith('dorm')&&b.entrance);
const nearestResidence=residenceHalls.map(b=>({b,p:vectorToWorld(b.entrance[0])}))
 .sort((a,b)=>Math.hypot(a.p[0]-fifthHall[0],a.p[1]-fifthHall[1])-Math.hypot(b.p[0]-fifthHall[0],b.p[1]-fifthHall[1]))[0];
const fifthDormFacing=[nearestResidence.p[0]-fifthHall[0],nearestResidence.p[1]-fifthHall[1]];
const fifthPlan=teachingTemplate(fifthParcel.points.map(fifthLocal),
 fifthParcel.holes.map(ring=>ring.map(fifthLocal)),fifthDormFacing,{outwardNormal:true});

export function createVectorBuildings({root,mats,box,instanced,sign,landmark,buildingGroups,dorms,buildings=VECTOR_BUILDINGS,photoLibrary=false}) {
 const controls={},cube=new THREE.BoxGeometry(1,1,1);
 for(const original of buildings){
  const spec=straightenedBuildings.get(original)??original;
  const group=new THREE.Group();group.name=spec.id;group.position.set(spec.x,0,spec.z);
  group.userData={category:spec.hotWater?'hot-water':spec.id.startsWith('dorm')?'dormitory':'building',
   source:'SVG',vectorKey:spec.key,sourceContours:[spec.points,...spec.holes],shapeRefinement:spec.shapeRefinement,lineRefinement:spec.lineRefinement,unverified:!spec.verifiedIdentity,
   positionStatus:spec.verifiedIdentity?'visible':'inferred-identity',footprintArea:spec.footprintArea};
  const local=p=>localPoint(spec,p);
  const outer=spec.points.map(local),holes=spec.holes.map(r=>r.map(local));
  if(spec.id==='teaching'||spec.id==='teaching3'||spec.id==='teaching5'){
   const second=spec.id==='teaching',fifth=spec.id==='teaching5';
   const short=second?'二教':fifth?'五教':'三教';
   const template=fifth?fifthPlan:teachingPlan;
   const model=createTeachingBuilding({group,spec,outer,template,cube,instanced,sign});
   const note=fifth
    ?'五教依据 V05 地块与无人机实拍重建。五层教室围合露天天井；四周设开敞走廊。正门底部两层架空，背面砖红格栅两侧设首层通道。构件尺寸按照片比例估算。'
    :short+'前后各有一座内凹门厅，四根通高方柱立在台阶上方，两侧是砖红色百叶墙。五层教学空间围绕露天内院布置。入口进深和楼高按照片比例估算。';
   const item=landmark(spec.id,spec.name,'TEACHING BUILDING '+(second?2:fifth?5:3),'校园建筑',note,
    [spec.x,model.height+2,spec.z],model.focus,group,{});
   item.shortLabel=short;item.vectorKey=spec.key;item.navigationName=spec.name;
   buildingGroups.push({...spec,group,height:model.height,photoRefined:true});controls[spec.id]=model;continue;
  }
  if(spec.id==='canteen'){
   // V33 is a rotated parcel. Keep the fitted parcel's principal axis rather
   // than turning its large world-axis bounding box into the building itself.
   // This long edge follows the photographed frontage; +Z is the front normal.
   const yaw=.575,cos=Math.cos(yaw),sin=Math.sin(yaw);
   const projected=outer.map(([x,z])=>[x*cos-z*sin,x*sin+z*cos]);
   const minX=Math.min(...projected.map(p=>p[0])),maxX=Math.max(...projected.map(p=>p[0]));
   const minZ=Math.min(...projected.map(p=>p[1])),maxZ=Math.max(...projected.map(p=>p[1]));
   const width=maxX-minX,depth=maxZ-minZ,offsetX=(minX+maxX)/2,offsetZ=(minZ+maxZ)/2;
   const worldOffsetX=offsetX*cos+offsetZ*sin,worldOffsetZ=-offsetX*sin+offsetZ*cos;
   // Snap V33's two rear returns and chamfer to the fitted building axes.
   const inset=projected.map(([x,z])=>[x-offsetX,z-offsetZ]).filter(([x,z])=>x<0 && x>-width*.48 && z<0).sort((a,b)=>a[1]-b[1]);
   const rearStep=inset.length===3 ? {backX:inset[0][0],elbow:inset[1][1],stepX:(inset[1][0]+inset[2][0])/2,stepZ:inset[2][1]} : undefined;
   const dining=createPanoBuilding({spec:{...spec,width,depth,rearStep,height:spec.floors*3.6,floors:3},mats,box,instanced,sign});
   if(dining){
    dining.position.set(spec.x+worldOffsetX,0,spec.z+worldOffsetZ);dining.rotation.y=yaw;dining.name='canteen-photo-facade-model';dining.userData.category='building';
    dining.userData.orientation='map-relative south-east frontage; cardinal bearing is inferred from the parcel and campus map';
    dining.userData.parcelFit={yaw,width,depth,source:'V33 rotated SVG parcel; dimensions are drawing units, not survey metres'};
    dining.userData.source='SVG footprint + reference-photo elevation';dining.userData.vectorKey=spec.key;dining.userData.sourceContours=[spec.points,...spec.holes];
    dining.userData.positionStatus='visible';dining.userData.unverified=false;
    const frontX=Math.sin(yaw),frontZ=Math.cos(yaw);
    const item=landmark(spec.id,'二食堂','TMALL CAMPUS','校园建筑','参照2026年校方正面照片重建主入口、红色门斗框和通高凹入楼梯；体量依V33旋转地块拟合。主立面约朝南偏东，方向为底图推定，侧后立面及屋顶细节仍待核。',[dining.position.x,spec.height+2,dining.position.z],{position:[dining.position.x+frontX*depth*1.45,spec.height+10,dining.position.z+frontZ*depth*1.45],target:[dining.position.x,spec.height*.38,dining.position.z]},dining,{});
    item.shortLabel='二食堂';item.vectorKey=spec.key;item.navigationName='二食堂';
    buildingGroups.push({...spec,name:'二食堂',group:dining,height:spec.floors*3.6,floors:3,photoRefined:true});
    controls.canteen={group:dining};continue;
   }
  }
  if(spec.id==='training'||spec.id==='east-long-building'){
   group.userData.unverified=false;group.userData.positionStatus='visible';group.userData.photoRefined=true;
   const training=spec.id==='training',model=(training?createJishiyuPhotoModel:createTrackGrandstand)({group,spec,vectorToWorld,scale:VECTOR_SCALE,mats,box,instanced,sign});
   const name=training?'吉时雨培训中心':'东侧田径场看台',description=training?'吉时雨共四层，正面为双层高架空柱廊，上方两排窗配暖白色竖向格栅，右侧为带斜框的玻璃厅。中央内院敞开，前庭保留中轴步道、草坪和八级宽台阶。尺寸按照片与原地块估算。':'按跑道照片将原长条体改为低矮阶梯看台，含上下各7排阶梯座台、中间横向通行带、三处分区楼梯及扶手、两个下部进出洞口、后排支柱和三角桁架薄顶棚；不再表示为六层楼。尺寸按照片比例与地块估算。';
   group.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(group),centre=bounds.getCenter(new THREE.Vector3()),front=model.frame.localToWorld(new THREE.Vector3(0,0,1)).sub(model.frame.getWorldPosition(new THREE.Vector3())).normalize();
   const item=landmark(spec.id,name,training?'JISHIYU TRAINING CENTER':'COVERED GRANDSTAND',training?'校园建筑':'体育设施',description,[centre.x,model.height+2,centre.z],{position:[centre.x+front.x*(training?62:105),training?20:20,centre.z+front.z*(training?62:105)],target:[centre.x,training?7:2,centre.z]},group,{});
   item.shortLabel=training?'吉时雨培训中心':'田径场看台';item.vectorKey=spec.key;item.navigationName=name;
   buildingGroups.push({...spec,name,group,height:model.height,floors:training?model.floors.length:0,photoRefined:true});controls[spec.id]=model;continue;
  }
  if(spec.courtyardPlan){
   const model=createTrainingCourtyardHalf({group,spec,vectorToWorld,scale:VECTOR_SCALE,mats,box,instanced,sign});
   const courtyardCentre=model.frame.getWorldPosition(new THREE.Vector3());
   const item=landmark(spec.id,spec.name,'TRAINING COURTYARD','实训楼','实训楼共四层，东西两翼围合一座露天内院，首层四向贯通。校园导航面对实训楼主立面，两侧窗列与立面构件保持对称。',[spec.x,spec.height+2,spec.z],{position:[courtyardCentre.x,68,courtyardCentre.z+108],target:[courtyardCentre.x,7,courtyardCentre.z]},group,{});
   item.shortLabel=spec.name;item.vectorKey=spec.key;item.navigationName=spec.name;
   buildingGroups.push({...spec,group});controls[spec.id]=model;continue;
  }
  if(spec.id==='library'){
   restoreLibraryAppearance({group,outline:outer,height:spec.height,mats,box,instanced,sign,photoLibrary});
   const [dx,dz]=group.userData.entrance.direction;
   const item=landmark(spec.id,spec.name,'CAMPUS LIBRARY','校园建筑',
    photoLibrary?'正面与临湖侧面按照片重建，七开间窗列，上方横窗，下方三排竖窗。沿前庭可到达下层入口，两侧台阶通向架空柱廊。临湖一侧设环路和绿坡。尺寸按照片比例估算。':'按你提供的图书馆截图恢复大挑檐、顶部横窗、四排成组竖窗、侧面玻璃窗带、竖向馆名、首层柱廊、内凹入口和左右台阶；保持本轮前的位置、朝向及宽深高度。',
    [spec.x,spec.height+2,spec.z],{position:photoLibrary?[spec.x+dx*71,25,spec.z+dz*71]:[spec.x,spec.height+30,spec.z+60],target:[spec.x,spec.height*.35,spec.z]},group,{});
   item.shortLabel='图书馆';item.vectorKey=spec.key;item.navigationName=spec.name;
   buildingGroups.push({...spec,group});controls.library={group};continue;
  }
  const shape=new THREE.Shape(outer.map(([x,z])=>new THREE.Vector2(x,-z)));
  for(const hole of holes)shape.holes.push(new THREE.Path(hole.map(([x,z])=>new THREE.Vector2(x,-z))));
  function solid(parent,y,height,material,name){
   const geometry=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1});geometry.rotateX(-Math.PI/2);
   const mesh=new THREE.Mesh(geometry,material);mesh.position.y=y;mesh.name=spec.id+'-'+name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  solid(group,.06,.22,mats.curb,'exact-footprint-base');
  const floorGroups=[],story=spec.height/spec.floors;
  const ringEdges=[outer,...holes].map(r=>{
   const simplified=THREE.ShapeUtils.isClockWise(r.map(([x,z])=>new THREE.Vector2(x,z)));
   return {ring:r,clockwise:simplified};
  });
  for(let level=0;level<spec.floors;level++){
   const floor=new THREE.Group();floor.name=spec.id+'-floor-'+(level+1);floor.position.y=.3+level*story;floor.userData.level=level+1;group.add(floor);floorGroups.push(floor);
   const facade=new THREE.Group(),interior=new THREE.Group();floor.add(facade,interior);interior.visible=false;floor.userData.facade=facade;floor.userData.interior=interior;
   solid(facade,.16,story-.24,mats.wall,'continuous-wall-'+level);solid(floor,0,.15,mats.trim,'floor-slab-'+level);
   const windows=[],frames=[];
   for(const {ring,clockwise}of ringEdges)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<2.5||spec.hotWater)continue;
    const count=Math.max(1,Math.floor(len/2.8)),ry=Math.atan2(-dz,dx);
    const nx=-dz/len,nz=dx/len; // small double-sided panes are attached to every measured facade edge
    for(let n=0;n<count;n++){
     const t=(n+.5)/count,x=a[0]+dx*t,z=a[1]+dz*t,w=Math.min(1.6,len/count*.62);
     windows.push({x,y:story*.56,z,w,h:1.7,d:.09,ry});
     for(const side of [-1,1])frames.push({x:x+dx/len*w*.54*side,y:story*.56,z:z+dz/len*w*.54*side,w:.12,h:1.95,d:.14,ry});
     for(const sy of [-1,1])frames.push({x,y:story*.56+sy*.93,z,w:w+.25,h:.12,d:.14,ry});
    }
   }
   instanced(facade,cube,mats.glass,windows,false).name=spec.id+'-window-panes-'+level;
   instanced(facade,cube,mats.trim,frames,false).name=spec.id+'-window-frames-'+level;
  }
  const roof=new THREE.Group();roof.name=spec.id+'-roof';roof.position.y=.3+spec.height;group.add(roof);
  solid(roof,0,.24,spec.id==='library'?mats.brick:spec.hotWater?mats.dark:mats.roof,'measured-roof');
  const outline=new THREE.LineBasicMaterial({color:0xbcc5bf});
  for(const ring of [outer,...holes])roof.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring.map(([x,z])=>new THREE.Vector3(x,.3,z))),outline));
  if(spec.entrance){
   const near=nearestEdge(spec.entrance[0],[spec.points,...spec.holes]),[x,z]=local(near.point),dir=spec.entrance[1],normal=new THREE.Vector2(...dir).normalize();
   const entry=new THREE.Group();entry.name=spec.id+'-hall-main-entrance';entry.position.set(x,0,z);entry.rotation.y=Math.atan2(normal.x,normal.y);group.add(entry);
   box(entry,0,1.65,.1,Math.min(3.1,story),3,.24,mats.glass,false).name=spec.id+'-lobby-door';
   for(const xx of [-1.5,0,1.5])box(entry,xx,1.65,.24,.12,3.15,.12,mats.trim,false);
   box(entry,0,3.35,.7,3.6,.22,1.6,mats.trim,false);
   sign(entry,'大厅入口',0,3.8,.25,3.7,.55);
   group.userData.entrance={sourcePixel:near.point,hallAnchor:spec.entrance[0],direction:dir};
  }
  const controller={group,floors:floorGroups,roof,currentFloor:0,footprintWidth:Math.max(...outer.map(p=>p[0]))-Math.min(...outer.map(p=>p[0])),
   setFloor(level){this.currentFloor=level;roof.visible=level===0;floorGroups.forEach((floor,i)=>{floor.visible=level===0||i===level-1;floor.userData.facade.visible=level===0;floor.userData.interior.visible=level!==0;});}};
  controls[spec.id]=controller;
  const short=spec.hotWater?'热水房':spec.name;
  const item=landmark(spec.id,spec.name,'SVG BUILDING',spec.hotWater?'生活设施':spec.id.startsWith('dorm')?'学生宿舍':'校园建筑',
   (spec.lineRefinement?'原SVG中的碎折线已按楼体主轴拟合成平直墙面，屋顶、楼板和窗带共用同一轮廓；保留原有主要转角与内院开口。':spec.shapeRefinement?'按右侧东楼尺寸统一东西两栋羽毛球馆，左右镜像对称，屋顶、墙体和窗边轮廓已拉直。':'楼体直接取自你提供的SVG闭合轮廓，所有建筑使用同一图书馆参照比例。')+(spec.entrance?'连接处为大厅，主入口位于大厅外缘。':'未从线稿明确识别入口的位置，未额外添加大门。')+(spec.hotWater?'独立小方块按你的说明作为热水设施。':'')+(spec.id==='training'?'吉时雨共四层；高度采用示意层高，SVG只提供平面轮廓。':'高度和层数沿用示意值，SVG只提供平面轮廓。'),
   [spec.x,spec.height+2,spec.z],{position:[spec.x,spec.height+30,spec.z+60],target:[spec.x,spec.height*.35,spec.z]},group,{});
  item.shortLabel=short;item.vectorKey=spec.key;item.navigationName=spec.name;item.hotWater=spec.hotWater;
  buildingGroups.push({...spec,group});if(spec.id.startsWith('dorm'))dorms.push({...spec,group});
 }
 return {teaching:controls.teaching,teaching3:controls.teaching3,library:controls.library?.group,controls};
}
