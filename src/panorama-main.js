import * as THREE from 'three';
import { loadPublished, applyPublished, connectStudio } from './scene-edits.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCampus } from './models.js';
import { createLighting } from './lighting.js';
import { createAnimationSystem } from './animations.js';
import { createPicker } from './interaction.js';
import { createCameraTour } from './tour.js';
import { createDataPanel } from './data-panel.js';
import { CAMPUS, CAMPUS_LANDMARK_NAMES } from './layout.js';
import { createNightStyle } from './night-style.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { createSceneHost } from './scene-host.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const sceneOnly = new URLSearchParams(location.search).get('guide') !== 'on';
if(sceneOnly)document.body.classList.add('scene-only');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(37, 1, 2, 2600);
camera.position.set(0, 440, 285);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true; controls.dampingFactor = .075;
controls.minDistance = 24; controls.maxDistance = 2100;
controls.maxPolarAngle = Math.PI * .485;
controls.enablePan = true; controls.panSpeed = .8;
controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
controls.screenSpacePanning = true;
canvas.addEventListener('mousedown', event => {
  if (event.button === 1) event.preventDefault();
});

const lighting = createLighting(scene);
const publishedScenes = await loadPublished();
const campus = createCampus(scene,{photoLibrary:publishedScenes.library?.photoLibrary===true,libraryRoadWidth:publishedScenes.library?.libraryRoadWidth});
applyPublished(campus,publishedScenes);
canvas.dataset.libraryModel=campus.library.userData.photoLibrary?'photo':'original';
canvas.dataset.publishedScenes=String(Object.keys(publishedScenes).length);
const nightStyle = createNightStyle({campus,renderer});
campus.nightStyle = nightStyle;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(960,640),.26,.38,.88);
// Reject isolated invalid HDR edge samples before the blur spreads them across the view.
bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
 'vec4 texel = texture2D( tDiffuse, vUv ); if (!(texel.r >= 0.0 || texel.r < 0.0) || !(texel.g >= 0.0 || texel.g < 0.0) || !(texel.b >= 0.0 || texel.b < 0.0)) texel=vec4(0.0); texel=clamp(texel,vec4(0.0),vec4(100.0));');
bloom.materialHighPassFilter.needsUpdate=true;
composer.addPass(bloom);composer.addPass(new OutputPass());
const antialias=new ShaderPass(FXAAShader);composer.addPass(antialias);
const animation = createAnimationSystem(scene, campus);
const panel = createDataPanel();
const overviewInfo = {
  id: 'overview', category: '校园总览', name: '新图布局 · 校园总图', en: 'CAMPUS MAP LAYOUT',
  description: '宿舍沿用5–6栋确认模板；校门、四层吉时雨培训中心及东侧跑道看台已按你提供的照片细化。吉时雨正面为双层高架空柱廊，上部有两排窗；运动场含八道跑道和桁架顶棚看台。其余建筑的碎折线已拟合为平直墙面、屋顶和窗带，内院及楼层结构保留。照片比例用于示意建模，尺寸未经实测。',
};
const mapInfo = {
  ...overviewInfo, id: 'map', category: '地图俯视', name: '参考图位置对照', en: 'REFERENCE MAP LAYOUT',
  description: '非宿舍建筑保留原SVG轮廓；宿舍按现有布局替换为独立5–6栋确认版本，独立热水设施保留。可打开校园简介中的占地对照页，与原SVG逐处比较。道路、湖泊保持原样；未确认的建筑名称标待核。',
};
const teachingPairInfo = {
  id: 'teachingPair', category: '教学空间', name: '二教 · 三教', en: 'BUILDINGS 2 & 3',
  description: '按新地图对照：图书馆位于二教上方，三教位于二教右上方，理工湖位于图书馆左下方。两栋教学楼沿各自屋面方向摆放，周边道路保留截图中的斜向与环路。',
};
const groupInfo = { overview: overviewInfo, map: mapInfo, teachingPair: teachingPairInfo,
  nightCore:{id:'nightCore',category:'核心景观',name:'星夜校园 · 图书馆与理工湖',en:'CAMPUS AT NIGHT',description:'灯火从教室窗格透出，屋檐灯带勾勒建筑轮廓，树影与湖面倒影交织。可切换冷蓝夜景与暖金夜景，或拖动时间滑块观察昼夜变化。'},
  grassDetail:{id:'grassDetail',category:'植被细节',name:'草坪近景',en:'INSTANCED GRASS',description:'草坪使用真实弯曲草叶簇与程序生成的细草毯纹理，近处可见草叶和微风，远处逐渐减量。草叶按道路、楼体、湖岸和运动场范围避让，暂停后风动保持连续。'},
};
const presetViews = {
  nightCore: { position:new THREE.Vector3(CAMPUS.library.x,98,CAMPUS.library.z+150),target:new THREE.Vector3(CAMPUS.library.x,7,CAMPUS.library.z) },
  overview: { position: new THREE.Vector3(0, 440, 285), target: new THREE.Vector3(0, 0, 0) },
  map: { position: new THREE.Vector3(0, 600, .01), target: new THREE.Vector3(0, 0, 0) },
};

// Use the model's own anchors while keeping every arrival view north-facing.
// X always matches the target, so buildings stay horizontal across the screen.
for (const item of campus.landmarks) {
  const target = new THREE.Vector3(...item.focus.target);
  const source = new THREE.Vector3(...item.focus.position);
  const southDistance = Math.max(30, Math.hypot(source.x - target.x, source.z - target.z));
  presetViews[item.id] = { position: new THREE.Vector3(target.x, source.y, target.z + southDistance), target };
}
function relativeView(id, point, height, southDistance, targetY = 5) {
  if(!point||point.visible===false)return;
  presetViews[id] = {
    position: new THREE.Vector3(point.x, height, point.z + southDistance),
    target: new THREE.Vector3(point.x, targetY, point.z),
  };
}
relativeView('grassDetail',{x:-74,z:-46},6.5,26,.15);
relativeView('nightCore',CAMPUS.library,98,150,7);
relativeView('gate', CAMPUS.gate, 43, 70, 4);
if(campus.library.userData.photoLibrary){
  const {position,target}=campus.landmarks.find(l=>l.id==='library').focus;
  presetViews.library={position:new THREE.Vector3(...position),target:new THREE.Vector3(...target)};
} else relativeView('library', CAMPUS.library, 39, 76, 10.5);
relativeView('lake', CAMPUS.lake, 78, 86, 3);
relativeView('stadium', CAMPUS.track, 88, 73, 0);
relativeView('westFootball',CAMPUS.westFootball,75,78,0);
relativeView('teaching', CAMPUS.teaching2, 42, 64, 9);
relativeView('teaching3', CAMPUS.teaching3, 42, 64, 9);
relativeView('canteen', CAMPUS.dining, 35, 54, 5);
relativeView('westGate', CAMPUS.westGate, 31, 48, 3);
relativeView('southSideGate', CAMPUS.southSideGate, 31, 48, 3);
for (const [id,distance,height] of [['gate',88,38],['northGate',40,27],['westGate',43,24],['southSideGate',34,23]]) {
  const p=CAMPUS[id],item=campus.landmarks.find(entry=>entry.id===id),normal=item?.group.userData.outwardNormal;
  if(normal){const target=new THREE.Vector3(p.x,2,p.z);presetViews[id]={position:new THREE.Vector3(p.x+normal.x*distance,height,p.z+normal.z*distance),target};}
}
// Photo-based landmarks retain the façade-facing camera used for their architectural review.
for(const id of ['training','east-long-building','stadium','teaching','teaching3']){
 const item=campus.landmarks.find(l=>l.id===id);if(item)presetViews[id]={position:new THREE.Vector3(...item.focus.position),target:new THREE.Vector3(...item.focus.target)};
}
const photoGate=campus.gates.groups.find(g=>g.name==='gate');
if(photoGate){presetViews.gate={position:photoGate.localToWorld(new THREE.Vector3(0,40,72)),target:photoGate.localToWorld(new THREE.Vector3(0,5,-30))};}
const teachingPairCenter = { x: (CAMPUS.teaching2.x + CAMPUS.teaching3.x) / 2, z: (CAMPUS.teaching2.z+CAMPUS.teaching3.z)/2 };
relativeView('teachingPair', teachingPairCenter, 107, 116, 4);
for (const [id, point, name, en, description] of [
  ['dorm', CAMPUS.dormPhase1, '11–18栋宿舍区', 'EAST STUDENT RESIDENCES', '11–12、15–16、17–18三组完整复制校园5–6栋楼体和大厅原始数据，尺寸、层高、台阶、雨棚及栏杆不变；两条原楼间横向支路由现有外围道路承接通行。'],
  ['dorm3', CAMPUS.dormPhase3, '23–27栋宿舍区', 'NORTHEAST STUDENT RESIDENCES', '东北生活区的23至27栋宿舍按参考地图分别布置，楼间保留道路与绿色地块。'],
  ['dormSouth', CAMPUS.dormSouth, '1–10栋宿舍区', 'SOUTH STUDENT RESIDENCES', '南侧1–10栋使用新版5–6栋宿舍组合，保持楼体尺寸和现有倾角，连接大厅加宽1.5倍、进深为楼长1/5；热水设施保留。'],
  ['dormNorth', CAMPUS.dormNorth, '19–22栋宿舍区', 'NORTH STUDENT RESIDENCES', '两组宿舍沿现有倾角摆放，复用确认版的对称楼翼、低层大厅、雨棚及两侧宽台阶。'],
  ['dormWest', CAMPUS.dormWest, '28–32栋宿舍区', 'WEST STUDENT RESIDENCES', '按新增地图确认西侧28至32栋宿舍顺序，沿用既有记录的点位与朝向，分别使用新版楼翼；精确定位待核实。'],
]) {
  groupInfo[id] = { id, category: '宿舍组团', name, en, description };
  relativeView(id, point, id === 'dormSouth' ? 88 : 68, id === 'dormSouth' ? 111 : 86, 5);
}

// Frame all three complete east residence pairs together in the residence overview.
const eastResidenceBounds=new THREE.Box3();
for(const building of campus.buildingGroups){
 if(['dorm-11','dorm-12','dorm-15','dorm-16','dorm-17','dorm-18','dorm-east-lower','dorm-east-1516','dorm-east-1718'].includes(building.id))eastResidenceBounds.expandByObject(building.group);
}
if(!eastResidenceBounds.isEmpty()){
 const centre=eastResidenceBounds.getCenter(new THREE.Vector3());
 relativeView('dorm',centre,145,150,5);
}

// Fit the complete rectangular site, including the roads outside its four sides.
const halfWidth = CAMPUS.bounds.width / 2;
const halfDepth = CAMPUS.bounds.depth / 2;
const site = { minX:(CAMPUS.bounds.x??0)-halfWidth,maxX:(CAMPUS.bounds.x??0)+halfWidth,minZ:(CAMPUS.bounds.z??0)-halfDepth,maxZ:(CAMPUS.bounds.z??0)+halfDepth };
for (const road of CAMPUS.externalRoads ?? []) {
  for (const [x, z] of road.points) {
    site.minX = Math.min(site.minX, x - road.width / 2);
    site.maxX = Math.max(site.maxX, x + road.width / 2);
    site.minZ = Math.min(site.minZ, z - road.width / 2);
    site.maxZ = Math.max(site.maxZ, z + road.width / 2);
  }
}
let viewSafeWidth = 1, viewSafeHeight = 1;
function fitSiteView(key, direction) {
  const target = presetViews[key].target;
  target.set((site.minX + site.maxX) / 2, 0, (site.minZ + site.maxZ) / 2);
  const outward = direction.clone().normalize();
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(outward, right).normalize();
  const fullTanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanV = fullTanV * viewSafeHeight;
  const tanH = fullTanV * camera.aspect * viewSafeWidth;
  let distance = 0;
  for (const x of [site.minX, site.maxX]) for (const z of [site.minZ, site.maxZ]) for (const y of [0, 36]) {
    const corner = new THREE.Vector3(x, y, z).sub(target);
    distance = Math.max(distance, corner.dot(outward) + Math.max(Math.abs(corner.dot(right)) / tanH, Math.abs(corner.dot(up)) / tanV));
  }
  distance *= 1.08;
  presetViews[key].position.copy(target).addScaledVector(outward, distance);
  controls.maxDistance = Math.max(2100, distance * 1.6);
  camera.far = Math.max(2600, distance * 2.4);
}

let activePresetKey = 'nightCore';
let selectedLandmarkId = 'overview';
let floorTarget = 'teaching';
let guide = null;
const floorState = { teaching: 0, teaching3: 0 };
const presets = createCameraTour(camera, controls, presetViews, key => {
  canvas.dataset.viewState = 'moving';
  activePresetKey = key;
  $('north-marker').hidden = true;
  document.querySelectorAll('.preset').forEach(button => button.classList.toggle('active', button.dataset.preset === key));
});
function selectInfo(item) {
  if (!item) return;
  selectedLandmarkId = item.id;
  if(sceneOnly)return;
  floorTarget = item.id === 'teaching3' ? 'teaching3' : item.id === 'teachingPair' ? 'both' : 'teaching';
  panel.select(item);
  $('floor-panel').classList.toggle('is-visible', ['teaching', 'teaching3', 'teachingPair'].includes(item.id));
  $('floor-panel').querySelector('.floor-title').textContent = item.id === 'teachingPair' ? '二教 / 三教剖面' : item.id === 'teaching3' ? '三教楼层剖面' : '二教楼层剖面';
  const currentFloor = floorTarget === 'both' ? (floorState.teaching === floorState.teaching3 ? floorState.teaching : null) : floorState[floorTarget];
  document.querySelectorAll('.floor-button').forEach(button => button.classList.toggle('active', Number(button.dataset.floor) === currentFloor));
}
function findInfo(id) { return groupInfo[id] ?? campus.landmarks.find(item => item.id === id); }
function stopTour() {
  presets.interrupt();
  $('tour-button').classList.remove('is-active');
  $('tour-button').lastElementChild.textContent = '自动巡游';
}
function focusLandmark(item) {
  stopTour();
  presets.visit(item.id in presetViews ? item.id : 'overview', 1.1);
  selectInfo(item);
  guide?.select?.(item.id);
}
createPicker(camera, canvas, campus, { select: focusLandmark });

// Build destinations from the actual scene, including all 32 individual dorms.
const destinationSelect = $('destination-select');
destinationSelect.replaceChildren();
const navigationGroups = new Map();
function addDestination(category, id, name) {
  if (!navigationGroups.has(category)) {
    const group = document.createElement('optgroup'); group.label = category;
    destinationSelect.appendChild(group); navigationGroups.set(category, group);
  }
  const option = document.createElement('option'); option.value = id; option.textContent = name;
  navigationGroups.get(category).appendChild(option);
}
for (const item of Object.values(groupInfo)) addDestination(item.category === '宿舍组团' ? '宿舍组团' : '总图与组合视图', item.id, item.name);
for (const item of campus.landmarks) {
  const category = item.id.startsWith('dorm') ? '学生宿舍与连体组团' : item.category ?? item.group?.userData.category ?? '校园地标';
  const name=item.navigationName ?? ((item.group?.userData.unverified || item.id==='dorm-13') ? item.name : (CAMPUS_LANDMARK_NAMES[item.id] ?? item.name));
  const uncertain=item.group?.userData.positionStatus&&item.group.userData.positionStatus!=='visible';
  addDestination(category,item.id,uncertain?name.replace(/(?: · (?:待核|待核实))+$/,'')+' · 待核实':name);
}
destinationSelect.value = 'gate';

const labelEls = new Map();
const mainLandmarks = new Set(['gate', 'northGate', 'library', 'teaching', 'teaching3', 'lake', 'canteen', 'northDining', 'southDining', 'stadium', 'gym', 'research']);
if(!sceneOnly)campus.landmarks.forEach(item => {
  const dorm = item.id.startsWith('dorm');
  const label = document.createElement('span');
  label.className = `world-label${dorm ? ' is-dorm' : ''}`;
  label.textContent = item.shortLabel ?? item.name;
  $('landmark-labels').appendChild(label);
  labelEls.set(item.id, {
    el: label, point: item.position.clone().add(new THREE.Vector3(0, 3, 0)), dorm,
    priority: mainLandmarks.has(item.id) ? 30 : item.hotWater ? 1 : dorm ? 5 : 15,
    width: label.offsetWidth || Math.max(38, label.textContent.length * 9 + 16),
    height: label.offsetHeight || 24,
  });
});
function updateLabels() {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const candidates = [];
  for (const [id, label] of labelEls) {
    const p = label.point.clone().project(camera);
    label.el.style.display = 'none';
    if (p.z <= -1 || p.z >= 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
    candidates.push({ ...label, id, x: (p.x * .5 + .5) * width, y: (-p.y * .5 + .5) * height, depth: p.z });
  }
  candidates.sort((a, b) => (b.priority + (b.id === selectedLandmarkId ? 100 : 0)) - (a.priority + (a.id === selectedLandmarkId ? 100 : 0)) || a.depth - b.depth);
  const occupied = [];
  for (const label of candidates) {
    const shifts = label.dorm ? [0, -12] : [0, -18, -36];
    for (const shift of shifts) {
      const box = { left: label.x - label.width / 2 - 3, right: label.x + label.width / 2 + 3, top: label.y + shift - label.height - 3, bottom: label.y + shift + 4 };
      if (box.left < 8 || box.right > width - 8 || box.top < 77 || box.bottom > height - 15) continue;
      if (occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) continue;
      occupied.push(box);
      label.el.style.display = 'block';
      label.el.style.left = `${label.x}px`; label.el.style.top = `${label.y + shift}px`;
      label.el.style.setProperty('--leader-height', `${9 - shift}px`);
      break;
    }
  }
}

document.querySelectorAll('.preset').forEach(button => button.addEventListener('click', () => {
  const key = button.dataset.preset;
  stopTour(); presets.visit(key, 1.15);
  selectInfo(findInfo(key) ?? overviewInfo);
}));
controls.addEventListener('start', () => {
  stopTour(); activePresetKey = null; $('north-marker').hidden = true;
  document.querySelectorAll('.preset').forEach(button => button.classList.remove('active'));
});
$('tour-button').addEventListener('click', () => {
  presets.toggle(); const active = presets.enabled;
  $('tour-button').classList.toggle('is-active', active);
  $('tour-button').lastElementChild.textContent = active ? '结束巡游' : '自动巡游';
});
$('roam-button').addEventListener('click', () => {
  stopTour(); panel.toast('自由漫游：左键旋转，按住滚轮拖动平移，滚动滚轮缩放');
});
$('navigate-button').addEventListener('click', () => {
  const id = destinationSelect.value;
  if (id === 'teachingPair') {
    campus.teaching.setFloor(0); campus.teaching3.setFloor(0);
    floorState.teaching = 0; floorState.teaching3 = 0;
    document.querySelectorAll('.floor-button').forEach(button => button.classList.toggle('active', button.dataset.floor === '0'));
  }
  stopTour(); presets.visit(id, 1.25); selectInfo(findInfo(id));
});
$('pause-button').addEventListener('click', e => {
  const paused = !animation.paused; animation.setPaused(paused);
  e.currentTarget.querySelector('span:last-child').textContent = paused ? '继续动画' : '暂停动画';
  e.currentTarget.querySelector('.pause-symbol').textContent = paused ? '▶' : 'Ⅱ';
});
function updateTime(value) {
  const hour = lighting.setTime(value, campus.lamps);
  const minutes = Math.round(hour * 60);
  const h = Math.floor(minutes / 60), m = minutes % 60;
  $('time-value').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const chip = document.querySelector('.weather-chip');
  const night = hour >= 19.4;
  chip.children[0].textContent = night ? '☾' : '☀';
  chip.children[1].textContent = night ? '夜晚' : hour > 17 ? '黄昏' : hour < 7.5 ? '清晨' : '白昼';
  nightStyle.setTheme(lighting.state);
  canvas.dataset.timeValue=String(value);
}
$('time-slider').addEventListener('input', e => updateTime(e.target.value));
function setVisualTheme(mode){
  const state=lighting.setTheme(mode);nightStyle.setTheme(state);
  document.body.dataset.visualTheme=state.mode;canvas.dataset.visualTheme=state.mode;
  const title=state.mode==='warm'?'暖金夜景':'冷蓝夜景';
  if($('theme-status'))$('theme-status').textContent=title;
  document.querySelectorAll('[data-visual-theme]').forEach(button=>{if(button.tagName==='BUTTON')button.setAttribute('aria-pressed',String(button.dataset.visualTheme===state.mode));});
  bloom.strength=state.mode==='warm'?.24:.26;
  try{localStorage.setItem('campus-visual-theme',state.mode);}catch{}
}
document.querySelectorAll('button[data-visual-theme]').forEach(button=>button.addEventListener('click',()=>setVisualTheme(button.dataset.visualTheme)));
document.querySelectorAll('.floor-button').forEach(button => button.addEventListener('click', () => {
  const floor = Number(button.dataset.floor);
  if (floorTarget === 'both' || floorTarget === 'teaching') { campus.teaching.setFloor(floor); floorState.teaching = floor; }
  if (floorTarget === 'both' || floorTarget === 'teaching3') { campus.teaching3.setFloor(floor); floorState.teaching3 = floor; }
  document.querySelectorAll('.floor-button').forEach(b => b.classList.toggle('active', b === button));
}));
$('close-info').addEventListener('click', () => $('info-panel').classList.add('is-closed'));
$('open-intro').addEventListener('click', () => { $('intro-modal').hidden = false; });
$('open-intro-card').addEventListener('click', () => { $('intro-modal').hidden = false; });
$('close-intro').addEventListener('click', () => { $('intro-modal').hidden = true; });
$('start-explore').addEventListener('click', () => { $('intro-modal').hidden = true; stopTour(); presets.visit('overview', 1.5); selectInfo(overviewInfo); });
$('intro-modal').addEventListener('click', e => { if (e.target === $('intro-modal')) $('intro-modal').hidden = true; });
canvas.addEventListener('pointerdown', () => $('scene-hint').classList.add('is-hidden'), { once: true });

function resize() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height, false);
  composer.setSize(rect.width,rect.height);
  antialias.material.uniforms.resolution.value.set(1/(rect.width*renderer.getPixelRatio()),1/(rect.height*renderer.getPixelRatio()));
  camera.aspect = rect.width / rect.height;
  if(sceneOnly){
    viewSafeWidth=.94;viewSafeHeight=Math.max(.55,(rect.height-150)/rect.height);
    camera.clearViewOffset();fitSiteView('overview',new THREE.Vector3(0,270,450));camera.updateProjectionMatrix();
    if(rect.width<640&&activePresetKey==='overview'&&guide?.view)guide.view('library');
    if(activePresetKey==='overview'){presets.interrupt();camera.position.copy(presetViews.overview.position);controls.target.copy(presetViews.overview.target);controls.update();}
    return;
  }
  if (document.body.classList.contains('panorama-guide')) {
    const rightInset = rect.width > 760 ? (rect.width > 1200 ? 300 : 260) : 0;
    viewSafeWidth = (rect.width - rightInset) / rect.width;
    viewSafeHeight = Math.max(.55, (rect.height - 175) / rect.height);
    camera.setViewOffset(rect.width, rect.height, rightInset / 2, 0, rect.width, rect.height);
    fitSiteView('overview', new THREE.Vector3(0, 440, 285));
    fitSiteView('map', new THREE.Vector3(0, 1, .00001));
    camera.updateProjectionMatrix();
    if (activePresetKey === 'overview' || activePresetKey === 'map') {
      presets.interrupt(); camera.position.copy(presetViews[activePresetKey].position); controls.target.copy(presetViews[activePresetKey].target); controls.update();
    }
    updateLabels(); return;
  }
  const utility = document.querySelector('.utility-panel').getBoundingClientRect();
  const dock = document.querySelector('.camera-dock').getBoundingClientRect();
  const topbar = document.querySelector('.topbar').getBoundingClientRect();
  const narrow = rect.width <= 700;
  const left = 18;
  const right = narrow ? rect.width - 18 : utility.left - rect.left - 18;
  const top = narrow ? utility.bottom - rect.top + 18 : topbar.bottom - rect.top + 18;
  const bottom = dock.top - rect.top - 18;
  const safeWidth = Math.max(rect.width * .55, right - left);
  const safeHeight = Math.max(rect.height * .3, bottom - top);
  viewSafeWidth = safeWidth / rect.width; viewSafeHeight = safeHeight / rect.height;
  // Shift the optical center into the unobstructed part of the existing UI.
  // The camera and target share X; image-up is retained without claiming geographic north.
  camera.setViewOffset(rect.width, rect.height, rect.width / 2 - (left + right) / 2, rect.height / 2 - (top + bottom) / 2, rect.width, rect.height);
  fitSiteView('overview', new THREE.Vector3(0, 440, 285));
  fitSiteView('map', new THREE.Vector3(0, 1, .00001));
  camera.updateProjectionMatrix();
  if (activePresetKey === 'overview' || activePresetKey === 'map') {
    presets.interrupt();
    const preset = presetViews[activePresetKey];
    camera.position.copy(preset.position); controls.target.copy(preset.target); controls.update();
  }
  updateLabels();
}
new ResizeObserver(resize).observe(canvas);
resize();
const requestedHour=new URLSearchParams(location.search).get('hour');
if(requestedHour!==null&&Number.isFinite(Number(requestedHour))&&Number(requestedHour)>=6&&Number(requestedHour)<=22)$('time-slider').value=(Number(requestedHour)-6)/16*100;
updateTime($('time-slider').value);
let initialTheme='cool';try{initialTheme=localStorage.getItem('campus-visual-theme')==='warm'?'warm':'cool';}catch{}
setVisualTheme(initialTheme);
camera.position.copy(presetViews.nightCore.position);controls.target.copy(presetViews.nightCore.target);controls.update();
selectInfo(groupInfo.nightCore);
document.querySelectorAll('.preset').forEach(button=>button.classList.toggle('active',button.dataset.preset==='nightCore'));
canvas.dataset.styleVersion='night-campus-v1';
canvas.dataset.dormVersion=campus.dormRollout?.templateVersion??'legacy';
canvas.dataset.dormCount=String(campus.dorms.length);
canvas.dataset.visualStats=JSON.stringify(nightStyle.stats);
$('info-panel').classList.add('is-closed');
// Shared map links can open directly at a selected landmark.
const initialDestination=new URLSearchParams(location.search).get('landmark');
if(initialDestination&&presetViews[initialDestination]){
 $('intro-modal').hidden=true;destinationSelect.value=initialDestination;
 presets.visit(initialDestination,.01);selectInfo(findInfo(initialDestination));
}
canvas.dataset.trainingCourtyardVersion='four-floor-four-ground-entrances-22';
canvas.dataset.photoRefinementVersion='jishiyu-four-floors-1214';
canvas.dataset.buildingLineVersion='straight-contours-25';
if(!sceneOnly){
const {createPanoramaGuide}=await import('./panorama-guide.js?v=spatial-32');
guide = createPanoramaGuide({scene,campus,camera,controls,canvas,
  focus(id){stopTour();presets.visit(id in presetViews?id:'overview',1.1);selectInfo(findInfo(id));$('info-panel').classList.add('is-closed');},
  stopTour,toast:panel.toast,setHour(hour){$('time-slider').value=(hour-6)/16*100;updateTime($('time-slider').value);},
});
resize();
if(initialDestination&&presetViews[initialDestination])guide.select(initialDestination);
else {stopTour();presets.visit('gate',.01);$('info-panel').classList.add('is-closed');}
}else{
  guide=createSceneHost({canvas,camera,controls,scene,campus,visit(id){stopTour();presets.visit(id,1);},setHour(hour){$('time-slider').value=(hour-6)/16*100;updateTime($('time-slider').value);},setTheme:setVisualTheme});
  resize();stopTour();guide.view(initialDestination&&presetViews[initialDestination]?initialDestination:canvas.clientWidth<640?'library':'overview');
}
connectStudio(campus,publishedScenes,canvas);
const clock = new THREE.Clock(); let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const cameraDelta = Math.min(clock.getDelta(), .25),delta=Math.min(cameraDelta,.05);
  presets.update(cameraDelta); controls.update(); animation.update(delta,camera);
  guide?.update?.(cameraDelta,now);
  // Keep enough depth precision for centimetre-thin map layers even when the
  // full campus is framed from far away on a narrow display.
  const viewDistance = camera.position.distanceTo(controls.target);
  const near = Math.max(.5, viewDistance * .015);
  if (Math.abs(camera.near - near) > .001) { camera.near = near; camera.updateProjectionMatrix(); }
  scene.fog.near = Math.max(675, viewDistance + 200);
  scene.fog.far = Math.max(1450, scene.fog.near + 700);
  const viewState = presets.transitioning ? 'moving' : 'ready';
  if (canvas.dataset.viewState !== viewState) canvas.dataset.viewState = viewState;
  if (now - last > 60) { updateLabels(); last = now; }
  composer.render();
  guide?.afterRender?.(now);
}
requestAnimationFrame(frame);
setTimeout(() => $('loading-screen').classList.add('is-ready'), 600);
window.addEventListener('error', e => panel.toast(`场景错误：${e.message}`));
