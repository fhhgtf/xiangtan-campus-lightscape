// Calibration draft v0.2. Source pixels are retained; the display is library-aligned.
// Visible roof envelopes are proxies, not surveyed ground footprints. Heights are illustrative.
export const SOURCE = Object.freeze({
  id: 'amap-cache-20261206', width: 2816, height: 2048,
  image: 'assets/calibration/historical-satellite.jpg',
  guide: 'assets/campus-map-reference.jpg',
  retrievedAt: '2026-12-06T13:20:33.295035+00:00',
  captureDate: null, userReportedYear: 2022, guidePrintedDate: '2025.09',
  zoom: 18, tileSize: 256, tileX: 213319, tileY: 109831,
  note: '旧影像由用户注明为2022年，缓存未提供拍摄日期；导览图标注2025.09。两者均未进行地面测量配准。',
});
const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (SOURCE.tileY * 256 + 1024) / (256 * 2 ** SOURCE.zoom))));
export const METERS_PER_PIXEL = Math.cos(lat) * 2 * Math.PI * 6378137 / (256 * 2 ** SOURCE.zoom);
export const ORIGIN = Object.freeze([1291, 845]);
export const REFERENCE = Object.freeze({
  landmark: 'library', sourceAngleDegrees: -18, rotationDegrees: 18,
  front: 'south', confirmedBy: 'user', confirmedDate: '2026-12-07',
  note: '以用户确认的图书馆为基准：中心为原点，楼体对齐平面坐标轴，正面朝南。全图作同一刚性旋转。',
});
const referenceRadians = REFERENCE.rotationDegrees * Math.PI / 180;
const referenceCos = Math.cos(referenceRadians), referenceSin = Math.sin(referenceRadians);
export const displayAngle = angle => angle + REFERENCE.rotationDegrees;
export const toWorld = ([x, y]) => {
  const dx = (x - ORIGIN[0]) * METERS_PER_PIXEL, dz = (y - ORIGIN[1]) * METERS_PER_PIXEL;
  return [dx * referenceCos - dz * referenceSin, dx * referenceSin + dz * referenceCos];
};
export const toPixel = ([x, z]) => [
  (x * referenceCos + z * referenceSin) / METERS_PER_PIXEL + ORIGIN[0],
  (-x * referenceSin + z * referenceCos) / METERS_PER_PIXEL + ORIGIN[1],
];

export function rectangle(cx, cy, width, depth, angle) {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) => [cx + x*width/2*c-y*depth/2*s, cy+x*width/2*s+y*depth/2*c]);
}
const records = [];
function building(id, name, center, size, angle, options = {}) {
  records.push({ id, name, shortName: name, kind: 'building', center, size, angle,
    polygon: rectangle(...center, ...size, angle), height: 18,
    status: 'trace', evidence: ['historical-raster','guide-2025'],
    geometryBasis: '历史影像人工描绘的屋面包络，地面基座与高度待量测。',
    identityBasis: '结合2025.09导览图、已有全景核查记录与地图标签匹配；标签不作为几何控制点。',
    ...options });
}
building('library','图书馆',[1291,845],[142,240],REFERENCE.sourceAngleDegrees,{shortName:'图书馆',height:24,shape:'library',zone:'core',front:'south',note:'以用户确认的方位为全图基准：楼体对齐坐标轴、正面朝正南。其他建筑、道路、湖区和底图同步转正。'});
building('teaching2','第二教学楼',[1272,1247],[150,117],-10,{shortName:'二教',shape:'courtyard',height:19,zone:'core',note:'位于三教西南侧；不再与三教强制等高线并排。入口方向独立待核。'});
building('teaching3','第三教学楼',[1486,1091],[141,182],35,{shortName:'三教',shape:'courtyard',height:19,zone:'core',note:'朝向与坐标已随全图转换到图书馆基准；与二教及周边道路的相对位置、距离保持原值。'});
building('teaching1','第一教学楼',[802,1106],[186,159],-5,{shortName:'一教',shape:'courtyard',height:17,zone:'core'});
building('training','吉时雨实训中心',[846,1290],[166,176],-10,{shortName:'实训中心',shape:'courtyard',height:15,zone:'core'});
building('teaching4','第四教学楼 · 编号待核',[419,1257],[285,128],-7,{shortName:'四教？',height:13,status:'identity',zone:'west',note:'影像可见此建筑，但校属、楼号与原导览图的对应尚未确认，不能视为四教定位完成。'});
building('teaching5','第五教学楼',[628,248],[168,180],-17,{shortName:'五教',shape:'courtyard',height:18,zone:'north',note:'楼号结合导览图和2023全景匹配；屋面轮廓仍需逐角精描。'});
building('teaching6','第六教学楼',[1544,450],[154,81],-29,{shortName:'六教',height:17,zone:'core'});
building('teaching7','第七教学楼',[1639,628],[153,83],-26,{shortName:'七教',height:17,zone:'core'});
building('teaching8','第八教学楼',[1716,826],[151,84],-16,{shortName:'八教',height:17,zone:'core'});
building('northDining','三食堂',[210,652],[86,99],-17,{shortName:'三食堂',height:8,zone:'west',note:'沿用导览图“三食堂”名称；历史影像标签称北食堂，名称变更需核。'});
building('research','华研实验室',[232,908],[117,191],-1,{shortName:'华研实验室',height:12,zone:'west'});
building('canteen','二食堂',[1976,950],[125,169],-31,{shortName:'二食堂',height:11,zone:'east'});
building('southDining','一食堂 · 包络待核',[590,1642],[98,87],-12,{shortName:'一食堂？',height:10,status:'inferred',zone:'south',geometryBasis:'依据导览图中西运动场以东、南侧宿舍以西的相邻关系表达候选范围，尚未确认建筑包络。'});

const dorms = [
  [22,439,248,-17],[21,470,351,-17],[20,501,457,-17],[19,531,560,-17],
  [32,595,659,-15],[31,624,744,-15],[30,602,865,-7],[29,577,955,-7],[28,548,1049,-7],
  [24,1963,415,-33],[23,2003,483,-33],[27,2134,234,-33],[26,2175,305,-33],[25,2221,379,-33],
  [18,2043,679,-31],[17,2088,754,-31],[12,2132,827,-31],[11,2171,901,-31],
  [16,2230,627,-31],[15,2268,697,-31],
  [2,805,1498,-12],[1,825,1591,-12],[4,967,1463,-12],[3,987,1556,-12],
  [6,1129,1429,-12],[5,1149,1522,-12],[8,1305,1392,-12],[7,1325,1485,-12],
  [10,1480,1355,-12],[9,1500,1448,-12],
];
for(const [n,x,y,a] of dorms) building(`dorm-${n}`,`${n}栋学生宿舍`,[x,y],[n>=28?136:139,43],a,{shortName:`${n}栋`,height:18,kind:'dorm',zone:n<=10?'south':n<=18?'east':n<=22?'north':n<=27?'northeast':'west',note:'屋面包络为第一轮人工描绘，未以实测地面角点校正楼高带来的投影位移。'});
for(const [n,x,y] of [[14,2306,767],[13,2344,837]]) building(`dorm-${n}`,`${n}栋候选位置 · 顺序待核`,[x,y],[139,43],-31,{shortName:`${n}栋？`,height:18,kind:'dorm',zone:'east',status:'inferred',evidence:['guide-2025','row-spacing-hypothesis'],geometryBasis:'按导览图新增楼列和16、15栋的行距延伸得到候选包络，未在旧影像确认。',note:'13/14栋的具体编号顺序、是否沿同一排以及实际尺寸均需近期影像或现场核对。'});
building('gym','体育馆 · 待建状态待核',[215,348],[156,210],-17,{shortName:'体育馆·待核',height:12,zone:'north',status:'planned',evidence:['guide-2025'],geometryBasis:'仅以导览图待建地块表达意向范围，不作为已建建筑定位。',note:'2025.09图标注待建设；截至本轮尚未取得足够新资料确认2026现状。'});
building('rainCourt','风雨球场',[2236,521],[174,83],-33,{shortName:'风雨球场',height:10,zone:'east',note:'屋面位置来自旧影像，名称来自2025.09导览图；不同来源的具体拍摄时间仍需核。'});
export const BUILDINGS = Object.freeze(records);

export const LAKE = {
  id:'lake',name:'理工湖',shortName:'理工湖',kind:'lake',status:'trace',zone:'core',height:0,
  center:[1075,1000],evidence:['historical-raster','user-aerial'],
  geometryBasis:'沿历史影像可辨认的水陆边界描绘，季节水位与实际岸线待核。',
  note:'保留湖区与图书馆的相对关系；未沿用旧版人为放大系数。',
  polygon:[[1110,742],[1065,774],[1038,843],[994,886],[974,948],[954,1007],[955,1090],[977,1138],[1031,1141],[1058,1187],[1128,1209],[1173,1189],[1190,1141],[1191,1074],[1176,1013],[1163,941],[1155,876],[1141,807]],
  islands:[[[1110,793],[1100,839],[1118,911],[1139,971],[1146,944],[1132,869]],[[1131,1007],[1108,1049],[1119,1090],[1140,1082],[1149,1041]]],
};
export const ROADS = [
  {id:'chuanxingshan',name:'船形山路 · 走向初描',width:15,external:true,points:[[70,1814],[610,1695],[1130,1585],[1630,1478],[1940,1300],[2230,1120],[2530,930],[2790,770]]},
  {id:'tanzhou',name:'潭州大道 · 走向初描',width:22,external:true,points:[[52,50],[70,600],[83,1190],[107,1840],[125,2020]]},
  {id:'north',name:'北侧外路 · 名称待核',width:12,external:true,points:[[50,141],[534,58],[940,0]]},
  {id:'west-entry',name:'西门接入道路',width:7,points:[[80,1155],[213,1192],[460,1156],[708,1116]]},
  {id:'west-spine',name:'西区内路',width:7,points:[[278,180],[338,392],[398,614],[430,739],[444,1003],[408,1099],[460,1156],[550,1708]]},
  {id:'dorm-west',name:'西宿舍东侧路',width:7,points:[[486,95],[548,330],[609,430],[673,585],[717,770],[717,944],[675,1090],[701,1360],[705,1421],[711,1665]]},
  {id:'academic-east',name:'六七八教西侧路',width:8,points:[[1375,300],[1438,450],[1528,628],[1615,826],[1663,969],[1778,1042],[1860,1090]]},
  {id:'library-west',name:'图书馆西侧及二教东侧路',width:6,points:[[1180,740],[1167,787],[1238,1005],[1348,1170],[1395,1338]]},
  {id:'library-east',name:'图书馆东侧路',width:6,points:[[1336,697],[1407,901],[1451,969]]},
  {id:'teaching3-ring',name:'三教环路',width:7,points:[[1451,969],[1491,971],[1550,989],[1680,970],[1672,1010],[1608,1120],[1532,1240],[1493,1297],[1438,1226],[1366,1136],[1365,1074],[1406,1000],[1451,969]]},
  {id:'academic-south',name:'教学区南侧路',width:7,points:[[705,1421],[960,1374],[1180,1330],[1395,1338],[1490,1297],[1630,1307],[1797,1220],[1960,1100],[2199,950]]},
  {id:'northeast-cross',name:'东北宿舍南侧斜路',width:9,points:[[1840,680],[2100,520],[2350,360]]},
  {id:'east-spine',name:'东区组团道路',width:8,points:[[1766,515],[1816,685],[1818,840],[1900,1067],[1970,1268]]},
  {id:'east-dorm-cross',name:'东宿舍楼间通道 · 局部',width:5,points:[[2050,820],[2195,732]]},
  {id:'east-courts',name:'宿舍与球场间道路',width:7,points:[[1960,1080],[2199,931],[2399,812]]},
  {id:'south-gate',name:'南门接入候选线',width:8,status:'inferred',points:[[1660,1460],[1763,1392],[1812,1365],[1775,1306]]},
];
export const FIELDS = [
  {id:'east-track',name:'东侧田径场',kind:'track',center:[2538,758],size:[144,319],angle:0,status:'trace',zone:'east'},
  {id:'west-track',name:'西侧运动场',kind:'track',center:[400,1530],size:[156,316],angle:-3,status:'trace',zone:'west'},
  {id:'north-courts',name:'北区球场',kind:'courts',center:[343,569],size:[139,106],angle:-17,status:'trace',zone:'west'},
  {id:'east-courts',name:'东南篮球网球场',kind:'courts',center:[2166,1086],size:[365,123],angle:-32,status:'trace',zone:'east'},
];
export const MARKERS = [
  {id:'gate',name:'南门 · 接入位置待核',shortName:'南门？',kind:'marker',center:[1779,1395],status:'inferred',zone:'core',note:'导览图与历史影像入口区域对应的候选点。门体及车道位置尚未配准。',geometryBasis:'入口候选区域，不能用于现实导航。'},
  {id:'westGate',name:'西门 · 门体位置待核',shortName:'西门？',kind:'marker',center:[191,1180],status:'inferred',zone:'west',geometryBasis:'结合导览图、2023全景与道路接入关系的候选点。'},
];
export const STATUS = {
  trace:{label:'影像初描',color:'#3c786d',description:'几何取自旧影像，可见轮廓已初描；尚未完成地面控制点检验。'},
  inferred:{label:'位置推定',color:'#bf8734',description:'来自较新导览图和相邻关系的候选位置，需要补充定位证据。'},
  identity:{label:'编号待核',color:'#a05f59',description:'可见建筑与楼号的对应尚未确认。'},
  planned:{label:'建设状态待核',color:'#8f7aa4',description:'导览图待建内容，不按已建建筑呈现。'},
};
export const VIEWS = {
  core:{name:'核心区',center:[1290,1040],span:680},
  east:{name:'东区',center:[2180,650],span:650},
  west:{name:'西区',center:[520,680],span:710},
  all:{name:'全校',center:[1408,950],span:1420},
};
