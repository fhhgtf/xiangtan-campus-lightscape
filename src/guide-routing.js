// Routes follow the same segmented centre lines as the visible campus roads.
// Split crossings before searching, including crossings inside long segments.
import { inZone, crossesZone } from './spatial-core.js';
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];
const interpolate = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// The photo-refined gate has two actual openings and an oval lawn. Its old
// map centre line crosses those solids. Navigation alone uses the paved lane;
// campus geometry and all source road coordinates stay untouched.
export function createEntranceGuideRoads(roads, gate) {
  const entry = roads.find(road => road[6] === 'south-entry-1');
  if (!entry) return { roads, start: [gate.x, gate.z] };
  const c = Math.cos(gate.rotationY || 0), s = Math.sin(gate.rotationY || 0);
  const world = ([x, z]) => [gate.x + c * x + s * z, gate.z - s * x + c * z];
  const points = [[entry[0], entry[1]], ...[[15, -34], [16, -27], [16, -17], [15, 4], [15, 12]].map(world)];
  const lanes = points.slice(1).map((p, i) => [...points[i], ...p, 3, 'entry', 'guide-gate-lane-' + i]);
  return { roads: [...roads.filter(road => !['south-entry-1', 'south-entry-2'].includes(road[6])), ...lanes], start: world([15, 6]) };
}
export function projectToSegment(point, a, b) {
  const v = subtract(b, a), w = subtract(point, a), squared = v[0] ** 2 + v[1] ** 2;
  const t = squared ? Math.max(0, Math.min(1, (v[0] * w[0] + v[1] * w[1]) / squared)) : 0;
  const projected = interpolate(a, b, t);
  return { point: projected, t, distance: distance(point, projected) };
}

export function createGuideRouting(roads) {
  let zones = [];
  const blocked = point => zones.some(zone => inZone(point, zone));
  const segments = roads.map(([x, z, xx, zz]) => ({ a: [x, z], b: [xx, zz], cuts: [0, 1] }));
  for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
    const a = segments[i], b = segments[j], r = subtract(a.b, a.a), s = subtract(b.b, b.a);
    const denominator = cross(r, s), offset = subtract(b.a, a.a);
    if (Math.abs(denominator) > 1e-8) {
      const t = cross(offset, s) / denominator, u = cross(offset, r) / denominator;
      if (t >= -1e-7 && t <= 1.0000001 && u >= -1e-7 && u <= 1.0000001) {
        a.cuts.push(Math.max(0, Math.min(1, t))); b.cuts.push(Math.max(0, Math.min(1, u)));
      }
    } else if (Math.abs(cross(offset, r)) < 1e-6) {
      for (const p of [a.a, a.b]) { const q = projectToSegment(p, b.a, b.b); if (q.distance < .01) b.cuts.push(q.t); }
      for (const p of [b.a, b.b]) { const q = projectToSegment(p, a.a, a.b); if (q.distance < .01) a.cuts.push(q.t); }
    }
  }
  function nearest(point) {
    return segments.reduce((best, segment, index) => {
      const hit = projectToSegment(point, segment.a, segment.b);
      if (blocked(hit.point)) return best;
      return !best || hit.distance < best.distance ? { ...hit, index } : best;
    }, null);
  }
  function route(start, end) {
    if (blocked(start) || zones.some(zone => zone.origin !== 'model' && inZone(end, zone))) return null;
    const from = nearest(start), to = nearest(end);
    if (!from || !to) return null;
    const nodes = [], indices = new Map(), edges = [];
    function node(point) {
      const key = point.map(v => v.toFixed(4)).join(',');
      if (!indices.has(key)) { indices.set(key, nodes.length); nodes.push(point); edges.push([]); }
      return indices.get(key);
    }
    segments.forEach((segment, index) => {
      const cuts = [...segment.cuts];
      if (index === from.index) cuts.push(from.t);
      if (index === to.index) cuts.push(to.t);
      const points = [...new Set(cuts)].sort((a, b) => a - b).map(t => interpolate(segment.a, segment.b, t));
      for (let k = 1; k < points.length; k++) {
        const a = node(points[k - 1]), b = node(points[k]), weight = distance(points[k - 1], points[k]);
        if (weight > 1e-6 && !zones.some(zone => crossesZone(points[k - 1], points[k], zone))) { edges[a].push([b, weight]); edges[b].push([a, weight]); }
      }
    });
    const source = node(from.point), target = node(to.point);
    const costs = Array(nodes.length).fill(Infinity), parents = Array(nodes.length).fill(-1), pending = new Set(nodes.map((_, i) => i));
    costs[source] = 0;
    while (pending.size) {
      let current = -1;
      for (const id of pending) if (current < 0 || costs[id] < costs[current]) current = id;
      if (current < 0 || !Number.isFinite(costs[current])) break;
      pending.delete(current); if (current === target) break;
      for (const [next, weight] of edges[current]) if (costs[current] + weight < costs[next]) {
        costs[next] = costs[current] + weight; parents[next] = current;
      }
    }
    if (!Number.isFinite(costs[target])) return null;
    const points = []; for (let id = target; id !== -1; id = parents[id]) points.unshift(nodes[id]);
    const lengths = [0]; for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
    return { points, lengths, length: lengths.at(-1), startOffset: from.distance, endOffset: to.distance };
  }
  return { route, nearest, blocked, setRestrictedZones(next) { zones = next.filter(z => z.enabled && z.kind === 'restricted'); } };
}

export function sampleGuideRoute(route, offset) {
  if (!route?.points.length) return null;
  let index = 1;
  while (index < route.lengths.length - 1 && route.lengths[index] < offset) index++;
  if (route.points.length === 1) return { point: route.points[0], direction: [0, -1] };
  const a = route.points[index - 1], b = route.points[index];
  const span = route.lengths[index] - route.lengths[index - 1];
  const t = span ? Math.max(0, Math.min(1, (offset - route.lengths[index - 1]) / span)) : 0;
  return { point: interpolate(a, b, t), direction: [(b[0] - a[0]) / span, (b[1] - a[1]) / span] };
}
