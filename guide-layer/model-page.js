import {loadModelAsset} from './model-loader.js';
import {createModelViewer} from './model-viewer.js';
const root=document.getElementById('app'),id=new URLSearchParams(location.search).get('spaceId');document.body.classList.add('scene-page');
root.innerHTML=`<header class="scene-app-header"><a href="/" class="scene-app-brand"><span>◎</span><strong>迹间<small>3D 空间</small></strong></a><div class="scene-app-space"><span class="scene-app-tag">立体沙盘</span><h1 id="model-title">正在打开你的3D空间…</h1></div><div class="scene-app-actions"><span id="model-connection" role="status">正在读取模型</span><a href="/create">＋ 导入3D沙盘</a><button id="model-fit" aria-label="完整显示沙盘">↺</button><button id="model-fullscreen" aria-label="全屏">⛶</button></div></header><main id="model-stage" class="scene-app-stage"></main>`;
const $=id=>document.getElementById(id);let viewer;
try{
  const response=await fetch('/api/v1/spaces/'+encodeURIComponent(id)+'/bundle');if(!response.ok)throw Error('空间不存在');const bundle=await response.json();if(!bundle.space.model3d)throw Error('这个空间尚未导入3D模型');
  $('model-title').textContent=bundle.space.name;document.title=bundle.space.name+' · 立体沙盘';const res=await fetch('/api/v1/models/'+encodeURIComponent(bundle.space.model3d.assetId));if(!res.ok)throw Error('模型文件不存在，请重新导入');
  const model=await loadModelAsset(await res.json());viewer=createModelViewer($('model-stage'));viewer.setModel(model);root.dataset.ready='true';root.dataset.sceneMode='3d';$('model-connection').textContent=`● 3D沙盘已加载 · ${model.meshes} 个网格`;
  $('model-fit').onclick=()=>viewer.fit();$('model-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('model-stage').requestFullscreen();}catch{$('model-connection').textContent='当前环境未允许全屏';}};
}catch(e){$('model-connection').textContent=e.message;const p=document.createElement('p');p.className='model-error';p.textContent=e.message;$('model-stage').append(p);}
window.addEventListener('pagehide',()=>viewer?.destroy(),{once:true});
