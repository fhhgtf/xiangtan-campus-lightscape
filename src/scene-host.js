import { createSceneAnalysis } from './scene-analysis.js';

import { createTeachingBook } from './teaching-book.js';
export function createSceneHost({canvas,camera,controls,visit,setHour,setTheme,scene,campus}) {
  const params=new URLSearchParams(location.search),embedded=params.get('sceneEmbed')==='1',instance=params.get('sceneInstance');
  let parentOrigin='';try{const u=new URL(params.get('sceneParent'));if(['http:','https:'].includes(u.protocol)&&u.origin===params.get('sceneParent'))parentOrigin=u.origin;}catch{}
  const send=(action,payload={})=>{if(parentOrigin&&instance&&window.parent!==window)parent.postMessage({channel:'jijian-scene',version:1,instance,action,...payload},parentOrigin);};
  document.body.classList.add('scene-only');document.body.classList.toggle('scene-embedded',embedded);
  const host=document.createElement('section');host.className='scene-controls';host.setAttribute('aria-label','三维校园场景控制');
  host.innerHTML=`<header class="scene-title"><span class="scene-symbol">湘</span><div><strong>湘潭理工学院</strong><small>立体校园 · 自由查看</small></div><span class="scene-live">3D SCENE</span></header><div class="scene-toolbar"><div class="scene-views" role="group" aria-label="选择三维镜头"><button data-scene-view="overview" aria-pressed="true">校园全景</button><button data-scene-view="gate" aria-pressed="false">南校门</button><button data-scene-view="library" aria-pressed="false">图书馆</button><button data-scene-view="training" aria-pressed="false">吉时雨</button><button data-scene-view="stadium" aria-pressed="false">运动场</button><button data-scene-view="dorm" aria-pressed="false">宿舍区</button></div><div class="scene-light" role="group" aria-label="场景光线"><button data-scene-hour="12" aria-pressed="true">日间</button><button data-scene-hour="18" aria-pressed="false">黄昏</button><button data-scene-hour="21" aria-pressed="false">夜景</button></div><button id="scene-reset" aria-label="重置三维视角">↺</button></div><p class="scene-gesture">左键旋转 · 滚轮缩放 · 右键或按住滚轮平移<span>触屏：单指旋转 · 双指缩放与平移</span></p>`;
  if(!embedded || params.get('sceneControls')!=='external') document.querySelector('.scene-frame').append(host);
  const book = createTeachingBook(canvas,{knowledgeOnly:embedded});
  const analysis = createSceneAnalysis({scene,campus,camera,canvas,host,visit:view});
  function view(key,options={}){if(typeof key!=='string'||!key)return;visit(key);book(key,{force:options.showCard===true});host.querySelectorAll('[data-scene-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sceneView===key)));}
  function light(hour){if(![12,18,21].includes(hour))return;setHour(hour);setTheme(hour===18?'warm':'cool');host.querySelectorAll('[data-scene-hour]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sceneHour===hour)));}
  host.querySelectorAll('[data-scene-view]').forEach(b=>b.onclick=()=>view(b.dataset.sceneView));host.querySelectorAll('[data-scene-hour]').forEach(b=>b.onclick=()=>light(+b.dataset.sceneHour));host.querySelector('#scene-reset').onclick=()=>view('overview');
  let ready=false,last=0,lastPose='';
  const state=()=>({cameraType:camera.type,position:camera.position.toArray(),target:controls.target.toArray(),fov:camera.fov,sceneName:'湘潭理工学院',mode:'3d',guideEnabled:false});
  const receive=e=>{const d=e.data;if(e.source!==parent||e.origin!==parentOrigin||!d||d.channel!=='jijian-scene'||d.version!==1||d.instance!==instance)return;if(d.action==='hello'){if(ready)send('ready',state());}if(d.action==='reset')view('overview');if(d.action==='view')view(d.view);if(d.action==='light')light(d.hour);if(d.action==='knowledge-mode')book.setKnowledgeMode(embedded&&d.enabled===true);};
  window.addEventListener('message',receive);
  controls.addEventListener('start',()=>host.querySelectorAll('[data-scene-view]').forEach(b=>b.setAttribute('aria-pressed','false')));
  if(params.get('hour')===null)light(12);
  canvas.dataset.experience='3d';canvas.dataset.cameraType=camera.type;canvas.dataset.guideEnabled='false';
  const disposed=()=>window.removeEventListener('message',receive);window.addEventListener('pagehide',disposed,{once:true});
  return {view,select:book,update(){analysis.update();},afterRender(now){if(!ready){ready=true;canvas.dataset.sceneReady='true';send('ready',state());}if(now-last>500){const s=state(),pose=JSON.stringify([...s.position,...s.target].map(v=>Math.round(v*100)/100));if(pose!==lastPose){lastPose=pose;send('state',s);}last=now;}}};
}
