# 湘潭校园光影漫游

本仓库按**一个地点/项目一条**列出入口，避免把相邻楼宇、建筑与商户混写。

## 校园整体

- **整体校园漫游** — [`index.html`](index.html)
- **导览与空间编辑应用** — [`guide-layer/`](guide-layer/README.md)

## 教学楼与实训场所

| 项目 | 独立入口 | 说明 |
|---|---|---|
| **一教（第一教学楼）** | [`teaching-1.html`](teaching-1.html) | 独立建筑模型 |
| **二教（第二教学楼）** | [`teaching-2.html`](teaching-2.html) | 独立建筑模型 |
| **三教（第三教学楼）** | [`teaching-3.html`](teaching-3.html) | 独立建筑模型 |
| **五教（第五教学楼）** | [`teaching-5.html`](teaching-5.html) | 独立建筑模型 |
| **实训楼** | [`training-building.html`](training-building.html) | 一个项目，可切换整楼、东楼、西楼视图 |
| **吉时雨培训中心** | [在整体漫游中定位](index.html?landmark=training) · [场景编辑入口](scene-studio.html?id=training) | 单独地点，**不等同于实训楼** |
| **图书馆** | [`library.html`](library.html) | 独立建筑模型 |

## 食堂与商户

| 项目 | 独立入口 | 说明 |
|---|---|---|
| **一食堂** | [`canteen.html`](canteen.html) | 独立建筑模型 |
| **二食堂** | [`tmall.html`](tmall.html) | 建筑模型页 |
| **天猫超市** | [`tmall.html#tenant-list`](tmall.html#tenant-list) | 商户/品牌资料入口；是二食堂项目中的商户信息，不把商户名称当作另一栋楼 |

> **名称区分：**一教、二教、三教、五教各自独立；实训楼与吉时雨培训中心是两个不同地点；二食堂是建筑，天猫超市是页面所展示的商户/品牌资料。

## 本地运行

整体校园漫游：在仓库根目录执行 `node serve.mjs`，然后访问 <http://127.0.0.1:4180/>。

导览应用：进入 `guide-layer` 后执行 `npm start`，按终端提示访问本地地址。

`127.0.0.1` 是本机地址；GitHub 仓库公开并不会自动把本地项目部署成公网网站。
