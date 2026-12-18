export const EARTH = 6371008.8;
const rad = n => n * Math.PI / 180;
export function validPoint(point, system) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && (system === 'wgs84' ? Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 85 : point.every(v => Math.abs(v) <= 1e8));
}
export function distance(a, b, space) {
  if (space.coordinateSystem !== 'wgs84') return Math.hypot(a[0]-b[0], a[1]-b[1]) * space.metersPerUnit;
  const h = Math.sin(rad(b[1]-a[1])/2)**2 + Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*Math.sin(rad(b[0]-a[0])/2)**2;
  return 2 * EARTH * Math.asin(Math.sqrt(Math.min(1,h)));
}
export function geoTransform(anchors) {
  if (!Array.isArray(anchors) || anchors.length !== 2) throw Error('虚拟空间需要两个校准点才能使用 GPS');
  const [a,b] = anchors;
  if (![a,b].every(v => validPoint(v.point,'local') && validPoint([v.longitude,v.latitude],'wgs84'))) throw Error('校准点无效');
  const cos = Math.cos(rad(a.latitude)), factor = EARTH*Math.PI/180;
  const east = (b.longitude-a.longitude)*factor*cos, south = -(b.latitude-a.latitude)*factor;
  const length = east*east+south*south, dx = b.point[0]-a.point[0], dz = b.point[1]-a.point[1];
  if (length < 100 || Math.hypot(dx,dz) < 1e-5) throw Error('两个校准点距离过近，请至少相隔十米');
  const u=(dx*east+dz*south)/length, v=(dz*east-dx*south)/length;
  return {metersPerUnit:1/Math.hypot(u,v), convert(longitude,latitude) {const e=(longitude-a.longitude)*factor*cos,n=-(latitude-a.latitude)*factor;return [a.point[0]+u*e-v*n,a.point[1]+v*e+u*n];}};
}
export function normalizePosition(input, space, now = Date.now()) {
  if (!input || !['local','wgs84'].includes(input.coordinateSystem) || !validPoint(input.point,input.coordinateSystem)) throw Error('位置坐标或坐标类型无效');
  const timestamp = input.timestamp ?? now;
  if (!Number.isFinite(timestamp) || now-timestamp > 30000 || timestamp-now > 5000) throw Error('位置已过期，等待新的定位');
  if (input.source === 'gps' && (!Number.isFinite(input.accuracy) || input.accuracy < 0 || input.accuracy > 50)) throw Error('定位精度不足，暂不更新位置');
  let point = [...input.point], metersPerUnit=space.metersPerUnit;
  if (input.coordinateSystem !== space.coordinateSystem) {
    if (input.coordinateSystem !== 'wgs84' || space.coordinateSystem !== 'local') throw Error('该空间不接受这种坐标，请检查接入配置');
    const transform=geoTransform(space.anchors);point=transform.convert(...point);metersPerUnit=transform.metersPerUnit;
  }
  if (space.coordinateSystem==='local' && space.bounds && (point[0]<space.bounds[0][0] || point[0]>space.bounds[1][0] || point[1]<space.bounds[0][1] || point[1]>space.bounds[1][1])) throw Error('位置在空间范围之外');
  return {coordinateSystem:space.coordinateSystem,point,timestamp,accuracy:input.accuracy ?? null,source:input.source==='gps'?'gps':'simulation',metersPerUnit};
}
export function searchCards(cards, {query='', placeId='', type='', time='', saved=null}={}) {
  const terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return cards.filter(c=>c.status==='published' && (!placeId||c.placeId===placeId) && (!type||c.type===type) && (!time||(c.time||'').includes(time)) && (!saved||saved.has(c.id)) && terms.every(t=>[c.title,c.summary,c.body,c.time,c.sourceLabel,c.searchText].join(' ').toLocaleLowerCase().includes(t)));
}
function insidePolygon(p, points) {let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export function inZone(point, zone, space) {return zone.geometry.type==='polygon'?insidePolygon(point,zone.geometry.points):distance(point,zone.geometry.center,space)<=zone.geometry.radius;}
export function hardRestrictions(zones) {return zones.filter(z=>z.enabled && z.confirmed && z.kind==='restricted');}
export function createEngine(bundle, {onNearby=()=>{},onWarnings=()=>{}}={}) {
  let data=bundle,current=null,dismissed=null,position=null;
  function evaluate() {
    if(!position)return;
    const candidates=data.places.filter(p=>data.cards.some(c=>c.placeId===p.id&&c.status==='published')).map(p=>({...p,distance:distance(position.point,p.point,data.space)})).sort((a,b)=>a.distance-b.distance);
    const retained=candidates.find(p=>p.id===current&&p.distance<=p.radius+10);
    const next=retained||candidates.find(p=>p.distance<=p.radius)||null;
    if(next?.id!==current){current=next?.id||null;dismissed=null;}
    onNearby(dismissed===current?null:next);
    onWarnings(data.zones.filter(z=>z.enabled&&inZone(position.point,z,data.space)));
  }
  return {setPosition(input){position=normalizePosition(input,data.space);evaluate();return position;},replace(next){data=next;evaluate();},dismiss(){dismissed=current;onNearby(null);},invalidate(){position=null;current=null;dismissed=null;onNearby(null);onWarnings([]);},get position(){return position;}};
}
export function coarsePoint(point, space) {
  if(space.coordinateSystem==='local'){const unit=5/space.metersPerUnit;return point.map(n=>Math.round(n/unit)*unit);}
  const stepLat=10/(EARTH*Math.PI/180),stepLng=stepLat/Math.max(.08,Math.cos(rad(point[1])));
  return [Math.max(-180,Math.min(180,Math.round(point[0]/stepLng)*stepLng)),Math.max(-85,Math.min(85,Math.round(point[1]/stepLat)*stepLat))];
}
