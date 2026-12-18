import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createNightArchitecture } from './night-architecture.js';
import { createNightLandscape } from './night-landscape.js';

// One appearance controller for the existing map. No layout or entrance edit.
export function createNightStyle({campus,renderer}) {
  const architecture=createNightArchitecture({campus});
  const landscape=createNightLandscape({campus});
  const materials=[],converted=new Map(),plainDormConverted=new Map();
  const materialRole=new Map();
  const stoneTexture=surfaceTexture('stone'),asphaltTexture=surfaceTexture('asphalt');
  const originals=[];campus.root.traverse(object=>{if(object.isMesh&&!object.userData.visualOnly)originals.push(object);});
  for(const object of originals){
    let plainDormSurface=false;for(let node=object;node;node=node.parent){if(['dormitory','dorm-hall'].includes(node.userData.category)){plainDormSurface=true;break;}}
    const conversionCache=plainDormSurface?plainDormConverted:converted;
    const sourceList=Array.isArray(object.material)?object.material:[object.material];
    const target=sourceList.map(original=>{
      if(!original||original.userData.nightWindow||original.userData.nightRoof||!original.isMeshLambertMaterial||object===campus.water.mesh)return original;
      if(conversionCache.has(original))return conversionCache.get(original);
      let role='stone';
      const color=original.color??new THREE.Color(0xffffff),hsl={};color.getHSL(hsl);
      if(hsl.h>.19&&hsl.h<.45&&hsl.s>.16)role='green';
      else if(hsl.l<.24)role='dark';
      else if(hsl.h<.13&&hsl.s>.25)role='brick';
      if(original===campus.mats?.road)role='road';
      if(original===campus.mats?.curb)role='paving';
      const replacement=new THREE.MeshPhongMaterial({color:color.clone(),specular:role==='road'?0x33536a:0x183048,shininess:role==='road'?38:role==='green'?5:15,
        map:original.map??(role==='stone'&&!plainDormSurface?stoneTexture:role==='road'?asphaltTexture:null),side:original.side,
        transparent:original.transparent,opacity:original.opacity,vertexColors:original.vertexColors,flatShading:false,
        emissive:original.emissive?.clone()??new THREE.Color(0),emissiveIntensity:original.emissiveIntensity??0});
      replacement.name='night-surface-'+role;replacement.userData={...original.userData,nightSurface:true};
      if(original.onBeforeCompile)replacement.onBeforeCompile=original.onBeforeCompile;
      conversionCache.set(original,replacement);materialRole.set(replacement,{role,color:color.clone()});materials.push(replacement);
      return replacement;
    });
    object.material=Array.isArray(object.material)?target:target[0];
  }
  // Single 384px planar reflection, throttled and culled outside the lake view.
  const water=campus.water.mesh,lake=campus.lakeLandscape.group;
  const mirrorGeometry=water.geometry.clone();mirrorGeometry.rotateX(Math.PI/2);
  const mirror=new Reflector(mirrorGeometry,{color:0x173b58,textureWidth:384,textureHeight:384,clipBias:.004});
  mirror.name='night-lake-reflection';mirror.rotation.x=-Math.PI/2;mirror.position.y=.216;
  mirror.userData.visualOnly=true;mirror.material.uniforms.uCampusTime={value:0};
  mirror.material.uniforms.uCampusWater={value:new THREE.Color(0x0b2538)};
  mirror.material.uniforms.uCampusNight={value:1};
  mirror.material.vertexShader='varying vec3 vCampusWaterLocal;\n'+mirror.material.vertexShader;
  mirror.material.vertexShader=mirror.material.vertexShader.replace('void main() {','void main() { vCampusWaterLocal=position;');
  mirror.material.fragmentShader='uniform float uCampusTime; uniform vec3 uCampusWater; uniform float uCampusNight; varying vec3 vCampusWaterLocal;\n'+mirror.material.fragmentShader;
  mirror.material.fragmentShader=mirror.material.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',
    'vec4 warpedUv=vUv; warpedUv.x += sin(vCampusWaterLocal.y*3.4+uCampusTime*.7)*.00035*warpedUv.w; warpedUv.y += cos(vCampusWaterLocal.x*2.7-uCampusTime*.55)*.00025*warpedUv.w; vec4 base=texture2DProj(tDiffuse,warpedUv);');
  mirror.material.fragmentShader=mirror.material.fragmentShader.replace('vec4( blendOverlay( base.rgb, color ), 1.0 )',
    'vec4(mix(uCampusWater,base.rgb,0.26+uCampusNight*0.20)+vec3(0.004,0.011,0.018)*(0.5+0.5*sin(vCampusWaterLocal.y*6.0+sin(vCampusWaterLocal.x*3.0)+uCampusTime)),1.0)');
  const reflectedRender=mirror.onBeforeRender;let reflectionFrame=0;
  mirror.onBeforeRender=function(...args){if(++reflectionFrame%4===1)reflectedRender.apply(this,args);};
  lake.add(mirror);
  // The actual lake material remains beneath the reflection so changing style
  // never alters shoreline, bridge or island geometry.
  const lakePosition=new THREE.Vector3();
  const accentParts=[];
  const cube=new THREE.BoxGeometry(1,1,1),matrix=new THREE.Matrix4(),dummy=new THREE.Object3D();
  const ringMat=new THREE.MeshBasicMaterial({color:0x83daff,toneMapped:false,transparent:true,opacity:.6});
  const ringGlow=new THREE.MeshBasicMaterial({color:0x83daff,toneMapped:false,transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false});
  // Outline only the existing, photo-evidenced entrance grass island.
  const island=campus.groundAreas.find(o=>o.name==='south-entry-turf');
  if(island){
    const points=island.userData.points;
    for(const [name,mat,radius]of [['entry-island-light',ringMat,.045],['entry-island-glow',ringGlow,.20]]){
      const parts=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];parts.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,length:Math.hypot(b[0]-a[0],b[1]-a[1]),angle:Math.atan2(b[0]-a[0],b[1]-a[1])});}
      const mesh=new THREE.InstancedMesh(cube,mat,parts.length);parts.forEach((p,i)=>{dummy.position.set(p.x,.27,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.set(radius,.025,p.length+.02);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
      mesh.name=name;mesh.userData.visualOnly=true;campus.root.add(mesh);accentParts.push(mesh);
    }
  }
  let current={mode:'cool',night:1,accent:0x83daff,window:0xffdda5};
  function setTheme(theme){
    current={...current,...theme};architecture.setTheme(current);landscape.setTheme(current);
    const warm=current.mode==='warm',n=current.night;
    for(const material of materials){
      const {role,color}=materialRole.get(material);
      if(material.userData.daylightBounce){
        material.emissive.copy(color);
        material.emissiveIntensity=material.userData.daylightBounce*(1-n);
      }
      if(role==='green')material.color.copy(color).lerp(new THREE.Color(warm?0x4e5e3a:0x25453b),.42*n);
      else if(role==='road')material.color.set(warm?0x615852:0x49647b);
      else if(role==='paving')material.color.copy(color).lerp(new THREE.Color(warm?0x92806e:0x77899b),.72*n);
      else if(role==='stone')material.color.copy(color).lerp(new THREE.Color(warm?0xb5a18e:0x8cabc7),.26*n);
      else if(role==='brick')material.color.copy(color).lerp(new THREE.Color(warm?0x765143:0x435369),.30*n);
      else material.color.copy(color).lerp(new THREE.Color(warm?0x303134:0x233541),.20*n);
    }
    ringMat.color.set(current.accent).multiplyScalar(1.6);ringMat.opacity=.12+n*.74;
    ringGlow.color.set(current.accent);ringGlow.opacity=n*.12;
    mirror.material.uniforms.uCampusWater.value.set(warm?0x242c38:0x0b2538);
    mirror.material.uniforms.uCampusNight.value=n;
    water.material.color.set(water.material.userData.studioColor ?? (warm?0x3c5056:0x21465b));
    if (water.material.userData.studioColor) mirror.material.uniforms.uCampusWater.value.copy(water.material.color);
  }
  const stats={...architecture.stats,...landscape.stats,surfaceMaterials:materials.length,planarReflections:1,reflectionTexture:384};
  function update(elapsed,camera){
    architecture.update(elapsed);landscape.update(elapsed,camera);
    mirror.material.uniforms.uCampusTime.value=elapsed;
    lake.getWorldPosition(lakePosition);mirror.visible=!camera||camera.position.distanceTo(lakePosition)<550;
  }
  setTheme(current);
  return {architecture,landscape,mirror,stats,setTheme,update,get theme(){return current;}};
}
function surfaceTexture(kind){
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const index=(y*size+x)*4,noise=((x*29+y*17+x*y*3)%23)-11;
    const line=kind==='stone'&&(x%32===0||y%32===0);
    const value=(kind==='stone'?line?186:240:208)+noise;
    data[index]=data[index+1]=data[index+2]=value;data[index+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(kind==='stone'?3:42,kind==='stone'?3:42);texture.generateMipmaps=true;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.needsUpdate=true;
  return texture;
}
