export function createCameraTour(camera, controls, presets, onPreset) {
  let current = null;
  let enabled = false;
  let index = 0;
  const order = ['overview', 'gate', 'library', 'teachingPair', 'stadium', 'lake', 'dorm'].filter(key => presets[key]);
  function visit(key, duration = 5) {
    const p = presets[key]; if (!p) return;
    current = { from: camera.position.clone(), to: p.position.clone(), targetFrom: controls.target.clone(), targetTo: p.target.clone(), elapsed: 0, duration };
    onPreset(key);
  }
  function toggle(value = !enabled) {
    enabled = value;
    if (enabled) { index = 0; visit(order[index]); }
    else current = null;
  }
  function update(dt) {
    if (!current) return;
    current.elapsed += dt;
    const u = Math.min(current.elapsed / current.duration, 1);
    const ease = u * u * (3 - 2 * u);
    camera.position.lerpVectors(current.from, current.to, ease);
    controls.target.lerpVectors(current.targetFrom, current.targetTo, ease);
    if (u >= 1) {
      if (!enabled) current = null;
      else { index = (index + 1) % order.length; visit(order[index], 4.8); }
    }
  }
  function interrupt() { enabled = false; current = null; }
  return { visit, toggle, update, interrupt, get enabled() { return enabled; }, get transitioning() { return current !== null; } };
}
