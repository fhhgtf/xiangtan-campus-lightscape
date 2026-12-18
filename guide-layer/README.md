# 迹间 · 独立空间导览层

## 手动知识库

打开 `/knowledge?spaceId=campus-test`，可为已有地点建立独立档案，填写别名、分类条目、资料来源，并管理沙盘绑定。知识库首次为空，内容由管理者手动输入；草稿不公开，发布后由沙盘资料栏读取。支持本地检索、独立解绑、JSON导入导出。数据结构与接口见 [KNOWLEDGE.md](KNOWLEDGE.md)。

## 当前接入测试：校园立体3D场景

当前默认首页 `http://127.0.0.1:4180/` 已接入 `http://127.0.0.1:4173/index.html?v=draggable-cards-31` 的完整Three.js校园场景，使用透视相机，支持旋转、缩放、平移、建筑镜头和日间 / 黄昏 / 夜景切换。没有将校园模型投影或转换成二维底图。

先在校园项目根目录运行 `node serve.mjs 4173`，再在本目录运行 `node server.mjs 4180`。校园网页与独立外壳分别提供服务；校园源文件、模型与原有场景编辑数据保留。

校园网页默认暂停导览，不创建路线、导航角色、知识卡片、彩蛋、小地图或独立导览iframe。直接打开原校园链接也是相同的纯3D模式。原有导览功能留存，需要恢复时可显式添加 `guide=on`。当前首页不显示知识卡片面板；以下章节记录既有资料管理功能，直接指定 `?spaceId=空间标识` 或 `?view=knowledge` 仍可访问，暂不作为接入测试入口。

独立外壳通过iframe连接校园，消息同时核对来源窗口、origin与实例。用于显示场景就绪状态与三维相机状态，不会请求GPS、共享位置或自动生成资料。当前场景接入验收脚本为宿主项目的 `checks/guide-layer/scene-browser.mjs`。

一个可独立运行、也可嵌入其他网页的空间知识系统。校园是测试宿主；核心、后台和游客页均不导入校园源码、模型或 Three.js。目录可以单独复制运行，应用脚本没有外部依赖。

## 导入自己的模型与地点（1.1）

资料工作台可通过 `http://127.0.0.1:4180/create` 访问。既有知识页面的“隐藏示例”只影响本浏览器展示，可以恢复；创建空间不会覆盖校园或已有空间。此处的旧版模型轮廓编辑器暂不作为当前3D接入入口。

1. 输入空间名称和所属地区 / 完整景区名，用于区分同名地点。
2. 选择 **GLB、glTF＋配套BIN、OBJ**，合计不超过50MB。模型在浏览器本机解析为静态俯视轮廓，提取命名节点和世界坐标；不上传原始模型、贴图或动画到知识服务。glTF使用Y向上，OBJ可选Y或Z向上。支持普通未压缩几何体，Draco、稀疏顶点、动画与骨骼姿态需要先转换成普通静态模型。不会凭模型外观猜测建筑身份。
3. 每行填写 `地点名称 | 模型节点名或X,Z | 自填内容`，后两项可空；不填写列表时使用模型已命名节点。也支持UTF-8 CSV：`name,node,x,z,content`。名称对应多个节点、模型无名称或列表中无位置的地点会等待核对，可以选择节点、直接输入坐标，或点“点图定位”后在图上设置。取消选用无关节点即可跳过。
4. 选择“仅创建空间”，或“创建并联网找资料”。模型轮廓、地点和自填草稿一起保存；真实地点模式使用经纬度，可直接点地图录入。模型名称与网络资料不作为GPS定位证据。
5. 在联网整理工作台选择地点，每批1至100个、同时检索两个。进度逐地点显示；网络失败可重试，资料不足标为待补充，同名或相关性不足的来源等待人工选择。自动结果为**原始来源摘录整理**的地点概览，正文有足够历史线索时另生成历史卡片，不伪称大模型推理或编造历史。
6. 草稿保留原文链接、来源标题、检索时间和检索词。核对后勾选批量发布，才会出现在游客页。已有卡片不被覆盖，同一地点同一来源去重；手动修改保留来源记录。新草稿支持直接进入编辑表单。

检索设置提供维基百科公开API（无需密钥，需网络可达）和Tavily全网搜索（需要自己的API密钥）。密钥仅在服务器本地保存至数据文件旁的 `*.research.json`，不进入空间导出、游客API、静态资源或前端响应；复制和公开分享数据时排除此配置文件。也可通过 `TAVILY_API_KEY` 环境变量初始化密钥，再到检索设置切换服务。

联网仅发送选定地点名称和所属地区，自填内容与模型不发送给这些服务。“已附来源”表示可以追溯原文，不能代替事实核对。任务进度在服务器内存中保留，页面刷新可恢复；服务器重启后进度清空，已经落盘的卡片保留。检索结果缓存一小时；离线可阅读已保存内容，新增联网检索需要网络。

本次环境中，真实公开API连接测试被自动审批服务的502故障阻断，没有完成真实外网检索验收。两种服务的请求适配、来源解析、同名核对、单点失败、缓存去重和发布流程均用隔离数据验证通过。要使用全网检索，请在本机检索设置配置密钥并确认网络可达。

## 启动

需要 Node.js 22 或更新版本。在本目录运行：

```powershell
node server.mjs 4180
```

- 游客页：`http://127.0.0.1:4180/`
- 内容工作台：`http://127.0.0.1:4180/admin`
- 校园3D接入测试：`http://127.0.0.1:4180/scene`

端口可修改；`--lan` 允许局域网查看。真实 GPS 需要 HTTPS 或 localhost。后台只允许从服务器本机的 localhost 地址操作，使用启动时生成的管理令牌；首版没有公网注册或远程管理账户。

首次启动提供“微光展园”（虚构示例）和“真实地点导览”（空资料，等待录入）。数据在首次写入后保存到 `data/guide.json`，可用 `GUIDE_DATA_FILE` 指定其他路径。地图和距离是辅助信息，不作为现场测绘或安全依据。

## 录入与使用

1. 在后台新建空间，选择真实地理坐标或虚拟坐标。经纬度顺序固定为 **[经度, 纬度]**，平面顺序为 **[X, Z]**；每个空间只有一个标准坐标系。
2. 点选地图或输入坐标添加地点。触发半径使用米；虚拟空间设置每个单位对应多少米，默认 1，仅为示意比例。
3. 为地点填写知识卡片，或通过“联网整理知识卡片”批量检索生成草稿。选择分类、时间、来源及草稿/发布状态；演示内容标成“示例资料”。
4. 绘制圆形或多边形提示区。未核实区域只提醒，只有启用、已确认的限制区才会传给宿主导航。
5. 虚拟空间若要使用真实 GPS，在“空间与接入”中配置两个地点及其现场核实的 WGS84 坐标；两点至少相隔十米。校准会计算方向与比例，仍需现场检查。

手动点击与“模拟走到这里”不会声称真实到达。位置过期30秒、定位精度差于50米、未校准或超出虚拟范围时停止有效定位；用户仍可点选浏览知识。靠近显示一张摘要，展开后查看此处全部资料；关闭后在退出范围前不重复弹出。

底图可以是 `assets/` 中自备的 SVG/PNG/JPG/WebP，范围对应空间 bounds。在线地理底图默认 OpenStreetMap，可配置 XYZ URL 模板与署名。该版本使用内置 SVG 地图引擎（可拖动、缩放、点选），`map.js` 保留 Leaflet 适配器。由于开发环境的依赖下载审批服务故障，未打包 Leaflet；运行不需要它。

在线底图属于外部服务，可能因网络不可用而加载失败；地点与卡片继续工作。公共 OSM 瓦片不会被批量下载进离线包；自定义服务需遵循其使用条款。

## 嵌入接口

先在空间的“允许接入来源”中添加宿主的完整 origin，例如 `http://127.0.0.1:4173`，不要填写页面路径。

```js
import { createGuide } from 'http://127.0.0.1:4180/sdk.js';

const guide = createGuide({
  serverUrl: 'http://127.0.0.1:4180',
  spaceId: 'demo-garden',
  // 可选：宿主提供导航时才传入，收到事件后由宿主规划道路路线。
  onNavigate({ placeId, point }) { console.log(placeId, point); }
});

await guide.ready;
guide.setPosition({
  coordinateSystem: 'local',
  point: [-48, -22],
  source: 'simulation',
  timestamp: Date.now()
});
guide.inspectPlace('pavilion');
guide.open('knowledge'); // knowledge | gps | sharing | safety
// 不再使用时：guide.destroy();
```

`createGuide` 返回 `{ ready, element, setPosition, inspectPlace, open, destroy }`。`ready` 是 Promise；位置在准备前会保留最后一次输入。`container` 控制挂载元素，默认 body；入口固定在角落，`offset: { right: 20, bottom: 24 }` 可调整位置，不启用拖拽。

`setPosition` 输入为 `{ coordinateSystem, point, source, timestamp, accuracy? }`。GPS 采用 `source:'gps'`，accuracy 单位为米。坐标类型不匹配且未配置转换时拒绝更新。宿主需持续更新模拟位置；停更30秒后失效。

可选回调 `onPosition(position)` 返回校准后的 GPS 位置，`onGPSMode(active, valid)` 报告定位状态，`onZones(zones, space)` 返回已确认限制区，`onNearby(place)` 返回附近地点，`onError(message)` 报告连接错误。

iframe 通过带版本、实例标识的消息与宿主通信，同时校验 origin 和来源窗口，目标来源不使用通配符。只有公开、不带凭据的 SDK 文件允许跨来源导入；内容与管理 API 保持同来源。GPS 由用户点击后在宿主 SDK 中授权采集，不依赖跨来源 iframe 的定位权限。

没有宿主导航时只提供方向、距离和地图定位，不把直线当作可通行道路。第三方地图、全景或三维场景只需实现位置与点选适配，无需改写核心。

## 数据与接口

所有实体在空间内部独立：

```text
GET  /api/v1/spaces
GET  /api/v1/spaces/:spaceId/bundle
GET  /api/v1/spaces/:spaceId/offline-manifest
GET  /api/v1/admin/session                         本机管理令牌
POST /api/v1/admin/spaces                          {space} 或 {bundle}
GET  /api/v1/admin/research-config                  检索设置（不返回密钥）
POST /api/v1/admin/research-config                  {provider,language,apiKey?,clearKey?}
GET  /api/v1/spaces/:spaceId/admin/data
POST /api/v1/spaces/:spaceId/admin/places           地点
POST /api/v1/spaces/:spaceId/admin/cards            资料
POST /api/v1/spaces/:spaceId/admin/zones            区域
POST /api/v1/spaces/:spaceId/admin/remove           {kind,id}
POST /api/v1/spaces/:spaceId/admin/research         {placeIds,context}
GET  /api/v1/spaces/:spaceId/admin/research/:jobId
POST /api/v1/spaces/:spaceId/admin/research/:jobId/select   {placeId,candidateId}
POST /api/v1/spaces/:spaceId/admin/research/:jobId/cancel   {}
POST /api/v1/spaces/:spaceId/admin/publish          {ids}
POST /api/v1/spaces/:spaceId/room/join              {room}
GET  /api/v1/spaces/:spaceId/room?id=...            X-Guide-Session
POST /api/v1/spaces/:spaceId/room/position          {id,token,point,source}
POST /api/v1/spaces/:spaceId/room/note              {id,token,point,text}
POST /api/v1/spaces/:spaceId/room/remove-note       {id,token,noteId}
POST /api/v1/spaces/:spaceId/room/leave             {id,token}
```

管理接口需要 `X-Guide-Admin`；请求使用 JSON。完整空间包为 `{space, places, cards, zones}`。地点包含 id/name/point/radius；卡片关联 placeId，包含标题、摘要、正文、分类、时间、来源、资料标记及发布状态；区域使用 `geometry:{type:'circle',center,radius}` 或 `{type:'polygon',points}`。

导入会先显示目标标识与条目数量，点击明确的替换按钮后才替换同标识空间。存在关联卡片时不能删除地点。数据串行原子写入；备份整个 data 目录即可。

共享默认关闭，需要同空间与同房间码同时匹配。位置按约5米（地理坐标约10米）的尺度粗化，每4秒同步，最多12人；每人保留40个近期路径点、3条160字以内留言。停止共享移除位置与留言；失联会话70秒内清除，留言最长2小时。共享数据仅在内存，不保存到磁盘，不自动恢复共享。

离线包保存独立应用、指定空间的已发布资料和自备底图；收藏按空间保存。独立服务使用自己的 origin 和 service worker，不接管宿主页面或缓存校园模型。跨站嵌入缓存受浏览器策略影响，离线重开以独立游客页为准。多人共享及在线底图需要网络。

## 校园测试与验证

校园服务继续运行在4173；校园适配器从4180加载本服务。其他端口可通过校园网址参数 `guideServer=http://127.0.0.1:4180` 指定。原资料后台入口转到本服务的校园测试空间。场景模型编辑仍由原校园服务提供。

校园迁移工具在宿主项目的 `checks/guide-layer/migrate-campus.mjs`，不属于独立运行依赖。它保留原资料，一次性导入地点和卡片，再次运行不会覆盖已编辑内容。旧浏览器的两点校准值未跨来源复制，可在新后台重新录入。

在本目录运行 `npm test` 验证核心、模型解析与接口。在宿主根目录运行 `node checks/guide-layer/browser.mjs` 验证既有功能，运行 `node checks/guide-layer/import-browser.mjs` 验证模型导入、联网任务适配、草稿核对与发布；检索测试使用明确标注的模拟来源，测试不会把验收空间或资料写入正式数据。完整空间JSON导入上限8MB，其余管理请求上限2MB。
