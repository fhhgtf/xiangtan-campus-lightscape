import { applyScreenshotLayout } from './screenshot-layout.js';
// Original model dimensions are retained below. Screenshot anchors override placement.
const rect=(id,x0,z0,x1,z1)=>({id,sourceClass:'light-blue',points:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]});
const ellipse=(x,z,rx,rz)=>Array.from({length:48},(_,i)=>{const a=i/48*Math.PI*2;return [x+Math.cos(a)*rx,z+Math.sin(a)*rz];});
const teachingLane={x:-.5,northZ:12,southZ:64,width:8,walkSouthZ:59.5};
const dormBuildings=[];
function dorm(number,x,z,cluster,inferred=false){dormBuildings.push({id:`dorm-${number}`,number,name:`${number}栋学生宿舍`,x,z,width:13,depth:6,height:17.4,floors:6,cluster,inferred,photoScene:({east:'s04',northeast:'s06',north:'s10'})[cluster]||null});}
for(let col=0;col<5;col++){dorm(col*2+2,-69+col*16,74,'south');dorm(col*2+1,-69+col*16,87,'south');}
[[22,-82],[21,-70],[20,-58],[19,-46]].forEach(([n,z])=>dorm(n,-53,z,'north'));
[[28,-96,-1.5],[29,-85,-10],[30,-74,-18.5],[31,-63,-27],[32,-52,-35.5]].forEach(([n,x,z])=>dorm(n,x,z,'west'));
[[24,86,-36],[23,86,-23],[27,112,-36],[26,112,-23],[25,112,-10]].forEach(([n,x,z])=>dorm(n,x,z,'northeast'));
[[18,100,26],[17,100,38],[12,100,50],[11,100,62],[16,119,26],[15,119,38],[14,119,50],[13,119,62]].forEach(([n,x,z])=>dorm(n,x,z,'east',n===13||n===14));
const teachingBlocks=[
 {id:'teaching1',number:1,name:'第一教学楼',x:-78,z:16,width:26,depth:15,height:17,shape:'L'},
 // The existing west-side building's number is hidden by the source markup.
 {id:'teaching4',number:4,name:'第四教学楼 · 位置待核',x:-126,z:31,width:28,depth:17,height:13,shape:'U',unverified:true},
 {id:'teaching5',number:5,name:'第五教学楼',x:-12,z:-76,width:32,depth:15,height:17,shape:'L'},
 {id:'teaching6',number:6,name:'第六教学楼',x:39,z:-33.5,width:20,depth:12,height:14,shape:'L'},
 {id:'teaching7',number:7,name:'第七教学楼',x:46,z:-15,width:20,depth:12,height:14,shape:'L'},
 {id:'teaching8',number:8,name:'第八教学楼',x:53,z:0,width:20,depth:12,height:14,shape:'L'},
];
const grassAreas=[
 rect('gym-lawn',-147,-86,-87,-65),rect('third-dining-lawn',-147,-55,-109,-36),
 rect('north-courts-lawn',-107,-56,-79,-36),rect('research-lawn',-147,-29,-107,-3),
 rect('north-dorm-lawn',-69,-86,-40,-41),
 {id:'west-dorm-lawn',sourceClass:'light-blue',points:[[-105,4],[-104,-7],[-61,-42],[-42,-41],[-48,-28],[-86,4]]},
 rect('north-academic-lawn',-29,-85,25,-47),rect('northeast-open-land',79,-86,155,-45),
 rect('eastern-dorm-lawn',78,-41,139,69),rect('east-sports-lawn',91,72,155,99),
 rect('southern-dorm-lawn',-78,69,38,99),rect('west-sports-lawn',-147,39,-94,99),
 {id:'core-campus-lawn',sourceClass:'light-blue',points:[[-147,-1],[-108,-1],[-94,5],[-67,-1],[-67,-27],[27,-27],[35,57],[-79,59],[-79,29],[-107,11],[-147,11]]},
 {id:'south-entry-turf',sourceClass:'panorama-grass',evidence:'s01',points:ellipse(45,79,14.5,4.25)},
];
const roadAreas=[{id:'library-teaching-forecourt',sourceClass:'dark-blue',
 points:[[-27,-6.5],[18,-6.5],[24,-3],[27,2],[28,8],[41,9],[47,12],[47,17],[73,17],[73,23],[47,23],[47,20],[41,20],[41,18],[6,18],[3.5,21],[3.5,12],[-4.5,12],[-4.5,21],[-7,18],[-29,18],[-30,14],[-30,5],[-29,0],[-27,-3]],
 holes:[],coveredRoadIds:['teaching-north-link','teaching-east-link','east-academic-link']},
 {id:'south-entry-distributor',sourceClass:'panorama-road',evidence:'s01',points:ellipse(45,79,24,9.5),holes:[{points:ellipse(45,79,15,4.8)}],coveredRoadIds:[]},
];
const roads=[
 [-151,-90,160,-90,6,'main','north-campus-road'],[-151,-90,-151,-12,5,'main','west-campus-road-north'],
 [-151,-12,-159,-12,5,'branch','west-gate-bypass-north'],[-159,-12,-159,39,5,'main','west-gate-bypass'],
 [-159,39,-151,39,5,'branch','west-gate-bypass-south'],[-151,39,-151,104,5,'main','west-campus-road-south'],
 [160,-90,160,104,5,'main','east-campus-road'],[-151,104,160,104,5,'main','south-campus-road'],
 [0,-115,0,-90,8,'entry','north-gate-approach'],[-174,16,-104,16,6,'entry','west-gate-approach'],
 [-104,16,-104,34,6,'branch','west-entrance-turn'],[-104,34,-85,34,6,'branch','west-teaching-link'],
 [-85,34,-85,118,6,'main','south-side-gate-road'],[45,104,45,118,8,'entry','south-gate-approach'],
 [-85,64,44,64,7,'main','south-teaching-road'],[-151,-60,-75,-60,5,'branch','gym-dining-road'],
 [-75,-90,-75,-33,5,'branch','northwest-dorm-road'],[-151,-33,-112,-33,5,'branch','research-access'],
 [-35,-90,-35,-43,5,'branch','north-teaching-road'],[-35,-43,70,-43,5,'branch','north-library-road'],
 [70,-90,70,20,6,'main','east-academic-road'],[70,20,44,20,6,'branch','east-academic-link'],
 [44,20,44,64,6,'main','east-life-road'],[teachingLane.x,12,teachingLane.x,64,8,'branch','teaching-lane'],
 [45,64,45,69.8,8,'entry','south-distributor-north'],
 [30,86,30,104,8,'entry','south-gate-west-lane'],[60,86,60,104,8,'entry','south-gate-east-lane'],
 [teachingLane.x,12,44,12,6,'branch','teaching-north-link'],[44,12,44,20,6,'branch','teaching-east-link'],
];
const externalRoads=[
 {id:'fujia-road',name:'富家路',points:[[-174,-115],[174,-115]],width:16,labelPosition:[0,-115]},
 {id:'chuanxingshan-road',name:'船形山路',points:[[-174,118],[174,118]],width:18,labelPosition:[0,118]},
 {id:'tanzhou-avenue',name:'潭州大道',points:[[-174,-115],[-174,118]],width:18,labelPosition:[-174,0]},
 {id:'yanjiang-north-road',name:'沿江北路',points:[[174,-115],[174,118]],width:16,labelPosition:[174,0]},
];
export const CAMPUS=Object.freeze(applyScreenshotLayout({
 bounds:{width:376,depth:270},campusBounds:{minX:-151,maxX:160,minZ:-94,maxZ:107},
 sourceMap:'assets/campus-layout-20261208.png',orientation:'screenshot-up',
 landUseLegend:{'light-blue':{kind:'grass',color:0x7fa36c},'dark-blue':{kind:'road',color:0x555a60}},
 options:{actors:false,decorativeHills:false,fountain:false,arrivalIsland:false,panoramaEntry:true},
 gate:{x:45,z:99,rotationY:0},northGate:{x:0,z:-96,rotationY:Math.PI},westGate:{x:-151,z:16,rotationY:-Math.PI/2},southSideGate:{x:-85,z:99,rotationY:0},
 entryIsland:{x:45,z:79,rx:15,rz:4.8,evidence:'s01'},
 teaching1:teachingBlocks[0],teaching2:{x:-25,z:39.2,footprintWidth:32},teaching3:{x:20,z:39.2,rotationY:Math.PI/2,footprintWidth:32},
 teaching5:teachingBlocks[2],teachingBlocks,teachingLane,
 library:{x:0,z:-22},lake:{x:-48,z:1.5,scaleX:1.08,scaleZ:1.06},training:{x:-65,z:43,width:26,depth:14,height:14},
 research:{x:-125,z:-16,width:28,depth:16,height:12},
 dining:{x:73,z:51,width:28,depth:14,height:11,floors:3},northDining:{x:-126,z:-45,width:28,depth:15,height:7.2,floors:2},southDining:{x:-110,z:88,width:28,depth:16,height:10},
 gym:{x:-112,z:-76,width:36,depth:19,planned:true},flagPlatform:{x:25,z:56},
 farms:[{id:'farm-northwest',name:'开心农场 · 北区',x:-4,z:-60,width:16,depth:8},{id:'farm-northeast',name:'开心农场 · 图书馆北侧',x:22,z:-52,width:16,depth:7},{id:'farm-southwest',name:'开心农场 · 西南区',x:-140,z:91,width:14,depth:10}],
 track:{x:141,z:50},westFootball:{x:-137,z:61},westSports:{x:-110,z:57},northCourts:{x:-92,z:-47},eastCourts:{x:116,z:88},
 dormPhase1:{x:110,z:44},dormPhase3:{x:99,z:-23},dormSouth:{x:-37,z:80.5},dormNorth:{x:-53,z:-64},dormWest:{x:-74,z:-18.5},
 dormBuildings,grassAreas,roads,roadAreas,externalRoads,
}));
export const CAMPUS_LANDMARK_NAMES=Object.freeze(Object.fromEntries([
 ['gate','湘潭理工学院南门'],['northGate','北门'],['westGate','西门 · 步行入口'],['southSideGate','西南门'],
 ['teaching','第二教学楼'],['teaching3','第三教学楼'],...teachingBlocks.map(b=>[b.id,b.name]),
 ['library','图书馆'],['lake','理工湖'],['training','吉时雨实训中心'],['research','华研实验室'],
 ['canteen','二食堂'],['northDining','三食堂'],['southDining','一食堂'],['gym','体育馆'],['flagPlatform','国旗台'],
 ...dormBuildings.map(b=>[b.id,b.name]),...externalRoads.map(r=>[r.id,r.name]),
]));
