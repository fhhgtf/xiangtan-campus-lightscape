import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SOURCE, REFERENCE, METERS_PER_PIXEL, toWorld, toPixel, displayAngle, rectangle, BUILDINGS, LAKE, ROADS, FIELDS, MARKERS, STATUS, VIEWS } from './calibration-data.js';

const $ = id => document.getElementById(id);
const canvas = $('calibration-canvas'), stage = canvas.parentElement;
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); }
catch(error) { $('load-state').textContent='浏览器未能创建WebGL画布，请启用硬件加速后刷新。'; $('load-state').classList.add('error'); throw error; }
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#dfe5d5');
const camera=new THREE.OrthographicCamera(-500,500,400,-400,.1,5000);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.10;controls.screenSpacePanning=true;
controls.minZoom=.4;controls.maxZoom=9;controls.maxPolarAngle=Math.PI*.43;
controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;controls.mouseButtons.RIGHT=THREE.MOUSE.PAN;
scene.add(new THREE.HemisphereLight('#ffffff','#a6b59a',2.5));
const sun=new THREE.DirectionalLight('#fff9e8',2.3);sun.position.set(-350,800,300);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-900,right:900,top:900,bottom:-900,near:1,far:2200});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.4;sun.shadow.radius=4;scene.add(sun);
const layers={buildings:new THREE.Group(),roads:new THREE.Group(),pending:new THREE.Group(),landscape:new THREE.Group(),measure:new THREE.Group()};
Object.entries(layers).forEach(([id,g])=>{g.name=id;scene.add(g);});
const pickables=[],featureObjects=new Map(),labelElements=new Map();
const features=[...BUILDINGS,LAKE,...FIELDS.map(f=>({...f,geometryBasis:'历史影像可见场地包络初描；场地尺寸、跑道标准与当前状态未实测。',note:'仅表达位置及长轴关系，场内线条为示意。'})),...MARKERS];
const featureMap=new Map(features.map(f=>[f.id,f]));
let selectedId='library',viewMode='plan',activeZone='core',viewSpan=VIEWS.core.span,measuring=false,measurePoints=[],rasterReady=false,renderCount=0;
let reviewed={};
try {const stored=JSON.parse(localStorage.getItem('campus-calibration-review-v1')||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))reviewed=stored;}catch{}
const savedStatus=()=>{const n=Object.keys(reviewed).length;$('save-state').textContent=n?`已记录 ${n} 处人工偏差标记。`:'';};
function shapeFor(polygon){const shape=new THREE.Shape();polygon.forEach((p,i)=>{const [x,z]=toWorld(p);i?shape.lineTo(x,-z):shape.moveTo(x,-z);});shape.closePath();return shape;}
function flatPolygon(polygon,color,y=0,opacity=1){const geo=new THREE.ShapeGeometry(shapeFor(polygon));geo.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:1,transparent:opacity<1,opacity,side:THREE.DoubleSide}));mesh.position.y=y;mesh.receiveShadow=true;return mesh;}
function worldOutline(polygon,color,y=.4,dashed=false){const points=[...polygon,polygon[0]].map(p=>{const [x,z]=toWorld(p);return new THREE.Vector3(x,y,z);});const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),dashed?new THREE.LineDashedMaterial({color,dashSize:4,gapSize:2,transparent:true,opacity:.9}):new THREE.LineBasicMaterial({color,transparent:true,opacity:.75}));if(dashed)line.computeLineDistances();return line;}
function register(feature,group,meshes){group.userData.featureId=feature.id;featureObjects.set(feature.id,group);for(const mesh of meshes){mesh.userData.featureId=feature.id;pickables.push(mesh);}}

const ground=new THREE.Mesh(new THREE.PlaneGeometry(2500,2000),new THREE.MeshStandardMaterial({color:'#e2e7d6',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.5;ground.receiveShadow=true;scene.add(ground);
const imageCenter=toWorld([SOURCE.width/2,SOURCE.height/2]);
const rasterMaterial=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.48,depthWrite:false});
const rasterGeometry=new THREE.PlaneGeometry(SOURCE.width*METERS_PER_PIXEL,SOURCE.height*METERS_PER_PIXEL);
rasterGeometry.rotateX(-Math.PI/2);rasterGeometry.rotateY(-REFERENCE.rotationDegrees*Math.PI/180);
const raster=new THREE.Mesh(rasterGeometry,rasterMaterial);raster.position.set(imageCenter[0],-.7,imageCenter[1]);raster.renderOrder=1;scene.add(raster);
const grid=new THREE.GridHelper(2000,40,'#82987b','#a8b89d');grid.position.y=-.6;grid.material.transparent=true;grid.material.opacity=.19;grid.material.depthWrite=false;grid.renderOrder=2;scene.add(grid);
const textureReady=new Promise(resolve=>new THREE.TextureLoader().load(SOURCE.image,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());rasterMaterial.map=t;rasterMaterial.needsUpdate=true;rasterReady=true;resolve(true);},undefined,()=>{$('load-state').textContent='参考影像未能载入，已显示描绘模型。请检查本地资源。';$('load-state').classList.add('error');resolve(false);}));

// Visible roof envelopes are rendered without inventing entrance positions or detailed facades.
for(const feature of BUILDINGS){
  const group=new THREE.Group(),pending=feature.status!=='trace',shape=shapeFor(feature.polygon);
  if(feature.shape==='courtyard'||feature.shape==='library'){
    const ratio=feature.shape==='library'?.48:.57;
    const hole=new THREE.Path();[...feature.polygon].reverse().forEach(([px,py],i)=>{const p=[feature.center[0]+(px-feature.center[0])*ratio,feature.center[1]+(py-feature.center[1])*ratio];const [x,z]=toWorld(p);i?hole.lineTo(x,-z):hole.moveTo(x,-z);});hole.closePath();shape.holes.push(hole);
  }
  const height=pending?Math.min(feature.height,8):feature.height;
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:1});geometry.rotateX(-Math.PI/2);
  const material=new THREE.MeshStandardMaterial({color:pending?STATUS[feature.status].color:'#eef0df',roughness:.88,transparent:pending,opacity:pending?.13:1,depthWrite:!pending});
  const mesh=new THREE.Mesh(geometry,material);mesh.position.y=.4;mesh.castShadow=!pending;mesh.receiveShadow=true;group.add(mesh);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:pending?STATUS[feature.status].color:'#6d8774',transparent:true,opacity:pending?.28:.46}));edges.position.y=.4;group.add(edges);
  group.add(worldOutline(feature.polygon,STATUS[feature.status].color,.52,pending));
  if(pending)group.add(worldOutline(feature.polygon,STATUS[feature.status].color,height+.5,true));
  if(feature.shape==='library'){
    const inner=feature.polygon.map(([x,y])=>[feature.center[0]+(x-feature.center[0])*.44,feature.center[1]+(y-feature.center[1])*.44]);group.add(flatPolygon(inner,'#a4b8aa',12));
  }
  group.userData.body=mesh;group.userData.defaultColor=material.color.getHex();group.userData.pending=pending;
  (pending?layers.pending:layers.buildings).add(group);register(feature,group,[mesh]);
}
const lakeGroup=new THREE.Group(),water=flatPolygon(LAKE.polygon,'#7ca8a1',.03);lakeGroup.add(water,worldOutline(LAKE.polygon,'#6b9584',.18));LAKE.islands.forEach(p=>lakeGroup.add(flatPolygon(p,'#a8ba8f',.2)));layers.landscape.add(lakeGroup);register(LAKE,lakeGroup,[water]);

for(const road of ROADS){
  const points=road.points.map(toWorld),group=new THREE.Group();group.name=road.id;
  if(road.status==='inferred'){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(([x,z])=>new THREE.Vector3(x,.7,z))),new THREE.LineDashedMaterial({color:'#bb904d',dashSize:5,gapSize:3}));line.computeLineDistances();group.add(line);layers.pending.add(group);continue;
  }
  const asphalt=new THREE.MeshStandardMaterial({color:road.external?'#a0a79a':'#b2b9a8',roughness:1}),curb=new THREE.MeshStandardMaterial({color:'#d9dfcc',roughness:1});
  for(let i=1;i<points.length;i++){
    const [x0,z0]=points[i-1],[x1,z1]=points[i],length=Math.hypot(x1-x0,z1-z0),angle=-Math.atan2(z1-z0,x1-x0);
    for(const [width,y,mat] of [[road.width+1.5,.02,curb],[road.width,.14,asphalt]]){const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,.12,width),mat);mesh.position.set((x0+x1)/2,y,(z0+z1)/2);mesh.rotation.y=angle;mesh.receiveShadow=true;group.add(mesh);}
  }
  for(const [x,z] of points){const joint=new THREE.Mesh(new THREE.CircleGeometry(road.width/2,16),asphalt);joint.rotation.x=-Math.PI/2;joint.position.set(x,.21,z);joint.receiveShadow=true;group.add(joint);}
  layers.roads.add(group);
}

function roundedShape(w,d,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);return s;}
function localSurface(shape,color,y){const geometry=new THREE.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:1}));mesh.position.y=y;mesh.receiveShadow=true;return mesh;}
for(const feature of FIELDS){
  const group=new THREE.Group(),[x,z]=toWorld(feature.center),w=feature.size[0]*METERS_PER_PIXEL,d=feature.size[1]*METERS_PER_PIXEL;group.position.set(x,0,z);group.rotation.y=-displayAngle(feature.angle)*Math.PI/180;
  const outer=localSurface(roundedShape(w,d,feature.kind==='track'?w*.46:1),'#bc9680',.17);group.add(outer);
  if(feature.kind==='track'){
    group.add(localSurface(roundedShape(w-13,d-13,(w-13)*.46),'#98b183',.2));
    for(const inset of [2,4,6]){const coords=roundedShape(w-inset,d-inset,(w-inset)*.46).getPoints(70).map(p=>new THREE.Vector3(p.x,.25,-p.y));group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(coords),new THREE.LineBasicMaterial({color:'#ebe7ce',transparent:true,opacity:.8})));}
    const lines=[[-w*.26,0,w*.26,0],[-w*.26,-d*.28,w*.26,-d*.28],[-w*.26,d*.28,w*.26,d*.28],[-w*.26,-d*.28,-w*.26,d*.28],[w*.26,-d*.28,w*.26,d*.28]];
    for(const [x0,z0,x1,z1] of lines)group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0,.26,z0),new THREE.Vector3(x1,.26,z1)]),new THREE.LineBasicMaterial({color:'#e8edd5'})));
  }else{
    const cols=feature.id==='east-courts'?6:3;
    for(let i=0;i<cols;i++){const court=localSurface(roundedShape(w/cols*.78,d*.78,.4),'#91a786',.2);court.position.x=-w/2+(i+.5)*w/cols;group.add(court);const rect=rectangle(court.position.x,0,w/cols*.69,d*.69,0).map(([x,z])=>new THREE.Vector3(x,.28,z));group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rect),new THREE.LineBasicMaterial({color:'#d8dfc8'})));}
  }
  layers.landscape.add(group);register(featureMap.get(feature.id),group,[outer]);
}
for(const feature of MARKERS){
  const group=new THREE.Group(),[x,z]=toWorld(feature.center);group.position.set(x,1,z);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(4,4,1,24),new THREE.MeshStandardMaterial({color:'#bd9452',transparent:true,opacity:.7}));group.add(mesh);
  const circle=new THREE.Mesh(new THREE.RingGeometry(6,6.8,40),new THREE.MeshBasicMaterial({color:'#bd9452',side:THREE.DoubleSide}));circle.rotation.x=-Math.PI/2;group.add(circle);layers.pending.add(group);register(feature,group,[mesh]);
}

const selection=new THREE.Group();scene.add(selection);
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function selectFeature(id){
  const feature=featureMap.get(id);if(!feature)return;selectedId=id;
  for(const [key,group] of featureObjects){const body=group.userData.body;if(body)body.material.color.setHex(key===id&&!group.userData.pending?0xe4cea3:group.userData.defaultColor);}
  while(selection.children.length){const child=selection.children[0];selection.remove(child);child.geometry?.dispose();child.material?.dispose();}
  const polygon=feature.polygon||(feature.size?rectangle(...feature.center,...feature.size,feature.angle||0):null);
  if(polygon)selection.add(worldOutline(polygon,'#ad813a',.9,true));
  const status=STATUS[feature.status]||STATUS.trace;
  $('feature-status').textContent=status.label;$('feature-status').style.color=status.color;$('feature-status').style.background=status.color+'16';
  $('feature-name').textContent=feature.name;
  $('feature-note').textContent=feature.note||status.description;
  $('feature-metrics').replaceChildren();
  const [x,z]=toWorld(feature.center);
  const metrics=[['平面 X · 向东',`${x.toFixed(0)} m ≈`],['平面 Y · 向北',`${(-z).toFixed(0)} m ≈`]];
  if(feature.size){metrics.push(['包络宽 × 深',`${Math.round(feature.size[0]*METERS_PER_PIXEL)} × ${Math.round(feature.size[1]*METERS_PER_PIXEL)} m ≈`]);const angle=displayAngle(feature.angle||0);metrics.push(['旋角 / 图书馆坐标基准',Math.abs(angle)<1e-8?'0° · 轴线对齐':`${angle<0?'向北':'向南'} ${Math.abs(angle).toFixed(0)}°`]);}
  if(feature.id==='library')metrics.push(['正面方向','正南 · 用户确认'],['全图处理','绕图书馆统一转正']);
  else metrics.push(['坐标基准','图书馆包络中心'],['定位检验','尚未实测']);
  for(const [name,value] of metrics){const wrap=document.createElement('div');wrap.className='metric';const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;wrap.append(dt,dd);$('feature-metrics').append(wrap);}
  $('feature-basis').textContent=(feature.id==='library'?REFERENCE.note+' ':'')+feature.geometryBasis+' '+(feature.status==='trace'?'楼号结合2025.09导览图核对；其余地标的相对关系仍属初描。':'');
  $('clear-feature').hidden=!reviewed[id];$('review-feedback').textContent=reviewed[id]?'已标记：此处位置或对应关系仍有偏差。':'';
  labelElements.forEach((el,key)=>el.classList.toggle('selected',key===id));
}
function resize(){const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);const halfW=viewSpan/2,halfH=halfW/(w/h);camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;camera.updateProjectionMatrix();}
function orientCamera(target=controls.target.clone()){
  camera.up.set(0,viewMode==='plan'?0:1,viewMode==='plan'?-1:0);
  camera.position.copy(target).add(viewMode==='plan'?new THREE.Vector3(0,1200,0):new THREE.Vector3(50,880,640));
  camera.lookAt(target);controls.target.copy(target);controls.enableRotate=viewMode!=='plan';controls.mouseButtons.LEFT=viewMode==='plan'?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;controls.update();
  $('view-plan').classList.toggle('active',viewMode==='plan');$('view-3d').classList.toggle('active',viewMode==='3d');$('view-plan').setAttribute('aria-pressed',String(viewMode==='plan'));$('view-3d').setAttribute('aria-pressed',String(viewMode==='3d'));
  $('map-hint').textContent=viewMode==='plan'?'滚轮缩放 · 拖动平移 · 点击地标看依据':'拖动旋转 · 滚轮缩放 · 右键平移';
}
function focusZone(id){const view=VIEWS[id];if(!view)return;activeZone=id;viewSpan=view.span;let center=view.center;if(id==='all'){const corners=[[0,0],[SOURCE.width,0],[SOURCE.width,SOURCE.height],[0,SOURCE.height]].map(toWorld);const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1]);viewSpan=Math.max(Math.max(...xs)-Math.min(...xs),(Math.max(...zs)-Math.min(...zs))*stage.clientWidth/stage.clientHeight)*1.08;center=[SOURCE.width/2,SOURCE.height/2];}camera.zoom=1;resize();const [x,z]=toWorld(center);orientCamera(new THREE.Vector3(x,0,z));document.querySelectorAll('[data-zone]').forEach(b=>b.classList.toggle('active',b.dataset.zone===id));const focusId={core:'library',east:$('show-pending').checked?'dorm-14':'canteen',west:'teaching1',all:'library'}[id];selectFeature(focusId);}
function focusFeature(id){const f=featureMap.get(id);if(!f)return;if(f.status!=='trace'&&!$('show-pending').checked){$('show-pending').checked=true;layers.pending.visible=true;}
  const [x,z]=toWorld(f.center);viewSpan=440;camera.zoom=1;resize();orientCamera(new THREE.Vector3(x,0,z));activeZone=null;document.querySelectorAll('[data-zone]').forEach(b=>b.classList.remove('active'));selectFeature(id);
  if(innerWidth<=720)$('inspector').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
for(const feature of features){const label=document.createElement('button');label.type='button';label.className='map-label'+(feature.status!=='trace'?' pending':'');label.dataset.featureId=feature.id;label.textContent=feature.shortName||feature.name;label.setAttribute('aria-label',feature.name+'，查看定位依据');label.addEventListener('click',()=>{if(!measuring)selectFeature(feature.id);});$('map-labels').append(label);labelElements.set(feature.id,label);}
const project=(pixel,height=0)=>{const [x,z]=toWorld(pixel);const p=new THREE.Vector3(x,height,z).project(camera);return{x:(p.x+1)*stage.clientWidth/2,y:(1-p.y)*stage.clientHeight/2,z:p.z};};
function updateLabels(){
  const occupied=[],w=stage.clientWidth,h=stage.clientHeight,show=$('show-labels').checked;
  const ordered=[...features].sort((a,b)=>(b.id===selectedId?100:b.kind==='dorm'?1:10)-(a.id===selectedId?100:a.kind==='dorm'?1:10));
  for(const feature of ordered){const el=labelElements.get(feature.id),isSelected=feature.id===selectedId;
    if(!show||measuring||(feature.status!=='trace'&&!layers.pending.visible)){el.hidden=true;continue;}
    const p=project(feature.center,viewMode==='3d'?(feature.height||0)+3:3),tw=el.offsetWidth||Math.max(34,el.textContent.length*10+14),th=24;
    const box={x:p.x-tw/2,y:p.y-th,w:tw,h:th};
    let hidden=p.z<-1||p.z>1||p.x<12||p.x>w-12||p.y<18||p.y>h-65;
    if(!isSelected){if(p.x<Math.min(430,w-45)&&p.y<(w<720?180:200))hidden=true;if(p.x>w-190&&p.y<95)hidden=true;if(occupied.some(b=>box.x<b.x+b.w+8&&box.x+box.w+8>b.x&&box.y<b.y+b.h+5&&box.y+box.h+5>b.y))hidden=true;}
    el.hidden=hidden;if(!hidden){el.style.left=p.x+'px';el.style.top=p.y+'px';occupied.push(box);}
  }
}
const queueIds=['teaching3','teaching2','dorm-14','dorm-13','teaching4','gym','gate'];
for(const id of queueIds){const f=featureMap.get(id),button=document.createElement('button');button.className='review-queue-item';button.type='button';button.dataset.queueId=id;const text=document.createElement('span'),name=document.createElement('span'),desc=document.createElement('small'),arrow=document.createElement('span');name.textContent=f.shortName;desc.textContent=id==='teaching3'?'斜向中庭与二教的位置关系':id==='teaching2'?'楼间距与道路接入':STATUS[f.status].label;arrow.textContent='↗';text.append(name,desc);button.append(text,arrow);button.addEventListener('click',()=>focusFeature(id));$('review-queue').append(button);}
$('trace-count').textContent=BUILDINGS.filter(f=>f.status==='trace').length;$('pending-count').textContent=BUILDINGS.filter(f=>f.status!=='trace').length+MARKERS.length;
$('raster-opacity').addEventListener('input',e=>{const n=Number(e.target.value);rasterMaterial.opacity=n/100;$('opacity-value').textContent=n+'%';});
$('show-roads').addEventListener('change',e=>layers.roads.visible=e.target.checked);
$('show-pending').addEventListener('change',e=>{layers.pending.visible=e.target.checked;if(!e.target.checked&&featureMap.get(selectedId).status!=='trace')selectFeature('library');});
$('view-plan').addEventListener('click',()=>{viewMode='plan';orientCamera();});$('view-3d').addEventListener('click',()=>{viewMode='3d';orientCamera();});
document.querySelectorAll('[data-zone]').forEach(b=>b.addEventListener('click',()=>focusZone(b.dataset.zone)));
$('guide-open').addEventListener('click',()=>$('guide-dialog').showModal());$('guide-close').addEventListener('click',()=>$('guide-dialog').close());$('guide-dialog').addEventListener('click',e=>{if(e.target===$('guide-dialog'))$('guide-dialog').close();});
function saveReview(){try{localStorage.setItem('campus-calibration-review-v1',JSON.stringify(reviewed));savedStatus();return true;}catch{$('save-state').textContent='浏览器未允许保存；请导出本轮记录。';return false;}}
$('flag-feature').addEventListener('click',()=>{reviewed[selectedId]={id:selectedId,name:featureMap.get(selectedId).name,flag:'position-or-identity-needs-review',markedAt:new Date().toISOString()};saveReview();selectFeature(selectedId);});
$('clear-feature').addEventListener('click',()=>{delete reviewed[selectedId];saveReview();selectFeature(selectedId);});
$('export-review').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({version:'0.2',exportedAt:new Date().toISOString(),scope:'Library-aligned rigid rotation; not survey acceptance.',reference:REFERENCE,source:SOURCE,estimatedMetersPerPixel:METERS_PER_PIXEL,flags:Object.values(reviewed),unresolved:features.filter(f=>f.status!=='trace').map(f=>({id:f.id,name:f.name,status:f.status,note:f.note||f.geometryBasis})),surveyAcceptedCount:0},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='campus-position-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
function clearMeasure(){while(layers.measure.children.length){const c=layers.measure.children[0];layers.measure.remove(c);c.geometry?.dispose();c.material?.dispose();}measurePoints=[];}
$('measure-button').addEventListener('click',()=>{measuring=!measuring;$('measure-button').classList.toggle('active',measuring);$('measure-button').setAttribute('aria-pressed',String(measuring));$('measure-button').textContent=measuring?'结束量距':'⌁ 两点量距';$('measurement').hidden=!measuring;$('measurement').textContent='依次点击两个地面位置';stage.style.cursor=measuring?'crosshair':'';if(!measuring)clearMeasure();});
function addMeasure(point){if(measurePoints.length===2)clearMeasure();measurePoints.push(point.clone());const dot=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,8),new THREE.MeshBasicMaterial({color:'#b28340'}));dot.position.copy(point).y=2;layers.measure.add(dot);
  if(measurePoints.length===2){const a=measurePoints[0],b=measurePoints[1],line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x,2,a.z),new THREE.Vector3(b.x,2,b.z)]),new THREE.LineDashedMaterial({color:'#976e35',dashSize:4,gapSize:2}));line.computeLineDistances();layers.measure.add(line);$('measurement').textContent=`≈ ${a.distanceTo(b).toFixed(1)} m · 瓦片尺度估算，非实测`;}else $('measurement').textContent='已选起点，再点一个地面位置';
}
let down=null;canvas.addEventListener('pointerdown',e=>down={x:e.clientX,y:e.clientY,button:e.button});
canvas.addEventListener('pointerup',e=>{if(!down||down.button!==0||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;down=null;const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
  if(measuring){const p=new THREE.Vector3();if(raycaster.ray.intersectPlane(groundPlane,p))addMeasure(p);return;}
  const hits=raycaster.intersectObjects(pickables.filter(m=>{let o=m;while(o){if(!o.visible)return false;o=o.parent;}return true;}));if(hits[0])selectFeature(hits[0].object.userData.featureId);
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
new ResizeObserver(resize).observe(stage);focusZone('core');selectFeature('library');savedStatus();
function render(){requestAnimationFrame(render);controls.update();renderer.render(scene,camera);if((renderCount++%2)===0){updateLabels();const width=100/(camera.right-camera.left)*stage.clientWidth*camera.zoom;$('scale-line').style.width=Math.max(10,Math.min(230,width))+'px';$('scale-line').parentElement.querySelector('b').textContent=width>230?`${Math.round(100*230/width)} m ≈`:'100 m ≈';const dir=camera.position.clone().sub(controls.target);$('compass-arrow').style.transform=`rotate(${-Math.atan2(dir.x,dir.z)*180/Math.PI}deg)`;}}
render();
textureReady.then(ok=>{if(ok)$('load-state').hidden=true;document.body.dataset.ready='true';});
window.calibrationAtlas={version:'0.2',getState:()=>({ready:rasterReady,projection:viewMode,zone:activeZone,selectedId,referenceRotationDegrees:REFERENCE.rotationDegrees,libraryDisplayAngleDegrees:displayAngle(REFERENCE.sourceAngleDegrees),libraryFront:REFERENCE.front,buildingCount:BUILDINGS.length,dormCount:BUILDINGS.filter(f=>f.kind==='dorm').length,traceCount:BUILDINGS.filter(f=>f.status==='trace').length,pendingVisible:layers.pending.visible,roadsVisible:layers.roads.visible,opacity:rasterMaterial.opacity,metersPerPixel:METERS_PER_PIXEL,surveyAcceptedCount:0,reviewFlags:Object.keys(reviewed),measureCount:measurePoints.length,measuredDistance:measurePoints.length===2?measurePoints[0].distanceTo(measurePoints[1]):null}),projectPixel:project,toWorld,toPixel};
