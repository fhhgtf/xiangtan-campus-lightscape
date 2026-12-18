import * as THREE from 'three';
import { HALL, RECESS, trainingFacade, trainingFinishes } from './training-facade.js';

// The reference cross exists only as numeric plan axes. No reference lines or roads are drawn.
export function createTrainingCourtyardHalf({group,spec,vectorToWorld,scale,mats,box,instanced,sign}){
 const plan=spec.courtyardPlan,[cu,cv]=plan.centre,c=Math.cos(plan.angle),s=Math.sin(plan.angle);
 const centre=vectorToWorld([c*cu-s*cv,s*cu+c*cv]);
 const frame=new THREE.Group();frame.name=spec.id+'-courtyard-frame';frame.position.set(centre[0]-spec.x,0,centre[1]-spec.z);frame.rotation.y=-plan.angle;group.add(frame);
 const outerX=(plan.outer[1]-cu)*scale,outerZ=(plan.outer[3]-cv)*scale,innerX=(plan.inner[1]-cu)*scale,innerZ=(plan.inner[3]-cv)*scale;
 const side=plan.side==='east'?1:-1,doorWidth=3.6,halfDoor=doorWidth/2,story=spec.height/spec.floors,doorBottom=.45,doorTop=3.25;
 const reflect=p=>side>0?p:p.map(([x,z])=>[-x,z]).reverse();
 const outline=reflect([[0,-outerZ],[outerX,-outerZ],[outerX,outerZ],[0,outerZ],[0,innerZ],[innerX,innerZ],[innerX,-innerZ],[0,-innerZ]]);
 const mat=trainingFinishes(), inset=outerX-RECESS;
 const lower=reflect([[0,-outerZ],[outerX,-outerZ],[outerX,-HALL],[inset,-HALL],[inset,HALL],[outerX,HALL],[outerX,outerZ],[0,outerZ],[0,innerZ],[innerX,innerZ],[innerX,-innerZ],[0,-innerZ]]);
 const corner=reflect([[halfDoor,-outerZ],[outerX,-outerZ],[outerX,-HALL],[inset,-HALL],[inset,-halfDoor],[innerX,-halfDoor],[innerX,-innerZ],[halfDoor,-innerZ]]);
 const groundParts=[corner,corner.map(([x,z])=>[x,-z]).reverse()];
 function rect(x0,x1,z0,z1){return [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];}
 function solid(parent,points,y,height,material,name){
  const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
  let geometry=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1});geometry.rotateX(-Math.PI/2);
  // Adjacent halves meet exactly. Remove their hidden seam faces to avoid duplicate internal surfaces.
  const attr=geometry.attributes.position,normal=geometry.attributes.normal,uv=geometry.attributes.uv,ps=[],ns=[],uvs=[];
  for(let i=0;i<attr.count;i+=3){if([0,1,2].every(k=>Math.abs(attr.getX(i+k))<1e-6))continue;for(let k=0;k<3;k++){ps.push(attr.getX(i+k),attr.getY(i+k),attr.getZ(i+k));ns.push(normal.getX(i+k),normal.getY(i+k),normal.getZ(i+k));uvs.push(uv.getX(i+k),uv.getY(i+k));}}
  geometry.dispose();geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  const mesh=new THREE.Mesh(geometry,material);mesh.name=spec.id+'-'+name;mesh.position.y=y;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 solid(frame,outline,.06,.22,mat.step,'exact-footprint-base');
 const floors=[],cube=new THREE.BoxGeometry(1,1,1);
 for(let level=0;level<spec.floors;level++){
  const floor=new THREE.Group();floor.name=spec.id+'-floor-'+(level+1);floor.position.y=.3+level*story;floor.userData.level=level+1;frame.add(floor);floors.push(floor);
  const envelope=level<spec.floors-1?lower:outline;
  solid(floor,level===0?outline:envelope,0,.15,mat.trim,'floor-slab-'+level);
  if(level===0){
   groundParts.forEach((p,i)=>solid(floor,p,.16,story-.24,mat.ash,'ground-corner-wall-'+i));
   // Only the first floor has four passages. Their lintels carry the continuous second-floor slab.
   const lintels=[reflect(rect(0,halfDoor,-outerZ,-innerZ)),reflect(rect(0,halfDoor,innerZ,outerZ)),reflect(rect(innerX,inset,-halfDoor,halfDoor))];
   lintels.forEach((p,i)=>solid(floor,p,doorTop-.3,story-.08-(doorTop-.3),mat.ash,'ground-door-lintel-'+i));
  }else solid(floor,envelope,.15,story-.15,mat.ash,'continuous-wall-'+level);
 }
 const roof=new THREE.Group();roof.name=spec.id+'-roof';roof.position.y=.3+spec.height;frame.add(roof);solid(roof,outline,0,.24,mat.roof,'measured-roof');
 const edges=[];for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];if(Math.abs(a[0])+Math.abs(b[0])<1e-6)continue;edges.push(a[0],.3,a[1],b[0],.3,b[1]);}
 const line=new THREE.BufferGeometry();line.setAttribute('position',new THREE.Float32BufferAttribute(edges,3));roof.add(new THREE.LineSegments(line,new THREE.LineBasicMaterial({color:0xbcc5bf})));
 const entrances=[];
 function entrance(direction,x,z,rotation){
  const entry=new THREE.Group();entry.name=spec.id+'-ground-entrance-'+direction;entry.position.set(x,-.3,z);entry.rotation.y=rotation;entry.userData={entrance:true,level:1,direction,clearWidth:doorWidth,clearHeight:doorTop-doorBottom};floors[0].add(entry);
  for(const side of [-1,1]){
   box(entry,side*(halfDoor+.055),(doorBottom+doorTop)/2,-.04,.11,doorTop-doorBottom,.16,mats.dark,false).name='entrance-jamb';
   // Open glass leaves fold inward, keeping the outside road clear.
   const hinge=new THREE.Group();hinge.position.set(side*(halfDoor-.08),doorBottom,-.08);hinge.rotation.y=-side*Math.PI*.38;entry.add(hinge);
   const leafWidth=halfDoor-.14;box(hinge,-side*leafWidth/2,(doorTop-doorBottom)/2,0,leafWidth,doorTop-doorBottom-.08,.07,mat.glass,false).name='ground-door-glass-leaf';
   for(const x of [0,-side*leafWidth])box(hinge,x,(doorTop-doorBottom)/2,0,.065,doorTop-doorBottom,.102,mat.steel,false);
   for(const y of [.055,doorTop-doorBottom-.055])box(hinge,-side*leafWidth/2,y,0,leafWidth,.11,.102,mat.steel,false);
   box(hinge,-side*(leafWidth-.12),1.1,.065,.04,.55,.04,mat.trim,false);
  }
  box(entry,0,doorTop+.05,-.04,doorWidth+.22,.1,.16,mats.dark,false);
  if(direction==='north'||direction==='south')sign(entry,'实训楼',0,doorTop+.3,.05,2.5,.36);
  entrances.push({direction,level:1,position:[x,z],rotation});
 }
 if(side>0){entrance('north',0,-outerZ,Math.PI);entrance('south',0,outerZ,0);entrance('east',inset,0,Math.PI/2);}else entrance('west',-inset,0,-Math.PI/2);
 const trainingFacadeResult=trainingFacade({frame,roof,floors,side,outerX,outerZ,innerX,innerZ,story,halfDoor,instanced,cube,id:spec.id,mat});
 const {portal,sides,returnFacades}=trainingFacadeResult;
 group.userData.returnFacades=returnFacades;
 group.userData.entrance={direction:[side*c,side*s]};
 group.userData.modelFamily='training-courtyard';group.userData.floors=spec.floors;group.userData.entrances=entrances;group.userData.courtyard={outerX,outerZ,innerX,innerZ,doorWidth,doorBottom,doorTop};group.userData.referenceAxes={centre:plan.centre,angle:plan.angle,visible:false};
 // The cut is internal in the campus. A single-wing preview needs finished
 // end faces instead of the open halves of the shared north and south doors.
 function closeSection(){
  for(const direction of ['north','south']){
   const shared=floors[0].getObjectByName(spec.id+'-ground-entrance-'+direction);
   if(shared)shared.visible=false;
  }
  for(const s of [-1,1]){
   const z=s*(innerZ+outerZ)/2, depth=outerZ-innerZ;
   box(frame,side*.04,spec.height/2+.3,z,.083,spec.height,depth,mat.ash).name='section-end-wall';
   for(let i=0;i<spec.floors;i++){
    const y=.3+story*i;
    box(frame,side*.01,y+.07,z,.12,.14,depth,mat.trim).name='section-end-sill';
    const spacing=(depth-1.24)/5;
    for(let pane=0;pane<5;pane++)box(frame,-side*.047,y+1.89,z+(pane-2)*spacing,.082,2.15,spacing-.09,mat.glass).name='section-glass';
   }
  }
 }
 const controller={group,frame,floors,roof,portal,closeSection,currentFloor:0,setFloor(level){
  this.currentFloor=level;
  roof.visible=portal.visible=sides.visible=level===0;
  floors.forEach((f,i)=>f.visible=level===0||i===level-1);
 }};
 return controller;
}
