import * as THREE from 'three';

function kindOf(item) {
  const category = item.category || item.group?.userData?.category || '';
  if (item.id === 'lake' || category.includes('湖') || category.includes('水')) return 'water';
  if (category.includes('入口') || category === 'gate') return 'gate';
  if (category.includes('运动') || category.includes('体育')) return 'sports';
  if (category === '道路' || category === 'road') return 'road';
  if (category.includes('建筑') || category.includes('宿舍') || category.includes('实训') || category.includes('生活设施') || ['building', 'dormitory'].includes(category)) return 'building';
  return 'other';
}

function addPolyline(root, points, color, y, dashed = false) {
  if (points.length < 2) return;
  const material = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 2.5, gapSize: 1.7, transparent: true, opacity: .76, depthTest: false })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9, depthTest: false });
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, y, z))), material);
  if (dashed) line.computeLineDistances();
  line.renderOrder = 20;
  root.add(line);
}

function getStats(campus) {
  const count = kind => campus.landmarks.filter(item => kindOf(item) === kind).length;
  const buildings = campus.buildingGroups?.length ?? count('building');
  const roadSegments = campus.roadNetwork?.nativeRecords?.length ?? 0;
  const roads = campus.roadNetwork?.nativeRecords?.length
    ? new Set(campus.roadNetwork.nativeRecords.map(record => String(record.id).replace(/-\d+$/, ''))).size
    : 0;
  const greens = campus.groundAreas?.length ?? 0;
  const hasLake = !!campus.lakeLandscape?.water?.mesh;
  const hasBridge = !!campus.lakeLandscape?.features?.bridge;
  const hasPavilion = !!campus.lakeLandscape?.features?.pavilion;
  const gates = campus.gates?.groups?.length ?? count('gate');
  const sports = count('sports');
  return [
    { label: '建筑', kind: 'building', count: buildings, state: '已识别', evidence: '独立建筑组、楼体轮廓和三维体量' },
    { label: '湖泊', kind: 'water', count: Number(hasLake), state: hasLake ? '已识别' : '未发现独立水面', evidence: '闭合湖岸轮廓和水面网格' },
    { label: '桥梁', kind: 'bridge', count: Number(hasBridge), state: hasBridge ? '已识别' : '未发现桥体', evidence: '湖上桥面、栏杆与桥墩几何' },
    { label: '河流', kind: 'water', count: 0, state: '当前模型中没有独立河流对象', evidence: '没有河道水面或连续河道轮廓；湖泊和道路不计作河流' },
    { label: '山体', kind: 'terrain', count: 0, state: '当前模型中没有山体几何', evidence: '地表为平面沙盘底板，没有山坡或高程网格' },
    { label: '校门 / 入口', kind: 'gate', count: gates, state: '已识别', evidence: '校门、门卫房或地图入口对象' },
    { label: '道路网络', kind: 'road', count: roads, state: '已识别', evidence: `${roadSegments} 个道路片段组成 ${roads} 条道路路径` },
    { label: '运动场地', kind: 'sports', count: sports, state: '已识别', evidence: '跑道、球场及体育设施对象' },
    { label: '绿地', kind: 'terrain', count: greens, state: '已识别', evidence: '草地多边形分区' },
    { label: '湖心亭', kind: 'water', count: Number(hasPavilion), state: hasPavilion ? '已识别' : '未发现亭子', evidence: '亭柱、屋架和亭顶几何' },
  ];
}

export function createSceneAnalysis({ scene, campus, camera, canvas, host, visit }) {
  const root = document.createElement('section');
  root.className = 'scene-analysis';
  root.setAttribute('aria-label', '沙盘识别结果');
  root.innerHTML = `
    <header class="scene-analysis-head"><div><span class="scene-analysis-kicker">MODEL RECOGNITION</span><h2>沙盘识别结果</h2></div><button type="button" data-close aria-label="收起识别结果">×</button></header>
    <p class="scene-analysis-source">分析对象：当前 3D 沙盘中的建筑、轮廓、场地和空间关系。</p>
    <div class="scene-analysis-tabs" role="group" aria-label="识别结果筛选">
      <button type="button" data-filter="all" aria-pressed="true">全部</button><button type="button" data-filter="building" aria-pressed="false">建筑</button><button type="button" data-filter="water" aria-pressed="false">水体</button><button type="button" data-filter="bridge" aria-pressed="false">桥梁</button><button type="button" data-filter="road" aria-pressed="false">道路</button><button type="button" data-filter="gate" aria-pressed="false">入口</button><button type="button" data-filter="sports" aria-pressed="false">场地</button><button type="button" data-filter="terrain" aria-pressed="false">地表</button>
    </div>
    <h3 class="scene-analysis-subhead">识别统计</h3><div class="scene-analysis-list"></div>
    <h3 class="scene-analysis-subhead">沙盘对象明细 <small>点击对象可定位</small></h3><div class="scene-analysis-inventory"></div>
    <p class="scene-analysis-footnote">识别依据是项目当前提供的模型几何和对象数据，不是对任意外部沙盘的自动识别。河流、山体显示为 0，是因为这份模型中没有对应几何对象。</p>
  `;
  host.append(root);

  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'scene-analysis-toggle'; toggle.textContent = '识别结果'; toggle.setAttribute('aria-expanded', 'true');
  host.querySelector('.scene-toolbar').append(toggle);
  const world = document.createElement('div'); world.className = 'scene-analysis-world'; host.append(world);
  const overlay = new THREE.Group(); overlay.name = 'scene-analysis-evidence-overlay'; scene.add(overlay);
  const markers = [];
  const addMarker = (text, kind, point, id, priority = 20) => {
    const label = document.createElement('span'); label.className = `scene-analysis-label is-${kind}`; label.textContent = text; label.dataset.kind = kind; world.append(label);
    markers.push({ label, kind, id, point: point.clone(), priority });
  };

  const keyLandmarks = new Set(['lake', 'gate', 'northGate', 'westGate', 'southSideGate', 'library', 'teaching', 'teaching3', 'training', 'canteen', 'stadium', 'gym', 'research']);
  const inventory = campus.landmarks.filter(item => kindOf(item) !== 'other').map(item => ({
    id: item.id, name: (item.shortLabel || item.name).replace(/\s*·\s*待核实$/, ''), kind: kindOf(item),
    source: item.group?.userData?.source === 'SVG' ? '建筑轮廓 / 楼体几何' : item.category || item.group?.userData?.category || '模型对象',
    uncertain: !!(item.group?.userData?.unverified || item.group?.userData?.positionStatus === 'inferred'),
    position: item.position,
  }));
  if (campus.lakeLandscape?.features?.bridge) inventory.push({ id: 'lake', name: '桥梁', kind: 'bridge', source: '湖上桥面、栏杆和桥墩几何', uncertain: false, position: null });
  if (campus.lakeLandscape?.features?.pavilion) inventory.push({ id: 'lake', name: '湖心亭', kind: 'water', source: '亭柱、屋架和亭顶几何', uncertain: false, position: null });
  campus.landmarks.forEach(item => {
    const kind = kindOf(item);
    if (kind === 'other') return;
    addMarker(item.shortLabel || item.name.replace(/\s*·\s*待核实$/, ''), kind, item.position.clone().add(new THREE.Vector3(0, 2, 0)), item.id, keyLandmarks.has(item.id) ? 100 : kind === 'building' ? 50 : 30);
  });
  // Each modeled building gets a visible outline around its actual 3D bounds.
  (campus.buildingGroups || []).forEach(building => {
    const bounds = new THREE.Box3().setFromObject(building.group);
    if (bounds.isEmpty()) return;
    addPolyline(overlay, [[bounds.min.x, bounds.min.z], [bounds.max.x, bounds.min.z], [bounds.max.x, bounds.max.z], [bounds.min.x, bounds.max.z], [bounds.min.x, bounds.min.z]], 0x91e6f0, .64);
  });
  // Road center lines are dashed blue; mapped green parcels receive a thin green edge.
  (campus.roadNetwork?.centerlines || []).forEach(road => addPolyline(overlay, [[road[0], road[1]], [road[2], road[3]]], 0x82b3ff, .53, true));
  (campus.groundAreas || []).forEach(area => {
    const points = area.userData?.points;
    if (points?.length) addPolyline(overlay, [...points, points[0]], 0xa9df85, .48);
  });

  const lakeGroup = campus.lakeLandscape?.group;
  const design = lakeGroup?.userData?.lakeDesign;
  if (lakeGroup && design?.shoreline?.length) {
    const points = design.shoreline.map(([x, z]) => lakeGroup.localToWorld(new THREE.Vector3(x, .9, z)));
    points.push(points[0]);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x7ff1ed, transparent: true, opacity: .98, depthTest: false })); line.renderOrder = 21; overlay.add(line);
  }
  const lakeFeatures = campus.lakeLandscape?.features;
  if (lakeGroup && lakeFeatures?.bridgePoints?.length) {
    const points = lakeFeatures.bridgePoints.map(([x, z]) => lakeGroup.localToWorld(new THREE.Vector3(x, 1.16, z)));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0xffd179, linewidth: 3, depthTest: false })); line.renderOrder = 22; overlay.add(line);
    const mid = points[Math.floor(points.length / 2)].clone().add(new THREE.Vector3(0, 1.3, 0)); addMarker('桥梁', 'bridge', mid, 'lake', 120);
  }
  if (lakeGroup && lakeFeatures?.pavilionPosition) {
    const [x, z] = lakeFeatures.pavilionPosition;
    addMarker('湖心亭', 'water', lakeGroup.localToWorld(new THREE.Vector3(x, 7.2, z)), 'lake', 110);
  }

  const stats = getStats(campus);
  let filter = 'all';
  const statsList = root.querySelector('.scene-analysis-list');
  const objectList = root.querySelector('.scene-analysis-inventory');
  function render() {
    statsList.replaceChildren(); objectList.replaceChildren();
    stats.filter(item => filter === 'all' || item.kind === filter).forEach(item => {
      const row = document.createElement('div'); row.className = `scene-analysis-row is-${item.kind}`;
      row.innerHTML = '<span class="scene-analysis-dot"></span><span class="scene-analysis-row-main"><b></b><small></small></span><strong></strong>';
      row.querySelector('b').textContent = `${item.label} · ${item.state}`;
      row.querySelector('small').textContent = `依据：${item.evidence}`;
      row.querySelector('strong').textContent = String(item.count);
      statsList.append(row);
    });
    inventory.filter(item => filter === 'all' || item.kind === filter).forEach(item => {
      const button = document.createElement('button'); button.type = 'button'; button.className = `scene-analysis-object is-${item.kind}`;
      const name = document.createElement('b'), note = document.createElement('small');
      name.textContent = item.name; note.textContent = `${item.source}${item.uncertain ? ' · 位置或名称待核实' : ''}`;
      button.append(name, note); button.addEventListener('click', () => visit?.(item.id,{showCard:true})); objectList.append(button);
    });
  }
  render();
  root.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    root.querySelectorAll('[data-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
    markers.forEach(marker => { marker.filtered = filter !== 'all' && marker.kind !== filter; marker.label.hidden = marker.filtered; });
    render();
  }));
  const setOpen = open => { root.classList.toggle('is-closed', !open); toggle.setAttribute('aria-expanded', String(open)); toggle.textContent = open ? '收起识别' : '识别结果'; };
  root.querySelector('[data-close]').addEventListener('click', () => setOpen(false)); toggle.addEventListener('click', () => setOpen(root.classList.contains('is-closed')));

  function update() {
    const width = canvas.clientWidth, height = canvas.clientHeight, visible = [];
    for (const marker of markers) {
      marker.label.hidden = !!marker.filtered;
      if (marker.filtered) continue;
      const point = marker.point.clone().project(camera), x = (point.x * .5 + .5) * width, y = (-point.y * .5 + .5) * height;
      if (point.z > -1 && point.z < 1 && x > 10 && x < width - 10 && y > 70 && y < height - 18) visible.push({ ...marker, x, y, z: point.z });
      else marker.label.hidden = true;
    }
    visible.sort((a, b) => b.priority - a.priority || a.z - b.z);
    const occupied = [];
    visible.forEach(marker => {
      const width = marker.label.offsetWidth || 64, box = { left: marker.x - width / 2 - 3, right: marker.x + width / 2 + 3, top: marker.y - 26, bottom: marker.y - 2 };
      if (occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) { marker.label.hidden = true; return; }
      marker.label.hidden = false; marker.label.style.left = `${marker.x}px`; marker.label.style.top = `${marker.y}px`; occupied.push(box);
    });
  }
  setOpen(true);
  return { update, stats };
}

