import { studioViewport } from './scene-viewport.js';
import { places } from './scene-catalog.js';

export function showClassroom(rooms,active,published) {
  if(!active || document.querySelector('.classroom-viewer'))return;
  const dialog=document.createElement('dialog');dialog.className='classroom-viewer';
  dialog.setAttribute('aria-label','楼内教室');
  dialog.innerHTML=`<header><div><small>楼内空间 · 示意布局</small><strong></strong></div><select aria-label="选择已投放的教室"></select><button type="button">返回校园 ×</button></header><canvas aria-label="已投放的三维教室"></canvas><footer>拖动旋转 · 滚轮缩放</footer>`;
  dialog.querySelector('strong').textContent=places.get(active.parent).name;
  const select=dialog.querySelector('select'),canvas=dialog.querySelector('canvas');
  for(const r of rooms)select.add(new Option(`${r.floor}F · ${r.name}${r.sample?'（示意）':''}`,r.id));
  select.value=active.id;
  document.body.append(dialog);dialog.showModal();
  const viewport=studioViewport(canvas);
  function display(){
    const room=rooms.find(r=>r.id===select.value);
    viewport.load(room,room.id,published[room.id]);
  }
  select.onchange=display;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>{viewport.dispose();dialog.remove();};
  display();
}
