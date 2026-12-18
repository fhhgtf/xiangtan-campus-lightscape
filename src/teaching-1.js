import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';

const canvas = document.getElementById('view');
const status = document.getElementById('status');
try {
  const published = await loadPublished();
  const viewport = studioViewport(canvas);
  viewport.load(getPlace('teaching1'), 'teaching1', {
    ...defaults(false), ...published.teaching1,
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
  document.getElementById('reset').addEventListener('click', () => view('perspective'));
  window.addEventListener('pagehide', () => viewport.dispose(), { once: true });
} catch (error) {
  status.hidden = false;
  status.textContent = '一教载入失败，请刷新重试。';
  console.error(error);
}
