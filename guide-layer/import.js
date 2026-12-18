import {parsePlaceList} from './model-import.js';
import {packModelFiles} from './model-asset.js';
import {loadModelAsset,disposeModel} from './model-loader.js';
import {createModelViewer} from './model-viewer.js';
import {createMap} from './map.js';
import {validPoint} from './core.js';
const $=id=>document.getElementById(id);let token='',model=null,rows=[],map=null,active=-1,busy=false,loading=false,generation=0;
const message=text=>$('import-status').textContent=text,coordinateSystem=()=>$('coordinate-system').value;
async function api(route,body){const r=await fetch('/api/v1/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Guide-Admin':token},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'请求失败');return d;}
const pointText=p=>p?p.map(v=>+v.toFixed(5)).join(', '):'';
function parsePoint(value){const p=value.split(/[,，]/).map(s=>s.trim()?Number(s):NaN);return validPoint(p,coordinateSystem())?p:null;}
function getSpace(){const geo=coordinateSystem()==='wgs84';return {id:'preview',name:'空间预览',coordinateSystem:coordinateSystem(),metersPerUnit:Number($('model-scale').value)||1,center:geo?(parsePoint($('center-value').value)||[112.9388,28.2282]):model?.center||[0,0],...(!geo?{bounds:structuredClone(model?.bounds||[[-100,-100],[100,100]])}:{}),allowedOrigins:[],anchors:[]};}
const events={onSelect:id=>{active=Number(id.slice(4));highlight();},onPoint:p=>{if(active<0||!rows[active])return;rows[active].point=p.map(v=>+v.toFixed(7));rows[active].nodeId='';active=-1;renderRows();message('地点位置已设置，可继续保存。');}};
function drawMap(rebuild=false){const bundle={space:getSpace(),places:rows.map((r,i)=>({...r,id:'row-'+i,radius:20})).filter(r=>r.included&&r.point),cards:[],zones:[]};if(rebuild||!map){map?.destroy();map=coordinateSystem()==='local'?createModelViewer($('import-map'),events):createMap($('import-map'),bundle,events);if(coordinateSystem()==='local'&&model)map.setModel(model);}map.replace(bundle);}
function highlight(){for(const tr of $('place-rows').children)tr.classList.toggle('active',Number(tr.dataset.index)===active);}
function summary(){const chosen=rows.filter(r=>r.included),matched=chosen.filter(r=>r.point).length;$('matching-summary').textContent=chosen.length?'选用 '+chosen.length+' 个地点 · '+matched+' 个已有坐标 · '+(chosen.length-matched)+' 个待定位':model?model.meshes+' 个3D网格 · '+model.triangles.toLocaleString()+' 个三角面':'导入后可旋转、缩放、平移查看完整沙盘。';$('place-empty').hidden=!!rows.length;}
function renderRows(){
  $('place-rows').replaceChildren();for(const [i,row]of rows.entries()){
    const tr=document.createElement('tr');tr.dataset.index=i;const check=document.createElement('input');check.type='checkbox';check.checked=row.included;check.setAttribute('aria-label','选用'+row.name);check.onchange=()=>{row.included=check.checked;summary();drawMap();};
    const name=document.createElement('input');name.value=row.name;name.maxLength=100;name.setAttribute('aria-label','地点名称');name.oninput=()=>{row.name=name.value;drawMap();};
    const select=document.createElement('select'),none=document.createElement('option');none.value='';none.textContent='手动定位';select.append(none);for(const node of model?.nodes||[]){const o=document.createElement('option');o.value=node.id;o.textContent=node.name;select.append(o);}select.value=row.nodeId;select.onchange=()=>{const n=model?.nodes.find(n=>n.id===select.value);row.nodeId=n?.id||'';if(n)row.point=[...n.point];renderRows();};
    const coords=document.createElement('input');coords.value=pointText(row.point);coords.placeholder='点击右侧定位';coords.setAttribute('aria-label',row.name+'坐标');coords.onchange=()=>{row.point=parsePoint(coords.value);renderRows();};
    const locate=document.createElement('button');locate.type='button';locate.textContent=row.point?'已定位 · 调整':'点选3D定位';locate.className=row.point?'match-ok':'match-needed';locate.onclick=()=>{active=i;highlight();message('点击模型表面，为 '+row.name+' 设置位置。');};
    for(const el of [check,name,select,coords,locate]){const td=document.createElement('td');td.append(el);tr.append(td);}$('place-rows').append(tr);
  }summary();highlight();drawMap();
}
function analyse(){rows=parsePlaceList($('place-lines').value,coordinateSystem()==='local'?model?.nodes||[]:[]).map(r=>({...r,point:validPoint(r.point,coordinateSystem())?r.point:null,included:true}));if(rows.length>500)throw Error('每次最多导入500个地点');active=-1;renderRows();message(rows.length?'地点已匹配，可核对位置；保存沙盘不必开启导览。':'可以直接保存整个3D沙盘，不必填写地点。');}
function setLoading(value){loading=value;for(const id of ['save-project','save-research','load-campus','up-axis'])$(id).disabled=value;$('remove-model').disabled=value;}
async function importAsset(asset){const own=++generation;setLoading(true);$('model-status').textContent='正在加载实际3D网格与材质…';try{const next=await loadModelAsset(asset);if(own!==generation){disposeModel(next.root);return;}model=next;map?.setModel?.(model);$('model-status').textContent=model.fileName+' · '+model.meshes+' 个3D网格 · '+model.nodes.length+' 个命名节点。'+model.warnings.join('；');$('remove-model').hidden=false;if(!$('project-name').value)$('project-name').value=model.fileName.replace(/\.[^.]+$/,'');rows=[];renderRows();message('完整3D沙盘已载入，确认后可直接保存打开。');}catch(e){$('model-status').textContent=e.message;message('本次导入未完成，请检查格式与配套文件。');}finally{if(own===generation)setLoading(false);}}
async function readModel(){const files=$('model-files').files;if(!files.length)return;try{setLoading(true);await importAsset(await packModelFiles(files,{upAxis:$('up-axis').value}));}catch(e){setLoading(false);$('model-status').textContent=e.message;}}
$('model-files').onchange=readModel;$('up-axis').onchange=()=>{if($('model-files').files.length)void readModel();else if(model)void importAsset({...model.asset,upAxis:$('up-axis').value});};
$('remove-model').onclick=()=>{generation++;map.setModel?.(null);model=null;rows=[];$('model-files').value='';$('remove-model').hidden=true;$('model-status').textContent='已移除模型，可重新导入完整3D沙盘。';renderRows();};
$('places-file').onchange=async()=>{const f=$('places-file').files[0];if(!f)return;if(f.size>500000){message('地点文件请控制在500KB内');return;}$('place-lines').value=await f.text();};$('analyse-places').onclick=()=>{try{analyse();}catch(e){message(e.message);}};
$('coordinate-system').onchange=()=>{if(model){model=null;$('model-files').value='';$('remove-model').hidden=true;$('model-status').textContent='坐标类型已切换，需要时请重新导入模型。';}const geo=coordinateSystem()==='wgs84';$('model-section').hidden=geo;$('scale-label').hidden=geo;$('geo-center').hidden=!geo;$('coordinate-title').textContent=geo?'经度 / 纬度':'坐标 X / Z';rows=[];active=-1;drawMap(true);renderRows();};$('center-value').onchange=()=>drawMap(true);
$('fit-preview').onclick=()=>{if(map.fit)map.fit();else if(coordinateSystem()==='wgs84')map.map.setView([getSpace().center[1],getSpace().center[0]],14);};$('fullscreen-preview').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('import-map').requestFullscreen();}catch{message('当前环境未允许全屏。');}};
$('load-campus').onclick=()=>location.assign('/?spaceId=campus-test&attach=campus');
$('create-form').onsubmit=async e=>{
  e.preventDefault();if(busy||loading)return;const doResearch=e.submitter?.id==='save-research';busy=true;for(const id of ['save-project','save-research'])$(id).disabled=true;
  try{if(!token)throw Error('请从服务器本机打开此页面');if(!rows.length&&$('place-lines').value.trim())analyse();const chosen=rows.filter(r=>r.included);if(!model&&!chosen.length)throw Error('请先导入3D沙盘，或录入地点');if(chosen.some(r=>!r.name.trim()||!r.point||!validPoint(r.point,coordinateSystem())))throw Error('请为选用的每个地点填写名称和有效坐标');if(doResearch&&(!chosen.length||chosen.length>100))throw Error('联网资料需要先匹配1至100个地点');
    const s={...getSpace(),id:'space-'+crypto.randomUUID().slice(0,12),name:$('project-name').value.trim(),researchContext:$('project-context').value.trim(),description:model?'完整3D沙盘 · 自由查看':'独立空间',isExample:false};
    if(model){message('正在将完整3D模型与贴图保存到本机…');s.model3d=await api('admin/models',{asset:model.asset});}else if(s.coordinateSystem==='local')for(const r of chosen)for(let i=0;i<2;i++){s.bounds[0][i]=Math.min(s.bounds[0][i],r.point[i]-20);s.bounds[1][i]=Math.max(s.bounds[1][i],r.point[i]+20);}
    const places=chosen.map((r,i)=>({id:'place-'+(i+1),name:r.name.trim(),point:r.point,radius:30})),cards=chosen.flatMap((r,i)=>r.content?[{id:'note-'+(i+1),placeId:places[i].id,type:'笔记',title:(r.name+' · 我的资料').slice(0,100),summary:r.content.slice(0,200),body:r.content,sourceLabel:'用户提供',verification:'pending',status:'draft'}]:[]);
    await api('admin/spaces',{bundle:{space:s,places,cards,zones:[]},createOnly:true});localStorage.setItem('guide:last-space',s.id);localStorage.setItem('guide:hide-examples','1');location.assign(doResearch?'/research?spaceId='+s.id:model?'/scene?spaceId='+s.id:'/admin?spaceId='+s.id);
  }catch(err){message(err.message);}finally{busy=false;for(const id of ['save-project','save-research'])$(id).disabled=false;}
};
try{drawMap();}catch(e){message('3D渲染初始化失败：'+e.message);}
api('admin/session').then(d=>{token=d.token;message('本机服务已连接 · 导入3D沙盘后可直接保存。');}).catch(e=>{message(e.message);for(const id of ['save-project','save-research'])$(id).disabled=true;});
window.addEventListener('pagehide',()=>{generation++;map?.destroy();},{once:true});
