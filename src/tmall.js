import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';
import { sources, tenants, limits } from './canteen-evidence.js';

const canvas = document.getElementById('view');
const status = document.getElementById('status');
const viewNames = {perspective:'建筑透视',front:'主立面',back:'后侧立面',left:'左侧立面',right:'右侧立面',north:'北侧 · 底图推定',east:'东侧 · 底图推定',south:'南侧 · 底图推定',west:'西侧 · 底图推定',top:'屋顶俯视',bottom:'基底仰视',stairs:'左前凹入楼梯',section:'正面剖视'};
const structureNames = {complete:'完整结构',section:'剖开观察',exploded:'楼层分离'};
const sourceMap = new Map(sources.map(source => [source.id, source]));

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

for (const tenant of tenants) {
  const item = node('li');
  const row = node('div', 'tenant-top');
  row.append(node('span', 'tenant-name', tenant.name), node('span', 'tenant-category', tenant.category));
  const source = sourceMap.get(tenant.sourceId);
  const location = tenant.location && tenant.location !== '未知' ? `${tenant.location}；楼层待核实` : '楼层、铺位待核实';
  item.append(row, node('small', '', location));
  if (tenant.status) item.append(node('small', 'tenant-status', tenant.status));
  if (source) item.title = `${source.title}（${source.date}）`;
  document.getElementById('tenant-list').append(item);
}
document.getElementById('tenant-count').textContent = `· ${tenants.length}`;

for (const source of sources) {
  const item = node('li');
  const link = node('a', '', `${source.title} ↗`);
  link.href = source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  item.append(link, node('small', '', [source.publisher, source.date].filter(Boolean).join(' · ')));
  document.getElementById('source-list').append(item);
}
for (const limit of limits) document.getElementById('limits-list').append(node('li', '', typeof limit === 'string' ? limit : limit.text || limit.description));

const workspace = document.getElementById('workspace');
const evidenceToggle = document.getElementById('toggle-evidence');
evidenceToggle.addEventListener('click', () => {
  const collapsed = workspace.dataset.collapsed !== 'true';
  workspace.dataset.collapsed = String(collapsed);
  evidenceToggle.setAttribute('aria-expanded', String(!collapsed));
  evidenceToggle.textContent = collapsed ? '展开资料' : '收起资料';
});

try {
  const published = await loadPublished();
  const viewport = studioViewport(canvas);
  viewport.load(getPlace('canteen'), 'canteen', {...defaults(false), ...published.canteen});
  status.hidden = true;
  function view(name) {
    viewport.view(name);
    document.getElementById('view-label').textContent = viewNames[name] || viewNames.perspective;
    document.querySelectorAll('button[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === name)));
  }
  function structure(mode) {
    viewport.structure(mode);
    if (mode === 'section') view('section');
    else if (canvas.dataset.view === 'section') view('perspective');
    document.getElementById('structure-label').textContent = structureNames[mode];
    document.querySelectorAll('[data-structure]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.structure === mode)));
  }
  function openView() {
    const target = location.hash.slice(1);
    const [angle,mode] = target.split('/');
    if (angle === 'section' || angle === 'exploded') {
      structure(angle);
      if (angle === 'exploded') view('perspective');
    } else {
      structure(Object.hasOwn(structureNames, mode) ? mode : 'complete');
      view(Object.hasOwn(viewNames, angle) ? angle : 'perspective');
    }
  }
  function saveView() {
    const angle = canvas.dataset.view;
    const mode = document.querySelector('[data-structure][aria-pressed=true]').dataset.structure;
    const hash = angle + (mode === 'complete' || mode === angle ? '' : '/' + mode);
    history.replaceState(null,'',location.pathname + location.search + (hash === 'perspective' ? '' : '#' + hash));
  }
  openView();
  window.addEventListener('hashchange', openView);
  document.querySelectorAll('button[data-view]').forEach(button => button.addEventListener('click', () => {view(button.dataset.view);saveView();}));
  document.querySelectorAll('[data-structure]').forEach(button => button.addEventListener('click', () => {structure(button.dataset.structure);saveView();}));
  document.getElementById('reset').addEventListener('click', () => {structure('complete');view('perspective');saveView();});
  window.addEventListener('pagehide', () => viewport.dispose(), {once:true});
} catch (error) {
  status.hidden = false;
  status.textContent = '二食堂模型载入失败，请刷新重试。';
  console.error(error);
}
