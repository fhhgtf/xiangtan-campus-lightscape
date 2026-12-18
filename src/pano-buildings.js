import * as THREE from 'three';
import { buildCanteen } from './canteen-model.js';

// Photographic elevation profiles from the public 2023 campus panorama.
// These retain the visitor-map anchors and footprints supplied by the caller;
// a perspective panorama is not used as a survey of plan dimensions.
const profileMaterials = new WeakMap();
function materialsFor(mats) {
  if (!profileMaterials.has(mats)) profileMaterials.set(mats, {
    white: mats.trim, wall: mats.wall, concrete: mats.concrete, roof: mats.roof,
    stone: new THREE.MeshLambertMaterial({ color: 0xb9c3c9, flatShading: true }),
    slate: new THREE.MeshLambertMaterial({ color: 0x53616c, flatShading: true }),
    deep: new THREE.MeshLambertMaterial({ color: 0x35454f, flatShading: true }),
    red: new THREE.MeshLambertMaterial({ color: 0xaf6256, flatShading: true }),
    redDark: new THREE.MeshLambertMaterial({ color: 0x8c4c45, flatShading: true }),
    glass: new THREE.MeshLambertMaterial({ color: 0x547f93, flatShading: true }),
    paleGlass: new THREE.MeshLambertMaterial({ color: 0x89a3ac, flatShading: true }),
  });
  return profileMaterials.get(mats);
}

export function createPanoBuilding({ spec, mats, box, instanced, sign }) {
  const dormProfile = ({ east: 'phase1', northeast: 'phase3', north: 'phase2' })[spec.cluster];
  if (!['teaching5', 'training', 'canteen', 'northDining'].includes(spec.id) && !dormProfile) return null;
  const group = new THREE.Group();
  group.name = `${spec.id}-panorama-model`;
  group.position.set(spec.x, 0, spec.z);
  const w = spec.width, d = spec.depth, h = spec.height;
  const m = materialsFor(mats), cube = new THREE.BoxGeometry(1, 1, 1);
  group.userData.modelFamily = 'panorama-elevation';
  group.userData.mapOrientation = 'horizontal';
  group.userData.footprint = { width: w, depth: d };
  const solid = (name, x, y, z, width, height, depth, material, shadow = true) => {
    const mesh = box(group, x, y, z, width, height, depth, material, shadow);
    mesh.name = `${spec.id}-${name}`;
    return mesh;
  };
  const batch = (name, material, items, shadow = false) => {
    if (!items.length) return null;
    const mesh = instanced(group, cube, material, items, shadow);
    mesh.name = `${spec.id}-${name}`;
    return mesh;
  };
  const label = (text, x, y, z, width, height, background = '#53616c', color = '#f1f2ed') => {
    const mesh = sign(group, text, x, y, z, width, height, color, background);
    mesh.name = `${spec.id}-identification`;
    return mesh;
  };
  function reference(scene, features, extra = {}) {
    group.userData.photoReference = { scene, features, verified: true, ...extra };
  }
  function windowRow(panes, frames, x, y, z, width, height, count = 2) {
    const rail = .065, gap = .075, pane = (width - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) panes.push({ x: x - width / 2 + pane / 2 + i * (pane + gap), y, z, w: pane, h: height, d: .075 });
    for (let i = 0; i <= count; i++) frames.push({ x: x - width / 2 + i * width / count, y, z: z + Math.sign(z) * .045, w: rail, h: height + .12, d: .10 });
    for (const sy of [-1, 1]) frames.push({ x, y: y + sy * (height / 2 + .035), z: z + Math.sign(z) * .045, w: width + .13, h: rail, d: .10 });
  }
  function hippedRoof(eave, rise, width, depth) {
    const a = [-width / 2, eave, -depth / 2], b = [width / 2, eave, -depth / 2];
    const c = [width / 2, eave, depth / 2], e = [-width / 2, eave, depth / 2];
    const p = [-width * .35, eave + rise, 0], q = [width * .35, eave + rise, 0];
    const vertices = [a, p, b, b, p, q, b, q, c, c, q, e, e, q, p, e, p, a];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, m.roof); mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.name = `${spec.id}-shallow-hipped-roof`; group.add(mesh);
  }

  if (spec.id === 'teaching5') {
    reference('s09_f / s09_r', ['three rows of tall red slit screens', 'four tall white square columns', 'red louvered side towers', 'broad stairs and open entrance terrace']);
    group.userData.localEnvelope = { minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 + 2.4 };
    const towerW = w * .17, innerW = w - towerW * 2, front = d / 2;
    solid('rear-teaching-wing', 0, (h - .35) / 2, -d * .16, w, h - .35, d * .68, m.wall);
    solid('upper-entrance-wing', 0, h * .61, d * .25, innerW, h * .63, d * .36, m.wall);
    solid('entrance-glass-behind-screen', 0, h * .60, front - .62, innerW, h * .62, .12, m.glass, false);
    const red = [], slats = [], columns = [], rearPanes = [], rearFrames = [];
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - towerW / 2);
      solid(`louver-tower-${sx}`, x, (h - .9) / 2, front - d * .23, towerW, h - .9, d * .46, m.redDark);
      for (let i = 0; i < 55; i++) {
        const y = .3 + i * (h - 1.1) / 54;
        slats.push({ x, y, z: front - .055, w: towerW, h: .065, d: .11 });
        slats.push({ x: sx * (w / 2 - .055), y, z: front - d * .23, w: .11, h: .065, d: d * .46 });
      }
      for (let row = 0; row < 4; row++) red.push({ x, y: .5 + row * (h - 1.6) / 3, z: front - .035, w: towerW, h: .22, d: .16 });
    }
    const screenBottom = h * .285, screenTop = h - 1.45, screenH = screenTop - screenBottom;
    const ribs = 27;
    for (let i = 0; i <= ribs; i++) red.push({ x: -innerW / 2 + i * innerW / ribs, y: (screenTop + screenBottom) / 2, z: front - .32, w: innerW / ribs * .50, h: screenH, d: .26 });
    for (let row = 0; row <= 3; row++) red.push({ x: 0, y: screenBottom + row * screenH / 3, z: front - .27, w: innerW, h: .48, d: .32 });
    red.push({ x: 0, y: h - 1.05, z: front - .21, w: w, h: .32, d: .42 });
    for (const x of [-innerW * .43, -innerW * .285, innerW * .285, innerW * .43]) columns.push({ x, y: (h - .75 + 1.7) / 2, z: front - .01, w: .53, h: h - 2.45, d: .53 });
    batch('red-vertical-slit-screen', m.red, red, true);
    batch('horizontal-red-louver-blades', m.red, slats);
    batch('four-white-entrance-columns', m.white, columns, true);
    solid('roof-parapet', 0, h - .42, 0, w, .84, d, m.stone, false);
    solid('open-entrance-terrace', 0, 1.59, front - 2.0, innerW + .25, .30, 4.8, m.concrete, false);
    const stairs = [];
    for (let i = 0; i < 8; i++) {
      const height = (i + 1) * .198;
      stairs.push({ x: 0, y: height / 2, z: front + 2.24 - i * .255, w: innerW - .8, h: height, d: .27 });
    }
    batch('broad-entry-stairs', m.concrete, stairs, true);
    const rails = [];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 16; i++) rails.push({ x: sx * (innerW / 2 - .12), y: 1.95, z: front - 3.8 + i * .27, w: .045, h: .7, d: .045 });
      rails.push({ x: sx * (innerW / 2 - .12), y: 2.3, z: front - 1.77, w: .06, h: .06, d: 4.1 });
    }
    batch('terrace-railings', m.deep, rails);
    for (let floor = 0; floor < 5; floor++) for (let col = 0; col < 9; col++) windowRow(rearPanes, rearFrames, -w * .43 + col * w * .1075, 1.8 + floor * (h - 3.5) / 4, -d / 2 + .14, 2.1, 1.65, 3);
    batch('rear-grouped-windows', m.glass, rearPanes);
    batch('rear-window-frames', m.white, rearFrames);
    label(spec.name, 0, h - .43, front + .012, 8.5, .5, '#9da8ac');
    return group;
  }

  if (spec.id === 'training') {
    reference('s07_f', ['white bridge block on tall slender columns', 'two upper rows of tall windows', 'closely spaced white vertical fins', 'right glass atrium and inclined dark end wall'], { navigationName: spec.name, facadeName: '吉时雨培训中心 / Jishiyu Training Center' });
    group.userData.localEnvelope = { minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 };
    const underside = h * .51, mainW = w * .86, mainX = -w * .07, coreW = w * .18;
    solid('paved-pilotis-platform', 0, .16, 0, w, .32, d, m.concrete, false);
    solid('left-stair-core', -w / 2 + coreW / 2, (h - .4) / 2, 0, coreW, h - .4, d * .88, m.white);
    solid('suspended-bridge-volume', mainX, (h - .45 + underside) / 2, 0, mainW, h - .45 - underside, d * .84, m.white);
    const panes = [], frames = [], fins = [], columns = [];
    for (const side of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        const y = underside + (row + .5) * (h - underside - .7) / 2;
        panes.push({ x: mainX + .6, y, z: side * (d * .42 + .035), w: mainW - 2.0, h: (h - underside) * .35, d: .08 });
        frames.push({ x: mainX, y: underside + row * (h - underside - .5) / 2, z: side * (d * .42 + .09), w: mainW, h: .19, d: .20 });
      }
      for (let i = 0; i < 46; i++) fins.push({ x: -w / 2 + .30 + i * (mainW - .6) / 45, y: (h - .5 + underside) / 2, z: side * (d * .42 + .13), w: .095, h: h - .5 - underside, d: .35 });
      for (let i = 0; i < 5; i++) columns.push({ x: -w * .25 + i * w * .145, y: underside / 2, z: side * d * .32, w: .32, h: underside, d: .32 });
      for (let row = 0; row < 4; row++) for (const x of [-w / 2 + .65, -w / 2 + 1.25]) panes.push({ x, y: 1.6 + row * (h - 3.1) / 3, z: side * (d * .44 + .045), w: .34, h: 1.18, d: .075 });
    }
    batch('two-high-window-bands', m.paleGlass, panes);
    batch('bridge-horizontal-frames', m.white, frames);
    batch('closely-spaced-white-fins', m.white, fins, true);
    batch('slender-two-storey-pilotis', m.white, columns, true);
    solid('bridge-under-slab', mainX, underside - .02, 0, mainW, .27, d * .88, m.white);
    solid('glass-atrium', w * .39, h * .31, -.15, w * .18, h * .59, d * .73, m.glass, false);
    const atriumMullions = [];
    for (let i = 0; i <= 5; i++) for (const side of [-1, 1]) atriumMullions.push({ x: w * .30 + i * w * .036, y: h * .31, z: side * d * .365 - .15, w: .045, h: h * .59, d: .09 });
    for (let row = 0; row < 3; row++) for (const side of [-1, 1]) atriumMullions.push({ x: w * .39, y: .6 + row * h * .25, z: side * d * .365 - .15, w: w * .18, h: .055, d: .09 });
    batch('glass-atrium-mullions', m.stone, atriumMullions);
    const shape = new THREE.Shape();
    shape.moveTo(w * .475, .32); shape.lineTo(w * .5, .32); shape.lineTo(w * .419, h * .65); shape.lineTo(w * .393, h * .65); shape.closePath();
    const wedge = new THREE.ExtrudeGeometry(shape, { depth: d * .86, bevelEnabled: false, steps: 1 }); wedge.translate(0, 0, -d * .43);
    const endWall = new THREE.Mesh(wedge, m.deep); endWall.name = `${spec.id}-inclined-dark-end-wall`; endWall.castShadow = true; endWall.receiveShadow = true; group.add(endWall);
    solid('flat-roof-cap', mainX, h - .27, 0, mainW, .34, d * .90, m.white, false);
    label('吉时雨培训中心', -w * .04, h - .24, d * .451, w * .44, .48, '#72858e');
    return group;
  }

  if (spec.id === 'canteen') {
    reference('2026 official frontal photo + supplementary 2023 panorama s03_f', ['three-storey dining and supermarket block', 'glazed curtain wall with a stylized four-light bay rhythm', 'recessed doorway with a raised red portal', 'left recessed double-height entrance at image-left', 'grey stone roof fascia with GEELY and campus lettering'], { mainElevation: 'https://news.xtit.edu.cn/zhyw/1479.html', supplementaryContext: 'assets/references/pano-2023/s03_f.jpg', panoramaCaptureDate: '2023 (exact day unknown)' });
    return buildCanteen({group,spec,cube,instanced,sign});
  }

  if (spec.id === 'northDining') {
    reference('s10_f', ['two-storey low white rectangular block', 'blue rectangular glazed bays', 'restaurant roof identification', 'long sheltered ground-floor frontage']);
    group.userData.floors = 2;
    group.userData.localEnvelope = { minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 + .5 };
    solid('two-storey-white-volume', 0, h / 2, -.18, w, h, d - .36, m.white);
    const panes = [], frames = [], columns = [];
    for (const side of [-1, 1]) for (let row = 0; row < 2; row++) for (let col = 0; col < 10; col++) windowRow(panes, frames, -w * .444 + col * w * .0987, (row + .51) * (h - .5) / 2, side * (d / 2 - .12), w * .073, (h - .5) * .31, 2);
    batch('blue-rectangular-glazed-bays', m.glass, panes);
    batch('white-window-frames', m.white, frames);
    for (let i = 0; i < 7; i++) columns.push({ x: -w * .46 + i * w * .1533, y: h * .225, z: d / 2 + .18, w: .19, h: h * .45, d: .19 });
    batch('ground-floor-frontage-columns', m.white, columns, true);
    solid('shallow-frontage-canopy', 0, h * .455, d / 2 + .13, w, .19, .7, m.white, false);
    solid('roof-parapet', 0, h - .12, 0, w, .28, d, m.stone, false);
    label('餐厅', w * .33, h - .49, d / 2 + .018, 2.3, .48, '#d2d9d8');
    label(spec.name, 0, h * .39, d / 2 + .495, 6.1, .46, '#98655d');
    return group;
  }

  const phase = dormProfile, floors = Number.isInteger(spec.floors) && spec.floors > 0 ? spec.floors : 6;
  const wallTop = h - (phase === 'phase2' ? .38 : .78), story = (wallTop - .18) / floors;
  const scene = ({ phase1: 's04_f / s04_r', phase2: 's10_l / s10_b', phase3: 's06_r / s06_l' })[phase];
  reference(scene, ({
    phase1: ['six readable window rows', 'strong white horizontal floor bands', 'paired windows beside narrow louver panels', 'shallow grey hipped roof'],
    phase2: ['six readable window rows', 'flat grey-framed ends', 'tall blue-glass staircase strip', 'grey vertical pilasters and pale infill'],
    phase3: ['six readable window rows', 'alternating grey and white facade panels', 'dark vertical louver strips', 'shallow grey hipped roof'],
  })[phase], { floors, matchedCampusCluster: spec.cluster });
  group.userData.floors = floors;
  group.userData.localEnvelope = { minX: -w / 2 - .2, maxX: w / 2 + .2, minZ: -d / 2 - .45, maxZ: d / 2 + .45 };
  solid('dormitory-body', 0, wallTop / 2, 0, w - .16, wallTop, d - .18, phase === 'phase3' ? m.slate : phase === 'phase1' ? m.stone : m.white);
  solid('low-plinth', 0, .13, 0, w, .26, d, m.concrete, false);
  const panes = [], frames = [], bands = [], vents = [], ventBlades = [], infill = [], ac = [];
  const bayCount = 7, bayW = (w - .65) / bayCount;
  for (const side of [-1, 1]) {
    const z = side * (d / 2 - .015);
    for (let floor = 0; floor < floors; floor++) {
      const y = .18 + (floor + .57) * story;
      if (phase === 'phase1') bands.push({ x: 0, y: .18 + floor * story, z: side * (d / 2 + .035), w, h: .22, d: .14 });
      for (let col = 0; col < bayCount; col++) {
        const x = -w / 2 + .325 + (col + .5) * bayW;
        const ww = bayW * (phase === 'phase2' ? .62 : .58), wh = story * .57;
        windowRow(panes, frames, x - bayW * .10, y, z, ww, wh, 2);
        if (phase !== 'phase2') {
          const ventX = x + bayW * .37;
          vents.push({ x: ventX, y, z: z + side * .055, w: bayW * .22, h: story * .77, d: .09 });
          for (let slat = 0; slat < 8; slat++) ventBlades.push({ x: ventX, y: y - story * .34 + slat * story * .096, z: z + side * .115, w: bayW * .22, h: .035, d: .08 });
        }
        if (phase === 'phase3') {
          infill.push({ x: x - bayW * .12, y: .18 + (floor + .13) * story, z: z + side * .025, w: bayW * .75, h: story * .24, d: .10, alternate: (floor + col) % 2 });
          bands.push({ x: x + bayW * .47, y, z: z + side * .04, w: .09, h: story, d: .12 });
        }
        if (phase === 'phase2') bands.push({ x: x + bayW * .46, y, z: z + side * .07, w: .13, h: story, d: .14 });
        if (phase === 'phase1' && floor > 0 && col % 3 === 1) ac.push({ x: x + bayW * .25, y: y - story * .14, z: side * (d / 2 + .21), w: .34, h: .33, d: .30 });
      }
    }
    if (phase === 'phase2') {
      for (let floor = 0; floor <= floors; floor++) bands.push({ x: 0, y: .18 + floor * story, z: side * (d / 2 + .04), w, h: .14, d: .12 });
      solid(`glass-staircase-${side}`, w * .33, h / 2, side * (d / 2 + .13), 1.05, h, .16, m.glass, false);
      for (let floor = 0; floor < floors * 2; floor++) frames.push({ x: w * .33, y: .25 + floor * (h - .5) / (floors * 2 - 1), z: side * (d / 2 + .23), w: 1.05, h: .045, d: .06 });
      for (const sx of [-1, 1]) bands.push({ x: w * .33 + sx * .60, y: h / 2, z: side * (d / 2 + .15), w: .17, h, d: .22 });
    }
  }
  batch('paired-dorm-windows', m.glass, panes);
  batch('fine-dorm-window-frames', m.stone, frames);
  batch('white-floor-bands', phase === 'phase2' ? m.slate : m.white, bands);
  batch('vertical-vent-panels', m.deep, vents);
  batch('vent-horizontal-blades', m.slate, ventBlades);
  batch('alternating-light-infill', m.white, infill.filter(q => !q.alternate));
  batch('alternating-grey-infill', m.stone, infill.filter(q => q.alternate));
  batch('small-air-conditioning-units', m.white, ac);
  for (const sx of [-1, 1]) {
    const endX = sx * (w / 2 - .015);
    if (phase === 'phase2') {
      solid(`grey-end-frame-${sx}`, endX, wallTop / 2, 0, .12, wallTop, d, m.stone, false);
      solid(`pale-end-infill-${sx}`, endX + sx * .07, wallTop / 2, 0, .08, wallTop - 1.0, d - .85, m.white, false);
    }
    const endBands = [];
    for (let floor = 1; floor < floors; floor++) endBands.push({ x: endX + sx * .10, y: .18 + floor * story, z: 0, w: .11, h: phase === 'phase1' ? .22 : .14, d });
    batch(`end-floor-bands-${sx}`, phase === 'phase2' ? m.stone : m.white, endBands);
  }
  if (phase === 'phase2') solid('flat-roof-edge', 0, h - .2, 0, w + .18, .30, d + .2, m.stone, false);
  else hippedRoof(wallTop, h - wallTop, w + .25, d + .30);
  solid('small-entry-door', -w * .30, story * .36, d / 2 + .07, .90, story * .72, .12, m.deep, false);
  solid('small-entry-canopy', -w * .30, story * .76, d / 2 + .18, 1.55, .11, .50, m.stone, false);
  if(!spec.unverifiedIdentity) label(`${spec.number}栋`, -w * .37, wallTop - story * .25, d / 2 + .12, 1.15, .34, '#78868c');
  return group;
}
