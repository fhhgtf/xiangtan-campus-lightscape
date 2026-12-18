// Keep movable HUD cards independent of the scene's orbit and navigation.
export function enableGuideCardDragging(host) {
  const storageKey = 'campus-guide-card-positions-v1';
  const desktop = matchMedia('(min-width: 761px)');
  const cards = [
    ['memory', '.egg-memory', '.guide-card-number', '从湘理出发'],
    ['building', '.egg-building', '.guide-card-number', '发现吉时雨'],
    ['sunset', '.egg-sunset', '.guide-card-number', '湖畔日落'],
    ['destination', '.guide-destination', '.guide-dest-kicker', '目的地'],
  ].map(([id, selector, handleSelector, name]) => {
    const card = host.querySelector(selector), handle = card.querySelector(handleSelector);
    const grip = document.createElement('span'); grip.className = 'guide-drag-grip';
    grip.textContent = '⠿'; grip.setAttribute('aria-hidden', 'true'); handle.append(grip);
    handle.setAttribute('role', 'button');
    handle.setAttribute('aria-label', `${name}卡片，方向键移动，Home键复位`);
    return { id, card, handle };
  });
  const saved = {};
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for (const { id } of cards) if (Number.isFinite(stored?.[id]?.x) && Number.isFinite(stored[id].y)) saved[id] = stored[id];
  } catch {}
  let dragging = null;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  function limits(card) {
    return { left: 10, top: 76, right: Math.max(10, host.clientWidth - card.offsetWidth - 10), bottom: Math.max(76, host.clientHeight - card.offsetHeight - 78) };
  }
  function position(entry, x, y) {
    const bounds = limits(entry.card);
    x = clamp(x, bounds.left, bounds.right); y = clamp(y, bounds.top, bounds.bottom);
    Object.assign(entry.card.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto', transform: 'none' });
    return { x, y, bounds };
  }
  function save(entry) {
    const bounds = limits(entry.card);
    saved[entry.id] = {
      x: clamp((entry.card.offsetLeft - bounds.left) / (bounds.right - bounds.left || 1), 0, 1),
      y: clamp((entry.card.offsetTop - bounds.top) / (bounds.bottom - bounds.top || 1), 0, 1),
    };
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
  }
  function reset(entry) {
    delete saved[entry.id];
    for (const key of ['left', 'top', 'right', 'bottom', 'transform']) entry.card.style.removeProperty(key);
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
  }
  function finish(event) {
    if (!dragging || (event && event.pointerId !== dragging.pointerId)) return;
    const active = dragging; dragging = null;
    active.card.classList.remove('is-dragging');
    if (active.moved) save(active);
    if (active.card.hasPointerCapture(active.pointerId)) active.card.releasePointerCapture(active.pointerId);
  }
  function restore() {
    finish();
    for (const entry of cards) {
      entry.handle.tabIndex = desktop.matches ? 0 : -1;
      entry.handle.title = desktop.matches ? '按住拖动，双击标题复位' : '';
      if (desktop.matches && saved[entry.id]) {
        const bounds = limits(entry.card), point = saved[entry.id];
        position(entry, bounds.left + point.x * (bounds.right - bounds.left), bounds.top + point.y * (bounds.bottom - bounds.top));
      } else for (const key of ['left', 'top', 'right', 'bottom', 'transform']) entry.card.style.removeProperty(key);
    }
  }
  for (const entry of cards) {
    const { card, handle } = entry;
    card.addEventListener('pointerdown', event => {
      if (!desktop.matches || event.button !== 0 || !event.isPrimary || event.target.closest('button, a, input, select')) return;
      const rect = card.getBoundingClientRect(), frame = host.getBoundingClientRect();
      dragging = { ...entry, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: rect.left - frame.left, top: rect.top - frame.top, moved: false };
      event.stopPropagation();
    });
    card.addEventListener('lostpointercapture', finish);
    handle.addEventListener('dblclick', event => { if (desktop.matches) { reset(entry); event.preventDefault(); } });
    handle.addEventListener('keydown', event => {
      if (!desktop.matches) return;
      if (event.key === 'Home') { reset(entry); event.preventDefault(); return; }
      const offset = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!offset) return;
      const rect = card.getBoundingClientRect(), frame = host.getBoundingClientRect(), step = event.shiftKey ? 1 : 10;
      position(entry, rect.left - frame.left + offset[0] * step, rect.top - frame.top + offset[1] * step);
      save(entry); event.preventDefault(); event.stopPropagation();
    });
  }
  window.addEventListener('pointermove', event => {
    if (!dragging || dragging.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragging.startX, dy = event.clientY - dragging.startY;
    if (!dragging.moved && Math.hypot(dx, dy) < 5) return;
    const { card } = dragging;
    if (!dragging.moved) { dragging.moved = true; card.classList.add('is-dragging'); card.setPointerCapture(event.pointerId); }
    position(dragging, dragging.left + dx, dragging.top + dy); event.preventDefault(); event.stopPropagation();
  }, { passive: false });
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  window.addEventListener('blur', () => finish());
  new ResizeObserver(restore).observe(host);
  restore();
}
