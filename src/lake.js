import * as THREE from 'three';

// A compressed, hand-shaped interpretation of the supplied lake photographs.
// All coordinates below are local to the existing lake centre; no campus
// building or road positions are changed by this module.
export function createLakeLandscape({ position, mats, box, instanced }) {
  const group = new THREE.Group();
  group.name = 'lake-landscape';
  group.position.set(position.x, 0, position.z);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const stone = new THREE.MeshLambertMaterial({ color: 0xd3d8d4, flatShading: true });
  const railStone = new THREE.MeshLambertMaterial({ color: 0xe7ebe3, flatShading: true });
  const islandGreen = mats.grass2;
  const leaf = new THREE.MeshLambertMaterial({ color: 0x4e803e, flatShading: true });
  const leafLight = new THREE.MeshLambertMaterial({ color: 0x789d4d, flatShading: true });
  const reedMaterial = new THREE.MeshLambertMaterial({ color: 0x78924c, flatShading: true });
  const roofMaterial = new THREE.MeshLambertMaterial({ color: 0xa77c37, flatShading: true, side: THREE.DoubleSide });

  // The asymmetric edge replaces the previous perfect ellipse. The outer
  // bank remains inside local x +/-16, z +/-26, including shrubs and rails.
  const footprint = position.shoreline || [
    [-6, -24], [1, -24.8], [7, -23], [11, -18], [12.8, -11],
    [13.2, -5], [14.1, 2], [12.9, 9], [9.8, 16], [5.4, 22],
    [0, 24.7], [-6.2, 23.2], [-9.0, 18.9], [-13.4, 12],
    [-14, 4], [-12.9, -3], [-13.7, -10], [-11.9, -18],
  ];
  function shapeFrom(points) {
    // rotateX(-PI/2) maps the shape's -y to world +z.
    const shape = new THREE.Shape();
    points.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
    shape.closePath();
    return shape;
  }
  function flat(parent, points, y, material, name) {
    const geometry = new THREE.ShapeGeometry(shapeFrom(points));
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name; mesh.position.y = y; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  function radialOffset(points, distance) {
    return points.map(([x, z]) => {
      const length = Math.hypot(x, z);
      return [x + x / length * distance, z + z / length * distance];
    });
  }
  const outerBank = radialOffset(footprint, .72);
  const bankShape = shapeFrom(outerBank);
  const innerBank = new THREE.Path();
  [...footprint].reverse().forEach(([x, z], i) => i ? innerBank.lineTo(x, -z) : innerBank.moveTo(x, -z));
  innerBank.closePath(); bankShape.holes.push(innerBank);
  const bankGeometry = new THREE.ShapeGeometry(bankShape);
  bankGeometry.rotateX(-Math.PI / 2);
  const bank = new THREE.Mesh(bankGeometry, stone);
  bank.name = 'lake-shore-walk'; bank.position.y = .29; bank.receiveShadow = true; group.add(bank);

  // Subdivide the triangulated polygon, retaining the real shore shape while
  // providing enough interior vertices for gentle low-poly water motion.
  const rawWater = new THREE.ShapeGeometry(shapeFrom(footprint)).toNonIndexed();
  const raw = rawWater.attributes.position, vertices = [];
  function waterTriangle(a, b, c, depth) {
    if (!depth) { vertices.push(...a, ...b, ...c); return; }
    const ab = a.map((v, i) => (v + b[i]) / 2);
    const bc = b.map((v, i) => (v + c[i]) / 2);
    const ca = c.map((v, i) => (v + a[i]) / 2);
    waterTriangle(a, ab, ca, depth - 1); waterTriangle(ab, b, bc, depth - 1);
    waterTriangle(ca, bc, c, depth - 1); waterTriangle(ab, bc, ca, depth - 1);
  }
  for (let i = 0; i < raw.count; i += 3) {
    waterTriangle([raw.getX(i), raw.getY(i), 0], [raw.getX(i + 1), raw.getY(i + 1), 0], [raw.getX(i + 2), raw.getY(i + 2), 0], 2);
  }
  rawWater.dispose();
  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  waterGeometry.rotateX(-Math.PI / 2); waterGeometry.computeVertexNormals();
  const waterMaterial = new THREE.MeshLambertMaterial({ color: 0x537d75, flatShading: true });
  const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
  waterMesh.name = 'lake-water'; waterMesh.position.y = .18; waterMesh.receiveShadow = true;
  group.add(waterMesh);
  const basePositions = Float32Array.from(waterGeometry.attributes.position.array);
  const water = {
    mesh: waterMesh, basePositions, shoreline: footprint,
    update(t) {
      const attribute = waterGeometry.attributes.position;
      for (let i = 0; i < attribute.count; i++) {
        const x = basePositions[i * 3], z = basePositions[i * 3 + 2];
        attribute.setY(i, basePositions[i * 3 + 1] + .026 * Math.sin(x * .56 + t * 1.14) * Math.cos(z * .39 + t * .74));
      }
      attribute.needsUpdate = true; waterGeometry.computeVertexNormals();
    },
  };

  const islandOutlines = position.islands || [
    [[-3.6, -17.5], [-1.4, -16], [.1, -11.2], [1, -5], [.7, -.1], [-1.4, .7], [-3.7, -2.6], [-5.1, -8.3], [-5, -13.8]],
    [[1.3, 1.7], [4.4, 3.3], [6.6, 7.8], [5.6, 12.6], [3.6, 15.3], [.4, 14.2], [-1.4, 9.9], [-1.2, 5.1]],
  ];
  const islandGroups = islandOutlines.map((points, i) => {
    const island = new THREE.Group(); island.name = `lake-island-${i + 1}`; group.add(island);
    // Raised edge hides the water below it, rather than using a floating disc.
    const geometry = new THREE.ExtrudeGeometry(shapeFrom(points), { depth: .37, bevelEnabled: false, steps: 1 });
    geometry.rotateX(-Math.PI / 2);
    const edge = new THREE.Mesh(geometry, mats.curb); edge.position.y = .16;
    edge.castShadow = false; edge.receiveShadow = true; island.add(edge);
    flat(island, points, .535, islandGreen, `lake-island-grass-${i + 1}`);
    return island;
  });

  function path(points, width, top, material, parent = group, name = 'lake-island-path') {
    const segments = [];
    for (let i = 1; i < points.length; i++) {
      const [x0, z0] = points[i - 1], [x1, z1] = points[i];
      const length = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
      segments.push({ x: (x0 + x1) / 2, y: top - .035, z: (z0 + z1) / 2, w: width, h: .07, d: length + .05, ry });
    }
    const mesh = instanced(parent, unitBox, material, segments, false); mesh.name = name; return mesh;
  }
  path([[-3.4, -15.3], [-2.9, -9], [-1.2, -3.6], [-.2, -.05]], .73, .59, stone);
  path([[.95, 2.55], [.9, 4.5], [2.2, 9], [3.4, 13.3]], .85, .59, stone);
  // A short stone span joins the two green islands.
  const islandLink = path([[-.2, -.05], [.95, 2.55]], 1.15, .68, stone, group, 'lake-island-link');

  const bridgePoints = [[-12.6, 6], [-8.5, 6], [-8.5, 9], [.4, 9]];
  const bridgeGroup = new THREE.Group(); bridgeGroup.name = 'lake-stone-zigzag-bridge'; group.add(bridgeGroup);
  path(bridgePoints, 1.6, .72, stone, bridgeGroup, 'lake-bridge-deck');
  instanced(bridgeGroup, unitBox, stone, bridgePoints.slice(1, -1).map(([x, z]) => ({ x, y: .685, z, w: 1.6, h: .07, d: 1.6 })), false).name = 'lake-bridge-corner-landings';
  // Small approach steps meet the bank rather than ending above the water.
  for (let i = 0; i < 3; i++) box(bridgeGroup, -14.04 + i * .58, .31 + i * .07, 6, .6, .26 + i * .14, 1.6, stone, false);
  const railPosts = [], rails = [], supports = [], postKeys = new Set();
  function offsetBridge(side) {
    return bridgePoints.map(([x, z], index) => {
      const before = bridgePoints[Math.max(0, index - 1)], after = bridgePoints[Math.min(bridgePoints.length - 1, index + 1)];
      const normal = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz); return [-dz / length, dx / length]; };
      const previous = normal(before, bridgePoints[index === 0 ? 1 : index]);
      const next = normal(bridgePoints[index === bridgePoints.length - 1 ? index - 1 : index], after);
      const mx = previous[0] + next[0], mz = previous[1] + next[1];
      const denominator = mx * next[0] + mz * next[1];
      return [x + mx * side * .72 / denominator, z + mz * side * .72 / denominator];
    });
  }
  for (const side of [-1, 1]) {
    const edge = offsetBridge(side);
    for (let i = 1; i < edge.length; i++) {
      const [x0, z0] = edge[i - 1], [x1, z1] = edge[i];
      const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz), count = Math.ceil(length / 1.65);
      rails.push({ x: (x0 + x1) / 2, y: 1.43, z: (z0 + z1) / 2, w: .12, h: .12, d: length, ry: Math.atan2(dx, dz) });
      for (let j = 0; j <= count; j++) {
        const x = x0 + dx * j / count, z = z0 + dz * j / count, key = `${x.toFixed(2)},${z.toFixed(2)}`;
        if (!postKeys.has(key)) { postKeys.add(key); railPosts.push({ x, y: 1.1, z, w: .16, h: .82, d: .16 }); }
      }
    }
  }
  for (let i = 1; i < bridgePoints.length; i++) {
    const [x0, z0] = bridgePoints[i - 1], [x1, z1] = bridgePoints[i];
    const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
    for (let j = 0; j <= Math.floor(length / 2.8); j++) supports.push({ x: x0 + dx * j / Math.max(1, Math.floor(length / 2.8)), y: .36, z: z0 + dz * j / Math.max(1, Math.floor(length / 2.8)), w: .52, h: .58, d: .52 });
  }
  instanced(bridgeGroup, unitBox, railStone, railPosts, false).name = 'lake-bridge-balusters';
  instanced(bridgeGroup, unitBox, railStone, rails, false).name = 'lake-bridge-handrails';
  instanced(bridgeGroup, unitBox, stone, supports, false).name = 'lake-bridge-piers';

  const pavilion = new THREE.Group(); pavilion.name = 'lake-pavilion'; pavilion.position.set(2.2, 0, 9); group.add(pavilion);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.77, .35, 6), stone);
  floor.name = 'lake-pavilion-floor'; floor.position.y = .545; floor.receiveShadow = true; pavilion.add(floor);
  const posts = [], beams = [];
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2, next = (i + 1) / 6 * Math.PI * 2;
    const x = Math.cos(angle) * 2.12, z = Math.sin(angle) * 2.12;
    posts.push({ x, y: 2.38, z, w: .23, h: 3.32, d: .23 });
    const x1 = Math.cos(next) * 2.12, z1 = Math.sin(next) * 2.12;
    beams.push({ x: (x + x1) / 2, y: 3.94, z: (z + z1) / 2, w: .22, h: .27, d: Math.hypot(x1 - x, z1 - z), ry: Math.atan2(x1 - x, z1 - z) });
  }
  instanced(pavilion, unitBox, mats.wood, posts, true).name = 'lake-pavilion-columns';
  instanced(pavilion, unitBox, mats.wood, beams, false).name = 'lake-pavilion-roof-frame';
  // The sloped eaves sit above the ring beam at each column radius. Short
  // capitals bridge that gap and enter the roof slightly for a solid joint.
  instanced(pavilion, unitBox, mats.wood, posts.map(({ x, z }) => ({ x, y: 4.285, z, w: .27, h: .44, d: .27 })), false).name = 'lake-pavilion-eave-supports';
  function roofTier(profile, name) {
    const coordinates = [];
    for (let ring = 1; ring < profile.length; ring++) for (let i = 0; i < 6; i++) {
      const angle = i / 6 * Math.PI * 2, next = (i + 1) / 6 * Math.PI * 2;
      const [r0, y0] = profile[ring - 1], [r1, y1] = profile[ring];
      const a = [Math.cos(angle) * r0, y0, Math.sin(angle) * r0];
      const b = [Math.cos(angle) * r1, y1, Math.sin(angle) * r1];
      const c = [Math.cos(next) * r1, y1, Math.sin(next) * r1];
      const d = [Math.cos(next) * r0, y0, Math.sin(next) * r0];
      coordinates.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3)); geometry.computeVertexNormals();
    const roof = new THREE.Mesh(geometry, roofMaterial); roof.name = name; roof.castShadow = true; pavilion.add(roof);
  }
  roofTier([[3.25, 4.17], [2.8, 4.04], [.9, 5.25], [.35, 5.31]], 'lake-pavilion-lower-eaves');
  roofTier([[2.15, 5.34], [1.8, 5.2], [.3, 6.45], [.055, 6.54]], 'lake-pavilion-upper-eaves');
  // A hexagonal drum continues the load path between both roof tiers.
  const roofDrum = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1, 6), mats.wood);
  roofDrum.name = 'lake-pavilion-roof-drum'; roofDrum.position.y = 5.75;
  roofDrum.castShadow = true; pavilion.add(roofDrum);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(.17, .62, 6), mats.gold);
  finial.position.y = 6.8; pavilion.add(finial);

  // Island trees and shoreline shrubs have explicit roots on dry raised land.
  const treeSites = [[-3.7, -11.7, .54, .92], [-2.4, -5.6, .54, .78], [4.2, 12, .54, .72], [-12.6, -20.3, .02, .82], [11.7, 19.7, .02, .83]];
  const trunks = [], crowns = [], hanging = [];
  treeSites.forEach(([x, z, base, scale]) => {
    trunks.push({ x, y: base + scale * 1.05, z, w: .22 * scale, h: scale * 2.1, d: .22 * scale });
    crowns.push({ x, y: base + scale * 2.55, z, w: scale * 1.5, h: scale * 1.2, d: scale * 1.5 });
    for (let i = 0; i < 5; i++) {
      const angle = i / 5 * Math.PI * 2;
      hanging.push({ x: x + Math.cos(angle) * scale * .8, y: base + scale * 1.85, z: z + Math.sin(angle) * scale * .8, w: scale * .58, h: scale * 1.65, d: scale * .58, ry: angle });
    }
  });
  instanced(group, unitBox, mats.wood, trunks, false).name = 'lake-willow-trunks';
  instanced(group, new THREE.IcosahedronGeometry(1, 0), leaf, crowns, false).name = 'lake-willow-crowns';
  instanced(group, new THREE.ConeGeometry(1, 1, 5), leafLight, hanging, false).name = 'lake-willow-hanging-leaves';
  const bankShrubs = outerBank.filter((_, i) => i % 2 === 0).map(([x, z]) => ({ x, y: .55, z, w: .35, h: .72, d: .35 }));
  instanced(group, new THREE.IcosahedronGeometry(1, 0), leaf, bankShrubs, false).name = 'lake-bank-shrubs';
  const reeds = [[-4.15, -13.4], [-3.75, -14], [-4.35, -10.2], [5.3, 9.8], [5, 11.2], [4.65, 12.6]];
  instanced(group, new THREE.ConeGeometry(.16, 1, 4), reedMaterial, reeds.map(([x, z], i) => { const h = .75 + i % 3 * .16; return { x, y: .535 + h / 2, z, w: 1, h, d: 1, ry: i }; }), false).name = 'lake-island-reeds';

  const glints = [[-8.2, -11.5, 1.1], [6.7, -14.4, 1.5], [8.4, -5.6, 1.9], [-8.9, 15.4, 1.2], [5.9, 18.6, 1.5], [-5.9, 3.6, .8]];
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xa4c5b7, transparent: true, opacity: .36, depthWrite: false });
  instanced(group, unitBox, glintMaterial, glints.map(([x, z, width]) => ({ x, y: .224, z, w: width, h: .012, d: .055 })), false).name = 'lake-water-glints';

  const features = {
    pavilion, islands: islandGroups, islandOutlines, bridge: bridgeGroup,
    bridgePoints, shoreWalk: bank, islandLink,
    pavilionPosition: [2.2, 9], bridgeShoreEnd: [-14.04, 6], bridgeIslandEnd: [.4, 9],
  };
  group.userData.lakeDesign = { shoreline: footprint, islands: islandOutlines, bridgePoints, pavilionPosition: [2.2, 9] };
  water.update(0);
  return { group, water, footprint, features };
}
