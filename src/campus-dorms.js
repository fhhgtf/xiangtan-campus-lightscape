import * as THREE from 'three';
import { createDorm2527Hall } from './dorm-25-27-hall.js';
import { VECTOR_BUILDINGS, vectorToWorld } from './vector-buildings.js';
import { createDorm56Model, HALL_REFERENCE, splitDormitory, planCoordinates, sourceCoordinates } from './dorm-5-6-model.js';

import { DORM_PLACEMENTS } from './building-data.js';
export { DORM_PLACEMENTS, DORM_REPLACEMENT_KEYS } from './building-data.js';

// Small translations within the existing parcels avoid fixed road surfaces.
const PARCEL_OFFSETS={
 "dorm-south-12": [
  0,
  0
 ],
 "dorm-south-34": [
  0.5,
  -0.5
 ],
 "dorm-south-56": [
  0,
  0
 ],
 "dorm-south-78": [
  0,
  0
 ],
 "dorm-south-910": [
  0.5,
  0
 ],
 "dorm-north-upper": [
  0.5,
  1
 ],
 "dorm-north-lower": [
  4.5,
  -2
 ],
 "dorm-ne-pair": [
  4.5,
  0
 ],
 "dorm-east-1718": [0,0],
 "dorm-east-1516": [0.5941827414699,1.97030429568127],
 "dorm-east-lower": [
  0,
  0
 ],
 "dorm-27-single": [
  3.5,
  -0.5
 ],
 "dorm-26-single": [
  1.5,
  -1.5
 ],
 "dorm-25-single": [
  1.5,
  -0.5
 ],
 "dorm-west-28": [
  0,
  0
 ],
 "dorm-west-29": [
  0,
  0
 ],
 "dorm-west-30": [
  0,
  0
 ],
 "dorm-west-31": [
  -4.5,
  -12
 ],
 "dorm-west-32": [
  -2,
  0
 ]
};


function footprintCentre(points,angle){
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),uv=points.map(([x,y])=>[c*x+s*y,-s*x+c*y]);
 const u=(Math.min(...uv.map(p=>p[0]))+Math.max(...uv.map(p=>p[0])))/2,v=(Math.min(...uv.map(p=>p[1]))+Math.max(...uv.map(p=>p[1])))/2;
 return [c*u-s*v,s*u+c*v];
}

export function createCampusDormitories({root,mats,box,instanced,sign,landmark,buildingGroups,dorms}){
 const source=VECTOR_BUILDINGS.find(b=>b.key==='V50'),parts=splitDormitory(source.points);
 const u=parts.upper.map(planCoordinates).map(p=>p[0]),templatePixel=sourceCoordinates([(Math.min(...u)+Math.max(...u))/2,0]),templateCentre=vectorToWorld(templatePixel);
 const templateRoot=new THREE.Group();
 const model=createDorm56Model({root:templateRoot,main:{...source,entrance:null},state:{floors:6,story:3.6,hallHeight:HALL_REFERENCE.hallHeight,entry:-78,hotwater:false},mats,box,instanced,sign});
 const placements=[];
 // Align 27,26,25 as three equal parallel rows, using the approved template gap.
 const axis=-40*Math.PI/180,ac=Math.cos(axis),as=Math.sin(axis);
 const originalCentres=[27,26,25].map(n=>{const spec=DORM_PLACEMENTS.find(p=>p.numbers[0]===n),pixel=footprintCentre(VECTOR_BUILDINGS.find(b=>b.key===spec.keys[0]).points,spec.angle),[x,z]=vectorToWorld(pixel),off=PARCEL_OFFSETS[spec.id];return [ac*(x+off[0])+as*(z+off[1]),-as*(x+off[0])+ac*(z+off[1])];});
 const alignedU=originalCentres.reduce((sum,p)=>sum+p[0],0)/3,alignedV=originalCentres.reduce((sum,p)=>sum+p[1],0)/3;
 const wingVs=parts.upper.map(planCoordinates).map(p=>p[1]);
 const wingThickness=(Math.max(...wingVs)-Math.min(...wingVs))*.3*2347/1302,spacing=wingThickness+model.group.userData.photoRefinement.hallWidth;
 const alignedCentres=new Map([27,26,25].map((n,i)=>{const v=alignedV+(i-1)*spacing;return [n,[ac*(alignedU+6.5)-as*(v+3.5),as*(alignedU+6.5)+ac*(v+3.5)]];}));
 for(const spec of DORM_PLACEMENTS){
  const sources=spec.keys.map(k=>VECTOR_BUILDINGS.find(b=>b.key===k)),pixel=spec.pixel?[(spec.pixel[0]+7.4)*1302/2347,(spec.pixel[1]-.2)*1302/2347]:spec.templateAnchor?templatePixel:spec.averageSourceCentres?sources.map(b=>footprintCentre(b.points,spec.angle)).reduce((sum,p)=>sum.map((n,i)=>n+p[i]/sources.length),[0,0]):footprintCentre(sources.flatMap(b=>b.points),spec.angle),[x,z]=vectorToWorld(pixel);
  const pivot=new THREE.Group();pivot.scale.set(spec.planScale??1,1,spec.planScale??1);pivot.name=spec.id+'-placement';const offset=PARCEL_OFFSETS[spec.id]??[0,0];pivot.position.set(x+offset[0],0,z+offset[1]);pivot.rotation.y=-(spec.angle+12)*Math.PI/180;const aligned=alignedCentres.get(spec.numbers[0]);if(aligned)pivot.position.set(aligned[0],0,aligned[1]);root.add(pivot);
  const instance=model.group.clone(true);instance.position.set(-templateCentre[0],0,-templateCentre[1]);pivot.add(instance);
  const wings=['dorm-5-6-wing-1','dorm-5-6-wing-2'].map(name=>instance.getObjectByName(name));
  const hall=instance.getObjectByName('low-connecting-hall');
  if(spec.hallRotation){
   // Turn only the complete hall around the pair centre; both numbered wings stay fixed.
   const centre=new THREE.Vector3(templateCentre[0],0,templateCentre[1]),turn=THREE.MathUtils.degToRad(spec.hallRotation);
   hall.position.sub(centre).applyAxisAngle(new THREE.Vector3(0,1,0),turn).add(centre);hall.rotation.y+=turn;
  }
  if(spec.single){
   wings[1].removeFromParent();hall.removeFromParent();
   instance.updateWorldMatrix(true,true);
   // Centre the one retained wing without changing any of its geometry.
   const bounds=new THREE.Box3().setFromObject(wings[0]),centre=bounds.getCenter(new THREE.Vector3());
   const correction=pivot.worldToLocal(centre);instance.position.x-=correction.x;instance.position.z-=correction.z;
  }
  pivot.userData={templateVersion:'hall-width-1-5-12',sourceKeys:spec.keys,sourcePixel:pixel,imageAngle:spec.angle,hallWidthScale:1.5,hallToWingLength:1/5,planScale:spec.planScale??1,parcelOffset:offset,templateDataLocked:!!spec.lockTemplate,hallRotation:spec.hallRotation??0};
  pivot.updateWorldMatrix(true,true);
  function register(group,id,name,category,number){
   group.name=id;group.userData={...group.userData,keepCampusParent:true,category:category==='学生宿舍'?'dormitory':'dorm-hall',templateVersion:'hall-width-1-5-12',dormNumber:number,sourceKeys:spec.keys,positionStatus:spec.unverified?'inferred-identity':'visible',unverified:spec.unverified??false,templateDataLocked:!!spec.lockTemplate,hallRotation:spec.hallRotation??0};
   const b=new THREE.Box3().setFromObject(group),centre=b.getCenter(new THREE.Vector3());
   const uncertain=!!spec.unverified;
   const linkedNortheast=[25,26,27].includes(number);
   const eastTemplate=!!spec.lockTemplate;
   const item=landmark(id,name+(uncertain?' · 待核实':''),'STUDENT RESIDENCE',category,
    (eastTemplate?'完整复制校园漫游主页5–6栋的六层楼体、单层大厅、玻璃雨棚、门面、台阶和栏杆。模板原始几何与尺寸全部不变，组合整体按本组位置和朝向摆放。':'以独立5–6栋确认版本复用：六层直线楼体、低层连接大厅、玻璃雨棚及贴两侧的退入式台阶。大厅连接宽度为原宽1.5倍，进深为宿舍楼长1/5。')+(linkedNortheast?'本栋已与另两栋平直对齐，右侧以5–6栋同款单层大厅贯通。':spec.single?'此处地图为独立长条楼，仅复用楼翼，不新增另一栋或大厅。':'')+'位置与倾角依据原SVG及本次地图相邻关系；隐藏楼号、精确入口朝向与实测尺寸仍待核实。',
    [centre.x,b.max.y+2,centre.z],{position:[centre.x,b.max.y+34,centre.z+58],target:[centre.x,b.max.y*.35,centre.z]},group,{});
   item.navigationName=item.name;item.shortLabel=number?number+'栋'+(uncertain?' · 待核实':''):name;item.vectorKey=spec.keys.join('+');
   const record={id,name:item.name,number,x:centre.x,z:centre.z,height:b.max.y,floors:category==='学生宿舍'?6:1,group,sourceKeys:spec.keys,templateVersion:'hall-width-1-5-12'};
   buildingGroups.push(record);if(category==='学生宿舍')dorms.push(record);
   return record;
  }
  const records=spec.numbers.map((number,i)=>register(wings[i],number?'dorm-'+number:spec.id+'-wing-'+(i+1),number?number+'栋学生宿舍':'西侧宿舍楼翼'+(i+1)+'（楼号待核）','学生宿舍',number));
  if(!spec.single){const numbers=spec.numbers.filter(Boolean).sort((a,b)=>a-b),name=numbers.length?numbers.join('–')+'栋连接大厅':'西侧宿舍连接大厅';register(hall,spec.id,name,'宿舍大厅');}
  placements.push({id:spec.id,keys:spec.keys,numbers:spec.numbers,sourcePixel:pixel,x:pivot.position.x,z:pivot.position.z,angle:spec.angle,planScale:spec.planScale??1,parcelOffset:offset,single:!!spec.single,hallRotation:spec.hallRotation??0,group:pivot,records});
 }
 const northeastHall=createDorm2527Hall({root,dorms,buildingGroups,landmark,templateHall:model.hall,templateCentre});
 return {northeastHall,templateVersion:'hall-width-1-5-12',placements,hallWidth:model.group.userData.photoRefinement.hallWidth,hallDepth:model.group.userData.photoRefinement.hallDepth,wingLength:model.group.userData.photoRefinement.wingLength};
}
