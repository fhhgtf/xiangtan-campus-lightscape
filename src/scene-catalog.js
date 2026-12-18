import { VECTOR_BUILDINGS, DORM_PLACEMENTS, DORM_REPLACEMENT_KEYS } from './building-data.js';

// Shared by the editor and the server. IDs are the same ones used by the picker.
export const places = new Map();
export const bindings = new Set();
const numbers = '〇一二三四五六七八';
const vectors = VECTOR_BUILDINGS.filter(b => !DORM_REPLACEMENT_KEYS.includes(b.key));
function add(id, name, category, extra = {}) {
  const b = vectors.find(v => v.id === id);
  const place = { id, name, category, key:b?.key, floors:b?.floors, pending:!!b?.name.includes('待核'), ...extra };
  places.set(id, place);
  return place;
}
for (let n = 1; n <= 8; n++) {
  add(n === 2 ? 'teaching' : 'teaching'+n, `第${numbers[n]}教学楼`, '教学楼', {
    aliases:`${numbers[n]}教 ${n}教 ${n}号教学楼 teaching${n}`, rooms:true,
    ...(n === 4 ? {unbound:true, floors:3} : {})
  });
}
add('training','吉时雨培训中心','教学与实训',{aliases:'及时雨 吉时雨实训中心',rooms:true});
add('westSports','实训楼西楼','教学与实训',{rooms:true});
add('westSportsEast','实训楼东楼','教学与实训',{rooms:true});
for (const [i,id] of ['southDining','canteen','northDining','fourthDining'].entries()) {
  add(id,numbers[i+1]+'食堂','食堂',{aliases:`第${numbers[i+1]}食堂 ${i+1}食堂`,...(i===3 ? {unbound:true,floors:3} : {})});
}
for (const [id,name] of Object.entries({library:'图书馆',gate:'湘潭理工学院南门',westGate:'西门',southSideGate:'西南门',lake:'理工湖 · 湖心亭',flagPlatform:'国旗台',stadium:'东侧田径运动场','east-long-building':'东侧田径场看台',westFootball:'西侧足球场',eastCourts:'东侧篮球网球场'})) {
  add(id,name,'校园地标',id==='east-long-building'?{floors:0,pending:false}:{});
}
add('rainCourt','风雨篮球场','体育设施',{aliases:'风雨球场 雨天篮球场',floors:2});
for (const spec of DORM_PLACEMENTS) {
  for (const n of spec.numbers) add('dorm-'+n,`${n}栋学生宿舍`,'宿舍',{floors:6,pending:!!spec.unverified});
  if (!spec.single) add(spec.id,[...spec.numbers].sort((a,b)=>a-b).join('–')+'栋连接大厅','宿舍大厅',{floors:1});
}
add('dorm-25-27-hall','25–27栋贯通大厅','宿舍大厅',{floors:1});
for (const b of vectors) {
  if (places.has(b.id)) continue;
  const unnamed = b.id.startsWith('building-');
  if (unnamed) bindings.add(b.id);
  add(b.id,b.name.split(' · ')[0],unnamed?'未命名楼体':b.hotWater?'生活设施':'教学与实训',{x:b.x,z:b.z});
}
add('tanzhou-avenue','潭州大道','道路');
add('chuanxingshan-road','船形山路','道路');
export const categories = [...new Set([...places.values()].map(p=>p.category))];
export const roleNames = {wall:'墙面',glass:'玻璃',trim:'窗框与线脚',roof:'屋顶',base:'基座与铺地',accent:'装饰',green:'绿化与草坪',water:'水面',road:'道路',track:'跑道',desk:'桌面与讲台',seat:'座椅',board:'黑板',floor:'地板'};
export const ranges = {height:[70,140,100], paneWidth:[65,125,100], paneHeight:[65,125,100], rows:[1,8,5], columns:[2,8,6]};
export const roomColors = {wall:'#e2ebe5',floor:'#cebda2',desk:'#bb8752',seat:'#38696e',board:'#21534a',trim:'#f7f3e8',glass:'#93cce0'};
export const defaults = room => room ? {colors:{},rows:5,columns:6,aisle:true,screen:false} : {colors:{},height:100,paneWidth:100,paneHeight:100};
export function roomId(parent,floor,number) { return `room:${parent}:${floor}:${number}`; }
export function getPlace(id) {
  if (places.has(id)) return places.get(id);
  if (typeof id !== 'string') return;
  const match = /^room:([\w-]+):([1-9]):([\p{Script=Han}a-zA-Z0-9_-]{1,16})$/u.exec(id);
  if (!match) return;
  const [,parent,level,number] = match, building = places.get(parent), floor = +level;
  if (!building?.rooms || floor > building.floors) return;
  const sample = new RegExp(`^${floor}0[1-4]$`).test(number);
  return {id,parent,floor,number,name:`${number} 教室`,category:'教室',room:true,sample};
}
export function roomList(parent, records) {
  const ids = new Set();
  for(let floor=1;floor<=places.get(parent).floors;floor++) {
    for(let i=1;i<=4;i++) ids.add(roomId(parent,floor,`${floor}0${i}`));
  }
  for(const id of Object.keys(records)) if (id.startsWith('room:'+parent+':')) ids.add(id);
  return [...ids].map(getPlace).filter(Boolean).sort((a,b)=>a.floor-b.floor || a.number.localeCompare(b.number,'zh-CN',{numeric:true}));
}
export function targetOf(place, published) {
  const building = place.room ? places.get(place.parent) : place;
  return building.unbound ? published[building.id]?.binding : building.id;
}
export const studioUrl = id => 'scene-studio.html?id='+encodeURIComponent(id);
export const campusUrl = (target,room) => 'index.html?'+new URLSearchParams({landmark:target,...(room?{room}:{})});
