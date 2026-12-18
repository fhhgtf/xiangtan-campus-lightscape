import * as THREE from 'three';
import { CAMPUS } from './layout.js';

// A visual layer over the saved campus: roots, lamps, roads and buildings keep
// their original coordinates. The forest shares a handful of native meshes.
export function createNightLandscape({ campus }) {
  if (!campus?.root?.isObject3D) throw new TypeError('Night landscape requires a created campus.');
  const group = new THREE.Group(); group.name = 'night-landscape';
  group.userData.visualOnly = true; campus.root.add(group);
  const dummy = new THREE.Object3D();
  const white = new THREE.Color(0xffffff), tint = new THREE.Color();
  const wind = { value: 0 };
  const rootRecords = (campus.trees?.positions || []).map((p, index) => ({
    x:p.x, z:p.z, scale:p.scale, phase:p.phase, sourceIndex:index, baseline:true, heightScale:1.5,
  }));
  const baselineTreeCount=rootRecords.length, addedRoots=[];
  const grassAreas=(CAMPUS.grassAreas||[]).filter(a=>Array.isArray(a.points)&&a.points.length>=3);
  const blockers=campus.colliders||[],gateBlockers=[...(campus.siteExclusions||[]),...(campus.gates?.solidFootprints||[]),...(campus.gates?.pavedExclusions||[])];
  const inside=(x,z,points)=>{let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;};
  const onGrass=(x,z)=>grassAreas.some(a=>inside(x,z,a.points));
  const blocked=(x,z,margin,records)=>records.some(b=>x>b.minX-margin&&x<b.maxX+margin&&z>b.minZ-margin&&z<b.maxZ+margin);
  let seed=0x6ca59013;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const bounds=CAMPUS.campusBounds||{minX:-151,maxX:160,minZ:-94,maxZ:107};
  let plantingAttempts=0;
  while(addedRoots.length<180&&plantingAttempts<18000){
    plantingAttempts++;
    const x=bounds.minX+(bounds.maxX-bounds.minX)*random(),z=bounds.minZ+(bounds.maxZ-bounds.minZ)*random();
    if(!onGrass(x,z)||campus.roadNetwork?.containsPoint(x,z,2.35)||blocked(x,z,2.3,blockers)||blocked(x,z,2.3,gateBlockers))continue;
    if(rootRecords.some(p=>Math.hypot(p.x-x,p.z-z)<4.35))continue;
    // Check the full crown ring stays inside a lawn, not merely the trunk.
    if(Array.from({length:12},(_,i)=>i*Math.PI/6).some(a=>!onGrass(x+Math.cos(a)*2.2,z+Math.sin(a)*2.2)))continue;
    const record={x,z,scale:1.2+random()*.25,phase:random()*Math.PI*2,
      sourceIndex:rootRecords.length,baseline:false,heightScale:.90};
    rootRecords.push(record);addedRoots.push(record);
  }
  const originalCrowns = campus.trees?.mesh;
  const originalTrunks = campus.root.getObjectByName('lawn-tree-trunks');
  if (originalCrowns) originalCrowns.visible = false;
  if (originalTrunks) originalTrunks.visible = false;
  const originalLampHeads = campus.lamps?.heads;
  if (originalLampHeads) originalLampHeads.visible = false;

  function tag(object, role) {
    object.userData.visualOnly = true; object.userData.landscapeRole = role;
    return object;
  }
  function instances(name, geometry, material, parts, role, shadows = false) {
    const mesh = tag(new THREE.InstancedMesh(geometry,material,parts.length),role);
    mesh.name=name;mesh.castShadow=shadows;mesh.receiveShadow=!material.isMeshBasicMaterial;
    parts.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z);
      if(p.quaternion)dummy.quaternion.copy(p.quaternion);else dummy.rotation.set(p.rx||0,p.ry||0,p.rz||0);
      dummy.scale.set(p.w??1,p.h??1,p.d??1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      if(p.color)mesh.setColorAt(i,tint.set(p.color));
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor){mesh.instanceColor.setUsage(THREE.StaticDrawUsage);mesh.instanceColor.needsUpdate=true;}
    mesh.computeBoundingSphere();group.add(mesh);return mesh;
  }
  function segment(parts,a,b,radius,color) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);
    const middle=start.clone().add(end).multiplyScalar(.5);
    parts.push({x:middle.x,y:middle.y,z:middle.z,w:radius,h:direction.length(),d:radius,
      quaternion:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize()),color});
  }
  // Deterministic, mildly irregular round leaf masses. Smooth normals avoid
  // the old single large triangular crown while keeping a modest mesh budget.
  const leafGeometry = new THREE.IcosahedronGeometry(1,1);
  const position=leafGeometry.attributes.position, normals=[], colours=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),length=Math.hypot(x,y,z);
    const nx=x/length,ny=y/length,nz=z/length;
    const noise=Math.sin(nx*17.3+ny*11.4+nz*23.1)*Math.cos(nx*9.7-ny*14.9+nz*8.3);
    const radius=1+noise*.055;
    position.setXYZ(i,nx*radius,ny*radius,nz*radius);
    normals.push(nx,ny,nz);
    const light=.84+(ny+1)*.065+noise*.035;colours.push(light,light,light);
  }
  leafGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  leafGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  leafGeometry.computeBoundingSphere();
  const leafMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.96,metalness:0,
    vertexColors:true,emissive:0x06100c,emissiveIntensity:.22});
  leafMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uCampusLeafWind=wind;
    shader.vertexShader='uniform float uCampusLeafWind;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 leafWorld = modelMatrix * instanceMatrix * vec4(position,1.0);\nfloat leafSway = sin(uCampusLeafWind * .72 + leafWorld.x * .21 + leafWorld.z * .16);\ntransformed.x += leafSway * .018;\ntransformed.z += cos(uCampusLeafWind * .57 + leafWorld.x * .18) * .012;\n#endif');
  };
  leafMaterial.customProgramCacheKey=()=> 'campus-clustered-leaf-wind-v1';
  const woodMaterial=new THREE.MeshStandardMaterial({color:0x64705b,roughness:1});
  const trunkGeometry=new THREE.CylinderGeometry(.76,1,1,7,1);
  const foliage=[],branches=[],shadows=[],willowIndices=new Set();
  const lakeCentre=campus.lakeLandscape?.group?.position;
  if(lakeCentre){
    rootRecords.map(p=>({p,d:Math.hypot(p.x-lakeCentre.x,p.z-lakeCentre.z)}))
      .filter(record=>record.d<48).sort((a,b)=>a.d-b.d).slice(0,5)
      .forEach(record=>willowIndices.add(record.p.sourceIndex));
  }
  const crownPalette=[0x36644b,0x3e7050,0x477b56,0x527f59,0x436d4b,0x5c865b];
  rootRecords.forEach(p=>{
    const s=p.scale,hs=s*(p.heightScale||1),willow=willowIndices.has(p.sourceIndex),height=willow?3.2:3.05;
    segment(branches,[p.x,.035,p.z],[p.x+.035*s,2.7*hs,p.z],.12*s,0x7d826a);
    for(let arm=0;arm<4;arm++){
      const a=p.phase+arm*Math.PI*.5;
      segment(branches,[p.x,1.55*hs,p.z],[p.x+Math.cos(a)*.70*s,height*hs,p.z+Math.sin(a)*.70*s],.058*s,0x8b8b70);
    }
    const lobes=willow?8:11;
    for(let lobe=0;lobe<lobes;lobe++){
      const angle=p.phase+lobe*2.39996323,ring=lobe<6?.66:lobe<10?.43:0;
      const y=lobe<6?3.04:lobe<10?3.91:4.40;
      const radius=lobe<6?.75:lobe<10?.68:.57;
      foliage.push({x:p.x+Math.cos(angle)*ring*s,y:y*hs,z:p.z+Math.sin(angle)*ring*s,
        w:radius*s,h:(willow?.70:.86)*hs,d:radius*s,ry:angle,color:crownPalette[(p.sourceIndex*3+lobe)%crownPalette.length]});
    }
    if(willow){
      for(let strand=0;strand<12;strand++){
        const a=p.phase+strand/12*Math.PI*2,r=(strand%3===0?1.00:1.10)*s;
        foliage.push({x:p.x+Math.cos(a)*r,y:(2.75+(strand%3)*.10)*hs,z:p.z+Math.sin(a)*r,
          w:.25*s,h:1.16*hs,d:.25*s,ry:a,rz:Math.sin(a)*.07,color:crownPalette[(strand+2)%crownPalette.length]});
      }
    }
    shadows.push({x:p.x,y:.035,z:p.z,w:3.08*s,h:3.08*s,d:1,rx:-Math.PI/2});
  });
  const branchMesh=instances('night-tree-trunks-and-forks',trunkGeometry,woodMaterial,branches,'tree-branches',true);
  const foliageMesh=instances('night-layered-tree-foliage',leafGeometry,leafMaterial,foliage,'clustered-foliage',true);
  foliageMesh.boundingSphere.radius+=.05;
  function radialTexture(kind){
    const size=96,data=new Uint8Array(size*size*4);
    // DataTexture keeps the softly lit ground completely local and also works
    // in the existing headless geometry checker without a canvas renderer.
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const r=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1);
      const alpha=kind==='shadow'?Math.pow(Math.max(0,1-r),1.85):Math.pow(Math.max(0,1-r),2.6);
      const index=(y*size+x)*4;
      data[index]=data[index+1]=data[index+2]=255;data[index+3]=Math.round(alpha*255);
    }
    const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
    texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;return texture;
  }
  const aoMaterial=new THREE.MeshBasicMaterial({color:0x081b14,map:radialTexture('shadow'),transparent:true,
    opacity:.33,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const aoMesh=instances('night-tree-contact-shadows',new THREE.PlaneGeometry(1,1),aoMaterial,shadows,'tree-contact-shadows');
  aoMesh.renderOrder=1;

  const lampSources=[],sourceMatrix=new THREE.Matrix4();
  if(originalLampHeads?.isInstancedMesh){
    originalLampHeads.updateWorldMatrix(true,false);campus.root.updateWorldMatrix(true,false);
    const inverseRoot=campus.root.matrixWorld.clone().invert();
    for(let i=0;i<originalLampHeads.count;i++){
      originalLampHeads.getMatrixAt(i,sourceMatrix);
      sourceMatrix.premultiply(originalLampHeads.matrixWorld).premultiply(inverseRoot);
      const centre=new THREE.Vector3().setFromMatrixPosition(sourceMatrix);
      lampSources.push({x:centre.x,z:centre.z,y:centre.y,sourceIndex:i});
    }
  }
  const baselineLampCount=lampSources.length;
  if(lampSources.length<30){
    const roads=campus.roadNetwork?.centerlines||CAMPUS.roads||[];
    const candidates=[];
    for(const road of roads){
      const [x1,z1,x2,z2,width]=road,length=Math.hypot(x2-x1,z2-z1);
      if(length<15)continue;
      const nx=-(z2-z1)/length,nz=(x2-x1)/length;
      for(let distance=10;distance<length-5;distance+=27){
        const t=distance/length;
        for(const side of [-1,1]){
          const offset=width/2+1.35,x=x1+(x2-x1)*t+nx*offset*side,z=z1+(z2-z1)*t+nz*offset*side;
          if(x<bounds.minX+.5||x>bounds.maxX-.5||z<bounds.minZ+.5||z>bounds.maxZ-.5)continue;
          if(campus.roadNetwork?.containsPoint(x,z,.65)||blocked(x,z,.85,blockers)||blocked(x,z,.85,gateBlockers))continue;
          const priority=Math.hypot(x-CAMPUS.library.x,z-CAMPUS.library.z)+random()*12;
          candidates.push({x,z,y:5.35,sourceIndex:null,generated:true,priority});
        }
      }
    }
    // Central courts and the lake approach receive lamps first, then fill
    // the rest of the road network evenly; no extra point lights are used.
    candidates.sort((a,b)=>a.priority-b.priority);
    for(const p of candidates){
      if(lampSources.length>=42)break;
      if(lampSources.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<12))continue;
      if(rootRecords.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.4))continue;
      lampSources.push(p);
    }
  }
  const lampMetal=new THREE.MeshStandardMaterial({color:0x39464a,roughness:.63,metalness:.45});
  const lampGlass=new THREE.MeshStandardMaterial({color:0xfff0ce,roughness:.32,emissive:0xffdca3,emissiveIntensity:2.2});
  const lampArms=[],globes=[],pools=[];
  lampSources.forEach(p=>{
    const top=p.y+.15;
    if(p.generated){
      segment(lampArms,[p.x,.16,p.z],[p.x,p.y-.12,p.z],.083,0x52635f);
      segment(lampArms,[p.x,.04,p.z],[p.x,.40,p.z],.17,0x70817b);
    }
    segment(lampArms,[p.x,p.y-.18,p.z],[p.x,top+.34,p.z],.047,0x8b9994);
    for(let side=-1;side<=1;side++){
      const x=p.x+side*.43,y=top+(side===0?.34:.15);
      if(side)segment(lampArms,[p.x,top-.10,p.z],[x,y-.08,p.z],.035,0x93a29b);
      globes.push({x,y,z:p.z,w:.16,h:.19,d:.16});
    }
    pools.push({x:p.x,y:.225,z:p.z,w:6.7,h:6.7,d:1,rx:-Math.PI/2});
  });
  instances('night-lamp-three-arm-crowns',new THREE.CylinderGeometry(1,1,1,6),lampMetal,lampArms,'lamp-metal',false);
  const globeMesh=instances('night-lamp-pearl-globes',new THREE.SphereGeometry(1,10,7),lampGlass,globes,'lamp-light-globes');
  const poolMaterial=new THREE.MeshBasicMaterial({color:0x84bfe4,map:radialTexture('pool'),transparent:true,opacity:.30,
    blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const poolMesh=instances('night-lamp-ground-light-pools',new THREE.PlaneGeometry(1,1),poolMaterial,pools,'ground-light-pools');
  poolMesh.renderOrder=2;

  const stats={treeRoots:rootRecords.length,baselineTreeRoots:baselineTreeCount,addedTreeRoots:addedRoots.length,plantingAttempts,plantingSeed:'0x6ca59013',rootCoordinatesPreserved:true,willowTrees:willowIndices.size,
    foliageClusters:foliage.length,branches:branches.length,lampRoots:lampSources.length,baselineLampRoots:baselineLampCount,addedLampRoots:lampSources.length-baselineLampCount,lampGlobes:globes.length,
    foliageTriangles:foliage.length*leafGeometry.attributes.position.count/3,
    drawCalls:6,pointLights:0,textureSource:'two local procedural 96x96 radial DataTextures',
    canopySweptRadiusPerScale:1.53,originalCanopyRadiusPerScale:1.65,addedTreeMaxSweptRadius:2.22,treeBuildingClearance:2.3,treeRoadClearance:2.35,
    dormitoryEntrancesModified:false};
  group.userData.stats=stats;group.userData.treeRoots=rootRecords;
  group.userData.lampRoots=lampSources;group.userData.design='layered tree crowns and pearl-globe lamplight; saved roots retained';
  function setTheme(theme={}){
    const warm=theme.mode==='warm',night=THREE.MathUtils.clamp(Number.isFinite(theme.night)?theme.night:1,0,1);
    leafMaterial.color.copy(white).lerp(new THREE.Color(warm?0xffe5b7:0xc2ded4),night*.52);
    leafMaterial.emissive.set(warm?0x171b0b:0x071a17);leafMaterial.emissiveIntensity=.08+night*.22;
    woodMaterial.color.set(warm?0x82735a:0x657467);
    const accent=new THREE.Color(theme.accent??(warm?0xffce82:0x83daff));
    poolMaterial.color.copy(accent);poolMaterial.opacity=night*.46;
    lampGlass.color.set(warm?0xffefd0:0xe9f2ed);
    lampGlass.emissive.set(theme.window??(warm?0xffd394:0xffe0ab));
    lampGlass.emissiveIntensity=.05+night*2.65;
    globeMesh.visible=lampSources.length>0;poolMesh.visible=night>.015;
    aoMaterial.opacity=.30-night*.07;
    group.userData.theme={mode:warm?'warm':'cool',night};
  }
  function update(elapsed,camera){
    if(Number.isFinite(elapsed))wind.value=elapsed;
    // The animation is shader-only, so pause/resume never rewrites roots,
    // instance matrices, lamp sites or the parent's collision records.
    if(originalCrowns)originalCrowns.visible=false;
    if(originalTrunks)originalTrunks.visible=false;
    if(originalLampHeads)originalLampHeads.visible=false;
  }
  setTheme({mode:'cool',night:1});
  return {group,setTheme,update,stats,foliage:foliageMesh,branches:branchMesh,lamps:globeMesh};
}
