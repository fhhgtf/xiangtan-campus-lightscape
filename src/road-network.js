import * as THREE from 'three';

const EPSILON = 1e-8;
const CURB_OUTSET = .4;
const HOLE_CURB_INSET = .45;
const CIRCLE_SEGMENTS = 40;

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
  const t = length2 > EPSILON ? THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / length2, 0, 1) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

function polygonDistance(x, z, points) {
  let nearest = Infinity;
  points.forEach((point, index) => { nearest = Math.min(nearest, segmentDistance(x, z, point, points[(index + 1) % points.length])); });
  return nearest;
}

function insidePolygon(x, z, points) {
  if (polygonDistance(x, z, points) <= EPSILON) return true;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i], [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Queries use the same asphalt outline and island holes as the actual mesh.
// A positive margin expands the road and shrinks its dry island, so foliage
// cannot overhang traffic when this helper is used by placement exclusion.
export function roadAreaContainsPoint(area, x, z, margin = 0) {
  const buffer = Math.max(0, Number(margin) || 0);
  if (!insidePolygon(x, z, area.points) && polygonDistance(x, z, area.points) > buffer) return false;
  return !(area.holes || []).some(hole => {
    const radius = hole.radius - buffer;
    return radius > 0 && Math.hypot(x - hole.x, z - hole.z) < radius - EPSILON;
  });
}

function signedArea(points) {
  return points.reduce((sum, [x, z], i) => {
    const next = points[(i + 1) % points.length];
    return sum + x * next[1] - next[0] * z;
  }, 0) / 2;
}

function offsetPolygon(points, distance) {
  const orientation = signedArea(points) >= 0 ? 1 : -1;
  function outward(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    if (length <= EPSILON) throw new Error('Road outline contains a zero-length edge.');
    return [orientation * dz / length, -orientation * dx / length];
  }
  return points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length], next = points[(index + 1) % points.length];
    const a = outward(previous, point), b = outward(point, next), denominator = 1 + a[0] * b[0] + a[1] * b[1];
    let dx, dz;
    if (Math.abs(denominator) <= EPSILON) { dx = b[0] * distance; dz = b[1] * distance; }
    else { dx = (a[0] + b[0]) * distance / denominator; dz = (a[1] + b[1]) * distance / denominator; }
    // A bounded miter prevents a narrow concave corner producing a long spike.
    const length = Math.hypot(dx, dz), limit = distance * 3;
    if (length > limit) { dx *= limit / length; dz *= limit / length; }
    return [point[0] + dx, point[1] + dz];
  });
}

function circlePolygon(hole) {
  return Array.from({ length: CIRCLE_SEGMENTS }, (_, index) => {
    const angle = -index / CIRCLE_SEGMENTS * Math.PI * 2;
    return [hole.x + Math.cos(angle) * hole.radius, hole.z + Math.sin(angle) * hole.radius];
  });
}

function shapeFrom(points, holePolygons) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
  shape.closePath();
  holePolygons.forEach(points => {
    const hole = new THREE.Path();
    points.forEach(([x, z], i) => i ? hole.lineTo(x, -z) : hole.moveTo(x, -z));
    hole.closePath(); shape.holes.push(hole);
  });
  return shape;
}

function extrudedSurface(points, holePolygons, thickness, bottom, material, name) {
  const geometry = new THREE.ExtrudeGeometry(shapeFrom(points, holePolygons), { depth: thickness, steps: 1, bevelEnabled: false, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name; mesh.position.y = bottom;
  mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}

export function createRoadNetwork({ root, roads, areas = [], mats, box, instanced }) {
  const group = new THREE.Group(); group.name = 'campus-road-network'; root.add(group);
  const asphaltMeshes = [], curbMeshes = [], nativeRecords = [], areaRecords = [], markings = [];
  const coveredRoadIds = new Set(areas.flatMap(area => area.coveredRoadIds || []));
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  roads.forEach((road, index) => {
    const [x1, z1, x2, z2, width, type, explicitId] = road;
    const dx = x2 - x1, dz = z2 - z1, length = Math.hypot(dx, dz), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, angle = Math.atan2(dx, dz);
    if (![x1, z1, x2, z2, width].every(Number.isFinite) || length <= EPSILON || width <= 0) throw new Error(`Invalid campus road ${index}.`);
    const id = explicitId || `segment-${index}`, covered = coveredRoadIds.has(id);
    let asphalt = null, curb = null;
    if (!covered) {
      curb = box(group, cx, .06, cz, width + .9, .12, length + .9, mats.curb, false);
      curb.rotation.y = angle; curb.name = `road-${id}-curb`; curb.userData.roadId = id;
      asphalt = box(group, cx, .14, cz, width, .12, length, mats.road, false);
      asphalt.rotation.y = angle; asphalt.name = `road-${id}-asphalt`; asphalt.userData.roadId = id;
      asphalt.userData.roadSurface = true;
      asphaltMeshes.push(asphalt); curbMeshes.push(curb);
    }
    nativeRecords.push({ id, road: road.slice(), type, covered, asphalt, curb });
    // Covered centerlines remain useful for lane markings even though their
    // old overlapping rectangular asphalt and curb have been removed.
    if (width >= 7.5 && length > 45) {
      for (let t = -length / 2 + 7; t < length / 2 - 4; t += 10) markings.push({ x: cx + Math.sin(angle) * t, y: .212, z: cz + Math.cos(angle) * t, w: .22, h: .012, d: 3, ry: angle });
    }
  });

  areas.forEach((area, index) => {
    const id = area.id || `area-${index}`;
    const points = area.points.map(point => [Number(point[0]), Number(point[1])]);
    if (points.length < 3 || points.some(point => !point.every(Number.isFinite)) || Math.abs(signedArea(points)) <= EPSILON) throw new Error(`Invalid outline for road area ${id}.`);
    const holes = (area.holes || []).map(hole => ({ x: Number(hole.x), z: Number(hole.z), radius: Number(hole.radius) }));
    if (holes.some(hole => ![hole.x, hole.z, hole.radius].every(Number.isFinite) || hole.radius <= HOLE_CURB_INSET)) throw new Error(`Invalid island hole for road area ${id}.`);
    const asphaltHolePolygons = holes.map(circlePolygon);
    if (asphaltHolePolygons.some(polygon => polygon.some(([x, z]) => !insidePolygon(x, z, points)))) throw new Error(`Island hole leaves road area ${id}.`);
    const curbPoints = offsetPolygon(points, CURB_OUTSET);
    const curbHoles = holes.map(hole => ({ ...hole, radius: hole.radius - HOLE_CURB_INSET }));
    const curbHolePolygons = curbHoles.map(circlePolygon);
    const curb = extrudedSurface(curbPoints, curbHolePolygons, .12, 0, mats.curb, `${id}-curb`);
    const asphalt = extrudedSurface(points, asphaltHolePolygons, .08, .12, mats.road, `${id}-asphalt`);
    asphalt.userData.roadSurface = true; asphalt.userData.roadAreaId = id; curb.userData.roadAreaId = id;
    group.add(curb, asphalt); asphaltMeshes.push(asphalt); curbMeshes.push(curb);
    areaRecords.push({ id, points, holes, curbPoints, curbHoles, asphaltHolePolygons, curbHolePolygons, asphalt, curb, coveredRoadIds: (area.coveredRoadIds || []).slice() });
  });

  const centerlines = markings.length ? instanced(group, unitBox, mats.trim, markings, false) : null;
  if (centerlines) centerlines.name = 'campus-road-centerlines';
  function containsPoint(x, z, margin = 0) {
    const buffer = Math.max(0, Number(margin) || 0);
    return roads.some(([x1, z1, x2, z2, width]) => segmentDistance(x, z, [x1, z1], [x2, z2]) <= width / 2 + buffer)
      || areaRecords.some(area => roadAreaContainsPoint(area, x, z, buffer));
  }
  return { group, asphaltMeshes, curbMeshes, nativeRecords, areaRecords, centerlines, containsPoint };
}
