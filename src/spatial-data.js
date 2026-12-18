const card = (id, placeId, type, title, summary, body, extra = {}) => ({ id, placeId, type, title, summary, body, time: '', sourceLabel: '本项目建模记录与用户参考图', sourceUrl: '', verification: 'model', status: 'published', radius: 38, updatedAt: '2026-12-14', ...extra });
export const SEED_KNOWLEDGE = [
  card('gate-structure', 'gate', '建筑', '从南门读懂校园入口', '先认校名墙，再沿两侧入口进入校园。', '模型由低矮校名墙、独立门卫房、两侧通行口和入口绿岛组成。导览路线沿入口道路绕过校名墙和草坪。这里的描述来自项目参考图，可用作认识模型的起点。'),
  card('library-start', 'library', '导览', '以图书馆为探索坐标', '将图书馆作为校园探索的中间站。', '点“前往这里”可规划校园道路路线；选择全景可自由观察，选择跟随可查看模拟步行。开放时间、馆藏服务和楼层功能尚未录入，经核实后可在后台补充。'),
  card('jishiyu-structure', 'training', '建筑', '吉时雨：架空层与上部楼体', '吉时雨共四层，柱廊上方有两排窗。', '正面柱廊挑高两层，上方两排窗外设有白色竖向格栅。右侧玻璃厅有一道深色斜框。此卡说明模型形态，实际房间用途、建筑年代与人物故事等待可靠资料补充。'),
  card('lake-view', 'lake', '风景', '湖岸慢行，观察校园光影', '在岸边观察水面、亭桥和日落。', '可通过昼夜控制切换光照。湖岸轮廓依项目参考图建立，步行路线只连接道路，不穿越模型水面。请以现场护栏、天气和管理提示决定现实通行。'),
  card('track-structure', 'stadium', '建筑', '运动场与长看台', '长条结构是运动场看台。', '模型区分跑道、看台阶梯与金属顶棚。看台台阶与跑道是不同空间；开放时间与活动安排尚待管理方提供资料。'),
  card('dorm-orientation', 'dorm-5', '导览', '宿舍区：先认楼号，再找大厅', '从楼号辨认宿舍，再看连接大厅的位置。', '5—6栋是本项目已调整的宿舍模板。不同组团大厅朝向不同，查看时应结合楼号和相邻道路。宿舍属于生活空间，现实访问请遵守学校管理。'),
];
export const SPATIAL_VERSION = 'spatial-32';
