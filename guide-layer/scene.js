const root=document.getElementById('app');document.body.classList.add('scene-page');document.title='迹间 · 校园3D网页接入';
const config=await (await fetch('/assets/campus.json')).json();
const campus=new URL(config.url);campus.searchParams.set('guide','off');campus.searchParams.set('sceneEmbed','1');campus.searchParams.set('sceneParent',location.origin);
const instance=crypto.randomUUID();campus.searchParams.set('sceneInstance',instance);
root.innerHTML=`<header class="scene-app-header"><a href="/" class="scene-app-brand"><span>◎</span><strong>迹间<small>3D 空间</small></strong></a><div class="scene-app-space"><span class="scene-app-tag">网页接入</span><h1>湘潭理工学院 · 校园漫游</h1></div><div class="scene-app-actions"><span id="scene-connection" role="status">正在加载立体校园…</span><button id="detach" class="mount-action">移除接入</button><a id="campus-original" target="_blank" rel="noopener">独立打开 ↗</a><button id="scene-reload" aria-label="重新加载校园场景">↻</button><button id="scene-fullscreen" aria-label="全屏查看3D校园">⛶</button></div></header><main class="scene-app-stage"><iframe id="campus-scene" title="湘潭理工学院可交互3D校园" allow="fullscreen" allowfullscreen></iframe><section id="scene-unavailable" hidden><span>◎</span><h2>正在连接校园场景</h2><p>请确认校园服务已在本机4173端口运行，然后重新连接。</p><button id="scene-reconnect">重新连接</button></section><section id="detached" hidden><h2>尚未接入沙盘</h2><p>原校园网页可继续独立运行。</p><div><button id="attach">重新接入校园</button> <button id="choose-package">导入接入包</button></div><input id="package" type="file" accept=".zip,.json" hidden><p id="package-status" role="status"></p></section></main>`;
const $=id=>document.getElementById(id),frame=$('campus-scene');$('campus-original').href=config.url;
const key='jijian:campus:detached',stage=frame.parentElement;
let timeout,ready=false,disposed=false;
function mounted(value){
  for(const id of ['detach','scene-reload','scene-fullscreen'])$(id).hidden=!value;
  $('detached').hidden=value;
  if(value){localStorage.removeItem(key);stage.prepend(frame);load();return;}
  localStorage.setItem(key,'1');clearTimeout(timeout);frame.remove();frame.removeAttribute('src');
  ready=false;root.dataset.ready='false';delete root.dataset.camera;delete root.dataset.sceneMode;
  $('scene-unavailable').hidden=true;$('scene-connection').textContent='已断开';
}
$('detach').onclick=()=>mounted(false);
$('attach').onclick=()=>mounted(true);
$('choose-package').onclick=()=>$('package').click();
$('package').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  try{
    // Only read the small, uncompressed first manifest. Never execute files from a ZIP.
    const data=await file.slice(0,8192).arrayBuffer(),view=new DataView(data),decode=b=>new TextDecoder().decode(b);
    let manifest=data;
    if(view.getUint32(0,true)===0x04034b50){
      const size=view.getUint32(18,true),end=30+view.getUint16(26,true),start=end+view.getUint16(28,true);
      if(view.getUint16(8,true)!==0||decode(data.slice(30,end))!=='campus.json'||start+size>data.byteLength)throw Error();
      manifest=data.slice(start,start+size);
    }
    const parsed=JSON.parse(decode(manifest));
    if(parsed.type!==config.type||parsed.version!==config.version||parsed.url!==config.url)throw Error();
    $('package-status').textContent='';mounted(true);
  }catch{$('package-status').textContent='请选择湘潭理工学院的独立校园漫游 ZIP 或 campus.json。';}
};
function load(){ready=false;root.dataset.ready='false';$('scene-unavailable').hidden=true;$('scene-connection').textContent='正在加载立体校园…';clearTimeout(timeout);frame.src=campus.href;timeout=setTimeout(()=>{if(!ready){$('scene-unavailable').hidden=false;$('scene-connection').textContent='场景尚未就绪';}},60000);}
const send=action=>frame.contentWindow?.postMessage({channel:'jijian-scene',version:1,instance,action},campus.origin);
frame.onload=()=>send('hello');
function receive(e){const d=e.data;if(!frame.isConnected||disposed||e.source!==frame.contentWindow||e.origin!==campus.origin||!d||d.channel!=='jijian-scene'||d.version!==1||d.instance!==instance)return;if(['ready','state'].includes(d.action)){if(d.cameraType!=='PerspectiveCamera'||d.guideEnabled!==false)return;ready=true;clearTimeout(timeout);root.dataset.ready='true';root.dataset.sceneMode='3d';root.dataset.camera=JSON.stringify({position:d.position,target:d.target});$('scene-connection').textContent='● 3D场景已接入';$('scene-unavailable').hidden=true;}}
window.addEventListener('message',receive);$('scene-reload').onclick=load;$('scene-reconnect').onclick=load;
$('scene-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.scene-app-stage').requestFullscreen();}catch{$('scene-connection').textContent='当前环境未允许全屏，可独立打开场景。';}};
window.addEventListener('pagehide',()=>{clearTimeout(timeout);});
if(new URLSearchParams(location.search).get('attach')==='campus'){localStorage.removeItem(key);history.replaceState(null,'','/scene');}
mounted(localStorage.getItem(key)!=='1');
