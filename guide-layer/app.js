import {createEngine,searchCards,distance,hardRestrictions} from './core.js';
import {createMap} from './map.js';
import {createGPS} from './gps.js';
import {createSharing} from './sharing.js';
const params=new URLSearchParams(location.search),embedded=document.body.classList.contains('embed'),instance=params.get('instance'),parentOrigin=params.get('parentOrigin');
let bundle=null,spaceId=params.get('spaceId')||'demo-garden',engine,map,gps,sharing,selected='',nearby=null,tab='knowledge',ready=false,authorized=!embedded,capabilities={},saved=new Set(),peers={peers:[],notes:[]},disposed=false,offline=false,syncBusy=false;
const $=id=>document.getElementById(id),cacheKey=id=>'guide:space:'+id+':bundle',savedKey=id=>'guide:space:'+id+':saved';
const campusPage = !embedded && spaceId === 'campus-test';
let open = !embedded && (!campusPage || params.get('view') === 'knowledge');
const guideTabs = [
  ['knowledge', '地点知识', 'M12 6C9 4 6 3.5 2.5 4.5V19C6 18 9 18.5 12 20C15 18.5 18 18 21.5 19V4.5C18 3.5 15 4 12 6V20'],
  ['gps', '定位', 'M12 22S4.5 15 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 15 12 22 12 22ZM15 9.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
  ['game', '游戏模式', 'M6.5 8.5h11a4.5 4.5 0 0 1 4.2 6.2l-1.2 3a2.5 2.5 0 0 1-4.2.8L14 16H10l-2.3 2.5a2.5 2.5 0 0 1-4.2-.8l-1.2-3a4.5 4.5 0 0 1 4.2-6.2ZM6 12v4m-2-2h4m8-1h.1m3 2h.1'],
  ['sharing', '同行', 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 4.5a3.7 3.7 0 0 1 0 7.1M18 14.5a5 5 0 0 1 4 4.8v.7'],
  ['safety', '提示', 'M12 2.5 21 6v5c0 5-4 8.5-9 11-5-2.5-9-6-9-11V6L12 2.5ZM12 8v5m0 3v.1']
];
function guideNavigation() {
  const buttons = guideTabs.map(([key, title, path], i) => `
    <button type="button" role="tab" id="tab-${key}" data-tab="${key}" aria-controls="pane-${key}" aria-selected="${open && i === 0}" tabindex="${i === 0 ? 0 : -1}">
      <span class="tab-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></span>
      <span>${title}</span>
    </button>`).join('');
  return `<nav class="guide-dock" aria-label="导览功能"><div class="dock-track" role="tablist" aria-label="导览功能">
    <div class="dock-surface" aria-hidden="true"><svg viewBox="0 0 104 160" width="104" height="160"><path fill="white" d="M0 0 C26 0 18 34 52 34 S78 0 104 0 V160 H0Z"/></svg></div>${buttons}</div></nav>`;
}
let hideExamples=false;try{hideExamples=localStorage.getItem('guide:hide-examples')==='1';if(!params.has('spaceId')&&!embedded)spaceId=(hideExamples&&localStorage.getItem('guide:last-space')==='demo-garden'?'geo-walk':localStorage.getItem('guide:last-space'))||(hideExamples?'geo-walk':'demo-garden');}catch{}
function send(action,payload={}){if(embedded&&authorized&&parentOrigin)parent.postMessage({channel:'guide-layer',version:1,instance,action,...payload},parentOrigin);}
const queued=[];
function receive(e){const d=e.data;if(!embedded||e.source!==parent||e.origin!==parentOrigin||!d||d.channel!=='guide-layer'||d.version!==1||d.instance!==instance)return;if(!ready){queued.push(e);return;}if(!bundle.space.allowedOrigins.includes(e.origin)&&e.origin!==location.origin)return;
  if(d.action==='hello'){authorized=true;capabilities=d.capabilities||{};send('ready',{space:bundle.space});send('zones',{zones:hardRestrictions(bundle.zones),space:bundle.space});setOpen(open);}
  if(!authorized)return;
  if(d.action==='position')setPosition(d.position);
  if(d.action==='inspect'&&typeof d.placeId==='string')inspect(d.placeId);
  if(d.action==='open')setOpen(true,d.tab);
  if(d.action==='gps-position'){try{gps.receiveExternal(d.position);}catch(e){invalidate(e.message);send('gps-invalid',{message:e.message});}}
  if(d.action==='gps-state')gps.externalState(d.state);
  if(d.action==='destroy')destroy();
}
window.addEventListener('message',receive);
$('app').innerHTML=`<header class="app-header"><a class="brand" href="/" target="_top"><span class="brand-icon">◎</span><strong>迹间<small>空间导览</small></strong></a><div class="space-switch"><span>探索空间</span><select id="space-select" aria-label="选择空间"></select></div><div class="header-actions"><span id="connection" class="connection">正在连接</span><a href="/admin" target="_blank" rel="noopener" class="admin-link">内容工作台 ↗</a><button id="embed-close" class="icon-button" aria-label="收起导览">×</button></div></header>
<main class="app-main"><section class="space-frame" aria-label="空间预览"><div class="map-stage"><div id="map" aria-label="空间地图"></div><div class="map-intro"><span class="eyebrow">EXPLORE & DISCOVER</span><h1 id="space-name">每一处，都有故事</h1><p id="space-description"></p></div><div class="map-bottom"><span><i class="legend-dot"></i> 地点知识 <i class="legend-dot amber"></i> 提示区域</span><button id="map-home">回到全图 ↗</button></div><div id="map-hint" class="map-hint">点选地点，发现它的故事</div></div></section>
<aside id="guide-panel" class="guide-panel" aria-labelledby="panel-title"><div class="panel-heading"><h2 id="panel-title">地点知识</h2><p id="location-status">自由探索 · 点选地图上的地点</p>
${campusPage ? `<div class="panel-actions">
  <button type="button" id="panel-expand" aria-controls="guide-panel" aria-expanded="false">展开</button>
  <button type="button" id="panel-close" aria-label="收起面板">收起</button>
</div>` : ''}</div>
${embedded ? guideNavigation() : ''}
<div id="warning" class="warning" role="status" hidden></div><section data-pane="knowledge"><div class="search-box"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="search" type="search" placeholder="发现地点、故事或关键词" aria-label="搜索知识"></div><div class="filter-row"><select id="type" aria-label="资料分类"><option value="">全部分类</option></select><input id="time" placeholder="时间 / 年代" aria-label="按时间筛选"><button id="saved-only" title="只看收藏" aria-label="只看收藏" aria-pressed="false">☆</button></div><div id="selected-place" class="selection" hidden><span></span><button id="clear-selection">查看全部 ×</button></div><div class="list-caption"><span id="result-count"></span></div><div id="cards" class="cards"></div></section>
<section data-pane="gps" hidden><div class="feature-card"><span class="feature-symbol">⌖</span><h3>让知识跟着脚步</h3><p>授权后，经过已录入的地点就会出现资料。位置默认仅在本机使用。</p><button id="gps-start" class="primary">开启真实定位</button><button id="gps-stop" hidden>停止定位</button><p id="gps-status" class="small" role="status">尚未开启 GPS</p></div><p id="calibration-note" class="notice"></p></section>
<section data-pane="game" hidden><div class="feature-card"><span class="feature-symbol" aria-hidden="true">✦</span><h3>空间探索挑战</h3><p>按顺序到访三个有知识资料的地点，收集探索印章。可以查看地点后模拟抵达，也可以开启 GPS 实地打卡。</p><div class="game-progress" id="game-progress" role="status"></div><div id="game-stop" class="game-stop"></div><p id="game-status" class="small" aria-live="polite"></p><button id="game-start" class="primary">开始今日挑战</button></div><div class="game-record" id="game-record"></div></section>
<section data-pane="sharing" hidden><div class="feature-card"><span class="feature-symbol">♧</span><h3>一起发现附近</h3><p>主动加入同一空间、同一房间，才会分享粗略位置和近期路径。</p><label>房间码<input id="room-code" value="walk-together" maxlength="32"></label><button id="share-start" class="primary">开启共享</button><button id="share-stop" hidden>停止共享</button><p id="share-status" class="small" role="status">未共享 · 位置仅在本机</p></div><div id="peers" class="peer-list"></div><form id="note-form"><label>在此处留一条需求<textarea id="note-text" maxlength="160" placeholder="例如：有人想一起参观吗？" required></textarea></label><button id="note-submit" type="submit" disabled>投放留言</button></form></section>
<section data-pane="safety" hidden><p class="notice">示意或待核实区域仅作提醒。现实通行请以现场标识和管理要求为准。</p><div id="zones"></div></section>
<footer class="panel-footer"><button id="download">↓ 保存离线资料</button><button id="sync">↻ 更新</button><p id="pack-status">知识留在此处，也可以随身带走。</p></footer></aside></main>${embedded ? '' : guideNavigation()}
<button id="launcher" class="launcher" aria-label="展开地点导览">◎</button><section id="nearby" class="nearby" hidden><div><small id="nearby-label">途经附近</small><button id="nearby-close" aria-label="关闭附近提醒">×</button></div><strong id="nearby-title"></strong><button id="nearby-open">阅读此处的故事 ↗</button></section><div id="toast" role="status" class="toast" hidden></div>`;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;if(!embedded)panel.scrollTop=0;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4000);}
const dock = document.querySelector('.guide-dock');
const panel = document.querySelector('.guide-panel');
const tabs = [...dock.querySelectorAll('[data-tab]')];
for (const pane of panel.querySelectorAll('[data-pane]')) {
  pane.id = 'pane-' + pane.dataset.pane;
  pane.setAttribute('role', 'tabpanel');
  pane.setAttribute('aria-labelledby', 'tab-' + pane.dataset.pane);
}
dock.addEventListener('keydown', e => {
  const i = tabs.indexOf(e.target);
  if(i < 0) return;
  const next = {ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:tabs.length-1}[e.key];
  if(!Number.isInteger(next)) return;
  e.preventDefault();
  const target = tabs[(next + tabs.length) % tabs.length];
  target.focus({preventScroll:true});
  setOpen(true, target.dataset.tab);
});
if(!embedded){
  document.body.classList.add('visitor');
  panel.prepend($('nearby'));
  setOpen(open);
  if(campusPage){
    const expand = $('panel-expand');
    expand.onclick = () => {
      const wide = panel.classList.toggle('is-expanded');
      expand.textContent = wide ? '还原' : '展开';
      expand.setAttribute('aria-expanded', String(wide));
      map?.resize();
    };
    $('panel-close').onclick = () => setOpen(false);
  }
  const knowledgeLink=document.createElement('a');knowledgeLink.href='/knowledge?spaceId='+encodeURIComponent(spaceId);knowledgeLink.className='admin-link';knowledgeLink.textContent='知识库';document.querySelector('.header-actions').prepend(knowledgeLink);
  const create=document.createElement('a');create.href='/create';create.className='create-link';create.textContent='＋ 创建自己的导览';document.querySelector('.header-actions').prepend(create);
  const toggle=document.createElement('button');toggle.id='toggle-examples';toggle.className='example-toggle';toggle.textContent=hideExamples?'恢复示例':'隐藏示例';toggle.onclick=()=>{try{localStorage.setItem('guide:hide-examples',hideExamples?'0':'1');}catch{}if(!hideExamples&&spaceId==='demo-garden')location.assign('/create');else location.reload();};document.querySelector('.space-switch').append(toggle);
  const actions = document.querySelector('.header-actions');
  const menu = document.createElement('button');
  menu.className = 'more-actions';
  menu.setAttribute('aria-label','更多操作');
  menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-controls','visitor-actions');
  menu.textContent = '•••';
  actions.id = 'visitor-actions';
  actions.before(menu);
  function closeActions(){ menu.setAttribute('aria-expanded','false'); }
  menu.onclick=()=>menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e=>{if(!actions.contains(e.target) && e.target!==menu)closeActions();});
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape' || e.defaultPrevented) return;
    if(menu.getAttribute('aria-expanded') === 'true') { closeActions(); menu.focus(); }
    else if(campusPage && open) setOpen(false);
  });
  const narrow = matchMedia('(max-width: 940px)');
  function arrangeActions(){closeActions();document.querySelector(narrow.matches ? '.header-actions' : '.space-switch').append(toggle);}
  narrow.addEventListener('change',arrangeActions);arrangeActions();
}
function setOpen(value,nextTab=tab){
  const index = Math.max(0, guideTabs.findIndex(([key]) => key === nextTab));
  const previous = tab;
  open = value;
  tab = guideTabs[index][0];
  document.body.classList.toggle('panel-open',open);
  if(!embedded){
    const reopen = $('panel-reopen');
    if(reopen){
      reopen.hidden = open;
      reopen.title = '展开' + guideTabs[index][1];
      reopen.setAttribute('aria-label', reopen.title);
    }
    if(!open && panel.contains(document.activeElement)) (reopen || tabs[index]).focus({preventScroll:true});
    panel.hidden = !open;
    const notices = open ? panel : dock;
    if($('toast').parentNode !== notices) notices.prepend($('toast'));
  }
  $('nearby').hidden=!nearby||(embedded&&open);
  $('panel-title').textContent=guideTabs[index][1];
  dock.style.setProperty('--tab-index',index);
  tabs.forEach((button, i) => {
    button.setAttribute('aria-selected',String(open && i === index));
    button.tabIndex = i === index ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = i !== index;
  });
  panel.querySelector('.panel-footer').hidden = tab !== 'knowledge';
  if(campusPage)map?.knowledgeMode(open && tab === 'knowledge');
  if(previous !== tab) panel.scrollTop = 0;
  if(embedded)send('resize',{mode:open?'open':nearby?'nearby':'closed'});
  map?.resize();
}
function nearbyChanged(place){nearby=place;$('nearby').hidden=!place||(embedded&&open);if(place){if(!embedded)panel.scrollTop=0;const c=searchCards(bundle.cards,{placeId:place.id})[0];$('nearby-label').textContent='途经附近 · '+place.name;$('nearby-title').textContent=c?.title||place.name;}$('app').dataset.nearbyPlace=place?.id||'';checkGameArrival();if(embedded){send('nearby',{place});if(!open)send('resize',{mode:place?'nearby':'closed'});}}
function invalidate(message){engine?.invalidate();map?.position(null);$('location-status').textContent=message;if(sharing?.active)void sharing.leave();}
function setPosition(input){try{const p=engine.setPosition(input);map?.position(p,p.source==='gps');$('location-status').textContent=p.source==='gps'?'真实定位 · 附近资料随脚步更新':'模拟位置 · 附近资料自动出现';if(input.source==='gps'&&embedded)send('position',{position:p});return p;}catch(e){invalidate(e.message);if(input?.source==='gps')throw e;return null;}}
const gameKey=id=>'guide:space:'+id+':exploration';
let exploration=null;
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function gameCandidates(){const seen=new Set();return (bundle?.cards||[]).filter(c=>c.status==='published'&&!seen.has(c.placeId)&&bundle.places.some(p=>p.id===c.placeId&&(seen.add(c.placeId),Array.isArray(p.point))));}
function stableHash(value){let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function saveExploration(){try{localStorage.setItem(gameKey(spaceId),JSON.stringify(exploration));}catch{}}
function prepareExploration(){const candidates=gameCandidates(),date=today();try{const old=JSON.parse(localStorage.getItem(gameKey(spaceId)));if(old?.day===date&&Array.isArray(old.route)&&old.route.length===3&&old.route.every(id=>candidates.some(c=>c.placeId===id))){exploration={...old,total:Math.max(0,Number(old.total)||0),step:Math.max(0,Math.min(3,Number(old.step)||0))};renderGame();return;}}catch{}const route=candidates.map(c=>c.placeId).sort((a,b)=>stableHash(date+':'+a)-stableHash(date+':'+b)).slice(0,3);let total=0;try{total=Math.max(0,Number(JSON.parse(localStorage.getItem(gameKey(spaceId))).total)||0);}catch{}exploration={day:date,route,step:0,active:false,done:false,total};saveExploration();renderGame();}
function currentGameStop(){if(!exploration?.active||exploration.step>=exploration.route.length)return null;const place=bundle.places.find(p=>p.id===exploration.route[exploration.step]);return place?{place,card:bundle.cards.find(c=>c.placeId===place.id&&c.status==='published')}:null;}
function renderGame(){const progress=$('game-progress'),stop=$('game-stop'),status=$('game-status'),start=$('game-start'),record=$('game-record');if(!progress||!stop||!status||!start||!record||!bundle)return;const count=exploration?.route?.length||0;progress.textContent=`今日进度 ${Math.min(exploration?.step||0,count)} / ${count} · 累计印章 ${exploration?.total||0} 枚`;record.textContent=count<3?'地点资料不足：发布至少三个地点的知识卡片后即可开始挑战。':'按提示顺序前往当前地点。开启 GPS 后，进入地点范围会自动打卡。';stop.replaceChildren();const target=currentGameStop();if(target){const title=document.createElement('strong'),clue=document.createElement('p'),view=document.createElement('button'),check=document.createElement('button');title.textContent=`第 ${exploration.step+1} 站 · ${target.place.name}`;clue.textContent=target.card.summary||target.card.title;view.type=check.type='button';view.textContent='查看地点';check.textContent='模拟抵达并打卡';check.className='primary';view.onclick=()=>map?.select(target.place.id);check.onclick=()=>{setPosition({coordinateSystem:bundle.space.coordinateSystem,point:target.place.point,timestamp:Date.now(),source:'simulation'});};stop.append(title,clue,view,check);}else if(exploration?.done){status.textContent='今日挑战已完成，三个地点的探索印章已收集。';}else if(count<3){status.textContent='先补充地点知识，再来开启挑战。';}else status.textContent='准备好沿着地图探索了吗？';start.hidden=count<3||!!target;start.disabled=!!exploration?.done;start.textContent=exploration?.done?'今日挑战已完成':exploration?.active?'挑战进行中':'开始今日挑战';start.onclick=()=>{if(!exploration||exploration.done)return;exploration.active=true;saveExploration();renderGame();};}
function checkGameArrival(){const target=currentGameStop(),position=engine?.position;if(!target||!position)return;if(distance(position.point,target.place.point,bundle.space)>(target.place.radius||0))return;exploration.step++;exploration.total++;exploration.done=exploration.step>=exploration.route.length;if(exploration.done)exploration.active=false;saveExploration();renderGame();toast(exploration.done?'挑战完成！收集到三枚探索印章。':'探索印章 +1 · 继续前往下一站');}
function inspect(id){const p=bundle.places.find(p=>p.id===id);if(!p)return;selected=id;$('selected-place').hidden=false;$('selected-place').querySelector('span').textContent=p.name;map?.select(id);renderCards();setOpen(true,'knowledge');panel.scrollTop=0;}
function renderCards(){if(!bundle)return;const found=searchCards(bundle.cards,{query:$('search').value,placeId:selected,type:$('type').value,time:$('time').value,saved:$('saved-only').getAttribute('aria-pressed')==='true'?saved:null});$('result-count').textContent=found.length+' 张地点资料';const list=$('cards');list.replaceChildren();if(!found.length){const p=document.createElement('div');p.className='empty';p.textContent=bundle.places.length?'这里暂时没有匹配的故事，试试其他关键词。':'这里的故事，等你来记录。在内容工作台添加地点和资料后，探索就能开始。';list.append(p);return;}
  for(const c of found){const place=bundle.places.find(p=>p.id===c.placeId),article=document.createElement('article');article.className='knowledge-card';article.dataset.cardId=c.id;const meta=document.createElement('div');meta.className='card-meta';const category=document.createElement('span');category.textContent=c.type;const placeName=document.createElement('button');placeName.textContent=(place?.name||'地点')+' ↗';placeName.onclick=()=>inspect(c.placeId);meta.append(category,placeName);const title=document.createElement('h3'),summary=document.createElement('p');title.textContent=c.title;summary.textContent=c.summary;const details=document.createElement('details'),caption=document.createElement('summary'),body=document.createElement('p');caption.textContent='展开故事';body.textContent=c.body;details.append(caption,body);const source=document.createElement('div');source.className='card-source';const state={demo:'示例资料',model:'模型说明',referenced:'已附来源',pending:'待核实'}[c.verification]||'待核实';source.textContent=[state,c.time,c.sourceLabel].filter(Boolean).join(' · ');if(c.sourceUrl){try{const u=new URL(c.sourceUrl);if(['http:','https:'].includes(u.protocol)){const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' 查看来源 ↗';source.append(a);}}catch{}}
    const actions=document.createElement('div');actions.className='card-actions';const go=document.createElement('button'),save=document.createElement('button');go.textContent=map?.isCampus?'在沙盘中查看 ↗':embedded&&capabilities.navigate?'前往这里 ↗':'查看方向 ↗';go.onclick=()=>{map?.select(c.placeId);if(map?.isCampus){setOpen(false);return;}if(embedded&&capabilities.navigate){send('navigate',{placeId:c.placeId,point:place?.point});setOpen(false);}else if(engine.position&&place){const d=distance(engine.position.point,place.point,bundle.space),dx=place.point[0]-engine.position.point[0],dy=place.point[1]-engine.position.point[1];const north=bundle.space.coordinateSystem==='wgs84'?dy:-dy;toast(`${place.name} · 约 ${Math.round(d)} 米 · ${north>=0?'北':'南'}${dx>=0?'东':'西'}方向（方位提示）`);}else toast('已在地图标出地点。可开启 GPS，或点“模拟走到这里”体验附近触发。');};save.textContent=saved.has(c.id)?'★ 已收藏':'☆ 收藏';save.setAttribute('aria-pressed',String(saved.has(c.id)));save.onclick=()=>{saved.has(c.id)?saved.delete(c.id):saved.add(c.id);try{localStorage.setItem(savedKey(spaceId),JSON.stringify([...saved]));}catch{}renderCards();};actions.append(go,save);
    if(place&&!embedded){const simulate=document.createElement('button');simulate.className='simulate';simulate.textContent='模拟走到这里';simulate.onclick=()=>{if(gps.active)gps.stop();setPosition({coordinateSystem:bundle.space.coordinateSystem,point:place.point,timestamp:Date.now(),source:'simulation'});toast('模拟到达 '+place.name+' · 已触发附近资料');};actions.append(simulate);}
    if(c.sources?.[0]?.retrievedAt){const stamp=document.createElement('span');stamp.textContent=' · 检索于 '+new Date(c.sources[0].retrievedAt).toLocaleDateString('zh-CN');source.append(stamp);}
    article.append(meta,title,summary,details,source,actions);list.append(article);
  }
}
function renderZones(){const list=$('zones');list.replaceChildren();if(!bundle.zones.length){list.textContent='暂无提示区域，可在后台录入。';return;}for(const z of bundle.zones){const item=document.createElement('article');item.className='zone-card';const h=document.createElement('h3'),p=document.createElement('p'),small=document.createElement('small');h.textContent=z.name;p.textContent=z.reason;small.textContent=(z.confirmed?'已确认':'示意 / 待核实')+' · '+(z.kind==='restricted'?'限制区域':'注意区域');item.append(small,h,p);list.append(item);}}
function sharedData(data){peers=data;map?.peers(data);const list=$('peers');list.replaceChildren();for(const p of data.peers){const el=document.createElement('p');el.textContent='● '+p.name+' · '+(p.source==='gps'?'GPS 粗略位置':'模拟探索');list.append(el);}for(const n of data.notes){const el=document.createElement('p'),text=document.createElement('span');text.textContent=n.name+'：'+n.text;el.append(text);if(n.mine){const b=document.createElement('button');b.textContent='撤回';b.onclick=()=>sharing.removeNote(n.id).catch(e=>toast(e.message));el.append(b);}list.append(el);}}
function apply(next){bundle=next;try{localStorage.setItem(cacheKey(spaceId),JSON.stringify(next));}catch{}if(engine){engine.replace(next);map?.replace(next);}else engine=createEngine(next,{onNearby:nearbyChanged,onWarnings(zones){$('warning').hidden=!zones.length;$('warning').textContent=zones.map(z=>(z.confirmed?'':'示意提醒 · ')+z.name+'：'+z.reason).join('；');}});renderCards();renderZones();prepareExploration();send('zones',{zones:hardRestrictions(bundle.zones),space:bundle.space});}
async function sync(){if(syncBusy||disposed)return;syncBusy=true;try{const r=await fetch('/api/v1/spaces/'+spaceId+'/bundle',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('资料服务不可用');apply(await r.json());$('connection').textContent='● 已同步';offline=false;}catch(e){$('connection').textContent='○ 离线资料';offline=true;}finally{syncBusy=false;}}
async function download(){const button=$('download');button.disabled=true;try{if(!navigator.onLine)throw Error('请先联网保存离线资料');if(!('serviceWorker'in navigator))throw Error('当前浏览器不支持离线包');await sync();const registration=await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;const worker=registration.active||registration.waiting||registration.installing;if(!worker)throw Error('离线组件尚未就绪');await new Promise((resolve,reject)=>{const channel=new MessageChannel(),timeout=setTimeout(()=>reject(Error('保存超时，请重试')),60000);channel.port1.onmessage=e=>{if(e.data.error){clearTimeout(timeout);reject(Error(e.data.error));}else if(e.data.done){clearTimeout(timeout);resolve();}else $('pack-status').textContent=`正在保存 ${e.data.count} / ${e.data.total}`;};worker.postMessage({type:'DOWNLOAD',spaceId},[channel.port2]);});$('pack-status').textContent='已保存。断网后仍可重开此空间；在线街道底图和共享需要网络。';}catch(e){$('pack-status').textContent=e.message;}finally{button.disabled=false;}}
tabs.forEach(button => {
  button.onclick = () => setOpen(!campusPage || !open || button.dataset.tab !== tab, button.dataset.tab);
});
$('launcher').onclick=()=>setOpen(true);$('embed-close').onclick=()=>setOpen(false);$('nearby-close').onclick=()=>engine.dismiss();$('nearby-open').onclick=()=>nearby&&inspect(nearby.id);$('clear-selection').onclick=()=>{selected='';$('selected-place').hidden=true;renderCards();};for(const id of ['search','type','time'])$(id).addEventListener('input',renderCards);$('saved-only').onclick=()=>{$('saved-only').setAttribute('aria-pressed',String($('saved-only').getAttribute('aria-pressed')!=='true'));renderCards();};$('sync').onclick=sync;$('download').onclick=download;
$('space-select').onchange=()=>location.assign('/?spaceId='+encodeURIComponent($('space-select').value));$('gps-start').onclick=()=>gps.start();$('gps-stop').onclick=()=>gps.stop();$('share-start').onclick=()=>sharing.join($('room-code').value.trim()).catch(e=>toast(e.message));$('share-stop').onclick=()=>sharing.leave();$('note-form').onsubmit=async e=>{e.preventDefault();try{await sharing.note($('note-text').value);$('note-text').value='';}catch(e){toast(e.message);}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&embedded)setOpen(false);});
let syncTimer,validityTimer;
function destroy(){if(disposed)return;disposed=true;clearInterval(syncTimer);clearInterval(validityTimer);clearTimeout(toast.timer);gps?.destroy();sharing?.destroy();map?.destroy();window.removeEventListener('message',receive);window.removeEventListener('pagehide',destroy);}
window.addEventListener('pagehide',destroy);
async function init(){
  let spaces=[];try{const [r,b]=await Promise.all([fetch('/api/v1/spaces'),fetch('/api/v1/spaces/'+spaceId+'/bundle')]);if(!b.ok)throw Error('空间不存在');spaces=await r.json();bundle=await b.json();try{localStorage.setItem('guide:spaces',JSON.stringify(spaces));}catch{}}catch(e){try{bundle=JSON.parse(localStorage.getItem(cacheKey(spaceId)));spaces=JSON.parse(localStorage.getItem('guide:spaces')||'[]');}catch{}if(!bundle)throw Error('尚无这个空间的离线资料，请先连接服务');offline=true;}
  if(embedded&&(!parentOrigin||!instance||(!bundle.space.allowedOrigins.includes(parentOrigin)&&parentOrigin!==location.origin)))throw Error('此网页未被允许接入该空间，请在后台配置接入来源');
  for(const s of spaces.filter(s=>!hideExamples||!(s.isExample||s.id==='demo-garden')||s.id===spaceId)){const o=document.createElement('option');o.value=s.id;o.textContent=s.name;$('space-select').append(o);}$('space-select').value=spaceId;
  if(!embedded)try{localStorage.setItem('guide:last-space',spaceId);}catch{}
  $('space-name').textContent=bundle.space.name;$('space-description').textContent=bundle.space.description;document.title=bundle.space.name+' · 迹间';try{saved=new Set(JSON.parse(localStorage.getItem(savedKey(spaceId))||'[]'));}catch{}
  for(const type of [...new Set(bundle.cards.map(c=>c.type))]){const o=document.createElement('option');o.value=type;o.textContent=type;$('type').append(o);}
  apply(bundle);
  if(!embedded){
    const flat=()=>{
    const planar=createMap($('map'),bundle,{onSelect:inspect,onPoint:p=>{if(!gps.active){setPosition({coordinateSystem:bundle.space.coordinateSystem,point:p,source:'simulation',timestamp:Date.now()});toast('已更新模拟位置');}}});$('map-home').onclick=()=>{if(bundle.space.coordinateSystem==='local')planar.map.fitBounds(bundle.space.bounds.map(p=>[-p[1],p[0]]));else planar.map.setView([bundle.space.center[1],bundle.space.center[0]],14);};
      return planar;
    };
    if(campusPage){
      const {mountCampus}=await import('./assets/campus-view.js');
      map=await mountCampus($('map'),flat,toast,renderCards);
      const reopen = document.createElement('button');
      reopen.id = 'panel-reopen';
      reopen.type = 'button';
      reopen.textContent = '展开';
      reopen.setAttribute('aria-controls','guide-panel');
      reopen.onclick = () => {
        setOpen(true);
        $('panel-expand').focus({preventScroll:true});
      };
      document.querySelector('.campus-mount').append(reopen);
    }else map=flat();
  }
  sharing=createSharing({spaceId,getPosition:()=>engine.position,onData:sharedData,onState:s=>{$('share-status').textContent=s.message;$('share-start').hidden=s.active;$('share-start').disabled=s.pending;$('share-stop').hidden=!s.active;$('room-code').disabled=s.active||s.pending;$('note-submit').disabled=!s.active;}});
  gps=createGPS({delegate:embedded?action=>send('gps-'+action):null,onPosition:input=>setPosition(input),onState:s=>{$('gps-status').textContent=s.message;$('gps-start').hidden=s.active;$('gps-stop').hidden=!s.active;if(s.active&&!s.valid)invalidate(s.message);}});
  $('calibration-note').textContent=bundle.space.coordinateSystem==='wgs84'?'真实地理空间直接使用 GPS。只有已录入地点附近才会出现知识。':bundle.space.anchors?.length===2?'此空间已配置 GPS 与虚拟坐标的两点校准。请在现场复核准确度。':'此空间使用虚拟坐标。后台配置两个 GPS 校准点后，可跟随真实脚步；现在可点选或模拟探索。';
  $('connection').textContent=offline?'○ 离线资料':'● 已同步';ready=true;for(const e of queued.splice(0))receive(e);setOpen(open);renderCards();$('app').dataset.ready='true';
  syncTimer=setInterval(()=>{if(navigator.onLine)void sync();},15000);validityTimer=setInterval(()=>{if(engine.position&&Date.now()-engine.position.timestamp>30000)invalidate('位置已过期，请更新位置');},1000);
}
$('map').addEventListener('basemaperror',()=>{$('map-hint').textContent='街道底图暂不可用，地点和资料仍可查看';});
init().catch(e=>{if(campusPage)setOpen(true,'knowledge');$('connection').textContent='连接未完成';$('cards').textContent=e.message;$('location-status').textContent=e.message;console.error(e);});
