import { BUILDINGS as previousBuildings, FIELDS as previousFields } from './calibration-data.js';
import { VECTOR_BUILDINGS, vectorToWorld, VECTOR_SCALE } from './vector-buildings.js';

// Digitised from the user's 2347 x 1386 map screenshot. Pixel axes are retained.
// The screenshot has no visible compass. No geographic registration is claimed.
export const SCREENSHOT = Object.freeze({
  image:'assets/campus-layout-20261208.png', width:2347, height:1386,
  origin:[1097,643], unitsPerPixel:.3,
});
export const BUILDING_VECTOR = Object.freeze({
  image:'assets/campus-buildings-reference.svg', width:1302, height:768,
  pixelsPerSceneUnit: 1/(SCREENSHOT.unitsPerPixel*(SCREENSHOT.width/1302)),
});
function vectorPixel([x,y]) {
  const scale=SCREENSHOT.width/BUILDING_VECTOR.width;
  return [x*scale-7.4,y*scale+.2];
}
function vectorAnchor(center,angle=0,status='visible') {
  const pixel=vectorPixel(center), result=anchor(pixel,angle,status);
  return {...result,vectorPixel:center};
}
export function mapPoint([px,py]) {
  return [(px-SCREENSHOT.origin[0])*SCREENSHOT.unitsPerPixel,
    (py-SCREENSHOT.origin[1])*SCREENSHOT.unitsPerPixel-22];
}
function anchor(center,angle=0,status='visible') {
  const [x,z]=mapPoint(center);
  return {x,z,rotationY:-angle*Math.PI/180,sourcePixel:center,positionStatus:status};
}

// A label identifies a building, while its light-grey solid shape supplies its centre.
// Numbers hidden in the screenshot retain their older record and are marked inferred.
export const MAP_BUILDINGS = {
  library:vectorAnchor([612,356],-17.9),
  teaching1:vectorAnchor([384,459],-96.5),
  teaching2:vectorAnchor([607,532],-12.5),
  teaching3:vectorAnchor([698,461],36.7),
  teaching5:vectorAnchor([313,91],-20),
  teaching6:vectorAnchor([730,181],-28.4),
  teaching7:vectorAnchor([781,240],-23),
  teaching8:vectorAnchor([811,338],-11,'inferred-identity'),
  training:vectorAnchor([425,563],78.1),
  'dorm-22':anchor([404,183],-20), 'dorm-21':anchor([433,240],-20,'inferred-identity'),
  'dorm-20':anchor([460,335],-20,'inferred-identity'), 'dorm-19':anchor([492,412],-20),
  'dorm-24':anchor([1609,285],-39), 'dorm-23':anchor([1651,343],-35),
  'dorm-27':anchor([1794,154],-40), 'dorm-26':anchor([1837,210],-40),
  'dorm-25':anchor([1870,266],-40),
  'dorm-18':anchor([1718,500],-35,'inferred-identity'),
  'dorm-17':anchor([1761,555],-35,'inferred-identity'),
  'dorm-12':anchor([1809,610],-35), 'dorm-11':anchor([1854,667],-35,'inferred-identity'),
  'dorm-16':anchor([1871,466],-35), 'dorm-15':anchor([1914,521],-35,'inferred-identity'),
  'dorm-14':anchor([1933,575],-35,'inferred'),
  'dorm-13':vectorAnchor([1124,305],90,'inferred-identity'),
  'dorm-2':vectorAnchor([391,667],-12,'inferred-identity'), 'dorm-1':vectorAnchor([398,701],-12,'inferred-identity'),
  'dorm-4':vectorAnchor([459,652],-12,'inferred-identity'), 'dorm-3':vectorAnchor([467,687],-12,'inferred-identity'),
  'dorm-6':vectorAnchor([527,638],-12,'inferred-identity'),
  'dorm-5':vectorAnchor([534,673],-12,'inferred-identity'),
  'dorm-8':vectorAnchor([610,617],-12,'inferred-identity'), 'dorm-7':vectorAnchor([619,652],-12,'inferred-identity'),
  'dorm-10':vectorAnchor([681,603],-12,'inferred-identity'), 'dorm-9':vectorAnchor([692,639],-12,'inferred-identity'),
};

// Align the older independent records through three landmarks shared by both maps.
// This is used only for objects whose footprint is missing or unlabelled here.
const controls=[
  {old:[1291,845],now:[1097,643]},
  {old:[802,1106],now:[696,829]},
  {old:[628,248],now:[564,162]},
];
function previousPixel([x,y]) {
  const [a,b,c]=controls;
  const bx=b.old[0]-a.old[0],by=b.old[1]-a.old[1];
  const cx=c.old[0]-a.old[0],cy=c.old[1]-a.old[1];
  const det=bx*cy-cx*by, dx=x-a.old[0],dy=y-a.old[1];
  const u=(dx*cy-cx*dy)/det, v=(bx*dy-dx*by)/det;
  return [a.now[0]+u*(b.now[0]-a.now[0])+v*(c.now[0]-a.now[0]),
    a.now[1]+u*(b.now[1]-a.now[1])+v*(c.now[1]-a.now[1])];
}
function previousAnchor(id) {
  const feature=previousBuildings.find(b=>b.id===id)||previousFields.find(b=>b.id===id);
  const center=previousPixel(feature.center);
  const radians=feature.angle*Math.PI/180;
  const endpoint=previousPixel([feature.center[0]+Math.cos(radians),feature.center[1]+Math.sin(radians)]);
  return anchor(center,Math.atan2(endpoint[1]-center[1],endpoint[0]-center[0])*180/Math.PI,'inferred');
}
const at=id=>MAP_BUILDINGS[id]||previousAnchor(id);
// Missing parcels retain the older records, aligned only through shared landmarks.
// Any conflict with the new road trace remains pending verification.

export const MAP_LAKE = [[905,583],[914,583],[927,607],[935,651],[940,709],
  [955,750],[976,793],[969,823],[950,841],[921,848],[904,842],[884,817],
  [876,797],[869,748],[868,704],[873,662],[884,622]];

// Widths and bends follow the visible pale carriageways, including the diagonal
// south edge. The blue dashed property boundary is not converted into a road.
export const MAP_ROADS = [
  ['west-entry',14,'entry',[[190,859],[380,844],[576,833]]],
  ['west-spine',10,'main',[[173,169],[155,245],[164,284],[191,321],[231,386],[257,455],[289,489],[328,490],[445,449],[462,503],[513,543],[530,581],[619,577],[630,617],[623,659],[568,755],[576,833],[595,930],[624,1133],[642,1203],[658,1327]]],
  ['north-academic',8,'branch',[[173,169],[424,71],[435,80],[444,105],[509,273],[620,232],[670,212],[677,195],[636,89],[623,65],[611,64],[452,121],[342,166],[395,312],[448,448]]],
  ['north-dorm-cross',8,'branch',[[395,312],[509,273]]],
  ['academic-west',10,'main',[[452,121],[509,273],[552,385],[619,577]]],
  ['research-loop',10,'branch',[[155,588],[223,580],[282,546],[319,516],[355,507],[403,519],[456,537],[477,558],[480,580],[460,618],[405,675],[344,734],[192,752]]],
  ['teaching1-loop',9,'branch',[[576,755],[772,748],[789,758],[817,887],[595,930]]],
  ['training-west',10,'branch',[[576,833],[595,930],[624,1133]]],
  ['training-east',10,'branch',[[817,887],[844,978],[875,1103]]],
  ['west-sports',12,'branch',[[192,752],[190,859],[252,885],[256,1019],[592,982],[595,930]]],
  ['west-sports-south',10,'branch',[[256,1019],[280,1197],[299,1289],[332,1336],[383,1354],[478,1333],[471,1238],[638,1204]]],
  ['south-academic',11,'main',[[624,1133],[644,1153],[875,1103],[1002,1073],[1164,1038],[1193,1035],[1271,1028],[1402,1013],[1470,971],[1556,915],[1590,867]]],
  ['south-dorm-bottom',12,'main',[[658,1327],[856,1282],[1131,1226],[1296,1193]]],
  ['south-dorm-1',8,'branch',[[754,1128],[797,1295]]],
  ['south-dorm-2',8,'branch',[[875,1103],[918,1268]]],
  ['south-dorm-3',8,'branch',[[1002,1073],[1039,1244]]],
  ['south-dorm-4',8,'branch',[[1164,1038],[1200,1210]]],
  ['south-dorm-east',8,'branch',[[1271,1028],[1307,1173],[1296,1193]]],
  ['library-loop',8,'branch',[[1003,544],[1129,512],[1150,516],[1160,536],[1200,707],[1100,741],[1058,734],[1041,719],[990,577],[1003,552]]],
  ['library-south-west',8,'branch',[[1100,741],[1149,862],[1193,1035]]],
  ['library-south-east',8,'branch',[[1194,707],[1216,744]]],
  ['teaching3-loop',9,'branch',[[1149,862],[1185,787],[1203,760],[1233,741],[1259,734],[1307,741],[1364,747],[1425,735],[1419,758],[1290,949],[1275,963],[1149,862]]],
  ['academic-east',10,'main',[[1255,317],[1251,298],[1265,277],[1341,256],[1377,260],[1410,287],[1447,348],[1494,432],[1537,510],[1550,548],[1588,718],[1639,802],[1692,823]]],
  ['teaching6-west',8,'branch',[[1255,317],[1312,404],[1360,488],[1383,569],[1550,548]]],
  ['teaching8-west',8,'branch',[[1383,569],[1425,735],[1500,796],[1556,862],[1590,867]]],
  ['academic-diagonal',9,'main',[[1550,548],[1687,461],[1805,384]]],
  ['northeast-loop',9,'branch',[[1741,164],[1843,311],[1845,329],[1819,347],[1655,449],[1563,304],[1564,284],[1741,164],[1810,109]]],
  ['northeast-dorm-cross',7,'branch',[[1741,164],[1778,209],[1841,159]]],
  ['northeast-dorm-cross2',7,'branch',[[1778,209],[1811,258],[1885,210]]],
  ['east-central',10,'main',[[1752,389],[1805,477],[1841,526],[1932,660]]],
  ['east-dorm-west',8,'branch',[[1752,389],[1805,477],[1671,561],[1710,623],[1750,681],[1801,754]]],
  ['east-dorm-loop',9,'branch',[[1805,477],[1917,415],[1943,426],[1968,460],[1982,516],[1986,575],[1976,611],[1932,660],[1801,754],[1652,830],[1620,787],[1588,718],[1604,691],[1710,623],[1841,526],[1968,460]]],
  ['east-courts-loop',10,'branch',[[1590,867],[1641,927],[1680,957],[1709,965],[1741,954],[2015,795],[2059,770],[2067,749],[2048,713],[2029,690]]],
  ['south-entry',12,'entry',[[1556,915],[1628,1017],[1655,1061]]],
  ['southwest-entry',12,'entry',[[624,1133],[642,1203],[658,1327],[667,1358]]],
];

function ringArea(id,pixels) {return {id,sourceClass:'light-blue',points:pixels.map(mapPoint)};}
export function applyScreenshotLayout(old) {
  const teachingBlocks=old.teachingBlocks.map(b=>({...b,...at(b.id),
    width:b.id==='teaching1'?39:b.id==='teaching5'?36:b.id==='teaching6'?31:b.id==='teaching7'?34:b.id==='teaching8'?32:b.width,
    depth:b.id==='teaching1'?40:b.id==='teaching5'?33:b.id==='teaching6'?26:b.id==='teaching7'?29:b.id==='teaching8'?31:b.depth,
    shape:['teaching1','teaching5'].includes(b.id)?'courtyard':b.id==='teaching7'||b.id==='teaching8'?'U':b.shape}));
  const dormBuildings=old.dormBuildings.map(b=>({...b,...at(b.id),
    ...(b.cluster==='south'?{width:24,depth:7}:{}),
    ...(b.id==='dorm-13'?{name:'未确认建筑',width:60,depth:12,unverifiedIdentity:true}:{}),
    inferred:at(b.id).positionStatus!=='visible'||b.inferred}));
  function groupCenter(cluster) {
    const members=dormBuildings.filter(b=>b.cluster===cluster);
    return {x:members.reduce((v,b)=>v+b.x,0)/members.length,z:members.reduce((v,b)=>v+b.z,0)/members.length};
  }
  // Complete 5–6-template halls occupy these two old internal cross-lanes.
  // The central spine and outside circulation remain available.
  const replacedDormCrossLanes=new Set(['east-dorm-west-2','east-dorm-loop-15']);
  const roads=MAP_ROADS.flatMap(([id,width,type,points])=>points.slice(1).map((point,i)=>[
    ...mapPoint(points[i]),...mapPoint(point),width*SCREENSHOT.unitsPerPixel,type,id+'-'+(i+1)])).filter(road=>!replacedDormCrossLanes.has(road[6]));
  const roadAreas=[];
  // Junction discs close acute bends without changing the centreline trace.
  for(const [id,width,,points] of MAP_ROADS)for(let i=1;i<points.length-1;i++) {
    const center=mapPoint(points[i]),r=width*SCREENSHOT.unitsPerPixel/2;
    roadAreas.push({id:id+'-join-'+i,points:Array.from({length:16},(_,k)=>[
      center[0]+Math.cos(k*Math.PI/8)*r,center[1]+Math.sin(k*Math.PI/8)*r])});
  }
  const stand=VECTOR_BUILDINGS.find(b=>b.id==='east-long-building'),standAngle=Math.atan2(-110,-4),sc=Math.cos(standAngle),ss=Math.sin(standAngle),standPlan=stand.points.map(([x,y])=>[sc*x+ss*y,-ss*x+sc*y]);
  const standU=(Math.min(...standPlan.map(p=>p[0]))+Math.max(...standPlan.map(p=>p[0])))/2,standV=(Math.min(...standPlan.map(p=>p[1]))+Math.max(...standPlan.map(p=>p[1])))/2;
  const standCentre=vectorToWorld([sc*standU-ss*standV,ss*standU+sc*standV]),standDepth=(Math.max(...standPlan.map(p=>p[1]))-Math.min(...standPlan.map(p=>p[1])))*VECTOR_SCALE,trackOffset=standDepth/2+2+34/2,standRotation=-standAngle;
  const photoTrack={x:standCentre[0]+Math.sin(standRotation)*trackOffset,z:standCentre[1]+Math.cos(standRotation)*trackOffset,rotationY:standRotation-Math.PI/2,width:34,depth:84,positionStatus:'photo-reference',photoRefined:true};
  const externalRoads=[
    {id:'tanzhou-avenue',name:'潭州大道',width:11,points:[[36,0],[83,589],[125,1010],[154,1386]].map(mapPoint)},
    {id:'chuanxingshan-road',name:'船形山路',width:9,points:[[230,1386],[660,1360],[1010,1278],[1457,1180],[1639,1092],[1833,969],[2090,804],[2347,640]].map(mapPoint)},
  ];
  for(const road of externalRoads)road.labelPosition=road.points[Math.floor(road.points.length/2)];
  const outline=[[100,100],[535,8],[1268,8],[1455,300],[1880,8],[1905,8],
    [2345,600],[1455,1180],[650,1365],[220,1365]];
  const grassAreas=[ringArea('screenshot-campus-green',outline)];
  const lakeCenter=anchor([922,716]);
  const shoreline=MAP_LAKE.map(p=>{const [x,z]=mapPoint(p);return [x-lakeCenter.x,z-lakeCenter.z];});
  const vectorAt=(id,fallback)=>{const b=VECTOR_BUILDINGS.find(b=>b.id===id);return b?{...fallback,x:b.x,z:b.z,rotationY:0}:fallback;};
  return {...old,bounds:{width:755,depth:464,x:23,z:-7},
    campusBounds:{minX:-310,maxX:386,minZ:-220,maxZ:200},
    sourceMap:SCREENSHOT.image,orientation:'screenshot-up',screenshot:SCREENSHOT,vectorBuildings:true,
    gate:anchor([1617,1021],-34),westGate:{...anchor([191,858]),rotationY:-Math.PI/2},
    northGate:null,southSideGate:anchor([658,1327],-12),entryIsland:null,
    teaching1:teachingBlocks[0],teaching5:teachingBlocks[2],teachingBlocks,
    teaching2:vectorAt('teaching',{...old.teaching2,...at('teaching2'),footprintWidth:38,footprintDepth:37}),
    teaching3:vectorAt('teaching3',{...old.teaching3,...at('teaching3'),footprintWidth:32,footprintDepth:40}),
    library:vectorAt('library',{...old.library,...at('library'),zScale:1}),
    training:{...old.training,...at('training'),width:43,depth:36,shape:'courtyard'},
    research:{...old.research,...at('research')},dining:vectorAt('canteen',{...old.dining,...previousAnchor('canteen')}),
    northDining:{...old.northDining,...previousAnchor('northDining')},southDining:{...old.southDining,...previousAnchor('southDining')},
    gym:{...old.gym,...previousAnchor('gym')},
    flagPlatform:{...anchor([1314,952],0,'inferred')},
    farms:old.farms.map(f=>({...f,visible:false})),
    lake:{...lakeCenter,shoreline,scaleX:1,scaleZ:1},
    track:{...old.track,...photoTrack},
    westFootball:{...anchor([391,1197],-9,'inferred'),width:39,depth:67},
    westSports:{...anchor([418,960],-7),width:55,depth:12,name:'羽毛球馆',covered:true},
    northCourts:{...old.northCourts,visible:false},
    eastCourts:{...anchor([1827,854],-32),width:77,depth:29},
    dormPhase1:groupCenter('east'),dormPhase3:groupCenter('northeast'),
    dormSouth:groupCenter('south'),dormNorth:groupCenter('north'),dormWest:groupCenter('west'),
    dormBuildings,grassAreas,roads,roadAreas,externalRoads,
  };
}
