import * as THREE from 'three';

// Appearance-only additions. No footprint, doorway, window transform or
// building placement is changed. Teaching roof details stay under its roof
// controller and all room windows keep their original floor parent.
export function createNightArchitecture({ campus }) {
  const group = new THREE.Group();
  group.name = 'night-architecture-effects';
  group.userData.visualOnly = true;
  campus.root.add(group);
  const stats = { windowMeshes: 0, windowInstances: 0, roofGroups: 0, ledSegments: 0, roofFixtures: 0, roofTileSegments: 0 };
  const windowMaterials = [], roofMaterials = [], accentMaterials = [], glowMaterials = [];
  const attachments = [], cube = new THREE.BoxGeometry(1, 1, 1), matrix = new THREE.Matrix4(), object = new THREE.Object3D();
  const fixtureBody = new THREE.MeshLambertMaterial({ color: 0x81909c });
  const fixtureDark = new THREE.MeshLambertMaterial({ color: 0x34434b });
  const seamMaterial = new THREE.LineBasicMaterial({ color: 0x354a5f, transparent: true, opacity: .34, depthWrite: false });
  const hash = value => { let n = 2166136261; for (const char of String(value)) n = Math.imul(n ^ char.charCodeAt(0), 16777619); return (n >>> 0) / 4294967296; };

  function texture(kind) {
    const size = 128, bytes = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      let value;
      if (kind === 'room') {
        const edge = x < 5 || x > 122 || y < 5 || y > 122;
        const mullion = Math.abs(x - 64) < 2 || Math.abs(y - 88) < 2 || Math.abs(y - 42) < 1;
        const curtain = x > 14 && x < 37 ? .72 + .12 * Math.sin(x * .8) : 1;
        const depth = .80 + .17 * y / size;
        value = edge || mullion ? 22 : Math.round((218 + (x * 13 + y * 7) % 11) * curtain * depth);
        bytes[index] = value; bytes[index + 1] = Math.round(value * .96); bytes[index + 2] = Math.round(value * .86);
      } else {
        const mortar = x % 24 < 1 || y % 24 < 1;
        value = mortar ? 140 : 205 + (x * 7 + y * 19) % 13;
        bytes[index] = value; bytes[index + 1] = value; bytes[index + 2] = value;
      }
      bytes[index + 3] = 255;
    }
    const result = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
    result.colorSpace = THREE.SRGBColorSpace;
    result.magFilter = THREE.LinearFilter; result.minFilter = THREE.LinearMipmapLinearFilter;
    result.generateMipmaps = true; result.needsUpdate = true;
    if (kind !== 'room') { result.wrapS = result.wrapT = THREE.RepeatWrapping; result.repeat.set(3, 3); }
    return result;
  }
  const roomTexture = texture('room'), roofTexture = texture('tile');

  function isWindow(mesh, material) {
    const name = mesh.name || '';
    if (/door|small-entry|recessed-entrance/i.test(name) && !/glass|glaz/i.test(name)) return false;
    if (/frames|mullions|fins|louver|title|screen|roof|slats|vent/i.test(name)) return false;
    if (/window.*panes|(?:^|-)windows(?:$|-)|paired-dorm-windows|blue-rectangular-glazed-bays|glass|glaz|two-high-window-bands|reading-hall/i.test(name)) return true;
    if (material.userData.studioRole === 'glass' || campus.mats?.glass === material) return true;
    return false;
  }

  function roomMaterial(original, seed) {
    const result = original.emissive ? original.clone() : new THREE.MeshLambertMaterial({ side: original.side });
    result.name = 'campus-night-window'; result.userData.nightWindow = true;
    result.color.set(0x8a9aa5); result.emissive.set(0xffdda5); result.emissiveIntensity = 1.35;
    result.map = roomTexture; result.emissiveMap = roomTexture;
    result.transparent = false; result.opacity = 1; result.toneMapped = true;
    const oldCompile = original.onBeforeCompile;
    result.onBeforeCompile = shader => {
      oldCompile?.call(result, shader);
      shader.uniforms.uCampusRoomSeed = { value: seed * 213.7 };
      shader.vertexShader = 'uniform float uCampusRoomSeed;\nvarying float vCampusRoomLevel;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 roomPosition = vec3(uCampusRoomSeed, 0.0, 0.0);
        #ifdef USE_INSTANCING
          roomPosition += instanceMatrix[3].xyz;
        #endif
        float roomHash = fract(sin(dot(roomPosition, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
        vCampusRoomLevel = roomHash > 0.24 ? 0.57 + roomHash * 0.43 : 0.014;
      `);
      shader.fragmentShader = 'varying float vCampusRoomLevel;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= vCampusRoomLevel;
        diffuseColor.rgb *= mix(0.44, 1.0, vCampusRoomLevel);
      `);
    };
    result.customProgramCacheKey = () => 'campus-room-light-v2';
    result.needsUpdate = true; windowMaterials.push(result);
    return result;
  }

  function mark(mesh, name) {
    mesh.name = name; mesh.userData.visualOnly = true;
    mesh.castShadow = false; mesh.receiveShadow = false;
    return mesh;
  }
  function boxes(parent, name, material, parts) {
    if (!parts.length) return null;
    const mesh = mark(new THREE.InstancedMesh(cube, material, parts.length), name);
    parts.forEach((p, index) => {
      object.position.set(p.x, p.y, p.z); object.rotation.set(0, p.ry || 0, 0);
      object.scale.set(p.w, p.h, p.d); object.updateMatrix(); mesh.setMatrixAt(index, object.matrix);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage); parent.add(mesh);
    return mesh;
  }
  function roofRects(building, anchor, sourceMeshes) {
    const inverse = new THREE.Matrix4().copy(anchor.matrixWorld).invert(), rects = [];
    const candidates = [];
    for (const mesh of sourceMeshes) {
      const name = mesh.name || '', parentName = mesh.parent?.name || '';
      if (mesh.isSkinnedMesh || !mesh.geometry?.attributes.position) continue;
      const explicit = /open-roof-slabs|flat-roof|shallow-hipped-roof|roof-parapet|flat-roof-edge/i.test(name) || parentName === 'library-roof-eaves' && !/lightwell|lattice|rafters/i.test(name);
      if (!explicit && (mesh.isInstancedMesh || mesh.geometry.type !== 'BoxGeometry' || mesh.scale.y > .36 || mesh.scale.x < 5 || mesh.scale.z < 3 || mesh.position.y < 6)) continue;
      if (/parapets|lightwell|frames|fins|post|lattice|rafters/i.test(name)) continue;
      mesh.geometry.computeBoundingBox();
      const count = mesh.isInstancedMesh ? mesh.count : 1;
      for (let i = 0; i < count; i++) {
        const transform = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, matrix); transform.multiply(matrix); }
        const b = mesh.geometry.boundingBox.clone().applyMatrix4(transform), size = b.getSize(new THREE.Vector3());
        if (size.x < 3 || size.z < 2.3 || (!/hipped/.test(name) && size.y > 1.1)) continue;
        candidates.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z,
          y: /hipped/.test(name) ? b.min.y : b.max.y, mesh, area: size.x * size.z });
      }
    }
    if (!candidates.length) return rects;
    const largest = candidates.reduce((a, b) => a.area > b.area ? a : b);
    const isCourtyard = building.userData.modelFamily === 'courtyard-teaching';
    for (const r of candidates) {
      if (building.name === 'library' && r.area < largest.area * .70) continue;
      if (!isCourtyard && r.y < largest.y - .45) continue;
      if (!rects.some(a => Math.abs(a.minX-r.minX)<.02 && Math.abs(a.maxX-r.maxX)<.02 && Math.abs(a.minZ-r.minZ)<.02 && Math.abs(a.maxZ-r.maxZ)<.02)) rects.push(r);
    }
    return rects;
  }

  function decorateRoof(building, sourceMeshes) {
    if(building.userData.photoLibrary)return;
    if(['photo-jishiyu-pilotis','photo-track-grandstand','photo-teaching-pair'].includes(building.userData.modelFamily))return;
    const controller = building === campus.teaching?.group ? campus.teaching : building === campus.teaching3?.group ? campus.teaching3 : null;
    const anchor = controller?.roof || (building.userData.libraryAppearanceRestored ? building.getObjectByName('library-refined-model') : building);
    const rects = roofRects(building, anchor, sourceMeshes);
    if (!rects.length) return;
    const detail = new THREE.Group(); detail.name = `${building.name}-night-roof`; detail.userData.visualOnly = true;
    anchor.add(detail); attachments.push(detail); stats.roofGroups++;
    const xs = [...new Set(rects.flatMap(r => [r.minX, r.maxX]).map(v => +v.toFixed(3)))].sort((a,b)=>a-b);
    const zs = [...new Set(rects.flatMap(r => [r.minZ, r.maxZ]).map(v => +v.toFixed(3)))].sort((a,b)=>a-b);
    const occupied = (x,z) => rects.some(r => x > r.minX-.001 && x < r.maxX+.001 && z > r.minZ-.001 && z < r.maxZ+.001);
    let ledY = Math.max(...rects.map(r => r.y)) + .055;
    if (controller) {
      const inv = new THREE.Matrix4().copy(anchor.matrixWorld).invert();
      const roofBounds = new THREE.Box3().setFromObject(anchor).applyMatrix4(inv);
      ledY = roofBounds.max.y + .035;
    }
    const segments = [];
    for (const z of zs) for (let i=0;i<xs.length-1;i++) {
      const x = (xs[i]+xs[i+1])/2;
      if (occupied(x,z-.025) !== occupied(x,z+.025)) segments.push({ x, y:ledY, z, w:xs[i+1]-xs[i], h:.09, d:.10 });
    }
    for (const x of xs) for (let i=0;i<zs.length-1;i++) {
      const z = (zs[i]+zs[i+1])/2;
      if (occupied(x-.025,z) !== occupied(x+.025,z)) segments.push({ x, y:ledY, z, w:.10, h:.09, d:zs[i+1]-zs[i] });
    }
    // Dorm connecting halls keep their structure and roof details without a glowing outline.
    if (building.userData.category !== 'dorm-hall') {
     const led = new THREE.MeshBasicMaterial({ color:0x83daff, transparent:true, opacity:1, toneMapped:false });
     const glow = new THREE.MeshBasicMaterial({ color:0x83daff, transparent:true, opacity:.14, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false });
     accentMaterials.push(led); glowMaterials.push(glow);
     boxes(detail, `${building.name}-roof-led-strips`, led, segments);
     boxes(detail, `${building.name}-roof-led-soft-glow`, glow, segments.map(p=>({...p,w:p.w<=.1?.40:p.w,h:.10,d:p.d<=.1?.40:p.d})));
     stats.ledSegments += segments.length;
    }

    const plainDormRoof = ['dormitory','dorm-hall'].includes(building.userData.category);
    const seams = [];
    for (const r of rects) {
      if (!plainDormRoof) for (let x=Math.ceil(r.minX/1.8)*1.8;x<r.maxX-.1;x+=1.8) seams.push(x,r.y+.014,r.minZ+.05,x,r.y+.014,r.maxZ-.05);
      if (!plainDormRoof) for (let z=Math.ceil(r.minZ/1.8)*1.8;z<r.maxZ-.1;z+=1.8) seams.push(r.minX+.05,r.y+.014,z,r.maxX-.05,r.y+.014,z);
      const material = r.mesh.material;
      if (!Array.isArray(material) && !material.userData.nightRoof) {
        const replacement = material.clone(); replacement.map=plainDormRoof?null:roofTexture; replacement.name='campus-night-roof'; replacement.userData.nightRoof=true;
        r.mesh.material=replacement; roofMaterials.push(replacement);
      }
    }
    if (seams.length) {
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(seams,3));
      detail.add(mark(new THREE.LineSegments(geometry,seamMaterial),`${building.name}-roof-tile-seams`)); stats.roofTileSegments+=seams.length/6;
    }
    const fixtures=[], vents=[];
    let fixtureIndex=0;
    for (const r of rects.sort((a,b)=>b.area-a.area).slice(0,3)) {
      if (r.maxX-r.minX<4 || r.maxZ-r.minZ<3) continue;
      const count=r.area>450?2:1;
      for(let i=0;i<count;i++) {
        let x=r.minX+(r.maxX-r.minX)*(i? .72:.25), z=r.minZ+(r.maxZ-r.minZ)*.32;
        if (building.name==='library') { x=i?14.5:-14.5; z=-9.4; }
        if (!occupied(x-.8,z-.55)||!occupied(x+.8,z+.55)) continue;
        fixtures.push({x,y:r.y+.34,z,w:1.55,h:.6,d:1.05});
        vents.push({x,y:r.y+.66,z,w:1.4,h:.055,d:.9});
        for(let blade=0;blade<5;blade++) vents.push({x:x-.55+blade*.275,y:r.y+.69,z,w:.06,h:.035,d:.84});
        fixtureIndex++;
      }
    }
    boxes(detail,`${building.name}-rooftop-service-units`,fixtureBody,fixtures);
    boxes(detail,`${building.name}-rooftop-vent-grilles`,fixtureDark,vents);
    stats.roofFixtures+=fixtureIndex;
  }

  const buildings = [...new Set((campus.buildingGroups || []).map(item=>item.group).filter(Boolean))];
  for (const building of buildings) {
    building.updateWorldMatrix(true,true);
    const sourceMeshes = [];
    building.traverse(mesh => { if(mesh.isMesh && !mesh.userData.visualOnly) sourceMeshes.push(mesh); });
    for (const mesh of sourceMeshes) {
      if (Array.isArray(mesh.material) || !mesh.material || !isWindow(mesh,mesh.material)) continue;
      mesh.material = roomMaterial(mesh.material,hash(`${building.name}:${mesh.name}:${mesh.id}`));
      mesh.userData.nightWindow = true; stats.windowMeshes++; stats.windowInstances+=mesh.isInstancedMesh?mesh.count:1;
    }
    decorateRoof(building,sourceMeshes);
  }
  group.userData.stats = stats;
  function setTheme(theme = {}) {
    const night = THREE.MathUtils.clamp(Number.isFinite(theme.night)?theme.night:1,0,1), warm=theme.mode==='warm';
    const accent = new THREE.Color(theme.accent ?? (warm?0xffce82:0x83daff));
    for(const material of windowMaterials) {
      material.emissive.set(theme.window ?? (warm?0xffcf8e:0xffdfa8)); material.emissiveIntensity=.035+night*1.5;
      material.color.set(material.userData.studioColor ?? (warm?0x9c8e7b:0x758da3));
    }
    for(const material of accentMaterials) { material.color.copy(accent).multiplyScalar(.18+night*1.55); material.opacity=.12+night*.88; }
    for(const material of glowMaterials) { material.color.copy(accent); material.opacity=night*.16; }
    for(const material of roofMaterials) material.color.set(material.userData.studioColor ?? (warm?0x988575:0x8291a2));
    fixtureBody.color.set(warm?0x8c8379:0x77899b); fixtureDark.color.set(warm?0x3e3a36:0x2e4352);
    seamMaterial.color.set(warm?0x51483b:0x314760);
  }
  setTheme({mode:'cool',night:1});
  return { group, setTheme, update() {}, stats, attachments };
}
