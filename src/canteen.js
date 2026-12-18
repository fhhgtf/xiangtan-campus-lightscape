import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';

const canvas = document.getElementById('view');
const status = document.getElementById('status');
try {
  const published = await loadPublished();
  const viewport = studioViewport(canvas);
  viewport.load(getPlace('southDining'), 'southDining', {
    ...defaults(false), ...published.southDining,
  });
  status.hidden = true;
  function view(name) {
    viewport.view(name);
    document.querySelectorAll('[data-view]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.view === name));
    });
  }
  const initial=location.hash.slice(1);
  view(['entry','west'].includes(initial)?initial:'perspective');
  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => view(button.dataset.view));
  });
  document.getElementById('reset').addEventListener('click', () => view('perspective'));
  window.addEventListener('pagehide', () => viewport.dispose(), { once: true });
} catch (error) {
  status.hidden = false;
  status.textContent = '一食堂载入失败，请刷新重试。';
  console.error(error);
}
