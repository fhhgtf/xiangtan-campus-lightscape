import * as THREE from 'three';
import { addPhotoGateForecourt } from './gate-photo-forecourt.js';

// Geometry is deliberately local: every entrance faces local +Z. Only s01
// (south) and s08 (west) supply photographic evidence for the architecture.
export function createGateModels({ layout, mats, box, instanced, sign, landmark }) {
  const groups = [];
  const solidFootprints = [];
  const metadata = {};
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const stone = new THREE.MeshLambertMaterial({ color: 0xaeb4b4, flatShading: true });
  const lightStone = new THREE.MeshLambertMaterial({ color: 0xc1c5c3, flatShading: true });
  const stoneJoint = new THREE.MeshLambertMaterial({ color: 0x8d9697, flatShading: true });
  const stonePatch = new THREE.MeshLambertMaterial({ color: 0xb5bcba, flatShading: true });
  const slate = new THREE.MeshLambertMaterial({ color: 0x828d96, flatShading: true });
  const slateJoint = new THREE.MeshLambertMaterial({ color: 0x65717b, flatShading: true });
  const blackMetal = new THREE.MeshLambertMaterial({ color: 0x283237, flatShading: true });
  const darkGlass = new THREE.MeshLambertMaterial({ color: 0x3d535b, flatShading: true });
  const plaque = new THREE.MeshLambertMaterial({ color: 0xd3c9ad, flatShading: true });

  function setup(id, fallbackRotation, sourceScene) {
    const p = layout[id];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) {
      throw new Error(`Missing entrance layout: ${id}`);
    }
    const group = new THREE.Group();
    group.name = id;
    group.position.set(p.x, 0, p.z);
    group.rotation.y = p.rotationY ?? fallbackRotation;
    group.userData.category = 'gate';
    group.userData.sourceScene = sourceScene;
    group.userData.photoVerified = sourceScene !== null;
    group.userData.outwardNormal = new THREE.Vector3(
      Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y),
    );
    groups.push(group);
    return group;
  }

  function footprint(group, id, x, z, width, depth, role) {
    const c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
    const points = [];
    for (const dx of [-width / 2, width / 2]) {
      for (const dz of [-depth / 2, depth / 2]) {
        points.push({
          x: group.position.x + c * (x + dx) + s * (z + dz),
          z: group.position.z - s * (x + dx) + c * (z + dz),
        });
      }
    }
    const result = {
      id: `${group.name}-${id}`,
      minX: Math.min(...points.map(p => p.x)),
      maxX: Math.max(...points.map(p => p.x)),
      minZ: Math.min(...points.map(p => p.z)),
      maxZ: Math.max(...points.map(p => p.z)),
      role,
    };
    solidFootprints.push(result);
    return result;
  }

  function solid(group, id, x, y, z, w, h, d, material, role) {
    const mesh = box(group, x, y, z, w, h, d, material);
    mesh.name = `${group.name}-${id}`;
    footprint(group, id, x, z, w, d, role);
    return mesh;
  }

  function register(group, name, description, details) {
    const p = group.position;
    const outward = group.userData.outwardNormal;
    const cameraDistance = group.name === 'gate' ? 64 : 35;
    landmark(group.name, name, 'CAMPUS ENTRANCE', '校园入口', description,
      [p.x, 6, p.z], {
        position: [p.x + outward.x * cameraDistance, group.name === 'gate' ? 30 : 22, p.z + outward.z * cameraDistance],
        target: [p.x, 2, p.z],
      }, group, null);
    metadata[group.name] = {
      sourceScene: group.userData.sourceScene,
      photoVerified: group.userData.photoVerified,
      outwardNormal: [outward.x, outward.y, outward.z],
      rotationY: group.rotation.y,
      ...details,
    };
    group.userData.gateMetadata = metadata[group.name];
  }

  // Open bars are grouped into narrow physical envelopes, never a box across
  // a driveable opening. Each individual rail stays inside that envelope.
  function railing(group, id, x, z, width, height = 1.8, depth = .14) {
    const rails = [];
    const count = Math.max(2, Math.round(width / .25));
    for (let i = 0; i <= count; i++) {
      rails.push({ x: x - width / 2 + width * i / count, y: height / 2 + .16, z, w: .055, h: height, d: depth });
    }
    for (const y of [.28, height + .1]) {
      rails.push({ x, y, z, w: width, h: .075, d: depth });
    }
    const mesh = instanced(group, cube, blackMetal, rails);
    mesh.name = `${group.name}-${id}`;
    footprint(group, id, x, z, width + .06, depth, 'fence');
    return mesh;
  }

  function southGuardhouse(group, side) {
    const x=side*28,w=16.8,d=9,front=1.15,back=front-d,id=side<0?'west-guardhouse':'east-guardhouse';
    solid(group,id+'-back-wall',x,2.45,back+.18,w,4.9,.36,stoneJoint,'guardhouse');
    solid(group,id+'-floor',x,.14,(front+back)/2,w+.25,.28,d+.25,stone,'plinth');
    for(const edge of [-1,1]){
      const px=x+edge*(w/2-.18);
      if(edge===-side){
        // The inner-facing office window is an actual opening through the side wall.
        solid(group,id+'-side-window-sill',px,.3625,(front+back)/2,.36,.725,d,stoneJoint,'guardhouse');
        solid(group,id+'-side-window-head',px,4.4375,(front+back)/2,.36,.925,d,stoneJoint,'guardhouse');
        solid(group,id+'-side-window-rear-jamb',px,2.35,back+.5,.36,3.25,1,stoneJoint,'guardhouse');
        solid(group,id+'-side-window-front-jamb',px,2.35,(back+5.4+front)/2,.36,3.25,front-back-5.4,stoneJoint,'guardhouse');
      }else solid(group,id+'-side-wall-'+edge,px,2.45,(front+back)/2,.36,4.9,d,stoneJoint,'guardhouse');
    }
    // The front piers and recessed glazing leave a real sheltered porch, rather than a solid cuboid.
    const handed=-side,piers=[-w/2+.3,w/2-3.15,w/2-.3].map(p=>x+handed*p);
    for(const [i,px]of piers.entries())solid(group,id+'-porch-pier-'+i,px,2.45,front,.60,4.9,.60,stone,'guardhouse-pier');
    solid(group,id+'-front-stone-lintel',x,4.58,front,w,.64,.58,stoneJoint,'guardhouse-lintel');
    solid(group,id+'-flat-roof',x,5.02,(front+back)/2,w+.9,.30,d+.9,lightStone,'roof-overhang');
    box(group,x,4.84,(front+back)/2,w+.5,.09,d+.5,blackMetal,false).name=id+'-dark-soffit';
    box(group,x,5.18,(front+back)/2,w+.15,.06,d+.15,stoneJoint,false).name=id+'-recessed-roof-well';
    for(const edge of [-1,1]){box(group,x+edge*(w/2+.27),5.34,(front+back)/2,.20,.28,d+.72,stone,false);box(group,x,5.34,(front+back)/2+edge*(d/2+.27),w+.72,.28,.20,stone,false);}
    const courses=[];for(let row=0;row<10;row++)for(const px of piers)courses.push({x:px,y:.28+row*.49,z:front+.315,w:.61,h:.445,d:.035});
    instanced(group,cube,stonePatch,courses,false).name=id+'-porch-stone-courses';
    const frontCourses=[];for(let col=0;col<17;col++)frontCourses.push({x:x-w/2+.5+col*(w-1)/16,y:4.58,z:front+.31,w:.93,h:.55,d:.035});instanced(group,cube,stone,frontCourses,false).name=id+'-front-lintel-stone-courses';
    const sideCourses=[];for(const edge of [-1,1])for(let row=0;row<10;row++)for(let col=0;col<10;col++){
      const z=back+.45+col*.9,y=.265+row*.49;
      if(edge===-side&&y+.23>.725&&y-.23<3.975&&z+.43>back+1&&z-.43<back+5.4)continue;
      sideCourses.push({x:x+edge*(w/2+.015),y,z,w:.035,h:.445,d:.85});
    }instanced(group,cube,stonePatch,sideCourses,false).name=id+'-side-stone-courses';
    const panels=[];for(let row=0;row<10;row++)for(let col=0;col<15;col++)panels.push({x:x-w/2+.58+col*(w-1.16)/14,y:.28+row*.49,z:back-.015,w:.98,h:.445,d:.035});instanced(group,cube,stone,panels,false).name=id+'-back-stone-courses';
    const glazingZ=front-2.0,windowEnds=[-w/2+.65,w/2-3.5].map(p=>x+handed*p),windowLeft=Math.min(...windowEnds),windowRight=Math.max(...windowEnds),ww=windowRight-windowLeft,wx=(windowLeft+windowRight)/2;
    box(group,wx,2.35,glazingZ,ww,3.55,.08,darkGlass,false).name=id+'-recessed-office-glass';
    for(let i=0;i<=6;i++)box(group,windowLeft+i*ww/6,2.35,glazingZ+.07,.075,3.65,.10,blackMetal,false);
    for(const y of [.53,1.55,4.18])box(group,wx,y,glazingZ+.07,ww,.07,.10,blackMetal,false);
    box(group,wx,.51,glazingZ+.13,ww+.14,.12,.3,lightStone,false).name=id+'-office-window-sill';
    const doorX=x+handed*(w/2-1.7);box(group,doorX,2.0,glazingZ,1.85,3.6,.08,darkGlass,false).name=id+'-recessed-office-door';for(const xx of [-.98,.98])box(group,doorX+xx,2.0,glazingZ+.06,.085,3.7,.10,blackMetal,false);
    box(group,wx,1.0,glazingZ-1.2,ww*.75,.12,1.1,mats.wood,false).name=id+'-office-counter';
    for(let i=0;i<3;i++)box(group,wx-1.25+i*1.25,1.48,glazingZ+.09,.75,.58,.07,new THREE.MeshBasicMaterial({color:i===1?0x97c7d5:0x40677e}),false).name=id+'-visitor-terminal-'+i;
    sign(group,'门卫室',doorX,3.95,glazingZ+.12,1.4,.36,'#ebd7a0','#975046');
    // Three broad inner-facing panes are visible from each traffic lane.
    const innerX=x-side*(w/2+.025);box(group,innerX,2.35,back+3.2,.06,3.25,4.4,darkGlass,false).name=id+'-side-office-glass';
    for(let i=0;i<=3;i++)box(group,innerX-side*.04,2.35,back+1+i*4.4/3,.08,3.35,.07,blackMetal,false);
  }

  function retractedSouthGate(group, side) {
    // Stowed beside the inner guardhouse edge: lanes x=+/-15, width=8 remain clear.
    const x = side * 19.15;
    const bars = [];
    for (let i = 0; i < 7; i++) {
      bars.push({ x: x - .42 + i * .14, y: 1.0, z: .22, w: .055, h: 1.85, d: .38 });
    }
    for (const y of [.35, 1.5]) bars.push({ x, y, z: .22, w: 1.05, h: .065, d: .4 });
    instanced(group, cube, blackMetal, bars).name = `${group.name}-retracted-${side}`;
    for(let i=0;i<6;i++)for(const facing of [-1,1]){
      const a=new THREE.Vector3(x-.42+i*.14,.32,.22+facing*.21),b=new THREE.Vector3(x-.42+(i+1)*.14,1.62,.22-facing*.21);
      const diagonal=new THREE.Mesh(cube,blackMetal);diagonal.name='south-gate-folded-accordion-brace';diagonal.position.copy(a).add(b).multiplyScalar(.5);diagonal.scale.set(.035,a.distanceTo(b),.035);diagonal.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());group.add(diagonal);
    }
    footprint(group, `retracted-${side}`, x, .22, 1.15, .48, 'retracted-gate');
    // A short fixed pedestrian side rail sits outside the vehicle channel.
    railing(group, `pedestrian-side-${side}`, side * 19.25, -.9, .5, 1.05);
  }

  const south = setup('gate', 0, 's01');
  southGuardhouse(south, -1);
  southGuardhouse(south, 1);
  solid(south, 'central-name-wall', 0, .96, .4, 18, 1.8, 1.4, lightStone, 'name-wall');
  solid(south, 'name-wall-cap', 0, 1.92, .4, 18.4, .16, 1.6, stone, 'wall-cap');
  solid(south, 'name-wall-base', 0, .12, .4, 18.25, .24, 1.55, stone, 'plinth');
  const title=sign(south,'湘潭理工学院',0,1.02,1.115,16.2,1.2,'#c09b3d','#bec3c2');title.name='south-gate-gold-school-title';const tc=title.material.map.image,tctx=tc.getContext('2d');tctx.clearRect(0,0,tc.width,tc.height);tctx.fillStyle='#c09b3d';tctx.font='bold 96px "Microsoft YaHei"';tctx.textAlign='center';tctx.textBaseline='middle';tctx.fillText('湘潭理工学院',tc.width/2,tc.height/2);title.material.transparent=true;title.material.map.needsUpdate=true;
  const wallJoints=[];for(let i=1;i<7;i++)wallJoints.push({x:-9+i*18/7,y:1.0,z:1.108,w:.025,h:1.52,d:.018});for(const y of [.35,1.68])wallJoints.push({x:0,y,z:1.108,w:17.8,h:.018,d:.018});instanced(south,cube,stoneJoint,wallJoints,false).name='south-gate-name-wall-stone-panel-joints';
  // The real sign is a low horizontal wall between two completely separate rooms.
  for (const side of [-1, 1]) retractedSouthGate(south, side);
  const pavedExclusions=[addPhotoGateForecourt({group:south,mats,box,instanced,sign})];
  register(south, '湘潭理工学院南门',
    '按你提供的正面照片细化：中央低矮灰石校名墙、金色校名及花带；两侧独立门卫房带内凹玻璃值班室、门廊柱、石材分缝和低平屋顶。保留两条车道，门前铺黄网格禁停区，校内设草坪分流岛。照片只能用于比例估算，尺寸并非实测。', {
      evidence: '2023 panorama s01; front, right, back and left views',
      architecture: 'central low stone name wall; two separate single-storey stone guardhouses',
      openings: [{ localX: -15, width: 8, mode: 'vehicle' }, { localX: 15, width: 8, mode: 'vehicle' }],
      centralObstacle: { minX: -9.2, maxX: 9.2, minZ: -.4, maxZ: 1.2 },
      outwardFacade: '+Z',
    });

  function verticalPlaque(group, text, x, y, z, width, height, id) {
    box(group, x, y, z - .025, width, height, .055, plaque, false);
    const characters = [...text];
    const step = Math.min(width * .7, (height - .2) / characters.length);
    const characterHeight = Math.min(width * .82, step * .97);
    const top = y + (characters.length - 1) * step / 2;
    characters.forEach((character, i) => {
      const glyph = sign(group, character, x, top - i * step, z + .01, characterHeight, characterHeight,
        '#2e3133', '#d3c9ad');
      // The shared helper uses a wide 1024x160 canvas. Crop its centred glyph
      // so individual characters keep a square aspect on a vertical plaque.
      const texture = glyph.material.map;
      texture.repeat.set(96 / 1024, 96 / 160);
      texture.offset.set((1 - 96 / 1024) / 2, (1 - 96 / 160) / 2);
      texture.needsUpdate = true;
      glyph.name = `${id}-character-${i}`;
    });
  }

  const west = setup('westGate', -Math.PI / 2, 's08');
  // s08_l shows only this side-placed house. The large object in s08_f is
  // the adjacent railway station and footbridge, not a school gate beam.
  solid(west, 'side-guardhouse', -9, 2.2, -2, 6, 4.4, 6, slate, 'guardhouse');
  solid(west, 'side-guardhouse-roof', -9, 4.49, -2, 6.5, .22, 6.5, lightStone, 'roof-overhang');
  box(west, -9, 4.61, -2, 6.24, .12, 6.24, stone, false);
  const slateLines = [];
  for (const x of [-12, -10.5, -9, -7.5, -6]) slateLines.push({ x, y: 2.2, z: 1.025, w: .035, h: 4.4, d: .04 });
  for (const y of [1.1, 2.2, 3.3]) slateLines.push({ x: -9, y, z: 1.025, w: 6, h: .035, d: .04 });
  instanced(west, cube, slateJoint, slateLines, false).name = 'west-gate-slate-panel-joints';
  for (const x of [-11.12, -6.92]) {
    box(west, x, 2.04, 1.065, 1.36, 2.9, .1, blackMetal, false);
    box(west, x, 2.04, 1.13, 1.19, 2.73, .045, darkGlass, false);
    box(west, x, 1.61, 1.17, 1.25, .065, .06, blackMetal, false);
    box(west, x, 2.04, 1.17, .06, 2.79, .06, blackMetal, false);
  }
  verticalPlaque(west, '湖南吉利汽车职业技术学院', -9.44, 2.07, 1.08, .55, 3.42, 'west-geely-plaque');
  verticalPlaque(west, '湘潭理工学院', -8.58, 2.07, 1.08, .55, 3.42, 'west-xit-plaque');
  for (const x of [-4.0, 4.0, 13.5]) {
    solid(west, `pier-${x}`, x, 1.16, .25, .75, 2.32, .75, blackMetal, 'fence-pier');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(.27, 12, 8), mats.trim);
    globe.position.set(x, 2.59, .25);
    globe.name = `west-gate-white-globe-${x}`;
    west.add(globe);
  }
  railing(west, 'left-boundary-fence', -14.5, .25, 4.9, 1.9);
  railing(west, 'right-boundary-fence', 8.75, .25, 8.75, 1.9);
  railing(west, 'guardhouse-pier-fence', -5.05, .25, 1.3, 1.9);
  // Both rectangular black gate leaves are held open against the sides.
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(side * 4, 0, -1.35);
    leaf.rotation.y = Math.PI / 2;
    west.add(leaf);
    const bars = [];
    for (let i = 0; i <= 12; i++) bars.push({ x: -1.6 + i * 3.2 / 12, y: 1.08, z: 0, w: .05, h: 1.9, d: .12 });
    for (const y of [.14, 2.02]) bars.push({ x: 0, y, z: 0, w: 3.25, h: .09, d: .14 });
    instanced(leaf, cube, blackMetal, bars).name = `west-gate-open-leaf-${side}`;
    footprint(west, `open-leaf-${side}`, side * 4, -1.35, .16, 3.25, 'open-gate-leaf');
  }
  register(west, '西门 · 步行入口',
    '按2023年全景s08_l核对：单层灰色板材门卫房位于入口一侧，正面有“湖南吉利汽车职业技术学院”和“湘潭理工学院”两块竖牌；入口采用黑色竖栏门、深色方柱及白色球灯。校外邻接轨道站点与人行天桥，不将其作为校门横梁。步行用途沿用校园地图标注，现状交通规则未作推断。', {
      evidence: '2023 panorama s08_l, with s08_f identifying the adjacent station',
      architecture: 'one side-placed grey-panel guardhouse; twin vertical school plaques; black rail gate and white globe lamps',
      openings: [{ localX: 0, width: 6, mode: 'pedestrian-map-designation' }],
      adjacentContext: 'railway station and footbridge observed outside the campus; not part of gate geometry',
      outwardFacade: '+Z',
    });

  function mapOpening(id, name, label, fallbackRotation, laneWidth) {
    if (!layout[id]) return;
    const group = setup(id, fallbackRotation, null);
    const postX = laneWidth / 2 + 1.3;
    for (const side of [-1, 1]) {
      solid(group, `map-post-${side}`, side * postX, .85, 0, .65, 1.7, .65, stone, 'map-opening-post');
    }
    const plaqueX = -postX - 2.0;
    solid(group, 'map-position-marker', plaqueX, .8, 0, 3.1, 1.35, .28, stone, 'map-marker');
    sign(group, label, plaqueX, .82, .155, 2.9, .72, '#f0f0e7', '#7b878a').name = `${id}-map-position-sign`;
    register(group, name,
      '仅按校园导览地图保留此处边界开口与朝外位置。现有全景没有独立展示该入口，门柱和地图位置牌只作轻量定位示意，未复制南门或推断实际门卫房外观。', {
        evidence: 'campus map location only; no independent panorama scene',
        architecture: 'conservative open map marker; actual entrance architecture unverified',
        openings: [{ localX: 0, width: laneWidth, mode: 'map-opening' }],
        outwardFacade: '+Z',
      });
  }
  mapOpening('northGate', '北门 · 地图入口', '北门 · 地图位置', Math.PI, 8);
  mapOpening('southSideGate', '西南门 · 地图入口', '西南门 · 地图位置', Math.PI / 2, 6);

  return { groups, solidFootprints, metadata, pavedExclusions };
}
