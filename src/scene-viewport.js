import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStudioModel } from './models.js';
import { classroomModel } from './classroom-model.js';
import { buildingEditor } from './scene-edits.js';

export function studioViewport(canvas) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const camera=new THREE.PerspectiveCamera(34,1,.04,3000), controls=new OrbitControls(camera,canvas);
  // Permit a true underside inspection for the independent building pages.
  controls.maxPolarAngle=Math.PI*.495;controls.minPolarAngle=.02;controls.zoomToCursor=true;
  const sun=new THREE.DirectionalLight('#fff2d8',2.04), hemi=new THREE.HemisphereLight('#f4fbff','#bbcccb',1.65);
  const fill=new THREE.DirectionalLight('#d0e9ff',.62);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.024;sun.shadow.bias=-.00015;
  let model,scene,group,center,radius,front,ground,frame=0,room=false,structureMode='complete';
  function draw() {
    if(!frame) frame=requestAnimationFrame(()=>{ frame=0;if(scene){renderer.render(scene,camera);canvas.dataset.ready='true';} });
  }
  function position(view='perspective') {
    if(!group)return;
    const angles={stairs:.148,lake:-Math.PI/2,site:-.42,perspective:room?.49:.64,back:Math.PI};
    const elevations={stairs:.50,site:.84,lake:.11,front:model.item?.id==='canteen' ? 0.035 : model.site ? 0.15 : 0.12,top:1.569,bottom:-1.25,back:.2,perspective:room?.62:.49};
    const dining=['southDining','canteen'].includes(model.item?.id);
    if(dining){
      Object.assign(angles,{entry:.024,front:0,south:0,north:Math.PI,east:Math.PI/2-front,west:-Math.PI/2-front,left:Math.PI/2,right:-Math.PI/2,back:Math.PI,perspective:.22,section:0});
      Object.assign(elevations,{entry:.025,front:.035,south:.035,north:.035,east:.035,west:.035,left:.035,right:.035,back:.035,perspective:.24,section:.045,stairs:.28});
    }
    const canteen=group.userData.modelFamily==='photo-canteen';
    if(canteen){
      // Cardinal buttons use the map axes. Front and back follow the parcel.
      Object.assign(angles,{south:-front,north:Math.PI-front,left:-Math.PI/2,right:Math.PI/2,
        perspective:.32,stairs:.25,section:-.18});
      Object.assign(elevations,{perspective:structureMode==='exploded'?.21:.042,stairs:.146,
        front:.011,back:.024,section:.131,north:.13,south:.13,east:.13,west:.13,bottom:-1.55});
    }
    const teachingPair=group.userData.modelFamily==='photo-teaching-pair';
    const fifth=group.userData.modelFamily==='photo-teaching-five';
    if(fifth){
      Object.assign(angles,{perspective:.50,stairs:0,left:-Math.PI/2,right:Math.PI/2,court:.16,gallery:.065});
      Object.assign(elevations,{perspective:.31,front:.045,back:.075,stairs:-.036,left:.10,right:.10,court:1.12,gallery:.25});
    }
    if(teachingPair){
      Object.assign(angles,{perspective:-.65,stairs:-.42});
      Object.assign(elevations,{perspective:.046,front:.026,back:.026,stairs:.27});
    }
    const training=group.userData.modelFamily==='training-courtyard';
    const portal=training && group.getObjectByName(model.item.id+'-portico');
    if(training){
      const [dx,dz]=group.userData.entrance.direction;
      // The campus-facing long elevation is perpendicular to the short portico end.
      Object.assign(angles,{perspective:-.205,front:0,back:Math.PI,top:-Math.PI/2,end:0});
      Object.assign(elevations,{perspective:.085,front:.033,back:.033,end:.18});
    }
    const angle=front+(angles[view]??0), elevation=elevations[view]??.49;
    const direction=new THREE.Vector3(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation));
    const stair=view==='stairs' && model.site && group.getObjectByName('library-left-turning-stair');
    const localFrame=(teachingPair || fifth) && group.getObjectByName(model.item.id+(view==='stairs'?'-recessed-stair':fifth && view==='court'?'-court-focus':fifth && view==='gallery'?'-gallery-focus':'-parcel'));
    const entrance=dining && ['entry','west'].includes(view) && group.getObjectByName('GEO-侧入口');
    const trainingEnd=training&&view==='end';
    const recessedStair=dining && model.item?.id==='canteen' && view==='stairs' && group.getObjectByName('canteen-recessed-stair-focus');
    const subject=trainingEnd?portal:entrance || localFrame || stair || recessedStair || (canteen?group:null);
    camera.clearViewOffset();
    camera.fov=dining ? (view==='top'?5:view==='bottom'?6:view==='stairs'?22:view==='section'?15:19) : training&&trainingEnd?24 : fifth ? (view==='stairs'?34:view==='perspective'?24:view==='court'?28:view==='gallery'?48:12) : localFrame ? (view==='stairs'?25:14.6) : stair?10:34;
    let fitX=.83,fitY=.73;
    if(fifth){
      fitX=view==='stairs' ? .985 : .94;
      fitY=canvas.clientHeight<510 ? .62 : .74;
      group.updateWorldMatrix(true,true);
    }
    if(canteen){
      camera.fov=view==='stairs'?21:['front','back','top','bottom'].includes(view)?4.5:10;
      const toolbar=canvas.closest('.stage')?.querySelector('.toolbar');
      const top=toolbar?56:0,bottom=toolbar?toolbar.offsetHeight+32:0;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      fitX=.93;fitY=.92*Math.max(.35,1-(top+bottom)/h);
      if(toolbar)camera.setViewOffset(w,h,0,(bottom-top)/2,w,h);
      group.updateWorldMatrix(true,true);
    }
    if(training){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const top=canvas.closest('.training-stage') ? (w<620?103:76) : (h<520?82:110);
      const bottom=h<520?68:99;
      fitX=.955;fitY=.96*Math.max(.42,1-(top+bottom)/h);
      camera.setViewOffset(w,h,0,(bottom-top)/2,w,h);
      if(trainingEnd)fitY=.72;
      group.updateWorldMatrix(true,true);
      if(model.companion)model.companion.updateWorldMatrix(true,true);
    }
    const half=THREE.MathUtils.degToRad(camera.fov/2), tanY=Math.tan(half)*fitY, tanX=Math.tan(half)*fitX*camera.aspect;
    const right=new THREE.Vector3().crossVectors(camera.up,direction).normalize(), up=new THREE.Vector3().crossVectors(direction,right);
    // Local bounds fit a rotated facade or just the visible stair run.
    const bounds=entrance && view==='west' ? [[0,.55,-16],[6,10.8,.3]] : subject?.userData?.viewBounds;
    const box=subject?new THREE.Box3(...bounds.map(p=>new THREE.Vector3(...p))):new THREE.Box3().setFromObject(group);
    // Whole-building views include both detached wings, not only the active root.
    if(!subject&&training&&model.companion)box.expandByObject(model.companion);
    if(fifth && ['left','right'].includes(view))box.max.z=group.getObjectByName('teaching5-recessed-stair').userData.viewBounds[1][2];
    if(fifth && view==='stairs'){
      // Fit the facade, not the empty air above the projecting stair foot.
      box.max.z=group.getObjectByName('teaching5-parcel').userData.viewBounds[1][2];
      box.min.y-=box.max.y*.07;
    }
    if(canteen && structureMode==='exploded') box.max.y+=group.userData.floorSeparation*(recessedStair?2:3);
    if(canteen && structureMode==='section' && !recessedStair) box.max.y=group.userData.sectionHeight;
    if(view==='site' && model.site)box.expandByObject(model.site);
    center=box.getCenter(new THREE.Vector3());
    if(subject)center.applyMatrix4(subject.matrixWorld);
    let dist=0;
    for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]) {
      const point=new THREE.Vector3(x,y,z);
      if(subject)point.applyMatrix4(subject.matrixWorld);
      point.sub(center);
      dist=Math.max(dist,point.dot(direction)+Math.max(Math.abs(point.dot(right))/tanX,Math.abs(point.dot(up))/tanY));
    }
    // Centre the projected silhouette rather than the pivot of the long courtyard.
    if(portal && view==='perspective'){
      const w=canvas.clientWidth,h=canvas.clientHeight,extents=[];
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const delta=new THREE.Vector3(x,y,z).applyMatrix4(portal.matrixWorld).sub(center);
        extents.push(delta.dot(right)*h/(2*Math.tan(half)*(dist-delta.dot(direction))));
      }
      camera.setViewOffset(w,h,(Math.min(...extents)+Math.max(...extents))/2,camera.view.offsetY,w,h);
    }
    if(dining && !canteen && (view==='top'||view==='bottom'))dist*=1.17;
    if(stair)dist*=.87;
    if(canteen)ground.visible=!['top','bottom'].includes(view);
    controls.target.copy(center);camera.position.copy(center).addScaledVector(direction,dist);
    controls.minDistance=radius*.08;controls.maxDistance=Math.max(radius*45,dist*1.6);
    camera.near=dining || teachingPair || training ? radius*.05 : radius*(model.site?.028:fifth?.009:.002);camera.far=Math.max(radius*85,controls.maxDistance+radius*2);camera.updateProjectionMatrix();controls.update();draw();
  }
  function resize() {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width || !height)return;
    // Supersample the fine louvers and metalwork even on standard DPI displays.
    const ratio=Math.min(2,group?.userData.courtyard?Math.max(devicePixelRatio,Math.sqrt(3400000/(width*height))):devicePixelRatio);
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
    if(group)position(canvas.dataset.view||'perspective');
  }
  function release() {
    if(!scene)return;
    model.dispose();
    const assets=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh) o.dispose();
      if(o.geometry)assets.add(o.geometry);
      for(const mat of [o.material].flat()) if(mat) {assets.add(mat);if(mat.map)assets.add(mat.map);}
    });
    assets.forEach(asset=>asset.dispose());
    scene=null;group=null;
  }
  function load(place,id,design,companionDesign) {
    release();room=!!place.room;
    if(room) model=classroomModel();
    else {
      const source=createStudioModel(id,{photoLibrary:design.photoLibrary===true,libraryRoadWidth:design.libraryRoadWidth,wholeCourtyard:!!companionDesign});
      model={...source,...buildingEditor(source.item.group,source.mats,source.site)};
      if(source.companion){
        const editor=buildingEditor(source.companion,source.mats);
        editor.apply(companionDesign);
        const releaseFirst=model.dispose;
        model.dispose=()=>{releaseFirst();editor.dispose();};
      }
    }
    scene=model.scene;group=model.item.group;controls.maxPolarAngle=id==='canteen'?Math.PI*.98:id==='teaching5'?Math.PI*.56:Math.PI*.495;model.apply(design);
    structureMode='complete';
    const bounds=new THREE.Box3().setFromObject(group);
    if(model.companion)bounds.expandByObject(model.companion);
    center=bounds.getCenter(new THREE.Vector3());radius=bounds.getSize(new THREE.Vector3()).length()/2;
    const focus=model.item.focus;
    front=focus?Math.atan2(focus.position[0]-focus.target[0],focus.position[2]-focus.target[2]):0;
    ground=new THREE.Mesh(new THREE.PlaneGeometry(radius*24,radius*24),new THREE.ShadowMaterial({opacity:.19,color:0x204747}));
    ground.position.copy(center);ground.position.y=model.site?-.10:bounds.min.y-.025;ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
    sun.position.copy(center).addScaledVector(new THREE.Vector3(-1.3,2.4,1.15),radius);
    if(id==='canteen'){
      const key=new THREE.Vector3(1.7,2.2,1.36).applyAxisAngle(new THREE.Vector3(0,1,0),front);
      sun.position.copy(center).addScaledVector(key,radius);
    }
    if(group.userData.modelFamily==='training-courtyard'){
      const [dx,dz]=group.userData.entrance.direction;
      front=Math.atan2(dx,dz);
      const key=new THREE.Vector3(-.91,1.50,1.66).applyAxisAngle(new THREE.Vector3(0,1,0),front);
      sun.position.copy(center).addScaledVector(key,radius);
      ground.visible=false;
    }
    if(group.userData.modelFamily==='photo-teaching-five'){
      const [dx,dz]=group.userData.entrance.direction;
      front=Math.atan2(dx,dz);
      const key=new THREE.Vector3(.86,1.36,1.86).applyAxisAngle(new THREE.Vector3(0,1,0),front);
      sun.position.copy(center).addScaledVector(key,radius);
    }
    if(group.userData.modelFamily==='photo-teaching-pair'){
      // The campus arrival is oblique. Align front/back to the entrance itself.
      const [dx,dz]=group.userData.entrance.direction;
      front=Math.atan2(dx,dz);
      const key=new THREE.Vector3(-.78,1.65,1.55).applyAxisAngle(new THREE.Vector3(0,1,0),front);
      sun.position.copy(center).addScaledVector(key,radius);
    }
    const fifth=id==='teaching5';
    const fillOffset=fifth?new THREE.Vector3(-1.16,.75,-1.24).applyAxisAngle(new THREE.Vector3(0,1,0),front):new THREE.Vector3(1.5,.7,-1);
    fill.intensity=fifth?1.02:.62;
    sun.target.position.copy(center);fill.position.copy(center).addScaledVector(fillOffset,radius);fill.target.position.copy(center);
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:radius*.1,far:radius*6});sun.shadow.camera.updateProjectionMatrix();
    scene.add(hemi,sun,sun.target,fill,fill.target,ground);
    canvas.dataset.model=id;canvas.dataset.view=model.site?'front':'perspective';resize();draw();
    return {roles:model.roles,hasPanes:model.hasPanes};
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);controls.addEventListener('change',draw);
  function structure(mode='complete') {
    if(!group || model?.item?.id!=='canteen') return;
    group.traverse(object=>{
      const {sectionCover,liftIndex}=object.userData;
      if(sectionCover) object.visible=mode!=='section';
      if(liftIndex!==undefined) object.position.y=mode==='exploded'?liftIndex*group.userData.floorSeparation:0;
    });
    structureMode=mode;
    position(canvas.dataset.view);
  }
  return {load,apply(design){model.apply(design);draw();},view(name){canvas.dataset.view=name;position(name);},structure,
    dispose(){observer.disconnect();controls.dispose();cancelAnimationFrame(frame);release();sun.shadow.dispose();renderer.dispose();}};
}
