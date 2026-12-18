import * as THREE from 'three';

const EPSILON = 1e-8;
const ASPHALT_Y = .20;
const CURB_Y = .12;
const CURB_OUTSET = .4;

function signedArea(points) {
  return points.reduce((area, point, index) => {
    const next = points[(index + 1) % points.length];
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2;
}

function cleanRing(input, label) {
  if (!Array.isArray(input)) throw new Error(`Invalid map road outline: ${label}.`);
  const points = [];
  input.forEach(point => {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error(`Non-finite map road coordinate: ${label}.`);
    }
    const previous = points[points.length - 1];
    if (!previous || Math.hypot(point[0] - previous[0], point[1] - previous[1]) > EPSILON) {
      points.push([point[0], point[1]]);
    }
  });
  if (points.length > 1 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) <= EPSILON) points.pop();
  if (points.length < 3 || Math.abs(signedArea(points)) <= EPSILON) throw new Error(`Empty map road outline: ${label}.`);
  return points;
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
  const t = length2 > EPSILON ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

function ringDistance(x, z, points) {
  let nearest = Infinity;
  points.forEach((point, index) => { nearest = Math.min(nearest, segmentDistance(x, z, point, points[(index + 1) % points.length])); });
  return nearest;
}

function insideRing(x, z, points) {
  if (ringDistance(x, z, points) <= EPSILON) return true;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i], [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Bounded miters keep acute and concave corners from producing long spikes.
// The complete offset outlines are unioned again, including at intersections.
function offsetRing(points, distance) {
  const orientation = signedArea(points) >= 0 ? 1 : -1;
  function outward(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    return [orientation * dz / length, -orientation * dx / length];
  }
  return points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length], next = points[(index + 1) % points.length];
    const a = outward(previous, point), b = outward(point, next), denominator = 1 + a[0] * b[0] + a[1] * b[1];
    let dx = b[0] * distance, dz = b[1] * distance;
    if (Math.abs(denominator) > EPSILON) {
      dx = (a[0] + b[0]) * distance / denominator;
      dz = (a[1] + b[1]) * distance / denominator;
    }
    const length = Math.hypot(dx, dz), limit = Math.abs(distance) * 3;
    if (length > limit) { dx *= limit / length; dz *= limit / length; }
    return [point[0] + dx, point[1] + dz];
  });
}

function roadOutline(road, index) {
  const [x1, z1, x2, z2, width] = road;
  const dx = x2 - x1, dz = z2 - z1, length = Math.hypot(dx, dz);
  if (![x1, z1, x2, z2, width].every(Number.isFinite) || width <= 0 || length <= EPSILON) {
    throw new Error(`Invalid map road ${index}.`);
  }
  const nx = -dz / length * width / 2, nz = dx / length * width / 2;
  return [[x1 + nx, z1 + nz], [x2 + nx, z2 + nz], [x2 - nx, z2 - nz], [x1 - nx, z1 - nz]];
}

function holeOutline(hole, label) {
  if (Array.isArray(hole)) return cleanRing(hole, label);
  if (Array.isArray(hole?.points)) return cleanRing(hole.points, label);
  if (![hole?.x, hole?.z, hole?.radius].every(Number.isFinite) || hole.radius <= 0) throw new Error(`Invalid map road hole: ${label}.`);
  return Array.from({ length: 48 }, (_, index) => {
    const angle = index / 48 * Math.PI * 2;
    return [hole.x + Math.cos(angle) * hole.radius, hole.z + Math.sin(angle) * hole.radius];
  });
}

function edgesFor(rings) {
  const edges = [];
  rings.forEach(points => points.forEach((a, index) => {
    const b = points[(index + 1) % points.length], dz = b[1] - a[1];
    // Horizontal edges already contribute their Z through the vertices.
    if (Math.abs(dz) <= EPSILON) return;
    const slope = (b[0] - a[0]) / dz;
    edges.push({ a, b, minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]), slope });
  }));
  return edges;
}

function edgeX(edge, z) {
  return edge.a[0] + (z - edge.a[1]) * edge.slope;
}

function scanBreaks(sources) {
  const values = sources.flatMap(source => source.rings.flatMap(ring => ring.map(point => point[1])));
  const edges = sources.flatMap(source => source.edges);
  // Splitting at edge crossings makes every interval boundary linear and its
  // ordering constant inside each slab, even for irregular intersecting areas.
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const b = edges[j], minZ = Math.max(a.minZ, b.minZ), maxZ = Math.min(a.maxZ, b.maxZ);
      if (maxZ - minZ <= EPSILON) continue;
      const slopeDifference = a.slope - b.slope;
      if (Math.abs(slopeDifference) <= EPSILON) continue;
      const intersectionZ = minZ + (edgeX(b, minZ) - edgeX(a, minZ)) / slopeDifference;
      if (Number.isFinite(intersectionZ) && intersectionZ > minZ + EPSILON && intersectionZ < maxZ - EPSILON) values.push(intersectionZ);
    }
  }
  values.sort((a, b) => a - b);
  return values.filter((value, index) => !index || value - values[index - 1] > EPSILON);
}

function intervalsAt(source, z) {
  const crossings = source.edges.filter(edge => z > edge.minZ && z < edge.maxZ)
    .map(edge => ({ edge, x: edgeX(edge, z) }))
    .sort((a, b) => a.x - b.x || a.edge.slope - b.edge.slope);
  if (crossings.length % 2) throw new Error('Map road scanline has an unpaired boundary.');
  const intervals = [];
  for (let i = 0; i < crossings.length; i += 2) {
    const left = crossings[i], right = crossings[i + 1];
    if (right.x - left.x > EPSILON) intervals.push({ left: left.edge, right: right.edge, minX: left.x, maxX: right.x });
  }
  return intervals;
}

function mergedIntervals(sources, z) {
  const intervals = sources.flatMap(source => intervalsAt(source, z)).sort((a, b) => a.minX - b.minX || a.maxX - b.maxX);
  const merged = [];
  intervals.forEach(interval => {
    const previous = merged[merged.length - 1];
    if (!previous || interval.minX > previous.maxX + EPSILON) merged.push({ ...interval });
    else if (interval.maxX > previous.maxX) {
      previous.right = interval.right;
      previous.maxX = interval.maxX;
    }
  });
  return merged;
}

function unionSurface(sources, topY, material, surface) {
  sources = sources.map(source => ({ ...source, edges: edgesFor(source.rings) }));
  const breaks = scanBreaks(sources), positions = [], normals = [];
  let slabCount = 0, trapezoidCount = 0;
  function triangle(a, b, c) {
    const upArea = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    if (upArea <= EPSILON) return;
    for (const [x, z] of [a, b, c]) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('Non-finite map road union vertex.');
      positions.push(x, topY, z);
      normals.push(0, 1, 0);
    }
  }
  for (let i = 0; i + 1 < breaks.length; i++) {
    const z0 = breaks[i], z1 = breaks[i + 1];
    if (z1 - z0 <= EPSILON) continue;
    const intervals = mergedIntervals(sources, (z0 + z1) / 2);
    if (!intervals.length) continue;
    slabCount++;
    intervals.forEach(({ left, right }) => {
      const lowerLeft = [edgeX(left, z0), z0], upperLeft = [edgeX(left, z1), z1];
      const lowerRight = [edgeX(right, z0), z0], upperRight = [edgeX(right, z1), z1];
      triangle(lowerLeft, upperLeft, upperRight);
      triangle(lowerLeft, upperRight, lowerRight);
      trapezoidCount++;
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (positions.length) { geometry.computeBoundingBox(); geometry.computeBoundingSphere(); }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `map-road-union-${surface}`;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData = {
    surface, sourceClass: 'dark-blue', topY, roadSurface: surface === 'asphalt',
    sourceCount: sources.length, slabCount, trapezoidCount, triangleCount: positions.length / 9,
  };
  return mesh;
}

function sourceContains(source, x, z, margin) {
  const [outline, ...holes] = source.rings;
  if (!insideRing(x, z, outline) && ringDistance(x, z, outline) > margin + EPSILON) return false;
  return !holes.some(hole => insideRing(x, z, hole) && ringDistance(x, z, hole) > margin + EPSILON);
}

// All dark-blue map strips and filled road areas share one disjoint top mesh.
// There are no coplanar source rectangles left at joins or intersections.
export function createMapRoadNetwork({ root, roads, areas = [], mats, box, instanced }) {
  const asphaltSources = [], curbSources = [], nativeRecords = [], areaRecords = [];
  roads.forEach((road, index) => {
    const points = roadOutline(road, index), curbPoints = offsetRing(points, CURB_OUTSET);
    const id = road[6] || `segment-${index}`;
    asphaltSources.push({ rings: [points] });
    curbSources.push({ rings: [curbPoints] });
    nativeRecords.push({ id, road: road.slice(), type: road[5], points, curbPoints, covered: false, asphalt: null, curb: null });
  });
  areas.forEach((area, index) => {
    const id = area.id || `area-${index}`, points = cleanRing(area.points, id);
    const holePolygons = (area.holes || []).map((hole, holeIndex) => holeOutline(hole, `${id}-${holeIndex}`));
    const curbPoints = offsetRing(points, CURB_OUTSET);
    const curbHolePolygons = holePolygons.map(hole => offsetRing(hole, -CURB_OUTSET));
    asphaltSources.push({ rings: [points, ...holePolygons] });
    curbSources.push({ rings: [curbPoints, ...curbHolePolygons] });
    areaRecords.push({
      id, points, holes: (area.holes || []).slice(), curbPoints,
      asphaltHolePolygons: holePolygons, curbHolePolygons,
      coveredRoadIds: (area.coveredRoadIds || []).slice(), asphalt: null, curb: null,
    });
  });
  const asphalt = unionSurface(asphaltSources, ASPHALT_Y, mats.road, 'asphalt');
  const curb = unionSurface(curbSources, CURB_Y, mats.curb, 'curb');
  const group = new THREE.Group();
  group.name = 'campus-map-road-network';
  group.add(curb, asphalt);
  root.add(group);
  [...nativeRecords, ...areaRecords].forEach(record => { record.asphalt = asphalt; record.curb = curb; });
  function containsPoint(x, z, margin = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const numericMargin = Number(margin), buffer = Number.isFinite(numericMargin) ? Math.max(0, numericMargin) : 0;
    return asphaltSources.some(source => sourceContains(source, x, z, buffer));
  }
  function containsCurbPoint(x,z,margin=0) {
    if(!Number.isFinite(x)||!Number.isFinite(z))return false;
    const buffer=Number.isFinite(Number(margin))?Math.max(0,Number(margin)):0;
    return curbSources.some(source=>sourceContains(source,x,z,buffer));
  }
  return { group, asphaltMeshes: [asphalt], curbMeshes: [curb], nativeRecords, areaRecords, centerlines: roads, containsPoint, containsCurbPoint };
}
