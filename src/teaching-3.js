import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';

const canvas = document.getElementById('view');
const status = document.getElementById('status');
const id = canvas.dataset.building;
const place = getPlace(id);
try {
  const published = await loadPublished();
  const viewport = studioViewport(canvas);
  viewport.load(place, id, {
    ...defaults(false), ...published[id],
  });
  status.hidden = true;
  function view(name) {
    viewport.view(name);
    document.querySelectorAll('[data-view]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.view === name));
    });
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => view(button.dataset.view));
  });
  const initial = new URLSearchParams(location.search).get('view');
  if (Array.from(document.querySelectorAll('[data-view]')).some(b => b.dataset.view === initial)) view(initial);
  document.getElementById('reset').addEventListener('click', () => view('perspective'));
  window.addEventListener('pagehide', () => viewport.dispose(), { once: true });
} catch (error) {
  status.hidden = false;
  status.textContent = place.name + '载入失败，请刷新重试。';
  console.error(error);
}
