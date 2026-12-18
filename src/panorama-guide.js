import * as THREE from 'three';
import { CAMPUS } from './layout.js';
import { VECTOR_BUILDINGS, vectorToWorld } from './vector-buildings.js';
import { createGuideRouting, sampleGuideRoute, createEntranceGuideRoads, projectToSegment } from './guide-routing.js';
import { enableGuideCardDragging } from './guide-card-drag.js';
import { createSpatialGuide } from './guide-layer-adapter.js?v=independent-1';

const icons = {
  pin: '<svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 5v16M3 3l9 2 9-2v16l-9 2-9-2Z"/></svg>',
  route: '<svg viewBox="0 0 24 24"><circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M5 15V9a3 3 0 0 1 3-3h3M19 9v6a3 3 0 0 1-3 3h-3"/></svg>',
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m16 8-2 6-6 2 2-6Z"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><path d="M3 10h18v4H3zM5 14v8h14v-8M12 10v12"/><path d="M12 10S2 10 5 4s7 6 7 6Zm0 0s10 0 7-6-7 6-7 6Z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="m5 12 7-7 7 7M12 5v15"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>',
};
const titleOf = item => item.id === 'library' ? '图书馆' : item.id === 'training' ? '吉时雨培训中心' : item.id === 'lake' ? '理工湖' : item.name.replace(/ · 待核实$/, '');

export function createPanoramaGuide({ scene, campus, camera, controls, canvas, focus, stopTour, toast, setHour }) {
  document.body.classList.add('panorama-guide');
  const host = document.createElement('section'); host.className = 'guide-hud'; host.setAttribute('aria-label', '全景式校园导览');
  host.innerHTML = `
    <header class="guide-header">
      <a class="guide-brand" href="#" aria-label="返回南门"><span class="guide-emblem">湘</span><span><strong>湘潭理工学院</strong><small>光影校园 · 探索每一处精彩</small></span></a>
      <div class="guide-mode" role="group" aria-label="引导模式"><button data-guide-mode="panorama" aria-pressed="true">${icons.compass}<span>全景式引导<small>Panorama</small></span><i></i></button><button data-guide-mode="follow" aria-pressed="false">${icons.route}<span>跟随式引导<small>Follow</small></span></button></div>
      <div class="guide-header-tools"><a class="guide-tools-link" href="campus-tools.html" title="打开原有路线、彩蛋与定位工具">导览工具 ↗</a><span class="guide-weather">${icons.sun}<span id="guide-clock">12:00</span><small>晴朗校园</small></span><button class="guide-square" id="guide-help" aria-label="操作说明">?</button></div>
    </header>
    <div class="guide-top-note"><i></i><span id="guide-mode-note">全景探索中</span><span>拖动旋转 · 滚轮缩放</span></div>
    <section class="guide-destination" aria-label="当前导航目的地"><div class="guide-dest-kicker">${icons.route} CAMPUS NAVIGATION <span>目的地</span></div><h1>${icons.book}<span id="guide-destination-name">图书馆<small>LIBRARY</small></span></h1><div class="guide-distance"><span id="guide-distance">正在规划路线</span><span id="guide-duration"></span></div><p><b id="guide-turn-instruction">沿校园道路探索</b> <span>模型路线估算</span></p></section>
    <aside class="guide-sidebar guide-glass" aria-label="搜索和路线地图">
      <form class="guide-search" role="search"><input id="guide-search-input" type="search" placeholder="搜索校园目的地" aria-label="搜索校园目的地" autocomplete="off"><button aria-label="搜索">${icons.search}</button></form>
      <div class="guide-search-results" id="guide-results" hidden></div>
      <div class="guide-shortcuts"><button data-destination="library">图书馆</button><button data-destination="training">吉时雨</button><button data-destination="lake">理工湖</button></div>
      <div class="guide-route-title"><span>校园路线</span><b id="guide-route-tag">南门 → 图书馆</b></div>
      <canvas id="guide-minimap" width="540" height="400" tabindex="0" aria-label="校园路线小地图，点击地标可选择目的地"></canvas>
      <div class="guide-map-legend"><span><i></i>规划路线</span><span><i></i>当前位置</span><button id="guide-full-map">展开地图 ↗</button></div>
      <div class="guide-itinerary"><span class="itinerary-point">起</span><div><small>出发地</small><strong id="guide-origin-name">湘潭理工学院南门</strong></div><span class="itinerary-line"></span><span class="itinerary-point end">终</span><div><small>目的地</small><strong id="guide-end-name">图书馆</strong></div></div>
      <div class="guide-collection"><span>${icons.gift} 校园彩蛋</span><strong id="guide-collection-count">0 / 3</strong><button id="guide-toggle-eggs" aria-pressed="true">收起</button></div>
      <p class="guide-map-tip">点击场景建筑或搜索，切换探索地点</p>
    </aside>
    <div class="guide-eggs" aria-label="校园彩蛋探索">
      <article class="guide-egg egg-memory"><span class="guide-card-number">01 / CAMPUS MEMORY</span><div class="guide-egg-heading"><span class="guide-card-icon">${icons.pin}</span><div><small>校园记忆</small><h2>从湘理出发</h2></div></div><p>灰石校名墙、独立门卫房，<br>校园故事从南门开始。</p><button data-egg="memory">探索校门 <span>↗</span></button><span class="guide-card-stem"></span></article>
      <article class="guide-egg egg-building"><span class="guide-card-number">02 / ARCHITECTURE</span><div class="guide-egg-heading"><span class="guide-card-icon">${icons.book}</span><div><small>建筑探索</small><h2>发现吉时雨</h2></div></div><p>四层建筑与通高柱廊，<br>走近看见内院的光影。</p><button data-egg="building">前往探索 <span>↗</span></button><span class="guide-card-stem"></span></article>
      <article class="guide-egg egg-sunset"><span class="guide-card-number">03 / GOLDEN HOUR</span><div class="guide-egg-heading"><span class="guide-card-icon">${icons.sun}</span><div><small>风景彩蛋</small><h2>湖畔日落</h2></div></div><p>把时间留给理工湖，<br>收藏一场校园的黄昏。</p><button data-egg="sunset">遇见日落 <span>✦</span></button><span class="guide-card-stem"></span></article>
    </div>
    <div class="guide-position-label">${icons.arrow}<span>当前位置</span></div>
    <aside class="guide-scene-preview guide-glass"><div><span>◈ 视角预览</span><button id="guide-return-gate">回到南门 ↗</button></div><canvas id="guide-preview" width="440" height="200" aria-label="当前三维场景视角"></canvas><span class="guide-preview-arrow">${icons.arrow}</span></aside>
    <footer class="guide-bottom"><div class="guide-walk-state guide-glass"><i></i><div><strong id="guide-status">路线已就绪</strong><span id="guide-speed">模拟步行 · 1.2 m/s</span></div><button id="guide-restart" aria-label="从南门重新规划" title="从南门重新规划">↺</button></div><div class="guide-bottom-hint">${icons.compass}<span>让每一次漫游，都有新的发现</span></div><div class="guide-bottom-actions"><button class="guide-glass" id="guide-scenes" aria-expanded="false">更多镜头</button><button class="guide-glass" id="guide-settings" aria-expanded="false">漫游设置</button><button class="guide-glass" id="guide-map-switch" aria-pressed="false">3D / 2D</button><button class="guide-start" id="guide-start">${icons.arrow}<span>开始导航</span></button></div></footer>
    <div class="guide-mobile-tools"><button id="guide-mobile-map" aria-label="展开路线搜索">${icons.search}</button><button id="guide-mobile-eggs" aria-label="展开校园彩蛋">${icons.gift}</button></div>
  `;
  document.querySelector('.scene-frame').append(host);
  enableGuideCardDragging(host);
  canvas.dataset.guideCardLayout = 'draggable-31';
  const $ = id => host.querySelector('#' + id);
  const entranceRoads = createEntranceGuideRoads(campus.roadNetwork?.centerlines??CAMPUS.roads, CAMPUS.gate);
  const routing = createGuideRouting(entranceRoads.roads);
  const destinationItems = campus.landmarks.filter(item => !item.hotWater && !item.id.includes('water') && !/名称待核|未确认|建筑 V/.test(item.name));
  const entries = new Map(destinationItems.map(item => [item.id, item]));
  let spatial = null, externalActive = false, externalValid = false, metersPerUnit = 1;
  let selected = entries.get('library'), currentRoute = null, travelled = 0, running = false, mode = 'panorama', mapMode = false, mapReturn = null, mapExpanded = false;
  let currentPosition = new THREE.Vector3(...[entranceRoads.start[0], .5, entranceRoads.start[1]]), elapsed = 0, lastMap = 0, lastPreview = 0;
  const gateStart = entranceRoads.start;
  let collected = new Set(); try { collected = new Set(JSON.parse(localStorage.getItem('campus-guide-eggs') || '[]').filter(id => ['memory', 'building', 'sunset'].includes(id))); } catch {}
  const routeRoot = new THREE.Group(); routeRoot.name = 'campus-guide-route'; scene.add(routeRoot);
  const actor = new THREE.Group(); actor.name = 'guide-walker'; actor.scale.setScalar(.8); scene.add(actor);
  const basic = (color, options = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
  function actorMesh(geometry, material, y) { const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; actor.add(mesh); return mesh; }
  const actorRing = actorMesh(new THREE.RingGeometry(2.2, 2.8, 48), basic(0x58f4ff, { side: THREE.DoubleSide, transparent: true, opacity: .9 }), .37); actorRing.rotation.x = -Math.PI / 2;
  const actorHalo = actorMesh(new THREE.RingGeometry(3.1, 3.5, 48), basic(0x58f4ff, { side: THREE.DoubleSide, transparent: true, opacity: .25 }), .36); actorHalo.rotation.x = -Math.PI / 2;
  actorMesh(new THREE.CylinderGeometry(.65, .8, 2, 5), new THREE.MeshLambertMaterial({ color: 0xecac69, flatShading: true }), 1.8);
  actorMesh(new THREE.IcosahedronGeometry(.62, 1), new THREE.MeshLambertMaterial({ color: 0xffdbb3, flatShading: true }), 3.15);
  actorMesh(new THREE.BoxGeometry(.45, 1, .6), new THREE.MeshLambertMaterial({ color: 0x255469 }), .8).position.x = -.35;
  actorMesh(new THREE.BoxGeometry(.45, 1, .6), new THREE.MeshLambertMaterial({ color: 0x255469 }), .8).position.x = .35;
  const destinationPin = new THREE.Group(); destinationPin.name = 'guide-destination-pin'; destinationPin.scale.setScalar(.65); scene.add(destinationPin);
  const pin = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.2, 5), basic(0x5af5ff)); pin.rotation.z = Math.PI; destinationPin.add(pin);
  const pinCircle = new THREE.Mesh(new THREE.TorusGeometry(2.2, .55, 8, 24), basic(0x98ffff)); pinCircle.position.y = 4; destinationPin.add(pinCircle);
  const mark = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.3, 48), basic(0x50edff, { transparent: true, opacity: .8, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.scale.setScalar(.7); scene.add(mark);
  const routeMaterial = basic(0x65f5ff, { transparent: true, opacity: .84, depthWrite: false, side: THREE.DoubleSide });
  const previewContext = $('guide-preview').getContext('2d');
  const mapCanvas = $('guide-minimap'), mapContext = mapCanvas.getContext('2d');
  const footprints = VECTOR_BUILDINGS.map(building => building.points.map(vectorToWorld));
  const mapBounds = { minX: -325, maxX: 390, minZ: -225, maxZ: 205 };
  function mapPoint(point) { return [20 + (point[0] - mapBounds.minX) / (mapBounds.maxX - mapBounds.minX) * 500, 22 + (point[1] - mapBounds.minZ) / (mapBounds.maxZ - mapBounds.minZ) * 350]; }
  function drawPath(points, color, width, closed = false, fill = null) {
    if (!points.length) return;
    mapContext.beginPath(); points.forEach((p, i) => { const [x, y] = mapPoint(p); if (i) mapContext.lineTo(x, y); else mapContext.moveTo(x, y); });
    if (closed) mapContext.closePath();
    if (fill) { mapContext.fillStyle = fill; mapContext.fill(); }
    if (width) { mapContext.strokeStyle = color; mapContext.lineWidth = width; mapContext.stroke(); }
  }
  function drawMap() {
    const ctx = mapContext; ctx.clearRect(0, 0, 540, 400); ctx.fillStyle = '#172c31'; ctx.fillRect(0, 0, 540, 400);
    ctx.strokeStyle = '#203b3f'; ctx.lineWidth = 1; for (let i = 0; i < 540; i += 30) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 400); ctx.stroke(); } for (let i = 0; i < 400; i += 30) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(540, i); ctx.stroke(); }
    for (const area of CAMPUS.grassAreas) drawPath(area.points, '#415e45', 1, true, '#304a3b');
    for (const road of entranceRoads.roads) drawPath([[road[0], road[1]], [road[2], road[3]]], '#7d8c89', Math.max(2, road[4] * .65));
    if (CAMPUS.lake.shoreline) drawPath(CAMPUS.lake.shoreline.map(p => [p[0] + CAMPUS.lake.x, p[1] + CAMPUS.lake.z]), '#77b2bb', 1, true, '#397987');
    for (const footprint of footprints) drawPath(footprint, '#8faba8', 1, true, '#597275');
    spatial?.drawMap(ctx, mapPoint);
    if (currentRoute) { ctx.shadowBlur = 9; ctx.shadowColor = '#5ff5ff'; drawPath(currentRoute.points, '#64f5ff', 3.5); ctx.shadowBlur = 0; }
    for (const id of ['library', 'training', 'lake', 'gate', 'stadium']) {
      const item = entries.get(id); if (!item) continue;
      const [x, y] = mapPoint([item.position.x, item.position.z]);
      ctx.beginPath(); ctx.arc(x, y, selected?.id === id ? 5 : 3, 0, Math.PI * 2); ctx.fillStyle = selected?.id === id ? '#8bffff' : '#d0e5da'; ctx.fill();
      ctx.font = '16px "Microsoft YaHei",sans-serif'; ctx.fillStyle = '#e8f6ed'; ctx.textAlign = 'center'; ctx.fillText(id === 'gate' ? '南门' : titleOf(item), x, y - 10);
    }
    const [x, y] = mapPoint([currentPosition.x, currentPosition.z]);
    ctx.fillStyle = '#f9bd6c'; ctx.strokeStyle = '#fff0c9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const direction = new THREE.Vector3(); camera.getWorldDirection(direction); const angle = Math.atan2(direction.z, direction.x);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 28, angle - .4, angle + .4); ctx.closePath(); ctx.fillStyle = 'rgba(122,247,255,.12)'; ctx.fill();
  }
  function clearRoute() { while (routeRoot.children.length) { const mesh = routeRoot.children[0]; routeRoot.remove(mesh); mesh.geometry.dispose(); if (mesh.material !== routeMaterial) mesh.material.dispose(); } }
  function buildRoute(route) {
    clearRoute(); if (!route || route.points.length < 2) return;
    const coords = [], glowCoords = [], indices = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1], b = route.points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!length) continue;
      const nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length, base = coords.length / 3;
      for (const [p, sign] of [[a, -1], [a, 1], [b, -1], [b, 1]]) { coords.push(p[0] + nx * sign * .5, .32, p[1] + nz * sign * .5); glowCoords.push(p[0] + nx * sign * 1.65, .30, p[1] + nz * sign * 1.65); }
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    for (const [vertices, material] of [[glowCoords, basic(0x29d9ed, { transparent: true, opacity: .19, depthWrite: false, side: THREE.DoubleSide })], [coords, routeMaterial]]) {
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals(); routeRoot.add(new THREE.Mesh(geometry, material));
    }
    const shape = new THREE.Shape(); shape.moveTo(-.95, -.7); shape.lineTo(0, .25); shape.lineTo(.95, -.7); shape.lineTo(.95, -.05); shape.lineTo(0, .95); shape.lineTo(-.95, -.05); shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(-Math.PI / 2);
    const count = Math.floor(route.length / 6), arrows = new THREE.InstancedMesh(geometry, basic(0xd0ffff, { transparent: true, opacity: .95 }), count), dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) { const sample = sampleGuideRoute(route, i * 6 + 3); dummy.position.set(sample.point[0], .35, sample.point[1]); dummy.rotation.y = Math.atan2(-sample.direction[0], -sample.direction[1]); dummy.updateMatrix(); arrows.setMatrixAt(i, dummy.matrix); }
    arrows.name = 'guide-route-chevrons'; routeRoot.add(arrows);
  }
  function updateDistance() {
    if (!currentRoute) { $('guide-distance').textContent = '暂无可用道路路线'; $('guide-duration').textContent = ''; $('guide-turn-instruction').textContent = '请查看安全提示或选择其他地点'; return; }
    const remaining = Math.max(0, currentRoute?.length - travelled || 0) * metersPerUnit, minutes = Math.max(1, Math.ceil(remaining / 72));
    $('guide-distance').textContent = remaining < 2 ? '已到达目的地附近' : `距离约 ${Math.round(remaining / 5) * 5} 米`;
    $('guide-duration').textContent = remaining < 2 ? '' : `步行约 ${minutes} 分钟`;
    let turn = '沿当前道路继续前行';
    if (currentRoute) for (let i = 1; i < currentRoute.points.length - 1; i++) {
      if (currentRoute.lengths[i] <= travelled + 1) continue;
      const a = currentRoute.points[i-1], b = currentRoute.points[i], c = currentRoute.points[i+1], ux = b[0]-a[0], uz = b[1]-a[1], vx = c[0]-b[0], vz = c[1]-b[1];
      const angle = Math.atan2(ux*vz-uz*vx, ux*vx+uz*vz);
      if (Math.abs(angle) < .35) continue;
      turn = `前方约 ${Math.max(5,Math.round((currentRoute.lengths[i]-travelled)*metersPerUnit/5)*5)} 米${angle>0?'右转':'左转'}`; break;
    }
    $('guide-turn-instruction').textContent = remaining < 2 ? '已到达道路接近点，请观察入口' : turn;
  }
  function syncRunning() {
    $('guide-start').querySelector('span').textContent = running ? '暂停导航' : travelled > 0 && travelled < (currentRoute?.length || 0) ? '继续导航' : '开始导航';
    $('guide-start').classList.toggle('is-running', running);
    $('guide-status').textContent = running ? '正在模拟步行' : travelled >= (currentRoute?.length || Infinity) ? '已到达目的地附近' : travelled > 0 ? '导航已暂停' : '路线已就绪';
    canvas.dataset.guideRunning = String(running);
    if (externalActive) {
      $('guide-start').querySelector('span').textContent = externalValid ? 'GPS 跟随中' : '等待有效定位';
      $('guide-start').disabled = true;
      $('guide-status').textContent = externalValid ? '真实 GPS 同步中' : 'GPS 暂未同步';
    } else $('guide-start').disabled = !currentRoute || currentRoute.length < 2;
    $('guide-speed').textContent = externalActive ? (externalValid ? '两点校准 · 真实位置' : '定位不可用 · 保留上次位置') : '模拟步行 · 1.2 m/s';
  }
  function setDestination(id, { visit = false, reset = false } = {}) {
    const item = entries.get(id); if (!item) return;
    if (reset && !externalActive) { currentPosition.set(...[gateStart[0], .5, gateStart[1]]); $('guide-origin-name').textContent = '湘潭理工学院南门'; }
    else if (travelled > 0) $('guide-origin-name').textContent = '当前模拟位置';
    running = false; travelled = 0; selected = item;
    if (visit && mapMode) { mapMode = false; $('guide-map-switch').setAttribute('aria-pressed', 'false'); $('guide-map-switch').textContent = '3D / 2D'; }
    currentRoute = routing.route([currentPosition.x, currentPosition.z], id === 'gate' ? gateStart : [item.position.x, item.position.z]);
    if (currentRoute) {
      const start = currentRoute.points[0], end = currentRoute.points.at(-1);
      if (!externalActive) currentPosition.set(start[0], .5, start[1]); destinationPin.position.set(end[0], 11, end[1]); mark.position.set(end[0], .34, end[1]); buildRoute(currentRoute);
      actor.visible = destinationPin.visible = mark.visible = true;
    } else { clearRoute(); actor.visible = destinationPin.visible = mark.visible = false; toast('暂无可用道路路线，请查看安全提示或选择其他地点。'); }
    $('guide-destination-name').replaceChildren(document.createTextNode(titleOf(item)), Object.assign(document.createElement('small'), { textContent: item.id === 'library' ? 'LIBRARY' : item.id === 'training' ? 'JISHIYU TRAINING CENTER' : item.en || 'CAMPUS DESTINATION' }));
    $('guide-end-name').textContent = titleOf(item); $('guide-route-tag').textContent = `${$('guide-origin-name').textContent === '当前模拟位置' ? '当前位置' : '南门'} → ${titleOf(item)}`;
    updateDistance();
    $('guide-start').disabled = !currentRoute || currentRoute.length < 2;
    host.querySelectorAll('[data-destination]').forEach(button => button.classList.toggle('active', button.dataset.destination === id));
    $('guide-search-input').value = ''; $('guide-results').hidden = true;
    canvas.dataset.guideDestination = id; canvas.dataset.guideRouteLength = String(currentRoute?.length || 0);
    syncRunning(); drawMap(); if (visit) { focus(id); spatial?.inspect(id); }
  }
  function setMode(next) {
    mode = next; host.querySelectorAll('[data-guide-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.guideMode === mode)));
    $('guide-mode-note').textContent = mode === 'follow' ? '跟随视角 · 模拟导览' : '全景探索中';
    canvas.dataset.guideMode = mode;
    if (mode === 'follow') { stopTour(); mapMode = false; $('guide-map-switch').setAttribute('aria-pressed', 'false'); followCamera(true); }
    else if (currentRoute) frameRoute();
  }
  function followCamera(immediate = false, dt = .016) {
    if (!currentRoute) return;
    const sample = sampleGuideRoute(currentRoute, travelled), ahead = sampleGuideRoute(currentRoute, Math.min(currentRoute.length, travelled + 6));
    const desired = new THREE.Vector3((externalActive ? currentPosition.x : sample.point[0]) - sample.direction[0] * 34, 24, (externalActive ? currentPosition.z : sample.point[1]) - sample.direction[1] * 34);
    const target = externalActive ? currentPosition.clone().setY(2.4) : new THREE.Vector3(ahead.point[0], 2.4, ahead.point[1]);
    const mix = immediate ? 1 : 1 - Math.exp(-dt * 3.5);
    camera.position.lerp(desired, mix); controls.target.lerp(target, mix); controls.update();
  }
  function frameRoute() {
    stopTour(); if (!currentRoute) return;
    const box = new THREE.Box3().setFromPoints(currentRoute.points.map(p => new THREE.Vector3(p[0], 0, p[1]))), center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const extent = Math.max(95, size.x * .7, size.z * .7);
    camera.position.set(center.x, extent * .85, center.z + extent * .85); controls.target.copy(center).y = 3; controls.update();
  }
  function setMap(value) {
    if (value === mapMode) return;
    mapMode = value;
    if (mapMode) { running = false; syncRunning(); mapReturn = { position: camera.position.clone(), target: controls.target.clone() }; focus('map'); }
    else if (mapReturn) { stopTour(); camera.position.copy(mapReturn.position); controls.target.copy(mapReturn.target); controls.update(); }
    $('guide-map-switch').setAttribute('aria-pressed', String(mapMode)); $('guide-map-switch').textContent = mapMode ? '返回 3D' : '3D / 2D';
  }
  function togglePanel(panel) {
    const attribute = 'guide' + panel, active = document.body.dataset[attribute] !== 'open';
    document.body.dataset.guideSettings = ''; document.body.dataset.guideScenes = '';
    document.body.dataset[attribute] = active ? 'open' : '';
    $('guide-settings').setAttribute('aria-expanded', String(panel === 'Settings' && active)); $('guide-scenes').setAttribute('aria-expanded', String(panel === 'Scenes' && active));
  }
  function syncCollection() {
    $('guide-collection-count').textContent = `${collected.size} / 3`;
    host.querySelectorAll('[data-egg]').forEach(button => { const found = collected.has(button.dataset.egg); button.closest('article').classList.toggle('is-collected', found); button.title = found ? '已收藏，点击再次探索' : '探索并收藏这个地点'; });
  }
  function chooseEgg(id) {
    const destination = { memory: 'gate', building: 'training', sunset: 'lake' }[id];
    setDestination(destination, { visit: true });
    if (id === 'sunset') setHour(18.3);
    collected.add(id); try { localStorage.setItem('campus-guide-eggs', JSON.stringify([...collected])); } catch {}
    syncCollection(); toast(collected.size === 3 ? '三枚校园彩蛋已集齐，继续探索湘理！' : '已收藏这枚校园彩蛋');
    if (innerWidth <= 760) host.classList.remove('show-eggs');
  }
  function search() {
    const query = $('guide-search-input').value.trim().toLowerCase().replaceAll('及时雨','吉时雨');
    const list = query ? destinationItems.filter(item => `${titleOf(item)} ${item.en} ${item.id}`.toLowerCase().includes(query)).slice(0, 6) : [];
    const results = $('guide-results'); results.replaceChildren(); results.hidden = !query;
    if (!list.length && query) results.textContent = '没有找到，试试“图书馆”“宿舍”或“吉时雨”';
    for (const item of list) { const button = document.createElement('button'); button.type = 'button'; button.textContent = titleOf(item); const small = document.createElement('small'); small.textContent = item.category || '校园地标'; button.append(small); button.addEventListener('click', () => setDestination(item.id, { visit: true })); results.append(button); }
    return list;
  }
  $('guide-search-input').addEventListener('input', search);
  host.querySelector('form').addEventListener('submit', event => { event.preventDefault(); const results = search(); if (results[0]) setDestination(results[0].id, { visit: true }); });
  host.querySelectorAll('[data-destination]').forEach(button => button.addEventListener('click', () => setDestination(button.dataset.destination, { visit: true })));
  host.querySelectorAll('[data-guide-mode]').forEach(button => button.addEventListener('click', () => setMode(button.dataset.guideMode)));
  host.querySelectorAll('[data-egg]').forEach(button => button.addEventListener('click', () => chooseEgg(button.dataset.egg)));
  $('guide-start').addEventListener('click', () => {
    if (!currentRoute || externalActive) return;
    if (travelled >= currentRoute.length) { travelled = 0; currentPosition.set(currentRoute.points[0][0], .5, currentRoute.points[0][1]); }
    running = !running; stopTour(); if (mapMode) setMap(false); if (running && mode === 'panorama') frameRoute(); syncRunning();
  });
  controls.addEventListener('start', () => { if (running) { running = false; syncRunning(); } if (mode === 'follow') { mode = 'panorama'; host.querySelectorAll('[data-guide-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.guideMode === mode))); $('guide-mode-note').textContent = '自由查看 · 导航已暂停'; canvas.dataset.guideMode = mode; } });
  $('guide-restart').addEventListener('click', () => { setDestination(selected.id, { reset: true }); focus('gate'); });
  function returnGate(event) { event?.preventDefault(); running = false; mapMode = false; syncRunning(); setDestination('library', { reset: true }); focus('gate'); $('guide-map-switch').setAttribute('aria-pressed', 'false'); $('guide-map-switch').textContent = '3D / 2D'; }
  host.querySelector('.guide-brand').addEventListener('click', returnGate); $('guide-return-gate').addEventListener('click', returnGate);
  $('guide-settings').addEventListener('click', () => togglePanel('Settings')); $('guide-scenes').addEventListener('click', () => togglePanel('Scenes'));
  $('guide-map-switch').addEventListener('click', () => setMap(!mapMode));
  $('guide-full-map').addEventListener('click', () => { mapExpanded = !mapExpanded; host.classList.toggle('map-expanded', mapExpanded); $('guide-full-map').textContent = mapExpanded ? '收起地图 ↙' : '展开地图 ↗'; });
  $('guide-toggle-eggs').addEventListener('click', () => { const hidden = host.classList.toggle('eggs-hidden'); $('guide-toggle-eggs').setAttribute('aria-pressed', String(!hidden)); $('guide-toggle-eggs').textContent = hidden ? '展开' : '收起'; });
  $('guide-mobile-map').addEventListener('click', () => { host.classList.toggle('show-sidebar'); host.classList.remove('show-eggs'); }); $('guide-mobile-eggs').addEventListener('click', () => { host.classList.toggle('show-eggs'); host.classList.remove('show-sidebar'); });
  $('guide-help').addEventListener('click', () => document.getElementById('intro-modal').hidden = false);
  mapCanvas.addEventListener('click', event => {
    const rect = mapCanvas.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width * 540, y = (event.clientY - rect.top) / rect.height * 400;
    let best = null, nearest = 25;
    for (const item of destinationItems) { const point = mapPoint([item.position.x, item.position.z]), d = Math.hypot(x - point[0], y - point[1]); if (d < nearest) { nearest = d; best = item; } }
    if (best) setDestination(best.id, { visit: true });
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { document.body.dataset.guideSettings = ''; document.body.dataset.guideScenes = ''; $('guide-scenes').setAttribute('aria-expanded', 'false'); $('guide-settings').setAttribute('aria-expanded', 'false'); host.classList.remove('show-sidebar', 'show-eggs', 'map-expanded'); mapExpanded = false; $('guide-full-map').textContent = '展开地图 ↗'; $('guide-results').hidden = true; } });
  document.querySelectorAll('.preset').forEach(button => button.addEventListener('click', () => { running = false; syncRunning(); document.body.dataset.guideScenes = ''; if (entries.has(button.dataset.preset)) setDestination(button.dataset.preset); }));
  document.getElementById('navigate-button').addEventListener('click', () => { const id = document.getElementById('destination-select').value; if (entries.has(id)) setDestination(id); document.body.dataset.guideSettings = ''; });
  syncCollection(); setDestination('library', { reset: true });
  spatial = createSpatialGuide({ host, scene, camera, canvas, entries,
    getPosition: () => ({ x: currentPosition.x, z: currentPosition.z, source: externalActive ? (externalValid ? 'gps' : 'waiting') : 'simulation' }),
    navigate: setDestination, toast,
    pause(message) { if (running) { running = false; syncRunning(); if (message) toast(message); } },
    onZones(zones) { routing.setRestrictedZones(zones); setDestination(selected.id); },
    onGPSMode(active, valid) { externalActive = active; externalValid = valid; running = false; if (!active) metersPerUnit = 1; syncRunning(); canvas.dataset.gpsState = active ? (valid ? 'live' : 'waiting') : 'off'; actor.visible = true; actor.traverse(child => { if (child.material) { child.material.transparent = true; child.material.opacity = active && !valid ? .35 : 1; } }); },
    onGPSPoint(point, meta) {
      currentPosition.set(point.x, .5, point.z); metersPerUnit = meta.metersPerUnit; $('guide-origin-name').textContent = '真实 GPS 位置';
      if (currentRoute?.points.length > 1) {
        let best = null; for (let i = 1; i < currentRoute.points.length; i++) { const q = projectToSegment([point.x, point.z], currentRoute.points[i-1], currentRoute.points[i]); if (!best || q.distance < best.distance) best = { ...q, travelled: currentRoute.lengths[i-1] + q.t * (currentRoute.lengths[i] - currentRoute.lengths[i-1]) }; }
        if (best.distance * metersPerUnit > 25) { currentRoute = routing.route([point.x, point.z], selected.id === 'gate' ? gateStart : [selected.position.x, selected.position.z]); travelled = 0; buildRoute(currentRoute); }
        else travelled = best.travelled;
      }
      updateDistance(); drawMap();
    },
  });
  canvas.dataset.guideMode = mode; canvas.dataset.guideVersion = 'panorama-explore-29';
  function update(dt, now) {
    elapsed += dt;
    if (running && currentRoute) {
      const nextTravel = Math.min(currentRoute.length, travelled + dt * 1.2), sample = sampleGuideRoute(currentRoute, nextTravel);
      if (routing.blocked(sample.point)) { running = false; syncRunning(); toast('前方为模型限制区域，请重新规划路线'); }
      else { travelled = nextTravel; currentPosition.set(sample.point[0], .5, sample.point[1]); }
      if (travelled >= currentRoute.length) { running = false; syncRunning(); toast(`已到达${titleOf(selected)}附近`); }
      if (mode === 'follow') followCamera(false, dt);
      updateDistance();
    }
    if (externalActive && externalValid && mode === 'follow') followCamera(false, dt);
    spatial?.update(now);
    actor.position.copy(currentPosition); actorRing.material.opacity = .75 + Math.sin(elapsed * 3) * .15; actorHalo.scale.setScalar(1 + Math.sin(elapsed * 2) * .12);
    destinationPin.position.y = 10 + Math.sin(elapsed * 2) * .6; destinationPin.lookAt(camera.position.x, destinationPin.position.y, camera.position.z);
    routeMaterial.opacity = .75 + Math.sin(elapsed * 2) * .12;
    const projected = currentPosition.clone().add(new THREE.Vector3(0, 4.5, 0)).project(camera), label = host.querySelector('.guide-position-label');
    const x = (projected.x * .5 + .5) * canvas.clientWidth, y = (-projected.y * .5 + .5) * canvas.clientHeight;
    label.hidden = camera.position.distanceTo(currentPosition) > 160 || projected.z >= 1 || projected.z <= -1 || x < 12 || x > canvas.clientWidth - 12 || y < 85 || y > canvas.clientHeight - 90;
    label.style.left = `${x}px`; label.style.top = `${y}px`;
    if (now - lastMap > 160) { drawMap(); $('guide-clock').textContent = document.getElementById('time-value').textContent; lastMap = now; canvas.dataset.guideTravelled = travelled.toFixed(3); }
  }
  function afterRender(now) { if (now - lastPreview < 600) return; lastPreview = now; previewContext.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, 440, 200); }
  return { update, afterRender, select: id => { if (entries.has(id)) setDestination(id); }, get state() { return { destination: selected?.id, running, mode, travelled, length: currentRoute?.length, points: currentRoute?.points }; } };
}
