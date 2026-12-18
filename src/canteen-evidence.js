// Evidence ledger for the Tmall Campus model and tenant panel.
// The published tenant list is a dated snapshot, not a live directory.

export const sources = [
  {
    id: 'official-front-2026',
    title: '你的湘潭理工，即日起开放体验！',
    date: '2026-06-25',
    publisher: '湘潭理工学院新闻网（招生办公室）',
    url: 'https://news.xtit.edu.cn/zhyw/1479.html',
    evidence: [
      'Official campus feature labels this destination “天猫校园食堂”.',
      'The page includes a clear frontal photograph: rooftop GEELY and 湘潭理工学院 signs, a long glazed upper façade, a deep open stair recess at the image-left end, a large red entrance portal, and ground-level shops.',
      'Visible ground-floor signs, left to right in the photograph: 肯德基, 必胜客, BUSY BAKING, 天猫校园, 0090汉堡工厂, 兰州牛肉拉面. This is image-relative order only.',
      'Article date is June 25; the image was uploaded on June 28, 2026.'
    ],
    images: [
      {
        description: 'Readable official frontal photograph; use as structural reference, not as a model texture.',
        url: 'https://news.xtit.edu.cn/uploads/images/20260628/7cd5667fb627169bc6a11fb3a9eb3003.jpg',
        localPath: 'assets/references/tmall-2026/front-official.jpg',
        readable: true,
        resolution: '1280x719'
      },
      {
        description: 'Campus aerial photograph; does not resolve the building footprint or cardinal orientation clearly.',
        url: 'https://news.xtit.edu.cn/uploads/images/20260628/3ec42c858cf5966c92209c0de3c298a4.jpg',
        readable: false
      }
    ]
  },
  {
    id: 'panorama-elevation-2023',
    title: '湘潭理工2023 · VR全景导览（s03 温尔登超市）',
    date: '2023（具体拍摄日未提供）',
    publisher: '原始作品：小香梨 / 720云；全景资源镜像',
    url: 'https://pano.scxai.top/assets/scene03/panorama/mobile_f.jpg',
    evidence: [
      'The archived 2023 panorama face s03_f supplies an oblique contextual view of the food-court volume, including its long glazed elevation and return-side bay pattern.',
      'This perspective image is a supplementary massing reference only. It has no surveyed scale or geographic north offset, and cannot establish the cardinal direction or dimensions.',
      'The page refers to this panorama because it was part of the earlier campus complex; the 2026 official frontal photograph remains the controlling source for the Tmall Campus façade.'
    ],
    images: [
      {
        description: '2023 panorama face s03_f, retained as supplementary oblique context; not a cardinal-direction or scale survey.',
        url: 'https://pano.scxai.top/assets/scene03/panorama/mobile_f.jpg',
        localPath: 'assets/references/pano-2023/s03_f.jpg',
        readable: true,
        resolution: '2500x2500'
      }
    ]
  },
  {
    id: 'student-union-floor-2025',
    title: '叮咚，迎元旦系列活动即将上线！',
    date: '2025-12-29',
    publisher: '湘潭理工学院团委',
    url: 'https://youth.xtit.edu.cn/index.php/60/357.html',
    evidence: [
      'The official notice lists a planned hot-pot gathering on 2025-12-31 at “天猫超市3楼”; this confirms use of a third floor in the notice, without identifying the gathering as a permanent tenant.',
      'The same notice places the 2025-12-30 New Year fair at “天猫超市前坪”.'
    ],
    images: []
  },
  {
    id: 'tmall-opening-2026',
    title: '湘理融媒天猫校园发福利啦！这波宠粉，幸福直接拉满！',
    date: '2026-04-17',
    publisher: '湘潭理工学院账号（搜狐号页面媒体名：湘潭理工学院）',
    url: 'https://www.sohu.com/a/1011009243_122066584',
    evidence: [
      'The opening-period post names KFC and Pizza Hut; Luckin, Cotti, Mixue, Shuyi and Chabaidao; Sha County snacks, noodles, buns, rice-noodle dishes and jianbing; plus snacks, fruit, fried chicken and desserts.',
      'It also reports printing/copying/scanning, laundry, hair services, repairs, optometry and a billiards hall.',
      'The exterior KFC/Pizza Hut and K球空间/皇家小虎 photographs are legible. These photos show storefronts associated with the Tmall Campus post, but do not identify their compass direction or floor.',
      'This is an April 2026 opening-period snapshot; tenant operation and placement as of December 2026 have not been rechecked.'
    ],
    images: [
      {
        description: 'KFC and Pizza Hut storefronts; readable signs, no compass direction.',
        url: 'https://q2.itc.cn/q_70/images03/20260417/8fdc8a4a4f0f410d945a99a4ab9f0950.jpeg',
        readable: true
      },
      {
        description: 'Exterior retail glazing with K球空间 and 皇家小虎 signs; side/front relationship and direction are not stated.',
        url: 'https://q3.itc.cn/q_70/images03/20260417/b3a45968efa944688ac3b8831716d609.jpeg',
        readable: true
      },
      {
        description: 'Tmall Campus grocery interior; aisle and shelves readable, but not a floor plan.',
        url: 'https://q6.itc.cn/q_70/images03/20260417/343faa4d61034a2eb9895a0d28fcdc60.jpeg',
        readable: true
      },
      {
        description: 'Service-store photographs include 校友文印, 小二洗护 and 宝岛眼镜连锁 signage.',
        url: 'https://q9.itc.cn/q_70/images03/20260417/c0a8cef0cdd24ea087eea3b6b74a2346.jpeg',
        readable: true
      }
    ]
  },
  {
    id: 'campus-collaboration-2026-09',
    title: '情满中秋！湘理送月饼啦！',
    date: '2026-09-25',
    publisher: '湘潭理工学院新闻网',
    url: 'https://news.xtit.edu.cn/zhyw/1551.html',
    evidence: [
      'The campus report names Tmall Campus among the locations/partners involved in the Mid-Autumn gift distribution, confirming continued campus use of the site name in September 2026.',
      'It does not provide a tenant roster, individual shop status, floor plan, or storefront locations.'
    ],
    images: []
  },
  {
    id: 'opposite-court-2026-10',
    title: '湘理琴声·秋日惊喜 | 邀你共赴一场浪漫',
    date: '2026-10-25',
    publisher: '湘潭理工学院团委',
    url: 'https://youth.xtit.edu.cn/index.php/60/583.html',
    evidence: [
      'The official activity notice uses “天猫超市对面篮球场” as the venue, corroborating the opposite-side basketball court relationship.',
      'This is a site relationship, not a surveyed compass bearing or a business directory.'
    ],
    images: []
  },
  {
    id: 'forecourt-game-2026',
    title: '62:58‼️“迎新杯”篮球决赛巅峰对决‼️',
    date: '2026-11-26',
    publisher: '湘潭理工学院新闻网',
    url: 'https://news.xtit.edu.cn/zhyw/1590.html',
    evidence: [
      'The report explicitly locates the basketball final at “天猫校园前坪篮球场”, supporting the forecourt/court relationship.',
      'The report and its event photographs do not state the building’s north/east/south/west orientation.'
    ],
    images: [
      {
        description: 'Official event photograph from the Tmall Campus forecourt basketball court; background angle is not a surveyed elevation.',
        url: 'https://news.xtit.edu.cn/uploads/images/20261126/09ebaa78b3f2b41414abad94035988c8.jpg',
        readable: true
      }
    ]
  }
];

const openingStatus = '2026-04-17开业宣传期公布；目前营业状态未核验。';
const signStatus = '2026-06-25官方实拍可见招牌；目前营业状态未核验。';
const unknown = '未知';

export const tenants = [
  { name: '肯德基', category: '西式快餐', status: signStatus, location: '主立面照片左侧铺位', sourceId: 'official-front-2026' },
  { name: '必胜客', category: '西式快餐', status: signStatus, location: '主立面照片左侧铺位，肯德基右侧', sourceId: 'official-front-2026' },
  { name: 'BUSY BAKING', category: '烘焙', status: signStatus, location: '主立面照片中部偏左', sourceId: 'official-front-2026' },
  { name: '天猫校园 TMALL', category: '综合商业空间', status: '主入口及门楣可见；并非独立租户名录。', location: '主入口中央', sourceId: 'official-front-2026' },
  { name: '0090汉堡工厂', category: '汉堡', status: signStatus, location: '主立面照片中部偏右', sourceId: 'official-front-2026' },
  { name: '兰州牛肉拉面', category: '面食', status: signStatus, location: '主立面照片右侧', sourceId: 'official-front-2026' },
  { name: '瑞幸咖啡', category: '咖啡', status: openingStatus, location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '库迪咖啡', category: '咖啡', status: openingStatus, location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '蜜雪冰城', category: '茶饮', status: openingStatus, location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '书亦烧仙草', category: '茶饮', status: openingStatus, location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '茶百道', category: '茶饮', status: openingStatus, location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '沙县小吃及其他地方小吃', category: '小吃', status: '公告列出沙县、拉面、包点、粉面、煎饼等品类；未给出逐店名称。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '零食、水果、炸鸡、甜点商户', category: '食品零售', status: '公告列出这些品类，未给出逐店名称。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '校友文印', category: '打印复印扫描', status: '招牌可读，且公告列出打印、复印、扫描服务。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '小二洗护', category: '洗护', status: '招牌可读，且公告列出洗衣服务。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '理发服务商户', category: '理发', status: '公告列出剪、烫、染、洗服务；未给出具体商户名。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '维修服务商户', category: '维修', status: '公告列出维修服务；未给出具体商户名。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '宝岛眼镜连锁', category: '眼镜验光', status: '招牌可读，且公告列出验光服务。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: 'K球空间', category: '台球', status: '招牌可读，且公告列出台球厅。', location: unknown, sourceId: 'tmall-opening-2026' },
  { name: '皇家小虎', category: '食品店', status: '招牌在开业期外墙照片可读；经营现况未核实。', location: unknown, sourceId: 'tmall-opening-2026' }
];

export const limits = [
  '2026年4月17日是目前能核到的最近一份商户与服务宣传清单；9月、10月的校方消息能佐证天猫校园/天猫超市场地仍在校园活动中使用，但没有更新商户名单。',
  '主立面照片可以确认首层门头从画面左到右的相对次序；这不能单独换算成东、南、西、北。六个画面标识中“天猫校园 TMALL”是项目门楣，不计作独立租户。',
  '只有主立面有清楚可读的建筑照片；另一张店铺外观图的具体侧面方位未注明，后立面和其余两侧无可核验的完整照片。',
  '2025年团委通知明确提到天猫超市3楼活动地点；官网外观照片不能用于反推楼层。照片所见的窗格数量不是楼层证据。',
  '官方正面照可见屋顶校名与GEELY标识，但未展示完整屋面、设备或俯视情况。地下/底面构造未见公开资料。',
  '2026年4月开业期商户名单不等于2026年12月实时名录；未在来源中写明楼层和铺位的商户均标为未知。',
  '2023年全景可作为斜向体量参考，透视截图不能替代正投影立面或确定精确朝向；商铺位置以2026年官方正面照可读招牌为准。'
];

export const orientation = {
  status: 'map-inferred',
  front: { status: 'verified-photo', label: '主立面（南偏东推定）', sourceId: 'official-front-2026', note: '结合校园底图与前坪/篮球场关系推定，未经测绘。' },
  left: { status: 'partial', label: '主立面照片左侧（西端推定）', sourceId: 'official-front-2026', note: '可见凹入楼梯空间；西端方位由校园底图关系推定。' },
  right: { status: 'map-inferred', label: '主立面照片右侧（东端推定）', note: '邻近二期篮球场的关系用于推定；无对应测绘。' },
  north: { status: 'inferred', label: '北侧/后立面（结构推定）' },
  east: { status: 'inferred', label: '东侧立面（地图方向推定）' },
  south: { status: 'inferred', label: '南侧主立面（略偏东推定）' },
  west: { status: 'inferred', label: '西侧立面（地图方向推定）' },
  back: { status: 'unknown', label: '后立面待核' },
  top: { status: 'partial', label: '屋顶俯视待核', note: '正面照片仅显示屋顶边缘的校名和GEELY标识。' },
  bottom: { status: 'unknown', label: '基底/地下待核' },
  note: '模型提供完整环视与上下视角。南向主立面与左/右端方位依据校园底图和前坪关系推定，建筑各侧朝向未实地测绘。'
};

export default { sources, tenants, limits, orientation };
