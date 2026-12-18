import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fail,validateEntity} from './storage.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex').slice(0,28);
const clean=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&(?:quot|amp|lt|gt);/g,s=>({'&quot;':'"','&amp;':'&','&lt;':'<','&gt;':'>'}[s])).replace(/[ \t]+/g,' ').trim();
const key=value=>clean(value).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const publicLink=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function decideMatch(name,context,candidates){
  const n=key(name),c=key(context),score=item=>{const t=key(item.title),text=key(item.excerpt);return t===n?100:t.includes(n)&&n.length>=2?75:text.includes(n)&&n.length>=2?45:0;};
  const ranked=candidates.map(v=>({...v,score:score(v)})).sort((a,b)=>b.score-a.score);
  const viable=ranked.filter(v=>v.score>=45&&!v.disambiguation);
  const strong=viable.filter(v=>v.score>=75&&(!c||key(v.title+' '+v.excerpt).includes(c)));
  const automatic=strong.length===1&&(!viable[1]||strong[0].score-viable[1].score>=20)&&!ranked.some(v=>v.disambiguation&&v.score>=75);
  return {candidates:ranked,selected:automatic?strong[0]:null};
}
export function makeCards(place,candidate,{provider,query}){
  const source={title:candidate.title.slice(0,200),url:candidate.url,retrievedAt:candidate.retrievedAt},text=clean(candidate.excerpt).slice(0,1800);
  if(text.length<45)throw fail('来源正文太短，暂不生成卡片');
  const fingerprint=hash(place.id+'|'+candidate.url),parts=[{type:'地点概览',suffix:'初识',text}];
  const historical=text.split(/(?<=[。！？.!?])\s*/u).filter(s=>/(?:\d{3,4}年|历史|始建|建于|重建|遗址|朝代|毁于)/.test(s));
  if(historical.join('').length>=90&&text.length>=500)parts.push({type:'历史',suffix:'历史线索',text:historical.join('').slice(0,1000)});
  return parts.map((p,i)=>({id:'web-'+fingerprint+(i?'-history':''),placeId:place.id,type:p.type,title:(place.name+' · '+p.suffix).slice(0,100),summary:p.text.slice(0,195)+(p.text.length>195?'…':''),body:p.text+'\n\n资料由公开来源摘录整理。请查看原文核对地点、年代和上下文。',time:'',sourceLabel:candidate.title.slice(0,160),sourceUrl:candidate.url,sources:[source],verification:'referenced',status:'draft',generated:{provider,query,fingerprint,generatedAt:new Date().toISOString()}}));
}
export async function searchPublic({name,context,config,fetcher=fetch,signal}){
  const query=[context,name].filter(Boolean).join(' ').slice(0,400),provider=config.provider||'wikipedia';let candidates=[];
  const request=async(url,options={})=>{
    let r;try{r=await fetcher(url,{...options,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(18000)]):AbortSignal.timeout(18000)});}catch(e){if(signal?.aborted)throw Error('任务已取消');throw Error('无法连接知识来源，请检查网络或切换检索服务');}
    if(!r.ok)throw Error(r.status===401||r.status===403?'知识服务拒绝访问，请检查网络或API密钥':r.status===429?'知识服务请求过多，请稍后重试':'知识服务暂不可用（'+r.status+'）');
    const text=await r.text();if(text.length>1500000)throw Error('知识服务返回内容过大');let d;try{d=JSON.parse(text);}catch{throw Error('知识服务未返回有效JSON');}return d;
  };
  if(provider==='tavily'){
    if(!config.apiKey)throw fail('尚未配置联网搜索密钥，请先在“检索设置”保存',409);
    const d=await request('https://api.tavily.com/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:config.apiKey,query:query+' 地点 简介 历史 建筑',search_depth:'basic',max_results:4,include_answer:false,include_raw_content:false})});
    if(d.error)throw Error('搜索服务返回错误，请检查服务配置');candidates=(d.results||[]).map(r=>({title:clean(r.title),url:publicLink(r.url),excerpt:clean(r.content),disambiguation:false}));
  }else {
    const language=config.language==='en'?'en':'zh',u=new URL('https://'+language+'.wikipedia.org/w/api.php');
    Object.entries({action:'query',generator:'search',gsrsearch:query,gsrnamespace:'0',gsrlimit:'4',prop:'extracts|info|pageprops|coordinates',explaintext:'1',exintro:'1',exchars:'1200',exlimit:'4',inprop:'url',format:'json',formatversion:'2',variant:'zh-cn'}).forEach(([k,v])=>u.searchParams.set(k,v));
    const d=await request(u.href,{headers:{'User-Agent':'JijianGuide/1.1 (local spatial guide prototype; MediaWiki API)'}});if(d.error)throw Error('百科检索返回错误，请缩短地点名称或稍后重试');
    candidates=(d.query?.pages||[]).map(p=>({title:clean(p.title),url:publicLink(p.fullurl||'https://'+language+'.wikipedia.org/wiki/'+encodeURIComponent(p.title)),excerpt:clean(p.extract),disambiguation:!!p.pageprops&&'disambiguation' in p.pageprops}));
  }
  const retrievedAt=new Date().toISOString();candidates=candidates.filter(c=>c.url&&c.excerpt.length>=45).slice(0,4).map(c=>({...c,title:c.title.slice(0,200),excerpt:c.excerpt.slice(0,1800),id:hash(c.url),retrievedAt}));
  return {provider,query,...decideMatch(name,context,candidates)};
}
export async function createResearch({store,configFile,fetcher=fetch}){
  let config={provider:'wikipedia',language:'zh',apiKey:process.env.TAVILY_API_KEY||''};
  try{const saved=JSON.parse(await fs.readFile(configFile,'utf8'));config={...config,...saved};}catch(e){if(e.code!=='ENOENT')throw e;}
  const jobs=new Map(),cache=new Map();let closed=false;
  const settings=()=>({provider:config.provider,language:config.language,hasKey:!!config.apiKey,mode:'source-extract',providers:[{id:'wikipedia',name:'维基百科',needsKey:false},{id:'tavily',name:'Tavily 全网搜索',needsKey:true}]});
  async function configure(input){
    if(!['wikipedia','tavily'].includes(input.provider)||!['zh','en'].includes(input.language))throw fail('检索设置无效');
    if(input.apiKey!==undefined&&(typeof input.apiKey!=='string'||input.apiKey.length>500))throw fail('密钥格式无效');
    const next={provider:input.provider,language:input.language,apiKey:input.clearKey?'':input.apiKey?.trim()||config.apiKey};
    await fs.mkdir(path.dirname(configFile),{recursive:true});const temp=configFile+'.tmp';await fs.writeFile(temp,JSON.stringify(next),{mode:0o600});await fs.rename(temp,configFile);config=next;cache.clear();return settings();
  }
  const getBundle=id=>{const b=store.read().spaces.find(b=>b.space.id===id);if(!b)throw fail('空间不存在',404);return b;};
  const view=j=>({id:j.id,spaceId:j.spaceId,context:j.context,provider:j.provider,status:j.status,createdAt:j.createdAt,total:j.items.length,done:j.items.filter(i=>!['queued','searching'].includes(i.status)).length,items:structuredClone(j.items)});
  const getJob=(spaceId,id)=>{const j=jobs.get(id);if(!j||j.spaceId!==spaceId)throw fail('任务不存在或服务已重启；已生成草稿仍保存在知识卡片中',404);return j;};
  async function save(j,item,candidate){
    if(j.controller.signal.aborted||closed){item.status='cancelled';return;}
    item.status='saving';
    try{
      const result=await store.transaction(state=>{
        const b=state.spaces.find(b=>b.space.id===j.spaceId),p=b?.places.find(p=>p.id===item.placeId);
        if(!p||p.name!==item.name)throw fail('地点已修改或移除，请重新检索',409);
        const raw=makeCards(p,candidate,{provider:j.provider,query:item.query}),ids=[];
        for(const card of raw){if(b.cards.some(c=>c.id===card.id||c.placeId===p.id&&c.generated?.fingerprint===card.generated.fingerprint&&c.type===card.type))continue;if(b.cards.length>=10000)throw fail('卡片数量已达上限');const c=validateEntity('cards',card,b);b.cards.push(c);ids.push(c.id);}return ids;
      });item.cardIds=result;item.status=result.length?'ready':'duplicate';item.message=result.length?'已生成 '+result.length+' 张草稿':'此来源已有卡片，保留原内容';item.selectedId=candidate.id;
    }catch(e){item.status='failed';item.message=e.status?e.message:'草稿保存失败，请重试';}
  }
  async function work(j,item,snapshot){
    if(j.controller.signal.aborted||closed){item.status='cancelled';return;}item.status='searching';
    try{
      const cacheKey=hash(JSON.stringify([snapshot.provider,snapshot.language,j.context,item.name]));let result=cache.get(cacheKey);if(!result||Date.now()-result.at>3600000){result={at:Date.now(),data:await searchPublic({name:item.name,context:j.context,config:snapshot,fetcher,signal:j.controller.signal})};if(cache.size>500)cache.delete(cache.keys().next().value);cache.set(cacheKey,result);}if(j.controller.signal.aborted){item.status='cancelled';return;}item.query=result.data.query;item.candidates=result.data.candidates;
      if(!item.candidates.length){item.status='missing';item.message='没有找到足够的公开资料，可补充名称、所属地区或手动录入';return;}
      if(result.data.selected)await save(j,item,result.data.selected);else {item.status='review';item.message='请核对同名地点或来源相关性后选择';}
    }catch(e){item.status=j.controller.signal.aborted?'cancelled':'failed';item.message=e.message;}
  }
  function start(spaceId,input){
    const bundle=getBundle(spaceId),ids=input.placeIds;
    if(!Array.isArray(ids)||ids.length<1||ids.length>100||new Set(ids).size!==ids.length)throw fail('每批请选择1至100个不同地点');
    if([...jobs.values()].some(j=>j.spaceId===spaceId&&j.status==='running'))throw fail('此空间已有检索任务，请等待或取消后重试',409);
    if([...jobs.values()].filter(j=>j.status==='running').length>=3)throw fail('正在处理其他空间，请稍后重试',429);
    if(config.provider==='tavily'&&!config.apiKey)throw fail('请先配置Tavily密钥，或改用无需密钥的维基百科',409);
    const context=input.context??bundle.space.researchContext??'';if(typeof context!=='string'||context.length>200)throw fail('所属地区或景区最多200字');
    const places=ids.map(id=>{const p=bundle.places.find(p=>p.id===id);if(!p)throw fail('选中的地点不存在');return p;});
    for(const [id,j]of jobs)if(j.status!=='running'&&Date.now()-j.createdAt>7200000)jobs.delete(id);if(jobs.size>=40){const old=[...jobs.values()].find(j=>j.status!=='running');if(old)jobs.delete(old.id);}
    const j={id:randomUUID(),spaceId,context:context.trim(),provider:config.provider,status:'running',createdAt:Date.now(),controller:new AbortController(),items:places.map(p=>({placeId:p.id,name:p.name,status:'queued',message:'等待检索',query:'',candidates:[],cardIds:[]}))};jobs.set(j.id,j);
    const snapshot={...config};let cursor=0;const worker=async()=>{while(cursor<j.items.length){const item=j.items[cursor++];await work(j,item,snapshot);}};
    j.promise=Promise.all([worker(),worker()]).then(()=>{j.status=j.controller.signal.aborted?'cancelled':'complete';});return view(j);
  }
  return {settings,configure,start,get:(spaceId,id)=>view(getJob(spaceId,id)),async select(spaceId,id,input){const j=getJob(spaceId,id),item=j.items.find(i=>i.placeId===input.placeId);if(!item||item.status!=='review')throw fail('此地点已处理或当前不可选择',409);const candidate=item.candidates.find(c=>c.id===input.candidateId);if(!candidate||candidate.disambiguation)throw fail('请选择明确的地点资料，消歧义页不能作为地点来源');await save(j,item,candidate);return view(j);},cancel(spaceId,id){const j=getJob(spaceId,id);j.controller.abort();j.status='cancelled';for(const i of j.items)if(i.status==='queued')i.status='cancelled';return view(j);},async close(){closed=true;for(const j of jobs.values())j.controller.abort();await Promise.allSettled([...jobs.values()].map(j=>j.promise));}};
}
