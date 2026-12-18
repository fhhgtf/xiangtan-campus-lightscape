// Shared by the browser and local server; coordinates are model units.
export const inPolygon = (p, points) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
};
export function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = dx * dx + dz * dz;
  const t = length ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
export function inZone(p, zone, margin = 0) {
  if (zone.points) return inPolygon(p, zone.points) || (margin > 0 && zone.points.some((a, i) => segmentDistance(p, a, zone.points[(i + 1) % zone.points.length]) <= margin));
  return Math.hypot(p[0] - zone.x, p[1] - zone.z) <= zone.radius + margin;
}
function segmentsCross(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const aa = cross(a, b, c), bb = cross(a, b, d), cc = cross(c, d, a), dd = cross(c, d, b);
  if (aa * bb < 0 && cc * dd < 0) return true;
  return segmentDistance(c, a, b) < 1e-7 || segmentDistance(d, a, b) < 1e-7 || segmentDistance(a, c, d) < 1e-7 || segmentDistance(b, c, d) < 1e-7;
}
export function crossesZone(a, b, zone) {
  if (inZone(a, zone) || inZone(b, zone)) return true;
  if (!zone.points) return segmentDistance([zone.x, zone.z], a, b) <= zone.radius;
  return zone.points.some((p, i) => segmentsCross(a, b, p, zone.points[(i + 1) % zone.points.length]));
}
export function searchKnowledge(cards, { query = '', placeId = '', type = '', time = '' } = {}) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return cards.filter(c => c.status === 'published' && (!placeId || c.placeId === placeId) && (!type || c.type === type) && (!time || (c.time || '').includes(time)) && terms.every(t => `${c.title} ${c.summary} ${c.body} ${c.time} ${c.sourceLabel}`.toLocaleLowerCase().includes(t)));
}
export function nearestPlace(entries, point, current = null) {
  const candidates = entries.map(p => ({ ...p, distance: Math.hypot(p.x - point[0], p.z - point[1]) })).sort((a, b) => a.distance - b.distance);
  const retained = current && candidates.find(p => p.id === current && p.distance < (p.radius || 35) + 8);
  if (retained && (!candidates[0] || retained.distance < candidates[0].distance + 9)) return retained;
  return candidates.find(p => p.distance <= (p.radius || 35)) || null;
}
