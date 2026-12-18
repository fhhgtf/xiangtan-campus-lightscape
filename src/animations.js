import { createActors } from './actors.js';

export function createAnimationSystem(scene, campus) {
  const actors = campus.options?.actors ? createActors(scene) : null;
  let elapsed = 0;
  let paused = false;
  return {
    get paused() { return paused; },
    setPaused(value) { paused = Boolean(value); },
    update(delta, camera) {
      if (paused) { campus.grass?.update(elapsed,camera); campus.nightStyle?.update(elapsed,camera); return; }
      elapsed += Math.min(delta, .05);
      campus.water?.update(elapsed);
      campus.trees?.updateWind(elapsed);
      campus.grass?.update(elapsed,camera);
      campus.nightStyle?.update(elapsed,camera);
      campus.fountain?.update(elapsed);
      actors?.update(elapsed, delta, false);
    },
  };
}
