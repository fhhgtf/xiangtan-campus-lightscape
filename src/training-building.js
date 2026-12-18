import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';

const canvas = document.getElementById('view');
const status = document.getElementById('status');
const title = document.getElementById('building-title');
const editLink = document.getElementById('edit-link');
const names = { both: '实训楼', westSports: '实训楼西楼', westSportsEast: '实训楼东楼' };
try {
  const published = await loadPublished();
  const viewport = studioViewport(canvas);
  const design = id => ({ ...defaults(false), ...published[id] });
  function loadBuilding(selection) {
    const id = selection === 'both' ? 'westSports' : selection;
    const current = canvas.dataset.view || 'perspective';
    viewport.load(getPlace(id), id, design(id), selection === 'both' ? design('westSportsEast') : undefined);
    view(current);
    title.textContent = names[selection];
    editLink.href = `scene-studio.html?id=${id}`;
    editLink.textContent = id === 'westSports' ? '编辑西楼 ↗' : '编辑东楼 ↗';
    document.querySelectorAll('[data-building]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.building === selection));
    });
  }
  const params = new URLSearchParams(location.search);
  const choice = params.get('building');
  loadBuilding(Object.hasOwn(names, choice) ? choice : 'both');
  if (['front','back','top','end'].includes(params.get('view'))) view(params.get('view'));
  status.hidden = true;
  function view(name) {
    viewport.view(name);
    document.querySelectorAll('button[data-view]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.view === name));
    });
  }
  document.querySelectorAll('button[data-view]').forEach(button => {
    button.addEventListener('click', () => view(button.dataset.view));
  });
  document.querySelectorAll('[data-building]').forEach(button => {
    button.addEventListener('click', () => loadBuilding(button.dataset.building));
  });
  document.getElementById('reset').addEventListener('click', () => view('perspective'));
  window.addEventListener('pagehide', event => { if (!event.persisted) viewport.dispose(); });
} catch (error) {
  status.hidden = false;
  status.textContent = '实训楼载入失败，请刷新重试。';
  console.error(error);
}
