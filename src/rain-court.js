import { studioViewport } from './scene-viewport.js';
import { getPlace, defaults } from './scene-catalog.js';
import { loadPublished } from './scene-edits.js';

const canvas=document.getElementById('view'),status=document.getElementById('status');
try {
 const published=await loadPublished(),viewport=studioViewport(canvas);
 viewport.load(getPlace('rainCourt'),'rainCourt',{...defaults(false),...published.rainCourt});
 status.hidden=true;
 function view(name){viewport.view(name);document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));}
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>view(b.dataset.view)));
 document.getElementById('reset').addEventListener('click',()=>view('perspective'));
 window.addEventListener('pagehide',()=>viewport.dispose(),{once:true});
} catch(error) { status.hidden=false;status.textContent='风雨篮球场载入失败，请刷新重试。';console.error(error); }
