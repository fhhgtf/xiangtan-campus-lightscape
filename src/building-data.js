import { VECTOR_FOOTPRINTS } from './vector-footprints-data.js';
import { symmetricBadmintonFootprints } from './badminton-buildings.js';

// One conversion for every vertex, including halls and hot-water annexes.
// The existing library is the reference: 40.19 scene units / 74.31 SVG px.
// This is a drawing scale, not a conversion to surveyed metres.
export const VECTOR_SCALE = .3 * 2347 / 1302;
export const LIBRARY_SCALE_REFERENCE = Object.freeze({svgWidth:74.313522,sceneWidth:74.313522*VECTOR_SCALE,unitsPerPixel:VECTOR_SCALE});
export function vectorToWorld([x,y]) {return [(x*2347/1302-7.4-1097)*.3,(y*2347/1302+.2-643)*.3-22];}

const identities = {
 V03:['dorm-north-upper','21–22栋宿舍组团',6], V05:['teaching5','第五教学楼',5],
 V06:['dorm-27','27栋学生宿舍',6], V07:['dorm-north-lower','19–20栋宿舍组团',6],
 V08:['teaching6','第六教学楼',5], V09:['dorm-ne-pair','23–24栋宿舍组团',6],
 V11:['dorm-26','26栋学生宿舍',6], V13:['dorm-25','25栋学生宿舍',6],
 V14:['northDining','三食堂 · 待核实',2], V17:['teaching7','第七教学楼',5],
 V18:['dorm-18','18栋学生宿舍 · 待核实',6], V19:['dorm-east-upper','15–16栋宿舍组团 · 待核实',6],
 V20:['east-long-building','东侧长条建筑 · 待核实',6],
 V26:['research-annex','西侧建筑附楼 · 待核实',3], V27:['research','西侧实验建筑 · 待核实',4],
 V30:['dormWestBuilding','西侧连体建筑 · 待核实',6], V31:['library','图书馆',6],
 V32:['teaching8','第八教学楼 · 待核实',5], V33:['canteen','二食堂 · 待核实',3],
 V34:['dorm-17','17栋学生宿舍 · 待核实',6], V35:['dorm-east-lower','东侧连体宿舍 · 待核实',6],
 V38:['teaching1','第一教学楼',5], V39:['teaching3','第三教学楼',5],
 V41:['westSports','实训楼西楼',4], V42:['westSportsEast','实训楼东楼',4],
 // 吉时雨共四层，正面下部为双层高架空柱廊，上部两排窗。
 V43:['training','吉时雨培训中心',4], V44:['teaching','第二教学楼',5],
 V50:['dorm-south-56','5–6栋宿舍组团 · 待核实',6], V51:['dorm-south-78','7–8栋宿舍组团 · 待核实',6],
 V52:['dorm-10','10栋学生宿舍 · 待核实',6], V53:['dorm-9','9栋学生宿舍',6],
 V57:['southDining','一食堂 · 待核实',3], V58:['dorm-south-12','1–2栋宿舍组团 · 待核实',6],
 V61:['dorm-south-34','3–4栋宿舍组团 · 待核实',6],
};
// Entrance anchors are in the connecting hall, not at every wing's midpoint.
// Directions are image-plane outward vectors. Unidentified structures receive
// no invented main door. Small detached rectangles are hot-water buildings.
const halls = {
 V03:[[247,108],[1,-.35]], V07:[[273,204],[1,-.35]], V09:[[916,166],[1,-.7]],
 V05:[[315,94],[1,-.35]], V08:[[718,184],[-1,.5]], V17:[[809,241],[1,-.4]],
 V31:[[621,387],[.3,1]], V32:[[837,338],[1,-.2]],
 V19:[[1068,271],[1,-.6]], V35:[[1024,353],[1,-.6]],
 V38:[[389,457],[1,-.1]], V43:[[439,537],[1,-.2]],
 V44:[[640,531],[1,-.22]], V39:[[720,461],[.8,.6]],
 V58:[[374,685],[-1,.2]], V61:[[442,670],[-1,.2]],
 V50:[[510,656],[-1,.2]], V51:[[634,638],[1,-.2]],
};
const area = p => Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2);
function centroid(p) {let a=0,x=0,y=0;for(let i=0;i<p.length;i++){const b=p[(i+1)%p.length],c=p[i][0]*b[1]-b[0]*p[i][1];a+=c;x+=(p[i][0]+b[0])*c;y+=(p[i][1]+b[1])*c;}return Math.abs(a)>1e-6?[x/(3*a),y/(3*a)]:p[0];}
const badmintonFootprints=symmetricBadmintonFootprints(VECTOR_FOOTPRINTS.features);
export const VECTOR_BUILDINGS=VECTOR_FOOTPRINTS.features.map(original=>{
 const f=badmintonFootprints.get(original.key)??original;
 const identity=identities[f.key],water=!identity&&f.area<220;
 const [id,name,floors]=identity||[water?'hotwater-'+f.key:'building-'+f.key,water?'热水房 '+f.key:'建筑 '+f.key+' · 名称待核',water?1:3];
 const center=centroid(f.points),[x,z]=vectorToWorld(center);
 return {...f,id,name,floors,height:water?3: floors*3.6,center,x,z,hotWater:water,entrance:halls[f.key],
  verifiedIdentity:!!identity&&!name.includes('待核'),source:'SVG',rotationY:0,
  footprintArea:(area(f.points)-f.holes.reduce((s,h)=>s+area(h),0))*VECTOR_SCALE**2};
});

// The screenshot locates residences; it does not replace the approved 5–6 model.
// Keep template proportions; the narrow parcel at 31 uses 0.9 plan scale.
// East pairs 11/12, 15/16 and 17/18 reuse the complete campus 5–6 assembly at scale 1.
// Angles use image x/y axes; the campus orientation is never changed.
export const DORM_PLACEMENTS = [
 {id:'dorm-south-12',keys:['V58'],numbers:[2,1],angle:-12},
 {id:'dorm-south-34',keys:['V61'],numbers:[4,3],angle:-12},
 {id:'dorm-south-56',keys:['V50'],numbers:[6,5],angle:-12,templateAnchor:true},
 {id:'dorm-south-78',keys:['V51'],numbers:[7,8],angle:168},
 {id:'dorm-south-910',keys:['V52','V53'],numbers:[10,9],angle:-12},
 {id:'dorm-north-upper',keys:['V03'],numbers:[21,22],angle:160},
 {id:'dorm-north-lower',keys:['V07'],numbers:[19,20],angle:160},
 {id:'dorm-ne-pair',keys:['V09'],numbers:[23,24],angle:141},
 {id:'dorm-east-1718',keys:['V18','V34'],numbers:[17,18],angle:145,averageSourceCentres:true,lockTemplate:true},
 {id:'dorm-east-1516',keys:['V19'],numbers:[16,15],angle:-35,pixel:[1892.5,493.5],lockTemplate:true,hallRotation:180},
 {id:'dorm-east-lower',keys:['V35'],numbers:[11,12],angle:145,lockTemplate:true},
 {id:'dorm-27-single',keys:['V06'],numbers:[27],angle:-40,single:true},
 {id:'dorm-26-single',keys:['V11'],numbers:[26],angle:-40,single:true},
 {id:'dorm-25-single',keys:['V13'],numbers:[25],angle:-40,single:true},
 {id:'dorm-west-28',keys:['V30'],numbers:[28],angle:-4.45234,single:true,pixel:[489.87397,777.12897],unverified:true},
 {id:'dorm-west-29',keys:['V30'],numbers:[29],angle:-4.45234,single:true,pixel:[514.53768,705.55309],unverified:true},
 {id:'dorm-west-30',keys:['V30'],numbers:[30],angle:-4.45234,single:true,pixel:[535.90027,636.93674],unverified:true},
 {id:'dorm-west-31',keys:['V30'],numbers:[31],angle:-12.11763,single:true,planScale:.9,pixel:[555.16914,544.32381],unverified:true},
 {id:'dorm-west-32',keys:['V30'],numbers:[32],angle:-12.11763,single:true,pixel:[532.51727,477.87895],unverified:true},
];
export const DORM_REPLACEMENT_KEYS=[...new Set(DORM_PLACEMENTS.flatMap(p=>p.keys))];
