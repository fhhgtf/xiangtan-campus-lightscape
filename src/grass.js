import * as THREE from 'three';

// A clump has four bent, tapered leaves, each made from just three triangles.
// These dimensions include the largest instance scale and the shader wind;
// placement tests the complete swept footprint, rather than just the root.
const SEED = 0x26c067;
const BASE_Y = .025;
const ROOT_Y = BASE_Y + .001;
const SWEPT_RADIUS = .28;
const ROAD_CLEARANCE = .4;
const BUILDING_CLEARANCE = .3;
const EXCLUSION_CLEARANCE = .28;
const MIN_ROOT_SPACING = .19;
const MAX_CLUMPS = 34000;
const CLUMPS_PER_SQUARE_UNIT = 2.1;
const TILE_SIZE = 64;
const EPSILON = 1e-8;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function ringRecord(points, label) {
  if (!Array.isArray(points) || points.length < 3) throw new Error(`Invalid grass polygon: ${label}.`);
  const ring = points.map(point => {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error(`Non-finite grass coordinate: ${label}.`);
    }
    return [point[0], point[1]];
  });
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, area = 0;
  const edges = ring.map((a, index) => {
    const b = ring[(index + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    minX = Math.min(minX, a[0]); maxX = Math.max(maxX, a[0]);
    minZ = Math.min(minZ, a[1]); maxZ = Math.max(maxZ, a[1]);
    area += a[0] * b[1] - b[0] * a[1];
    return { x: a[0], z: a[1], dx, dz, lengthSquared: dx * dx + dz * dz };
  });
  if (Math.abs(area) < EPSILON) throw new Error(`Empty grass polygon: ${label}.`);
  return { points: ring, edges, minX, maxX, minZ, maxZ };
}

function inBounds(record, x, z, margin = 0) {
  return x >= record.minX - margin && x <= record.maxX + margin
    && z >= record.minZ - margin && z <= record.maxZ + margin;
}

function insideRing(record, x, z) {
  let inside = false;
  const points = record.points;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

function edgeDistanceSquared(record, x, z) {
  let nearest = Infinity;
  for (const edge of record.edges) {
    const t = edge.lengthSquared > EPSILON
      ? Math.max(0, Math.min(1, ((x - edge.x) * edge.dx + (z - edge.z) * edge.dz) / edge.lengthSquared)) : 0;
    const dx = x - edge.x - edge.dx * t, dz = z - edge.z - edge.dz * t;
    nearest = Math.min(nearest, dx * dx + dz * dz);
  }
  return nearest;
}

function safeInside(record, x, z) {
  return inBounds(record, x, z, -SWEPT_RADIUS) && insideRing(record, x, z)
    && edgeDistanceSquared(record, x, z) >= SWEPT_RADIUS * SWEPT_RADIUS;
}

function obstacleRecord(obstacle, clearance, index) {
  const extra = Number.isFinite(obstacle?.padding) ? Math.max(0, obstacle.padding) : 0;
  const margin = clearance + SWEPT_RADIUS + extra;
  if (Array.isArray(obstacle?.points)) return { ...ringRecord(obstacle.points, `exclusion-${index}`), margin };
  if (['minX', 'maxX', 'minZ', 'maxZ'].every(key => Number.isFinite(obstacle?.[key]))) {
    if (obstacle.maxX < obstacle.minX || obstacle.maxZ < obstacle.minZ) throw new Error(`Inverted grass exclusion ${index}.`);
    return { minX: obstacle.minX, maxX: obstacle.maxX, minZ: obstacle.minZ, maxZ: obstacle.maxZ, margin };
  }
  // Circular exclusions are also useful for roadside planters and round courts.
  if ([obstacle?.x, obstacle?.z, obstacle?.radius].every(Number.isFinite) && obstacle.radius > 0) {
    return { minX: obstacle.x - obstacle.radius, maxX: obstacle.x + obstacle.radius,
      minZ: obstacle.z - obstacle.radius, maxZ: obstacle.z + obstacle.radius,
      circle: obstacle, margin };
  }
  throw new Error(`Invalid grass exclusion ${index}.`);
}

function blockedBy(record, x, z) {
  if (!inBounds(record, x, z, record.margin)) return false;
  if (record.circle) return Math.hypot(x - record.circle.x, z - record.circle.z) <= record.circle.radius + record.margin;
  if (!record.points) return true;
  return insideRing(record, x, z) || edgeDistanceSquared(record, x, z) <= record.margin * record.margin;
}

function roadBroadPhase(network) {
  if (!network || typeof network.containsPoint !== 'function') return null;
  const records = [...(network.nativeRecords || []), ...(network.areaRecords || [])];
  if (!records.length) return null;
  const bounds = [];
  for (const record of records) {
    if (Array.isArray(record.points) && record.points.length) {
      const footprint=[...record.points,...(record.curbPoints||[])];
      const xs = footprint.map(point => point[0]), zs = footprint.map(point => point[1]);
      bounds.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
    } else if (Array.isArray(record.road) && record.road.length >= 5) {
      const [x1, z1, x2, z2, width] = record.road;
      bounds.push({ minX: Math.min(x1, x2) - width / 2, maxX: Math.max(x1, x2) + width / 2,
        minZ: Math.min(z1, z2) - width / 2, maxZ: Math.max(z1, z2) + width / 2 });
    } else return null; // Unknown native shape: use the authoritative query everywhere.
  }
  return bounds;
}

function createClumpGeometry() {
  const vertices = [], colors = [], indices = [];
  const leaves = [
    { angle: .18, height: .86, width: .040, bend: .135 },
    { angle: 1.88, height: 1, width: .031, bend: .105 },
    { angle: 3.42, height: .91, width: .036, bend: .145 },
    { angle: 5.12, height: .81, width: .028, bend: .115 },
  ];
  leaves.forEach((leaf, index) => {
    const offset = vertices.length / 3, dx = Math.cos(leaf.angle), dz = Math.sin(leaf.angle);
    const nx = -dz, nz = dx, rootOffset = .012 + index * .002;
    function vertex(lean, height, halfWidth, shade) {
      vertices.push(dx * (rootOffset + lean) + nx * halfWidth, height, dz * (rootOffset + lean) + nz * halfWidth);
      colors.push(shade, shade, shade);
    }
    vertex(0, 0, -leaf.width / 2, .50);
    vertex(0, 0, leaf.width / 2, .50);
    vertex(leaf.bend * .31, leaf.height * .53, -leaf.width * .34, .89);
    vertex(leaf.bend * .31, leaf.height * .53, leaf.width * .34, .89);
    vertex(leaf.bend, leaf.height, 0, 1.17);
    indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2,
      offset + 2, offset + 3, offset + 4);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  geometry.name = 'four-curved-grass-leaves-12-triangles';
  return geometry;
}

function createGrassMaterial(color, uniforms) {
  const material = new THREE.MeshLambertMaterial({ color, vertexColors: true, side: THREE.DoubleSide });
  material.name = 'mown-grass-root-to-tip-lambert';
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrassTime = uniforms.time;
    shader.uniforms.uGrassCamera = uniforms.camera;
    shader.uniforms.uGrassCameraEnabled = uniforms.cameraEnabled;
    shader.vertexShader = `uniform float uGrassTime;\nuniform vec3 uGrassCamera;\nuniform float uGrassCameraEnabled;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec4 grassRoot = vec4(0.0, 0.0, 0.0, 1.0);
      #ifdef USE_INSTANCING
        grassRoot = instanceMatrix * grassRoot;
      #endif
      grassRoot = modelMatrix * grassRoot;
      float grassDistance = distance(grassRoot.xyz, uGrassCamera);
      float grassLod = mix(1.0, 1.0 - smoothstep(30.0, 82.0, grassDistance), uGrassCameraEnabled);
      float grassFlex = position.y * position.y;
      float grassPhase = grassRoot.x * .57 + grassRoot.z * .43;
      float grassWave = sin(uGrassTime * 1.35 + grassPhase) * .026
        + sin(uGrassTime * 2.07 + grassPhase * 1.73) * .010;
      transformed.x += grassWave * grassFlex;
      transformed.z += sin(uGrassTime * 1.13 + grassPhase + 1.7) * .018 * grassFlex;
      // Smoothly retract distant blades into their roots, avoiding alpha noise,
      // screen-door shimmer and an additional pass over all instance matrices.
      transformed *= grassLod;
    `);
  };
  material.customProgramCacheKey = () => 'campus-curved-instanced-grass-v1';
  return material;
}

/**
 * Static, seeded grass placement in campus-root coordinates. Keep the existing
 * shallow lawn surfaces at y=.025; this group adds the actual three-dimensional
 * blades above them. Pass the animation system's accumulated elapsed time to
 * update(), including the same value while paused, for continuous wind.
 */
export function createGrass({ root, areas = [], roadNetwork, colliders = [], exclusions = [], color = 0x7fa36c } = {}) {
  if (!root || typeof root.add !== 'function') throw new TypeError('createGrass requires a campus root group.');
  const group = new THREE.Group(); group.name = 'campus-real-grass';
  group.userData = { landUse: 'grass-blades', baseY: BASE_Y, sweptRadius: SWEPT_RADIUS, seed: SEED };
  const prepared = areas.map((area, index) => ({ ...ringRecord(area.points, area.id || index), id: area.id || `grass-${index}` }))
    .filter(area => area.maxX - area.minX > SWEPT_RADIUS * 2 && area.maxZ - area.minZ > SWEPT_RADIUS * 2);
  let boxArea = 0;
  prepared.forEach(area => {
    area.sampleWidth = area.maxX - area.minX - SWEPT_RADIUS * 2;
    area.sampleDepth = area.maxZ - area.minZ - SWEPT_RADIUS * 2;
    boxArea += area.sampleWidth * area.sampleDepth; area.cumulativeArea = boxArea;
  });
  const obstacles = [
    ...colliders.map((record, index) => obstacleRecord(record, BUILDING_CLEARANCE, `building-${index}`)),
    ...exclusions.map((record, index) => obstacleRecord(record, EXCLUSION_CLEARANCE, index)),
  ];
  const roadBounds = roadBroadPhase(roadNetwork), roadMargin = ROAD_CLEARANCE + SWEPT_RADIUS;
  function candidate(random) {
    const selection = random() * boxArea;
    let areaIndex = 0;
    while (areaIndex < prepared.length - 1 && selection >= prepared[areaIndex].cumulativeArea) areaIndex++;
    const area = prepared[areaIndex];
    return { x: area.minX + SWEPT_RADIUS + random() * area.sampleWidth,
      z: area.minZ + SWEPT_RADIUS + random() * area.sampleDepth, areaIndex };
  }
  function usable(point) {
    const { x, z, areaIndex } = point;
    if (!safeInside(prepared[areaIndex], x, z)) return false;
    // Exactly one eligible polygon owns each point in an overlapping lawn.
    for (let index = 0; index < areaIndex; index++) if (safeInside(prepared[index], x, z)) return false;
    if (obstacles.some(record => blockedBy(record, x, z))) return false;
    if (roadNetwork && typeof roadNetwork.containsPoint === 'function'
      && (!roadBounds || roadBounds.some(bounds => inBounds(bounds, x, z, roadMargin)))) {
      if(roadNetwork.containsPoint(x,z,roadMargin))return false;
      if(roadNetwork.containsCurbPoint?.(x,z,SWEPT_RADIUS+.1))return false;
    }
    return true;
  }
  const probeRandom = seededRandom(SEED ^ 0x7b31), probeCount = boxArea > 0 ? 4096 : 0;
  let acceptedProbes = 0;
  for (let index = 0; index < probeCount; index++) if (usable(candidate(probeRandom))) acceptedProbes++;
  const estimatedUsableArea = probeCount ? boxArea * acceptedProbes / probeCount : 0;
  const targetCount = Math.min(MAX_CLUMPS, Math.round(estimatedUsableArea * CLUMPS_PER_SQUARE_UNIT));
  const positions = [], spatial = new Map(), random = seededRandom(SEED);
  const minSpacingSquared = MIN_ROOT_SPACING * MIN_ROOT_SPACING;
  function separated(x, z, cellX, cellZ) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const neighbours = spatial.get(`${cellX + dx},${cellZ + dz}`);
      if (neighbours) for (const point of neighbours) {
        if ((point.x - x) ** 2 + (point.z - z) ** 2 < minSpacingSquared) return false;
      }
    }
    return true;
  }
  const maxAttempts = Math.max(targetCount * 32, 1024);
  let attempts = 0;
  while (positions.length < targetCount && attempts++ < maxAttempts) {
    const point = candidate(random);
    if (!usable(point)) continue;
    const cellX = Math.floor(point.x / MIN_ROOT_SPACING), cellZ = Math.floor(point.z / MIN_ROOT_SPACING);
    if (!separated(point.x, point.z, cellX, cellZ)) continue;
    const height = .16 + random() * .22;
    const record = { x: point.x, y: ROOT_Y, z: point.z, areaId: prepared[point.areaIndex].id,
      height, rotation: random() * Math.PI * 2,
      horizontalScale: (.65 + (height - .16) / .22 * .45) * (.9 + random() * .2),
      tint: random() };
    positions.push(record);
    const key = `${cellX},${cellZ}`;
    if (!spatial.has(key)) spatial.set(key, []);
    spatial.get(key).push(record);
  }
  const geometry = createClumpGeometry();
  const uniforms = { time: { value: 0 }, camera: { value: new THREE.Vector3() }, cameraEnabled: { value: 0 } };
  const material = createGrassMaterial(color, uniforms), tiles = new Map(), meshes = [];
  positions.forEach(point => {
    const tileX = Math.floor(point.x / TILE_SIZE), tileZ = Math.floor(point.z / TILE_SIZE), key = `${tileX},${tileZ}`;
    if (!tiles.has(key)) tiles.set(key, { x: (tileX + .5) * TILE_SIZE, z: (tileZ + .5) * TILE_SIZE, key, points: [] });
    tiles.get(key).points.push(point);
  });
  const dummy = new THREE.Object3D(), tint = new THREE.Color(), areaCounts = {};
  tiles.forEach(tile => {
    const mesh = new THREE.InstancedMesh(geometry, material, tile.points.length);
    mesh.name = `grass-clumps-tile-${tile.key}`; mesh.position.set(tile.x, 0, tile.z);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    tile.points.forEach((point, index) => {
      dummy.position.set(point.x - tile.x, point.y, point.z - tile.z);
      dummy.rotation.set(0, point.rotation, 0);
      dummy.scale.set(point.horizontalScale, point.height, point.horizontalScale);
      dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
      tint.setRGB(.90 + point.tint * .10, .94 + point.tint * .08, .87 + point.tint * .10);
      mesh.setColorAt(index, tint); areaCounts[point.areaId] = (areaCounts[point.areaId] || 0) + 1;
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) { mesh.instanceColor.setUsage(THREE.StaticDrawUsage); mesh.instanceColor.needsUpdate = true; }
    mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = true;
    mesh.computeBoundingBox(); mesh.boundingBox.expandByScalar(.065);
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    mesh.userData = { landUse: 'grass-blades', bladeCountPerClump: 4, trianglesPerClump: 12, instances: tile.points.length };
    group.add(mesh); meshes.push(mesh);
  });
  root.add(group);
  group.updateWorldMatrix(true,true);
  const lodBounds=meshes.map(mesh=>mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  const stats = {
    seed: SEED, instances: positions.length, targetCount, attempts,
    estimatedUsableArea, density: estimatedUsableArea ? positions.length / estimatedUsableArea : 0,
    meshCount: meshes.length, tileSize: TILE_SIZE, areaCounts,
    bladeCountPerClump: 4, verticesPerClump: geometry.attributes.position.count,
    trianglesPerClump: geometry.index.count / 3, totalTriangles: positions.length * geometry.index.count / 3,
    heightRange: [.16, .38], baseY: BASE_Y, rootY: ROOT_Y,
    sweptRadius: SWEPT_RADIUS, minRootSpacing: MIN_ROOT_SPACING,
    roadClearance: ROAD_CLEARANCE, roadRootClearance: roadMargin,curbRootClearance:SWEPT_RADIUS+.1,
    buildingClearance: BUILDING_CLEARANCE, exclusionClearance: EXCLUSION_CLEARANCE,
    obstacleCount: obstacles.length, lodStart: 30, lodEnd: 82,cpuTileCulling:true,
  };
  group.userData.stats = stats;
  function update(elapsed, camera) {
    if (Number.isFinite(elapsed)) uniforms.time.value = elapsed;
    if (camera && typeof camera.getWorldPosition === 'function') {
      camera.getWorldPosition(uniforms.camera.value); uniforms.cameraEnabled.value = 1;
    } else if (camera?.position?.isVector3) {
      uniforms.camera.value.copy(camera.position); uniforms.cameraEnabled.value = 1;
    }
    if(uniforms.cameraEnabled.value)meshes.forEach((mesh,index)=>{mesh.visible=lodBounds[index].distanceToPoint(uniforms.camera.value)<=82;});
  }
  return { group, meshes, instances: positions.length, positions, update, stats };
}
