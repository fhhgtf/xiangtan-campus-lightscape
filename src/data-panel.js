export function createDataPanel() {
  const $ = id => document.getElementById(id);
  const panel = $('info-panel');
  const independentLink = document.createElement('a');
  independentLink.className = 'text-link';
  independentLink.target = '_blank';
  independentLink.rel = 'noopener';
  independentLink.textContent = '打开独立网页 ↗';
  independentLink.hidden = true;
  const introLink = $('open-intro-card');
  if (introLink) panel.insertBefore(independentLink, introLink);
  function select(item) {
    $('landmark-category').textContent = item.category;
    $('landmark-title').textContent = item.name;
    $('landmark-en').textContent = item.en;
    $('landmark-description').textContent = item.description;
    independentLink.hidden = item.id !== 'rainCourt';
    if (item.id === 'rainCourt') independentLink.href = 'rain-court.html';
    panel.classList.remove('is-closed');
    $('floor-panel').classList.toggle('is-visible', item.id === 'teaching');
  }
  function toast(message) {
    const el = $('toast'); el.textContent = message; el.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.hidden = true; }, 2100);
  }
  return { select, toast };
}
