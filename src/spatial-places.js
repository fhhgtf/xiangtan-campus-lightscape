import { CAMPUS } from './layout.js';
import { VECTOR_BUILDINGS } from './vector-buildings.js';
export function defaultSpatialPlaces() {
  const fixed = [['gate','南门',CAMPUS.gate],['library','图书馆',CAMPUS.library],['training','吉时雨培训中心',CAMPUS.training],['lake','理工湖',CAMPUS.lake],['stadium','运动场',CAMPUS.track],['teaching','第二教学楼',CAMPUS.teaching2],['teaching3','第三教学楼',CAMPUS.teaching3]];
  const candidates=[...VECTOR_BUILDINGS.filter(p=>!p.hotWater&&!p.name.includes('名称待核')&&!p.id.startsWith('dorm')).map(p=>({id:p.id,name:p.id==='east-long-building'?'东侧田径场看台':p.name,x:p.x,z:p.z})), ...CAMPUS.dormBuildings.filter(d=>![13,14].includes(d.number)&&!d.name.includes('未确认')).map(d=>({id:d.id,name:d.name,x:d.x,z:d.z})), ...fixed.filter(v=>v[2]).map(([id,name,p])=>({id,name,x:p.x,z:p.z}))];
  return [...new Map(candidates.map(p=>[p.id,p])).values()];
}
