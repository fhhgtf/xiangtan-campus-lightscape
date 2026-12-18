export async function mountCampus(container,flat,toast,refresh){
  const stage=container.parentElement,key='guide:campus-test:detached';
  const config=await fetch('/assets/campus.json').then(r=>r.json()).catch(()=>null);
  const bar=document.createElement('div');bar.className='campus-mount';
  bar.innerHTML=`<span role="status"></span>
    <div class="scene-tools">
      <select aria-label="选择三维镜头"><option value="overview">校园全景</option><option value="gate">南校门</option><option value="library">图书馆</option><option value="teaching3">第三教学楼</option><option value="training">吉时雨</option><option value="stadium">运动场</option><option value="lake">理工湖</option><option value="dorm">宿舍区</option></select>
      <div class="scene-hours" role="group" aria-label="场景光线"><button data-hour="12" aria-pressed="true">日间</button><button data-hour="18" aria-pressed="false">黄昏</button><button data-hour="21" aria-pressed="false">夜景</button></div>
      <button id="reset-camera" title="重置三维视角" aria-label="重置三维视角"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/></svg></button>
    </div>
    <button type="button" id="campus-retry" hidden>重试</button><button type="button" id="campus-toggle"></button>`;
  stage.before(bar);
  const [status,tools,retry,toggle]=bar.children;
  const lens=tools.querySelector('select');
  const hours=tools.querySelectorAll('[data-hour]');
  let frame,planar,timer,instance,url,pending,ready=false,knowledgeMode=false;
  function post(action,payload){
    frame?.contentWindow?.postMessage({channel:'jijian-scene',version:1,instance,action,...payload},url.origin);
  }
  function selectView(view){
    lens.value=view;
    if(ready)post('view',{view});else pending=view;
  }
  function selectHour(hour){
    hours.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.hour===hour)));
    if(ready)post('light',{hour:Number(hour)});
  }
  function setKnowledgeMode(enabled){
    knowledgeMode=!!enabled;
    if(ready)post('knowledge-mode',{enabled:knowledgeMode});
  }
  lens.onchange=()=>selectView(lens.value);
  tools.querySelector('#reset-camera').onclick=()=>selectView('overview');
  hours.forEach(button=>button.onclick=()=>selectHour(button.dataset.hour));
  function receive(e){
    const d=e.data;
    if(!frame||e.source!==frame.contentWindow||e.origin!==url.origin||d?.channel!=='jijian-scene'||d.instance!==instance||d.version!==1||!['ready','state'].includes(d.action)||d.cameraType!=='PerspectiveCamera'||d.guideEnabled!==false)return;
    if(!ready){ready=true;clearTimeout(timer);retry.hidden=true;status.textContent='●  3D 校园';container.dataset.ready='true';if(pending)selectView(pending);pending=null;selectHour(tools.querySelector('[aria-pressed=true]').dataset.hour);setKnowledgeMode(knowledgeMode);}
  }
  function clear(){clearTimeout(timer);frame?.remove();frame=null;ready=false;planar?.destroy();planar=null;container.replaceChildren();delete container.dataset.ready;}
  function switchMode(enabled){
    clear();stage.classList.toggle('campus-active',enabled);retry.hidden=true;pending=null;
    tools.hidden=!enabled;lens.value='overview';selectHour('12');
    toggle.textContent=enabled?'卸下沙盘':'接入 3D 沙盘';
    document.getElementById('location-status').textContent=enabled?'自由探索 · 选择资料可切换校园视角':'自由探索 · 点选地图上的地点';
    if(!enabled){status.textContent='';planar=flat();return;}
    status.textContent='正在接入校园…';
    if(!config){status.textContent='接入配置暂不可用';retry.hidden=false;return;}
    url=new URL(config.url);instance=crypto.randomUUID();
    for(const [k,v] of Object.entries({guide:'off',sceneEmbed:'1',sceneControls:'external',sceneParent:location.origin,sceneInstance:instance}))url.searchParams.set(k,v);
    frame=document.createElement('iframe');frame.id='campus-scene';frame.title='湘潭理工学院 · 立体校园沙盘';frame.allowFullscreen=true;frame.src=url.href;
    container.append(frame);
    timer=setTimeout(()=>{status.textContent='校园服务未连接';retry.hidden=false;},45000);
  }
  const params=new URL(location.href);let enabled=true;
  try{if(params.searchParams.get('attach')==='campus'){localStorage.removeItem(key);params.searchParams.delete('attach');history.replaceState(null,'',params);}enabled=localStorage.getItem(key)!=='1';}catch{}
  toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem(key,enabled?'0':'1');}catch{}switchMode(enabled);refresh();};
  retry.onclick=()=>config?switchMode(true):location.reload();
  window.addEventListener('message',receive);switchMode(enabled);
  return {
    get isCampus(){return enabled;},
    knowledgeMode:setKnowledgeMode,
    select(id){if(planar)return planar.select(id);if(!frame)return;
      const view=id==='dorm-5'?'dorm':id;
      if(!['gate','library','teaching3','training','stadium','dorm','lake'].includes(view)){toast('该地点暂未配置校园镜头');return;}
      selectView(view);
    },
    replace(b){planar?.replace(b);},position(...args){planar?.position(...args);},peers(data){planar?.peers(data);},resize(){planar?.resize();},
    destroy(){clear();window.removeEventListener('message',receive);bar.remove();stage.classList.remove('campus-active');}
  };
}
