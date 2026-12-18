import { places, categories, bindings, getPlace, defaults, roleNames, ranges, roomId, roomList, targetOf, studioUrl, campusUrl } from './scene-catalog.js';
import { studioViewport } from './scene-viewport.js';

const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  if(cls) el.className=cls;
  return el;
};
const link=(place,text)=>Object.assign(node('a',text),{href:studioUrl(place.id)});
const params=new URLSearchParams(location.search);
const requested=params.get('id');
const place=getPlace(requested==='teaching2'?'teaching':requested ?? 'teaching1');
const parent=place?.room?places.get(place.parent):place;
const id=place?.id;
let token='',records={},published={},design,baseline,viewport,currentModel,filter='all',busy=false,ready=false,comparison=false,timer;
let level=place?.floor ?? 1;
const original=()=>defaults(place.room);
const record=()=>records[id] ?? {revision:0};
const dirty=()=>JSON.stringify(design)!==baseline;
const stamp=t=>new Date(t).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const title=p=>p.room?`${places.get(p.parent).name} · ${p.floor}F · ${p.name}`:p.name;
function notify(message,error=false,persist=false) {
  clearTimeout(timer);$('notice').textContent=message;$('notice').hidden=false;$('notice').classList.toggle('error',error);
  if(!persist) timer=setTimeout(()=>$('notice').hidden=true,3400);
}
async function api(url,body) {
  const res=await fetch(url,{cache:'no-store',method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Campus-Admin':token},body:body?JSON.stringify(body):undefined});
  if(res.status===404)throw Object.assign(Error('当前服务未载入场景接口，请重启本地校园服务。'),{legacy:true});
  const data=await res.json();
  if(!res.ok)throw Error(data.error || '保存失败，请重试');
  return data;
}
function remember(next) {
  records=next;
  published=Object.fromEntries(Object.entries(records).filter(([,r])=>r.published).map(([id,r])=>[id,r.published]));
}
function statusOf(key) {
  const r=records[key];
  if(!r)return '';
  return r.published && JSON.stringify(r.draft)===JSON.stringify(r.published)?'live':'draft';
}
const icons={
  '教学楼':'M3 21h18M5 21V7l8-4v18M13 9h6v12M8 10v1m0 3v1m8-2v1m0 3v1',
  '教学与实训':'M3 21h18M4 20V9h16v11M2 8l10-5 10 5M8 12v5m4-5v5m4-5v5',
  '食堂':'M5 3v6q0 4 3 4t3-4V3m-3 0v18M19 3q-5 4-4 11h4m0-11v18',
  '教室':'M3 4h18v13H3zM8 21l4-4 4 4M7 8h8M7 12h5',
  '其他':'M19 10q0 5-7 12Q5 15 5 10a7 7 0 0 1 14 0ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z'
};
function directory() {
  const q=$('search').value.trim().toLowerCase().replace(/\s/g,'');
  const list=$('places'),scroll=list.scrollTop, expanded=new Set([...list.querySelectorAll('details[open]')].map(x=>x.dataset.category));
  list.replaceChildren();let count=0;
  const groups=new Map([...categories,'教室'].map(key=>[key,[]]));
  for(const p of places.values()) {
    groups.get(p.category).push(p);
    if(p.rooms)groups.get('教室').push(...roomList(p.id,records));
  }
  for(const [category,group] of groups) {
    const matches=group.filter(p=>{
      if(filter==='live' && !published[p.id] || filter==='draft' && statusOf(p.id)!=='draft')return false;
      if(p.room && q) {
        const building=places.get(p.parent);
        const terms=[building.name,...(building.aliases||'').split(' ')].filter(Boolean);
        return [p.number, '教室'+p.number, p.number+'教室', ...terms.map(t=>t+p.number), ...terms.map(t=>t+'教室'+p.number)]
          .some(t=>t.toLowerCase().includes(q) && (/\d|教室/.test(q) || p.number.toLowerCase().includes(q)));
      }
      const aliases=p.aliases;
      return !q || `${title(p)} ${aliases||''} ${p.key||''} ${p.id}`.toLowerCase().replace(/\s/g,'').includes(q);
    });
    if(!matches.length)continue;
    count+=matches.length;
    if(category==='宿舍') matches.sort((a,b)=>parseInt(a.name)-parseInt(b.name));
    const section=node('details'),head=node('summary',category);head.append(node('small',matches.length));
    section.dataset.category=category;
    section.open=!!q || filter!=='all' || expanded.has(category) || ['教学楼','教学与实训','食堂',parent?.category].includes(category);
    section.append(head);
    for(const p of matches) {
      const a=link(p),active=p.id===id || (place?.room && p.id===parent.id);
      a.className='place-link'+(active?' active':'');a.title=title(p);
      if(p.id===id)a.setAttribute('aria-current','page');
      a.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[category]||icons['其他']}"/></svg>`;
      a.append(node('span',p.room?`${places.get(p.parent).name} / ${p.floor}F · ${p.number}`:p.name));
      const state=statusOf(p.id);
      if(state){const dot=node('small','','dot '+state);dot.title=state==='live'?'已投放':'草稿';a.append(dot);}
      else if(p.unbound)a.append(node('small','待关联','pending'));
      section.append(a);
    }
    list.append(section);
  }
  $('count').textContent=`${count} 项`;
  if(!count)list.append(node('p',q?'没有找到对应地点。可以从所属教学楼补录门牌。':'此分类暂时没有场景。'));
  list.scrollTop=q?0:scroll;
}
function rooms() {
  const panel=$('rooms');panel.hidden=!parent.rooms;
  if(panel.hidden)return;
  const head=node('div',undefined,'room-head');head.append(node('h3','楼层与教室'));
  if(place.room)head.append(link(parent,'返回楼体 ↗'));else head.append(node('span','示意门牌'));
  const levels=node('div',undefined,'levels'), links=node('div',undefined,'room-links');
  for(let i=1;i<=parent.floors;i++){
    const btn=node('button',`${i}F`);btn.setAttribute('aria-pressed',i===level);
    btn.onclick=()=>{level=i;rooms();};levels.append(btn);
  }
  const items=roomList(parent.id,records);
  if(place.room && !items.some(p=>p.id===id))items.push(place);
  for (const p of items.filter(r=>r.floor===level)) {
    const a=link(p,p.number);a.title=`${title(p)}${p.sample?' · 示意门牌':''}`;
    if(id===p.id)a.className='active';
    if(statusOf(p.id))a.classList.add('dot',statusOf(p.id));links.append(a);
  }
  const form=node('form',undefined,'room-add');
  const input=Object.assign(node('input'),{placeholder:'输入实际门牌',required:true,maxLength:16});input.setAttribute('aria-label','实际门牌');
  form.append(input,node('button','打开教室'));
  form.onsubmit=e=>{
    e.preventDefault();const key=roomId(parent.id,level,input.value.trim());
    if(!getPlace(key))return notify('门牌可用汉字、字母、数字、短横线或下划线。',true);
    location.assign(studioUrl(key));
  };
  panel.replaceChildren(head,levels,links,form,node('p','每层预设 4 间示意教室。补录门牌后保存草稿，即可加入目录。'));
}
function updateStatus() {
  const r=record(), modified=dirty(), live=!!r.published;
  const text=busy?'正在保存…':!ready?'未连接':modified?'尚未保存':statusOf(id)==='live'?'已投放':r.draft?'草稿已保存':design.photoLibrary?'照片方案待投放':'原始模型';
  $('state').textContent=text;$('state').dataset.state=modified?'dirty':statusOf(id);
  $('save').disabled=busy||!ready||comparison;
  const blocked=place.unbound&&!design.binding || place.room&&parent.unbound&&!published[parent.id];
  $('publish').disabled=busy||!ready||comparison||!!blocked;
  $('restore').hidden=$('withdraw').hidden=!live;
  $('withdraw').disabled=busy||!ready;$('restore').disabled=busy;
  $('inspector').inert=busy||comparison;$('compare').disabled=busy;
  const target=targetOf(place,published);
  $('campus').href=target?campusUrl(target,place.room&&live?id:null):'index.html';
  $('history').textContent=blocked ? (place.room?'先在四教页面关联并投放楼体，再投放教室。':'选择对应的未命名楼体后即可投放。') :
    live?`上次投放于 ${stamp(r.publishedAt)}。${modified||statusOf(id)==='draft'?'新修改尚未投放。':'校园中已使用这个版本。'}`:
    r.draft?`草稿保存于 ${stamp(r.updatedAt)}。当前修改仅在后台可见。`:'草稿仅在后台可见。投放后，刷新校园即可查看。';
}
function preview() {
  comparison=false;$('compare').setAttribute('aria-pressed','false');$('compare').textContent='对比原版';
  viewport.apply(design);updateStatus();
}
function options({roles,hasPanes}) {
  const panel=$('options'),colors=node('section'),swatches=node('div',undefined,'swatches');
  colors.append(node('h3',place.room?'室内配色':'材质配色'),swatches);
  for (const [key,name] of Object.entries(roleNames)) {
    if(!roles[key])continue;
    const label=node('label',undefined,'swatch');
    const input=Object.assign(node('input'),{type:'color',value:design.colors[key]||roles[key]});input.dataset.color=key;
    input.oninput=()=>{design.colors[key]=input.value;preview();};
    label.append(input,node('span',name));swatches.append(label);
  }
  const layout=node('section');layout.append(node('h3',place.room?'教室布局':'尺寸调整'));
  const sliders=place.room?{rows:'座位排数',columns:'每排座位'}:{height:'整体高度',...(hasPanes?{paneWidth:'窗格宽度',paneHeight:'窗格高度'}:{})};
  for(const [key,name] of Object.entries(sliders)) {
    const label=node('label',undefined,'slider'),span=node('span',name),output=node('output');
    const [min,max]=ranges[key];
    const input=Object.assign(node('input'),{type:'range',min,max,value:design[key],id:key});
    input.setAttribute('aria-label',name);
    const sync=()=>output.value=input.value+(place.room?'':'%');sync();
    input.oninput=()=>{design[key]=+input.value;sync();preview();};
    span.append(output);label.append(span,input);layout.append(label);
  }
  if(place.room){
    const checks=node('div',undefined,'switches');
    for(const [key,name] of [['aisle','中央过道'],['screen','投影幕']]) {
      const label=node('label'),input=Object.assign(node('input'),{type:'checkbox',checked:design[key],id:key});
      input.onchange=()=>{design[key]=input.checked;preview();};label.append(input,name);checks.append(label);
    }
    layout.append(checks);
  }
  panel.replaceChildren(colors,layout);
  if(id==='library'){
    const section=node('section'),label=node('label','图书馆模型 '),select=node('select');
    select.setAttribute('aria-label','图书馆模型');select.add(new Option('照片修订版','photo'));select.add(new Option('原校园版','original'));
    select.value=design.photoLibrary?'photo':'original';select.onchange=()=>{design.photoLibrary=select.value==='photo';mount();};
    label.append(select);section.append(label);
    if(design.photoLibrary){
      const roadLabel=node('label','环馆车道 '), widths=node('select');widths.setAttribute('aria-label','环馆车道宽度');
      for(const [name,w] of [['较窄',2.8],['标准',3.6],['较宽',4.4]]) widths.add(new Option(name,w));
      widths.value=String(design.libraryRoadWidth??3.6);
      widths.onchange=()=>{design.libraryRoadWidth=Number(widths.value);mount();setView('site');};
      roadLabel.append(widths);section.append(roadLabel);
    }
    section.className='library-controls';panel.prepend(section);
  }
}
function mount() {
  const target=place.unbound?design.binding:place.id;
  // The unbound preview is never used as a placement or saved as a binding.
  const model=target || (id==='teaching4'?'teaching1':'southDining');
  currentModel=viewport.load(place,model,design);
  for(const name of ['stairs','lake','site'])document.querySelector(`[data-view="${name}"]`).hidden=!design.photoLibrary;
  if(model==='teaching5')document.querySelector('[data-view="stairs"]').hidden=false;
  for(const name of ['left','right','court','gallery'])document.querySelector(`[data-view="${name}"]`).hidden=model!=='teaching5';
  $('title').textContent=place.name;
  $('crumb').textContent=place.room?`${parent.name}  /  ${place.floor}F`:`${place.category}  /  ${places.get(target)?.key || '独立场景'}`;
  $('subtitle').textContent=place.room?`${place.sample?'示意门牌':'自定义门牌'} · 室内布局示意`:
    [place.floors && (!place.unbound || target)?`${place.floors} 层`:'',place.unbound?(target?'关联预览，投放后生效':`待关联 · 暂用${places.get(model).name}示意`):place.pending?'名称或位置待核实':'独立预览'].filter(Boolean).join('  ·  ');
  $('binding').hidden=!place.unbound;
  if (place.unbound) {
    $('target').replaceChildren(new Option('请选择校园中的楼体',''));
    for(const key of bindings) {
      const p=places.get(key), opt=new Option(`${p.name}  (${Math.round(p.x)}, ${Math.round(p.z)})`,key);
      opt.disabled=Object.entries(published).some(([other,d])=>other!==id && (d.binding||other)===key);
      $('target').append(opt);
    }
    $('target').value=design.binding||'';
    $('locate').hidden=!target;$('locate').href=target?campusUrl(target):'index.html';
    $('target-note').textContent='坐标为校园模型坐标。先在总图核对位置，再投放到选定楼体。';
  }
  rooms();options(currentModel);preview();setView(design.photoLibrary?'front':'perspective');
}
function setView(name) {
  viewport.view(name);
  document.querySelectorAll('[data-view]').forEach(btn=>{if(btn.tagName==='BUTTON')btn.setAttribute('aria-pressed',btn.dataset.view===name);});
}
function confirmChange(action) {
  const dialog=$('confirm'),withdraw=action==='withdraw';
  $('question').textContent=withdraw?'撤回这个场景？':'投放这个场景？';
  $('explain').textContent=withdraw?`${title(place)} 将${place.room?'从楼内教室列表移除':'恢复原版'}，草稿会保留。`:
    `${title(place)}${design.binding?' 将关联 '+places.get(design.binding).name:''} 的当前修改将保存并显示在校园中。其他场景保持不变。`;
  $('accept').textContent=withdraw?'确认撤回':'确认投放';dialog.returnValue='cancel';dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true}));
}
async function save(action) {
  if(busy || !ready || (action!=='save' && !await confirmChange(action))) return;
  busy=true;updateStatus();
  try {
    const snapshot=JSON.stringify(design);
    const data=await api('/api/admin/scenes',{id,revision:record().revision,action,design});
    remember(data);if(action!=='withdraw')baseline=snapshot;
    directory();rooms();
    notify(action==='save'?'草稿已保存，校园保持原样。':action==='publish'?'投放成功，点击「查看校园」预览。':'已撤回，草稿仍保留。');
  } catch(e){notify(e.message,true,true);} finally{busy=false;updateStatus();}
}
$('search').oninput=directory;
$('filters').onclick=e=>{if(!e.target.dataset.filter)return;filter=e.target.dataset.filter;for(const b of $('filters').children)b.setAttribute('aria-pressed',b===e.target);directory();};
$('directory-toggle').onclick=()=>$('directory').classList.toggle('open');
$('view').onpointerdown=()=>$('directory').classList.remove('open');
$('target').onchange=()=>{if($('target').value)design.binding=$('target').value;else delete design.binding;mount();};
$('reset').onclick=()=>{design={...original(),...(design.binding?{binding:design.binding}:{})};mount();};
$('restore').onclick=()=>{design=structuredClone(record().published);mount();};
$('compare').onclick=()=>{
  if(!viewport)return;
  if(comparison)return id==='library'?mount():preview();
  comparison=true;$('compare').setAttribute('aria-pressed','true');$('compare').textContent='返回编辑';if(id==='library') {viewport.load(place,id,original());setView('front');for(const name of ['stairs','lake','site'])document.querySelector(`[data-view="${name}"]`).hidden=true;}
  else viewport.apply(original());updateStatus();
};
$('views').onclick=e=>{const button=e.target.closest('button');if(button)setView(button.dataset.view || 'perspective');};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(new URL(studioUrl(id),location.href).href);notify('已复制独立页面地址');}catch{notify('请复制浏览器地址栏中的链接。');}};
for(const action of ['save','publish','withdraw'])$(action).onclick=()=>save(action);
window.addEventListener('beforeunload',e=>{if(dirty()||busy){e.preventDefault();e.returnValue=true;}});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!$('save').disabled&&!$('confirm').open)save('save');}});
async function start() {
  directory();
  if(!place){$('title').textContent='没有找到这个场景';$('inspector').hidden=true;return notify('请从场景目录选择其他地点。',true,true);}
  if(requested!==id) history.replaceState(null,'',studioUrl(id));
  document.title=title(place)+' · 场景工作台';
  try {
    token=(await api('/api/admin-session')).token;
    remember(await api('/api/admin/scenes'));ready=true;
  } catch(e){
    notify(e.message,true,true);
    if(e.legacy && location.hostname==='127.0.0.1' && location.port==='4173') {
      const jump=node('a','打开新版工作台 ↗');
      const url=new URL(studioUrl(id),location.href);url.port='4186';jump.href=url.href;
      $('notice').replaceChildren('此端口仍在运行旧服务。',jump);
    }
  }
  design=structuredClone(record().draft ?? record().published ?? (id==='library'?{...original(),photoLibrary:true}:original()));baseline=JSON.stringify(design);
  directory();
  $('places').querySelector('.active')?.scrollIntoView({block:'nearest'});
  viewport=studioViewport($('view'));mount();
  if(id==='library' && design.photoLibrary && params.get('view')==='stairs')setView('stairs');
}
start().catch(e=>{ready=false;$('state').textContent='载入异常';notify('预览加载失败。'+e.message,true,true);console.error(e);});
