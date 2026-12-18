import { diningHall } from './dining-hall.js';
import * as THREE from 'three';
import { CAMPUS } from './layout.js';
import { createLibraryModel } from './library.js';
import { librarySite, photoLibraryLayout, studioLibraryRoads } from './library-site.js';
import { createLakeLandscape } from './lake.js';
import { createTeachingCourtyard } from './teaching.js';
import { createMapRoadNetwork } from './map-roads.js';
import { createMapFeatures } from './map-features.js';
import { createGateModels } from './portals.js';
import { createPanoBuilding } from './pano-buildings.js';
import { createGrass } from './grass.js';
import { createGrassGroundTexture } from './grass-surface.js';
import { createVectorBuildings, VECTOR_BUILDINGS } from './vector-buildings.js';
import { createCampusDormitories, DORM_REPLACEMENT_KEYS } from './campus-dorms.js';
import { createPhotoRunningTrack } from './photo-running-track.js';

// The source map supplies parcels and relative placement. A building is never
// synthesized from a blue patch: land use and solid buildings are separate data.
function createModelKit(scene) {
 const root=new THREE.Group();root.name='Screenshot-aligned campus';scene.add(root);
 const landmarks=[],pickables=[],colliders=[],buildingGroups=[],dorms=[],groundAreas=[];
 const palette={wall:0xd0d3d2,trim:0xf0f1ed,roof:0x727a7d,glass:0x77929d,
  grass:CAMPUS.landUseLegend['light-blue'].color,grass2:CAMPUS.landUseLegend['light-blue'].color,
  road:CAMPUS.landUseLegend['dark-blue'].color,curb:0xc7cbc5,wood:0x867664,dark:0x414b50,
  gold:0xc6b576,track:0xaf7567,brick:0xa26f65,brickLight:0xb58d83,concrete:0xb8beba};
 const mats=Object.fromEntries(Object.entries(palette).map(([k,color])=>[k,new THREE.MeshLambertMaterial({color,flatShading:true})]));
 const grassTexture=createGrassGroundTexture();mats.grass.map=grassTexture;mats.grass2.map=grassTexture;
 const cube=new THREE.BoxGeometry(1,1,1),temp=new THREE.Object3D();
 function box(parent,x,y,z,w,h,d,material=mats.wall,shadow=true){const m=new THREE.Mesh(cube,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;}
 function instanced(parent,geometry,material,items,shadow=true){
  const mesh=new THREE.InstancedMesh(geometry,material,items.length);
  items.forEach((p,i)=>{temp.position.set(p.x||0,p.y||0,p.z||0);temp.rotation.set(p.rx||0,p.ry||0,p.rz||0);temp.scale.set(p.w??1,p.h??1,p.d??1);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);});
  mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 function sign(parent,text,x,y,z,w,h,color='#f1f2ed',background='#55636c'){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160;
  const context=canvas.getContext('2d');if(background!=='transparent'){context.fillStyle=background;context.fillRect(0,0,1024,160);}
  context.fillStyle=color;context.font=`bold ${background==='transparent'?108:74}px "Microsoft YaHei",sans-serif`;context.textAlign='center';context.textBaseline='middle';context.fillText(text,512,82,970);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,transparent:background==='transparent',depthWrite:background!=='transparent'}));mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 }
 function landmark(id,name,en,category,description,pos,focus,group,bounds){
  const item={id,name,en,category,description,position:new THREE.Vector3(...pos),focus,group};
  group.traverse(o=>{o.userData.landmarkId=id;});if(!group.userData.keepCampusParent)root.add(group);group.updateWorldMatrix(true,true);
  const actual=new THREE.Box3().setFromObject(group);
  const anchor=group.userData.keepCampusParent?actual.getCenter(new THREE.Vector3()):group.position;
  item.position.set(anchor.x,Math.max(actual.max.y+1.5,3),anchor.z);
  landmarks.push(item);pickables.push(group);
  if(bounds)colliders.push({id,minX:actual.min.x,maxX:actual.max.x,minZ:actual.min.z,maxZ:actual.max.z});
  return item;
 }
 return {root,landmarks,pickables,colliders,buildingGroups,dorms,groundAreas,palette,mats,cube,temp,box,instanced,sign,landmark};
}

// Build just the requested vector parcel. Other landmarks use their original
// generators and are detached with their full world transforms in the studio.
export function createStudioModel(id,{photoLibrary=false,libraryRoadWidth,wholeCourtyard=false}={}) {
 const scene = new THREE.Scene();
 if (id === 'southDining') return createStandaloneCanteenModel(scene);
 const parcel = VECTOR_BUILDINGS.find(b => b.id === id && !DORM_REPLACEMENT_KEYS.includes(b.key));
 let kit,companion;
 if (id === 'rainCourt') {
  kit = createRainCourtModel(scene);
 } else if (parcel || id.startsWith('dorm-')) {
  kit = createModelKit(scene);
  if (parcel?.courtyardPlan) {
   const buildings=wholeCourtyard ? VECTOR_BUILDINGS.filter(b=>b.courtyardPlan) : [parcel];
   const {controls}=createVectorBuildings({...kit,buildings});
   if(wholeCourtyard){
    companion=kit.landmarks.find(p=>p.id!==id).group;
    scene.attach(companion);
   }else controls[id].closeSection();
  } else if (parcel) createVectorBuildings({...kit,buildings:[parcel],photoLibrary});
  else createCampusDormitories(kit);
 } else kit = createCampus(scene);
 const item = kit.landmarks.find(p => p.id === id);
 if (!item) throw Error('没有找到对应的校园模型');
 scene.attach(item.group);
 scene.remove(kit.root);
 let site;
 if (id==='library' && photoLibrary) {
  const layout=photoLibraryLayout(CAMPUS,libraryRoadWidth);
  site=librarySite({...kit,layout,studio:true}).group;scene.add(site);
  const lake=createLakeLandscape({...kit,position:layout.lake}).group;
  lake.rotation.y=layout.lake.rotationY??0;lake.scale.set(layout.lake.scaleX??1,1,layout.lake.scaleZ??1);
  scene.add(lake);createMapRoadNetwork({...kit,root:scene,...studioLibraryRoads(layout)});
 }
 return {scene,item,mats:kit.mats,site,companion};
}

// Standalone model based on the supplied aerial reference: a low, curved dining
// hall with a glazed central roof opening and repeated vertical facade bays.
function createStandaloneCanteenModel(scene) {
 const kit=createModelKit(scene), item=diningHall(kit);
 return {scene,item,mats:kit.mats,site:null,apply(){},dispose(){}};
}

function createRainCourtModel(scene) {
 const kit=createModelKit(scene), {root,mats,box,instanced,landmark}=kit;
 const group=new THREE.Group();group.name='rainCourt';
 const w=26,d=13,h=10;
 box(group,0,.12,0,w+.5,.24,d+.5,mats.curb,false);
 box(group,0,h+.15,0,w+.8,.35,d+.8,mats.roof,false);
 // Covered steel frame and translucent side walls.
 for(const x of [-w/2,w/2]) for(const z of [-d/2,d/2]) box(group,x,h/2,z,.22,h,.22,mats.dark);
 for(const x of [-w*.25,0,w*.25]) for(const z of [-d/2,d/2]) box(group,x,h/2,z,.12,h,.12,mats.dark);
 for(const z of [-d/2,d/2]) box(group,0,h*.53,z,w-.3,h*.86,.08,mats.glass,false);
 for(const x of [-w/2,w/2]) box(group,x,h*.53,0,.08,h*.86,d-.3,mats.glass,false);
 const courtW=w*.39,courtD=d*.78;
 for(const x of [-w*.245,w*.245]) {
  box(group,x,.27,0,courtW,.05,courtD,mats.grass,false);
  const lines=[{x,z:0,w:courtW,d:.09},{x,z:-courtD/2,w:courtW,d:.09},{x,z:courtD/2,w:courtW,d:.09},{x:x-courtW/2,z:0,w:.09,d:courtD},{x:x+courtW/2,z:0,w:.09,d:courtD}].map(q=>({...q,y:.31,h:.015}));
  instanced(group,kit.cube,mats.trim,lines,false);
  for(const z of [-courtD*.45,courtD*.45]) { box(group,x,1.65,z,.12,3.2,.12,mats.dark,false);box(group,x,2.85,z,1.45,.85,.12,mats.trim,false); }
 }
 box(group,0,.3,0,.08,.08,d-.8,mats.trim,false);
 group.userData.category='sports';group.userData.modelFamily='covered-basketball-court';group.userData.floors=2;
 const item=landmark('rainCourt','风雨篮球场','COVERED BASKETBALL COURT','体育设施','独立展示风雨篮球场：保留双片篮球场、篮架、钢结构雨棚和四面通透围护。体量与屋面位置依据现有校园资料做比例化重建，具体测绘尺寸仍待现场核实。',[0,h+1,0],{position:[0,18,24],target:[0,3,0]},group,{});
 return {...kit,item};
}

export function createCampus(scene,{photoLibrary=false,libraryRoadWidth}={}) {
 const layout=photoLibrary?photoLibraryLayout(CAMPUS,libraryRoadWidth):CAMPUS;
 const {root,landmarks,pickables,colliders,buildingGroups,dorms,groundAreas,palette,mats,cube,temp,box,instanced,sign,landmark}=createModelKit(scene);
 function groupAt(x,z,name){const group=new THREE.Group();group.position.set(x,0,z);if(name)group.name=name;return group;}
 function registerBuilding(descriptor,group,description){
  group.name=descriptor.id;group.rotation.y=descriptor.rotationY??0;if(descriptor.zScale)group.scale.z=descriptor.zScale;group.userData.category='building';group.userData.mapOrientation=group.rotation.y;group.userData.sourceNumber=descriptor.number;
  group.userData.sourcePixel=descriptor.sourcePixel;group.userData.positionStatus=descriptor.positionStatus;
  if(descriptor.positionStatus&&descriptor.positionStatus!=='visible')description+=' 该点位或楼号沿用既有资料，当前截图未能完整确认，待核实。';
  if(['canteen','northDining','southDining'].includes(descriptor.id))description+=' 旧点位与本次道路边缘存在相交，按你的选择保留，精确位置仍待核实。';
  if(descriptor.unverified)group.userData.unverified=true;
  const item=landmark(descriptor.id,descriptor.name,descriptor.number?`BUILDING ${descriptor.number}`:'CAMPUS BUILDING','校园建筑',description,[descriptor.x,descriptor.height+2,descriptor.z],{position:[descriptor.x,descriptor.height+25,descriptor.z+53],target:[descriptor.x,descriptor.height*.4,descriptor.z]},group,{});
  if(descriptor.unverified){item.name='未确认建筑';item.shortLabel='未确认建筑';}
  else if(descriptor.number)item.shortLabel=`${descriptor.number}教`;
  if(descriptor.positionStatus&&descriptor.positionStatus!=='visible'){item.name=item.name.replace(/(?: · (?:待核|待核实))+$/,'')+' · 待核实';item.shortLabel=(item.shortLabel||item.name).replace(/(?: · (?:待核|待核实))+$/,'')+' · 待核实';}
  buildingGroups.push({...descriptor,group});return item;
 }
 function shapeFrom(points){const s=new THREE.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s;}
 box(root,CAMPUS.bounds.x??0,-.8,CAMPUS.bounds.z??0,CAMPUS.bounds.width,1.5,CAMPUS.bounds.depth,new THREE.MeshLambertMaterial({color:0xd8d9d1}),false).name='map-ground-base';
 for(const area of CAMPUS.grassAreas){
  const geometry=new THREE.ShapeGeometry(shapeFrom(area.points));geometry.rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(geometry,mats.grass);mesh.position.y=.025;mesh.receiveShadow=true;
  mesh.name=area.id;mesh.userData={landUse:'grass',sourceClass:area.sourceClass,points:area.points};root.add(mesh);groundAreas.push(mesh);
 }
 const roadNetwork=createMapRoadNetwork({root,roads:layout.roads,areas:layout.roadAreas,mats,box,instanced});
 // Markings are raised slightly above the single union asphalt surface.
 const roadMarks=[];
 for(const [x1,z1,x2,z2,width,type]of CAMPUS.roads){
  if(type!=='main'&&type!=='entry')continue;
  const length=Math.hypot(x2-x1,z2-z1),angle=Math.atan2(x2-x1,z2-z1);
  for(let d=8;d<length-6;d+=15)roadMarks.push({x:x1+(x2-x1)*d/length,y:.216,z:z1+(z2-z1)*d/length,w:.12,h:.018,d:3,ry:angle});
 }
 instanced(root,cube,mats.trim,roadMarks,false).name='road-centre-markings';

 // Buildings use proper separate footprints: L/U wings, not oversized group boxes.
 function blockBuilding(spec){
  const group=groupAt(spec.x,spec.z,spec.id),w=spec.width,d=spec.depth,h=spec.height;
  let wings=[{x:0,z:0,w,d}];
  if(spec.shape==='L')wings=[{x:0,z:-d*.2,w,d:d*.6},{x:-w*.35,z:d*.3,w:w*.3,d:d*.4}];
  if(spec.shape==='U')wings=[{x:0,z:-d*.3,w,d:d*.4},{x:-w*.35,z:d*.2,w:w*.3,d:d*.6},{x:w*.35,z:d*.2,w:w*.3,d:d*.6}];
  if(spec.shape==='courtyard')wings=[{x:0,z:-d*.39,w,d:d*.22},{x:0,z:d*.39,w,d:d*.22},{x:-w*.39,z:0,w:w*.22,d:d*.56},{x:w*.39,z:0,w:w*.22,d:d*.56}];
  for(const wing of wings) box(group,wing.x,.12,wing.z,wing.w+.25,.24,wing.d+.25,mats.curb,false).name=spec.id+'-plinth';
  group.userData.planShape=spec.shape;
  const windows=[],bands=[];
  for(const [part,a]of wings.entries()){
   box(group,a.x,h/2+.2,a.z,a.w,h,a.d,mats.wall).name=spec.id+'-wing-'+part;
   box(group,a.x,h+.36,a.z,a.w+.25,.32,a.d+.25,mats.roof,false);
   const columns=Math.max(3,Math.floor(a.w/2.5)),rows=spec.floors||Math.max(2,Math.round(h/3));
   for(const side of [-1,1])for(let row=0;row<rows;row++){
    for(let col=0;col<columns;col++)windows.push({x:a.x-a.w/2+(col+.5)*a.w/columns,y:1.8+row*(h-2.8)/Math.max(1,rows-1),z:a.z+side*(a.d/2+.055),w:Math.min(1.45,a.w/columns*.58),h:1.45,d:.085});
    bands.push({x:a.x,y:row*(h/rows)+.55,z:a.z+side*(a.d/2+.11),w:a.w,h:.12,d:.1});
   }
  }
  instanced(group,cube,mats.glass,windows,false).name=spec.id+'-windows';
  instanced(group,cube,mats.trim,bands,false).name=spec.id+'-facade-bands';
  const front=wings.reduce((a,b)=>a.z+a.d/2>b.z+b.d/2?a:b),doorZ=front.z+front.d/2+.13;
  box(group,front.x,1.8,doorZ,2.8,3.2,.12,mats.dark,false);
  box(group,front.x,3.65,doorZ+.5,4.1,.2,1.5,mats.trim,false);
  sign(group,spec.unverified?'未确认建筑':spec.name,front.x,h-.6,doorZ+.01,Math.min(front.w*.8,13),.85,'#f0f1ed',spec.number?'#8e7068':'#586d72');
  return group;
 }
 let library,teaching,teaching3,dormRollout;
 if(CAMPUS.vectorBuildings){
  ({library,teaching,teaching3}=createVectorBuildings({root,mats,box,instanced,sign,landmark,buildingGroups,dorms,photoLibrary,buildings:VECTOR_BUILDINGS.filter(b=>!DORM_REPLACEMENT_KEYS.includes(b.key))}));
  dormRollout=createCampusDormitories({root,mats,box,instanced,sign,landmark,buildingGroups,dorms});
 }else{
 library=createLibraryModel({position:CAMPUS.library,mats,box,instanced,sign});
 registerBuilding({id:'library',name:'图书馆',...CAMPUS.library,height:25},library,'保留参考照片中的红褐挑檐、灰石立面和南向台阶；图书馆西侧为理工湖。平面位置按校园导览图的相邻关系校准。');
 teaching=createTeachingCourtyard({id:'teaching',name:'第二教学楼',position:CAMPUS.teaching2,footprintWidth:CAMPUS.teaching2.footprintWidth,footprintDepth:CAMPUS.teaching2.footprintDepth,entranceSide:'east',mats,box,instanced,sign});
 teaching.group.rotation.y=CAMPUS.teaching2.rotationY??0;
 registerBuilding({id:'teaching',number:2,name:'第二教学楼',...CAMPUS.teaching2,height:19.24},teaching.group,'二教位于图书馆下方，按地图倾斜摆放；保留独立五层四翼中庭和楼层剖面。');
 teaching3=createTeachingCourtyard({id:'teaching3',name:'第三教学楼',position:CAMPUS.teaching3,footprintWidth:CAMPUS.teaching3.footprintWidth,footprintDepth:CAMPUS.teaching3.footprintDepth,entranceSide:'west',mats,box,instanced,sign});
 teaching3.group.rotation.y=CAMPUS.teaching3.rotationY;
 registerBuilding({id:'teaching3',number:3,name:'第三教学楼',...CAMPUS.teaching3,height:19.24},teaching3.group,'三教位于二教右上方，按地图倾斜摆放，保留五层敞开中庭与独立楼层结构。');
  for(const b of CAMPUS.teachingBlocks){const model=b.shape==='courtyard'?blockBuilding(b):createPanoBuilding({spec:b,mats,box,instanced,sign})||blockBuilding(b);registerBuilding(b,model,b.unverified?'此处建筑的名称和楼号尚未确认。':`${b.name}依据线稿轮廓与参考地图调整位置、倾角和占地比例；楼号不清的建筑标为待核。`);}
 const auxiliary=[
  {id:'training',name:'吉时雨实训中心',...CAMPUS.training,shape:CAMPUS.training.shape||'L'},
  {id:'research',name:'华研实验室',...CAMPUS.research,shape:'U'},
  {id:'canteen',name:'二食堂',...CAMPUS.dining},
  {id:'northDining',name:'三食堂',...CAMPUS.northDining},
  {id:'southDining',name:'一食堂',...CAMPUS.southDining},
 ];
 for(const b of auxiliary){
  const photographic=b.shape==='courtyard'?null:createPanoBuilding({spec:b,mats,box,instanced,sign}),g=photographic||blockBuilding(b);
  if(b.id==='canteen'&&!photographic){
   for(let i=0;i<7;i++)box(g,-4.5+i*1.5,6,b.depth/2+.25,.26,9,.22,mats.brick,false);
   sign(g,'GEELY',0,b.height+1.2,b.depth/2+.13,7,1,'#f0f2ef','#46534e');
  }
  registerBuilding(b,g,b.id==='training'?'按建筑线稿调整占地比例及朝向，模型使用简化中庭体块；具体立面细节仍需核对全景与实景。':b.id==='northDining'?'按北食堂全景的两层白色横向餐厅建模，保留蓝色窗带和屋顶“餐厅”字样，与六层宿舍区分体量。':b.id==='canteen'?'按全景重做三层吉利餐饮楼：通高红色细肋、灰白框体、蓝玻璃和首层柱廊，保留GEELY标识。':`${b.name}按图中相对位置独立搭建，未覆盖部分保持地图引导的简化表达。`);
 }
 for(const b of CAMPUS.dormBuildings){
  const photographic=createPanoBuilding({spec:b,mats,box,instanced,sign}),g=photographic||blockBuilding(b);g.userData.dormNumber=b.number;g.userData.category='dormitory';
  if(!photographic){
   const balconies=[];for(let row=0;row<b.floors;row++)for(let col=0;col<4;col++)balconies.push({x:-4.7+col*3.1,y:1.05+row*(b.height/b.floors),z:b.depth/2+.15,w:2.4,h:.12,d:.3});
   instanced(g,cube,mats.trim,balconies,false).name=b.id+'-balcony-ledges';
  }
  const item=registerBuilding(b,g,`${b.number}栋学生宿舍，属于${({south:'南侧1–10栋',north:'北侧19–22栋',west:'西北28–32栋',northeast:'东北23–27栋',east:'东侧11–18栋'})[b.cluster]}组团。${b.inferred?'原图标签遮挡，本栋在组内的顺序为合理补足，仍待现场核对。':'楼栋的相对排布沿用参考导览图。'}`);
  if(b.unverifiedIdentity){item.name='未确认建筑 · 待核实';item.shortLabel=item.name;item.description='该位置对应线稿中的长条建筑，图中没有楼号，建筑用途和编号待核实。';}
  else {item.shortLabel=`${b.number}栋${b.positionStatus!=='visible'?' · 待核实':''}`;if(b.positionStatus!=='visible')item.name=`${b.number}栋学生宿舍 · 待核实`;}
  item.category=b.unverifiedIdentity?'未确认建筑':'学生宿舍';g.userData.category=b.unverifiedIdentity?'building':'dormitory';dorms.push({...b,group:g});
 }

 }
 const gates=createGateModels({layout:CAMPUS,mats,box,instanced,sign,landmark});

 function rounded(w,d,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);return s;}
 function sportSurface(parent,shape,y,mat){const geometry=new THREE.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);const m=new THREE.Mesh(geometry,mat);m.position.y=y;m.receiveShadow=true;parent.add(m);return m;}
 function football(id,name,p,w,d){
  if(p.visible===false)return null;
  if(id==='stadium'&&p.photoRefined)return createPhotoRunningTrack({config:p,mats,box,landmark});
  w=p.width??w;d=p.depth??d;
  const g=groupAt(p.x,p.z,id);g.rotation.y=p.rotationY??0;g.userData.positionStatus=p.positionStatus;g.userData.category='sports';
  sportSurface(g,rounded(w,d,w*.42),.16,mats.track);
  for(let i=0;i<3;i++){const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rounded(w-.7-i*.8,d-.7-i*.8,w*.42-i*.35).getPoints(64).map(v=>new THREE.Vector3(v.x,.18+i*.002,-v.y))),new THREE.LineBasicMaterial({color:0xe8e5d8}));g.add(line);}
  const fw=w*.60,fd=d*.68;box(g,0,.185,0,fw,.03,fd,mats.grass,false);
  const lines=[{x:0,z:0,w:fw,d:.1},{x:0,z:-fd/2,w:fw,d:.1},{x:0,z:fd/2,w:fw,d:.1},{x:-fw/2,z:0,w:.1,d:fd},{x:fw/2,z:0,w:.1,d:fd}].map(q=>({...q,y:.21,h:.015}));
  instanced(g,cube,mats.trim,lines,false);
  const centre=new THREE.Mesh(new THREE.RingGeometry(w*.1,w*.1+.09,24),mats.trim);centre.rotation.x=-Math.PI/2;centre.position.y=.222;g.add(centre);
  for(const z of [-fd/2,fd/2]){box(g,-fw*.22,.85,z,.1,1.6,.1,mats.trim,false);box(g,fw*.22,.85,z,.1,1.6,.1,mats.trim,false);box(g,0,1.6,z,fw*.44,.1,.1,mats.trim,false);}
  landmark(id,p.positionStatus==='inferred'?name+' · 待核实':name,'SPORTS GROUND','运动场地',p.positionStatus==='inferred'?'场地沿用既有资料并随已知地标对齐，本次截图未标出完整边界，位置及尺寸待核实。':'场地按参考图中的中心、外沿和倾角摆放。',[p.x,3,p.z],{position:[p.x,60,p.z+44],target:[p.x,0,p.z]},g,{});return g;
 }
 football('stadium','东侧田径运动场',CAMPUS.track,28,45);football('westFootball','西侧足球场',CAMPUS.westFootball,19,35);
 function courts(id,name,p,w,d){
  if(p.visible===false)return;
  w=p.width??w;d=p.depth??d;
  const g=groupAt(p.x,p.z,id);g.rotation.y=p.rotationY??0;g.userData.category='sports';box(g,0,.11,0,w,.18,d,mats.curb,false);
  for(const x of [-w*.245,w*.245]){
   const cw=w*.44,cd=d*.84;box(g,x,.215,0,cw,.03,cd,mats.grass,false);
   const a=[{x,z:0,w:cw,d:.09},{x,z:-cd/2,w:cw,d:.09},{x,z:cd/2,w:cw,d:.09},{x:x-cw/2,z:0,w:.09,d:cd},{x:x+cw/2,z:0,w:.09,d:cd}].map(q=>({...q,y:.24,h:.012}));instanced(g,cube,mats.trim,a,false);
   for(const z of [-cd*.45,cd*.45]){box(g,x,1.45,z,.12,2.9,.12,mats.dark,false);box(g,x,2.6,z,1.35,.8,.12,mats.trim,false);}
  }
  if(p.covered){box(g,0,3.8,-d/2,w,7.4,.4,mats.wall);for(const x of [-w/2,w/2])box(g,x,3.8,0,.4,7.4,d,mats.wall);box(g,0,7.6,0,w+.7,.35,d+.7,mats.roof,false);}
  landmark(id,name,'BASKETBALL COURTS','运动场地',p.positionStatus==='inferred'?'沿用既有场地资料，位置待核实。':'依据参考图摆放场地，保持其沿道路的倾角与地块边界。',[p.x,4,p.z],{position:[p.x,42,p.z+35],target:[p.x,0,p.z]},g,{});
 }
 if(!CAMPUS.vectorBuildings) courts('westSports',CAMPUS.westSports.name||'西侧篮球场',CAMPUS.westSports,24,22);courts('northCourts','北侧篮球网球场',CAMPUS.northCourts,22,14);courts('eastCourts','东侧篮球网球场',CAMPUS.eastCourts,34,20);
 const lakeLandscape=createLakeLandscape({position:CAMPUS.lake,mats,box,instanced});
 if(CAMPUS.lake.mapOnly){const mapOnlyDetails=new Set(['lake-pavilion','lake-stone-zigzag-bridge','lake-island-link','lake-willow-trunks','lake-willow-crowns','lake-willow-hanging-leaves','lake-island-reeds']);lakeLandscape.group.children.forEach(object=>{if(mapOnlyDetails.has(object.name))object.visible=false;});}
 lakeLandscape.group.scale.set(CAMPUS.lake.scaleX??1,1,CAMPUS.lake.scaleZ??1);
 lakeLandscape.group.rotation.y=CAMPUS.lake.rotationY??0;
 const water=lakeLandscape.water;water.mesh.material.color.set(0x5f91a3);
 landmark('lake','理工湖 · 湖心亭','CAMPUS LAKE','湖泊景观','依据你提供的湖区航拍与地图调整湖岸长宽比例，统一缩放水面、岸线、亭桥和岛屿，位于图书馆西侧。scxai没有独立湖区节点，湖形尺寸仍是参照比例的近似表达，非GPS或米制量测。',[CAMPUS.lake.x,9,CAMPUS.lake.z],{position:[CAMPUS.lake.x,67,CAMPUS.lake.z+65],target:[CAMPUS.lake.x,0,CAMPUS.lake.z]},lakeLandscape.group,{});
 const mapFeatures=createMapFeatures({root,mats,box,instanced,sign,landmark,layout:CAMPUS.vectorBuildings?{...CAMPUS,gym:null}:CAMPUS});
 mapFeatures.lakePavilion=lakeLandscape.features.pavilion;
 function inPolygon(x,z,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
 function onGrass(x,z){return CAMPUS.grassAreas.some(a=>inPolygon(x,z,a.points));}
 const site=photoLibrary?librarySite({layout,box,instanced}):null;
 const siteExclusions=[];
 if(site){root.add(site.group);const {min,max}=site.forecourtBounds;siteExclusions.push({minX:min.x,maxX:max.x,minZ:min.y,maxZ:max.y});}
 const placementObstacles=[...siteExclusions,...colliders,...gates.solidFootprints,...(gates.pavedExclusions??[])];
 function available(x,z){return onGrass(x,z)&&!roadNetwork.containsPoint(x,z,2.3)&&!placementObstacles.some(b=>x>b.minX-2&&x<b.maxX+2&&z>b.minZ-2&&z<b.maxZ+2);}
 // A few trees within the actual lawn mask. No hills, random grass tiles,
 // parking cars, tower, ornamental fountain or invented entrance roundabout.
 let seed=1349;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const positions=[];
 for(let i=0;i<4000&&positions.length<95;i++){const bounds=CAMPUS.campusBounds,x=bounds.minX+rand()*(bounds.maxX-bounds.minX),z=bounds.minZ+rand()*(bounds.maxZ-bounds.minZ);if(available(x,z))positions.push({x,z,scale:.7+rand()*.27,phase:rand()*6.28});}
 const trunks=instanced(root,cube,mats.wood,positions.map(p=>({x:p.x,y:p.scale*1.25,z:p.z,w:.28*p.scale,h:2.5*p.scale,d:.28*p.scale})),false);trunks.name='lawn-tree-trunks';
 const crownGeometry=new THREE.IcosahedronGeometry(1,0),crownMat=new THREE.MeshLambertMaterial({color:0x597f49,flatShading:true});
 const crowns=instanced(root,crownGeometry,crownMat,positions.map(p=>({x:p.x,y:p.scale*3.25,z:p.z,w:p.scale*1.65,h:p.scale*1.85,d:p.scale*1.65})),true);crowns.name='lawn-tree-crowns';
 const trees={mesh:crowns,positions,updateWind(t){positions.forEach((p,i)=>{temp.position.set(p.x+Math.sin(t*.8+p.phase)*.07*p.scale,p.scale*3.25,p.z);temp.rotation.set(0,p.phase,Math.sin(t*.7+p.phase)*.018);temp.scale.set(p.scale*1.65,p.scale*1.85,p.scale*1.65);temp.updateMatrix();crowns.setMatrixAt(i,temp.matrix);});crowns.instanceMatrix.needsUpdate=true;}};
 const lampSites=[];for(const [x1,z1,x2,z2,width]of layout.roads){const length=Math.hypot(x2-x1,z2-z1),nx=-(z2-z1)/length,nz=(x2-x1)/length;for(let d=14;d<length-8;d+=35){const x=x1+(x2-x1)*d/length+nx*(width/2+1.5),z=z1+(z2-z1)*d/length+nz*(width/2+1.5);if(available(x,z))lampSites.push({x,z});}}
 instanced(root,cube,mats.dark,lampSites.map(p=>({x:p.x,y:2,z:p.z,w:.12,h:4,d:.12})),false).name='map-lamp-posts';
 const lampMaterial=new THREE.MeshLambertMaterial({color:0xf0efe3,emissive:0xffcc88,emissiveIntensity:0});
 const lampHeads=instanced(root,cube,lampMaterial,lampSites.map(p=>({x:p.x,y:4.1,z:p.z,w:.55,h:.25,d:.55})),false);lampHeads.name='map-lamp-heads';
 const lamps={material:lampMaterial,heads:lampHeads,lights:[]};
 const grass=createGrass({root,areas:CAMPUS.grassAreas,roadNetwork,colliders:placementObstacles,exclusions:[]});
 root.updateMatrixWorld(true);water.update(0);trees.updateWind(0);
 return {root,landmarks,pickables,colliders,buildingGroups,dorms,dormRollout,groundAreas,mapFeatures,gates,grass,teaching,teaching3,library,librarySite:site?.group,siteExclusions,lakeLandscape,roadNetwork,water,trees,lamps,mats,palette,options:CAMPUS.options};
}
