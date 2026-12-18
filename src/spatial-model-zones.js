import { CAMPUS } from './layout.js';
export const MODEL_ZONES = [{ id: 'model-lake-water', name: '理工湖水面 · 模型避让', kind: 'restricted', points: CAMPUS.lake.shoreline.map(p => [p[0] + CAMPUS.lake.x, p[1] + CAMPUS.lake.z]), reason: '导览沿岸边道路行走，不穿越模型水面。此项是模型几何避让，不代表学校发布的禁区。', confirmed: false, enabled: true, origin: 'model' }];
