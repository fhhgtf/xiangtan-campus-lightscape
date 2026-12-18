import * as THREE from 'three';

// Small map-specific features share the campus helpers and material palette.
// Each group is registered once through landmark(), which also owns root.add().
export function createMapFeatures({ root, mats, box, instanced, sign, landmark, layout }) {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const categoryNames = {
    road: 'boundary-road', gym: 'gymnasium', farm: 'campus-farm', flag: 'flag-platform',
  };
  function tag(object, name, category, featureType) {
    object.name = name;
    object.userData.category = category;
    object.userData.mapFeature = true;
    if (featureType) object.userData.featureType = featureType;
    return object;
  }
  function groupAt(name, category, x, z) {
    const group = tag(new THREE.Group(), name, category);
    group.position.set(x, 0, z);
    return group;
  }
  function part(parent, name, category, x, y, z, w, h, d, material, shadow = true) {
    return tag(box(parent, x, y, z, w, h, d, material, shadow), name, category);
  }
  function meshPart(parent, geometry, material, name, category, featureType, shadow = true) {
    const mesh = tag(new THREE.Mesh(geometry, material), name, category, featureType);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const boundaryRoadGroups = [];
  (layout.externalRoads || []).forEach((road, roadIndex) => {
    const points = road.points || [];
    if (points.length < 2) return;
    const width = road.width || 8;
    const anchor = road.labelPosition || points[Math.floor(points.length / 2)];
    const group = groupAt('boundary-road-' + road.id, categoryNames.road, anchor[0], anchor[1]);
    group.userData.roadId = road.id;
    group.userData.labelPosition = anchor.slice();
    group.userData.centerline = points.map(point => point.slice());
    group.userData.width = width;
    // A very small layer offset keeps intersecting box strips from sharing
    // coplanar faces. Curbs stay below the asphalt at polyline junctions.
    const dashItems = [];
    points.forEach((point, segmentIndex) => {
      if (!segmentIndex) return;
      const previous = points[segmentIndex - 1];
      const dx = point[0] - previous[0], dz = point[1] - previous[1];
      const length = Math.hypot(dx, dz);
      if (length < .001) return;
      const angle = Math.atan2(dx, dz);
      const cx = (previous[0] + point[0]) / 2 - anchor[0];
      const cz = (previous[1] + point[1]) / 2 - anchor[1];
      const level = roadIndex * .004 + segmentIndex * .0015;
      const curb = part(group, road.id + '-curb-' + segmentIndex, categoryNames.road,
        cx, .052 + level, cz, width + .8, .1, length + .16, mats.curb, false);
      curb.rotation.y = angle;
      curb.userData.featureType = 'road-curb';
      const asphalt = part(group, road.id + '-asphalt-' + segmentIndex, categoryNames.road,
        cx, .14 + level, cz, width, .12, length + .08, mats.road, false);
      asphalt.rotation.y = angle;
      asphalt.userData.roadSurface = true;
      asphalt.userData.featureType = 'asphalt';
      // Sparse marks keep the roads legible without creating a dense texture.
      for (let distance = 7; distance < length - 5; distance += 14) {
        const t = distance - length / 2;
        dashItems.push({ x: cx + dx / length * t, y: .212 + level,
          z: cz + dz / length * t, w: .2, h: .014, d: 3.1, ry: angle });
      }
    });
    if (dashItems.length) tag(instanced(group, cube, mats.trim, dashItems, false),
      road.id + '-center-dashes', categoryNames.road, 'lane-markings');
    const label = tag(sign(group, road.name, 0, .29, 0,
      Math.max(10, Math.min(20, road.name.length * 3.5)), 2.4, '#f5f5f0', '#545a5f'),
    road.id + '-label', categoryNames.road, 'road-label');
    label.rotation.x = -Math.PI / 2;
    const xs = points.map(point => point[0]), zs = points.map(point => point[1]);
    const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerZ = (Math.min(...zs) + Math.max(...zs)) / 2;
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const distance = Math.max(36, Math.min(110, span * .55));
    landmark(road.id, road.name, 'BOUNDARY ROAD', '道路',
      '按用户标注地图表示的校园外侧道路。深灰路面沿地图折线连续铺设，浅灰路缘和少量白色虚线用于区分道路边界与行驶方向；位置为校园示意坐标。',
      [anchor[0], 3, anchor[1]],
      { position: [centerX + distance * .6, distance, centerZ + distance * .7], target: [centerX, .15, centerZ] },
      group, null);
    boundaryRoadGroups.push(group);
  });

  let gym = null;
  if (layout.gym) {
    const config = layout.gym, width = config.width || 34, depth = config.depth || 22;
    gym = groupAt('gymnasium', categoryNames.gym, config.x, config.z);
    gym.rotation.y = config.rotationY ?? 0;
    gym.userData.planned = !!config.planned;
    gym.userData.positionStatus = config.positionStatus;
    gym.userData.footprint = { width, depth };
    const bodyWidth = width - 1.0, bodyDepth = depth - .8;
    const springY = 6.1, roofRise = 4.0, halfWidth = width / 2;
    part(gym, 'gym-foundation', categoryNames.gym, 0, .13, 0, width, .26, depth, mats.concrete);
    part(gym, 'gym-main-volume', categoryNames.gym, 0, 3.16, 0,
      bodyWidth, 5.88, bodyDepth, mats.wall);
    part(gym, 'gym-base-band', categoryNames.gym, 0, .55, 0,
      bodyWidth + .12, .55, bodyDepth + .12, mats.concrete);

    // A twelve-facet barrel roof spans the wide facade. The closed, thin
    // cross-section is extruded directly along Z, retaining an unrotated plan.
    const roofShape = new THREE.Shape();
    const roofSegments = 12, thickness = .25;
    for (let i = 0; i <= roofSegments; i++) {
      const angle = i / roofSegments * Math.PI;
      const x = Math.cos(angle) * halfWidth, y = springY + Math.sin(angle) * roofRise;
      if (i === 0) roofShape.moveTo(x, y); else roofShape.lineTo(x, y);
    }
    for (let i = roofSegments; i >= 0; i--) {
      const angle = i / roofSegments * Math.PI;
      roofShape.lineTo(Math.cos(angle) * (halfWidth - thickness),
        springY + Math.sin(angle) * (roofRise - thickness));
    }
    roofShape.closePath();
    const roofGeometry = new THREE.ExtrudeGeometry(roofShape,
      { depth, steps: 1, bevelEnabled: false, curveSegments: 1 });
    roofGeometry.translate(0, 0, -depth / 2);
    meshPart(gym, roofGeometry, mats.roof, 'gym-wide-arched-roof', categoryNames.gym, 'barrel-roof');

    const gable = new THREE.Shape();
    gable.moveTo(-halfWidth + .27, springY - .02);
    for (let i = roofSegments; i >= 0; i--) {
      const angle = i / roofSegments * Math.PI;
      gable.lineTo(Math.cos(angle) * (halfWidth - .27), springY + Math.sin(angle) * (roofRise - .27));
    }
    gable.closePath();
    const gableGeometry = new THREE.ShapeGeometry(gable);
    for (const side of [-1, 1]) {
      const end = meshPart(gym, gableGeometry, mats.wall, 'gym-gable-' + side,
        categoryNames.gym, 'end-wall');
      end.position.z = side * (depth / 2 - .09);
      if (side < 0) end.rotation.y = Math.PI;
    }

    const windows = [], frames = [];
    const frontZ = bodyDepth / 2 + .08;
    for (const side of [-1, 1]) {
      for (const x of [-12.1, -8.1, 8.1, 12.1]) {
        windows.push({ x, y: 3.68, z: side * frontZ, w: 3.0, h: 2.65, d: .14 });
        frames.push({ x, y: 3.68, z: side * (frontZ + .10), w: .12, h: 2.85, d: .14 });
        frames.push({ x, y: 5.08, z: side * (frontZ + .10), w: 3.3, h: .14, d: .14 });
        frames.push({ x, y: 2.28, z: side * (frontZ + .10), w: 3.3, h: .14, d: .14 });
      }
      for (const z of [-7.2, -2.4, 2.4, 7.2]) {
        windows.push({ x: side * (bodyWidth / 2 + .08), y: 3.7, z, w: .14, h: 2.6, d: 3.4 });
        frames.push({ x: side * (bodyWidth / 2 + .18), y: 3.7, z, w: .14, h: 2.8, d: .13 });
      }
    }
    tag(instanced(gym, cube, mats.glass, windows, false), 'gym-window-panes', categoryNames.gym, 'windows');
    tag(instanced(gym, cube, mats.trim, frames, false), 'gym-window-frames', categoryNames.gym, 'window-frames');
    part(gym, 'gym-entrance-recess', categoryNames.gym, 0, 1.95, frontZ + .015,
      8.2, 3.4, .15, mats.dark, false);
    const doors = [], doorFrames = [];
    for (let i = 0; i < 4; i++) doors.push({ x: -2.85 + i * 1.9, y: 1.89,
      z: frontZ + .12, w: 1.72, h: 3.1, d: .1 });
    for (const x of [-3.8, -1.9, 0, 1.9, 3.8]) doorFrames.push({ x, y: 1.95,
      z: frontZ + .23, w: .13, h: 3.4, d: .13 });
    tag(instanced(gym, cube, mats.glass, doors, false), 'gym-entrance-doors', categoryNames.gym, 'doors');
    tag(instanced(gym, cube, mats.trim, doorFrames, false), 'gym-door-frames', categoryNames.gym, 'door-frames');
    part(gym, 'gym-entrance-canopy', categoryNames.gym, 0, 3.83, depth / 2 - .92,
      9.2, .22, 1.8, mats.trim);
    tag(sign(gym, '体育馆', 0, 6.85, depth / 2 + .025, 9.2, 1.6, '#f2f3ed', '#59646b'),
      'gym-name-label', categoryNames.gym, 'building-label');
    const description = config.planned
      ? '按用户地图补充的体育馆：图中保留“待建”注记。主体以横向大跨度弧顶、浅灰墙体及分明的入口门窗作低多边形示意，主标签为体育馆。'
      : '按用户地图补充的体育馆。主体以横向大跨度弧顶、浅灰墙体及分明的入口门窗作低多边形示意。';
    landmark('gym', config.positionStatus==='inferred'?'体育馆 · 待核实':'体育馆', 'GYMNASIUM', '体育设施', description+(config.positionStatus==='inferred'?' 本次截图未清楚标出体育馆，沿用旧资料点位，与道路边缘的关系待核实。':''),
      [config.x, 12, config.z], { position: [config.x + 31, 25, config.z + 33], target: [config.x, 4, config.z] }, gym, {});
  }

  const farms = [];
  const soil = new THREE.MeshLambertMaterial({ color: 0x8b6545, flatShading: true });
  const bedSoil = new THREE.MeshLambertMaterial({ color: 0x765037, flatShading: true });
  const leafGeometry = new THREE.OctahedronGeometry(1, 0);
  (layout.farms || []).forEach(config => {
    if (config.visible === false) return;
    const group = groupAt('farm-' + config.id, categoryNames.farm, config.x, config.z);
    const width = config.width, depth = config.depth;
    group.userData.footprint = { width, depth };
    part(group, config.id + '-soil', categoryNames.farm, 0, .055, 0, width, .11, depth, soil, false);
    const rowCount = Math.max(3, Math.min(6, Math.round(depth / 3.5)));
    const usableDepth = Math.max(2, depth - 1.1), pitch = usableDepth / rowCount;
    const bedDepth = Math.max(.6, pitch - .6), leaves = [];
    const columns = Math.max(2, Math.min(20, Math.floor((width - 1.4) / 1.7)));
    for (let row = 0; row < rowCount; row++) {
      const z = -usableDepth / 2 + pitch * (row + .5);
      part(group, config.id + '-vegetable-bed-' + row, categoryNames.farm,
        0, .16, z, width - .9, .16, bedDepth, bedSoil, false);
      for (let column = 0; column < columns; column++) {
        const x = -width / 2 + .9 + (width - 1.8) * (column + .5) / columns;
        const angle = ((row * 7 + column * 3) % 11) * .4;
        leaves.push({ x: x - .15, y: .40, z, w: .48, h: .19, d: .26, ry: angle });
        leaves.push({ x: x + .15, y: .41, z: z + .08, w: .44, h: .2, d: .29, ry: -angle });
        leaves.push({ x, y: .51, z: z + .03, w: .22, h: .36, d: .22, ry: angle + .7 });
      }
    }
    const crops = tag(instanced(group, leafGeometry, mats.grass, leaves, false),
      config.id + '-instanced-vegetable-leaves', categoryNames.farm, 'vegetable-leaves');
    leaves.forEach((_, index) => crops.setColorAt(index, new THREE.Color(index % 3 ? 0x83ab49 : 0x5d8e35)));
    if (crops.instanceColor) crops.instanceColor.needsUpdate = true;
    tag(sign(group, config.name, 0, 1.08, depth / 2 - .06,
      Math.max(5, Math.min(width - .8, 12)), 1.2, '#f4f0df', '#6f573f'),
    config.id + '-label', categoryNames.farm, 'farm-label');
    landmark(config.id, config.name, 'CAMPUS FARM', '劳动教育',
      '按用户地图位置保留的农场地块，以水平矩形棕色土壤、少量平行菜畦与实例化绿色菜叶表示，保持简洁的劳动种植区识别。',
      [config.x, 3, config.z],
      { position: [config.x + Math.max(20, width), 24, config.z + Math.max(20, depth)], target: [config.x, .2, config.z] }, group, {});
    farms.push(group);
  });

  let flagPlatform = null;
  if (layout.flagPlatform) {
    const config = layout.flagPlatform;
    flagPlatform = groupAt('flag-platform', categoryNames.flag, config.x, config.z);
    part(flagPlatform, 'flag-platform-lower-step', categoryNames.flag, 0, .1, 0, 7.2, .2, 5.6, mats.concrete);
    part(flagPlatform, 'flag-platform-middle-step', categoryNames.flag, 0, .29, -.15, 6.1, .18, 4.5, mats.curb);
    part(flagPlatform, 'flag-platform-upper-step', categoryNames.flag, 0, .48, -.3, 5.0, .2, 3.4, mats.trim);
    const poleHeight = 9.2, poleX = -.95, poleZ = -.3;
    const pole = meshPart(flagPlatform, new THREE.CylinderGeometry(.075, .095, poleHeight, 8),
      mats.trim, 'single-flagpole', categoryNames.flag, 'flagpole');
    pole.position.set(poleX, .58 + poleHeight / 2, poleZ);
    const flagGeometry = new THREE.PlaneGeometry(2.7, 1.65, 3, 1);
    const vertices = flagGeometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const u = (vertices.getX(i) + 1.35) / 2.7;
      vertices.setZ(i, Math.sin(u * Math.PI * 1.5) * .2);
    }
    vertices.needsUpdate = true;
    flagGeometry.computeVertexNormals();
    const red = new THREE.MeshLambertMaterial({ color: 0xc7352d, flatShading: true, side: THREE.DoubleSide });
    const flag = meshPart(flagPlatform, flagGeometry, red, 'single-red-flag', categoryNames.flag, 'red-flag', false);
    flag.position.set(poleX + 1.43, 8.65, poleZ);
    tag(sign(flagPlatform, '国旗台', 0, .36, 2.835, 4.4, .58, '#f5f4e9', '#657078'),
      'flag-platform-label', categoryNames.flag, 'platform-label');
    landmark('flagPlatform', '国旗台', 'FLAG PLATFORM', '校园设施',
      '按用户地图补充的国旗台，以低矮矩形台阶、一根旗杆和一面红旗表示，独立于校门及道路节点。',
      [config.x, 11, config.z],
      { position: [config.x + 16, 15, config.z + 19], target: [config.x, 4, config.z] }, flagPlatform, {});
  }

  return { boundaryRoadGroups, gym, farms, flagPlatform };
}
