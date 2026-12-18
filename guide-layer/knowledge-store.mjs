import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {fail,identifier,publicUrl} from './storage.mjs';

export const knowledgeCategories=['基础信息','建筑结构','功能用途','历史沿革','人物','事件','文化故事','实用信息','其他'];
const empty=()=>({version:1,subjects:[],entries:[],sources:[]});
const text=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw fail('请填写文本并检查长度');return v.trim();};
const list=(v,max=30)=>{if(!Array.isArray(v)||v.length>max)throw fail('列表内容超过限制');return [...new Set(v.map(s=>text(s,100,true)))];};
const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const exists=(data,kind,id)=>data[kind].find(x=>x.id===id);
export function validateKnowledge(kind,input,data){
  if(!input||typeof input!=='object')throw fail('缺少条目');
  const id=input.id?identifier(input.id):randomUUID(),old=exists(data,kind,id),now=new Date().toISOString();
  const timestamp=v=>typeof v==='string'&&v.length<40&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():now;
  const base={id,createdAt:old?.createdAt||timestamp(input.createdAt),updatedAt:old?now:timestamp(input.updatedAt)};
  if(kind==='subjects'){
    const bindings=input.bindings??[];if(!Array.isArray(bindings)||bindings.length>100)throw fail('地点绑定无效');
    const clean=bindings.map(b=>({spaceId:identifier(b.spaceId),placeId:identifier(b.placeId)}));
    const keys=clean.map(b=>b.spaceId+':'+b.placeId);
    if(new Set(keys).size!==keys.length)throw fail('重复的地点绑定');
    for(const b of clean)if(data.subjects.some(s=>s.id!==id&&s.bindings.some(x=>x.spaceId===b.spaceId&&x.placeId===b.placeId)))throw fail('该沙盘地点已有知识档案，请编辑已有档案',409);
    return {...base,name:text(input.name,100,true),aliases:list(input.aliases??[]),context:text(input.context||'',200),notes:text(input.notes||'',2000),bindings:clean};
  }
  if(kind==='sources')return {...base,title:text(input.title,200,true),kind:['manual','official','web','book','other'].includes(input.kind)?input.kind:'manual',url:publicUrl(input.url),author:text(input.author||'',160),date:text(input.date||'',100),notes:text(input.notes||'',2000)};
  if(kind==='entries'){
    const subjectId=identifier(input.subjectId);if(!exists(data,'subjects',subjectId))throw fail('请选择已有地点档案');
    const sourceIds=list(input.sourceIds??[],20).map(identifier);if(sourceIds.some(s=>!exists(data,'sources',s)))throw fail('引用的来源不存在');
    const status=input.status==='published'?'published':'draft',body=text(input.body||'',20000);
    if(status==='published'&&!body)throw fail('发布前请填写正文');
    if(input.verification==='referenced'&&!sourceIds.length)throw fail('标为已附来源时需要选择来源');
    return {...base,subjectId,title:text(input.title,100,true),category:knowledgeCategories.includes(input.category)?input.category:'其他',summary:text(input.summary||'',240),body,time:text(input.time||'',100),tags:list(input.tags??[]),sourceIds,status,verification:input.verification==='referenced'?'referenced':'pending'};
  }
  throw fail('未知知识类型');
}
export function validateKnowledgeBundle(input){
  if(input?.version!==1)throw fail('请选择版本1的知识库JSON');const result=empty();
  for(const kind of ['subjects','sources','entries']){
    if(!Array.isArray(input[kind])||input[kind].length>20000)throw fail('知识库结构或数量无效');
    for(const item of input[kind]){if(!item.id||exists(result,kind,item.id))throw fail('条目标识缺失或重复');result[kind].push(validateKnowledge(kind,item,result));}
  }
  return result;
}
export async function createKnowledgeStore(file){
  let state=empty();try{state=validateKnowledgeBundle(JSON.parse(await fs.readFile(file,'utf8')));}catch(e){if(e.code!=='ENOENT')throw e;}
  let queue=Promise.resolve();
  function transaction(change){const task=queue.then(async()=>{const next=structuredClone(state),result=change(next);await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temp,JSON.stringify(next,null,2));await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true});}state=next;return result;});queue=task.catch(()=>{});return task;}
  return {
    read:()=>structuredClone(state),
    save(kind,input){if(!['subjects','sources','entries'].includes(kind))throw fail('未知知识类型');return transaction(data=>{const item=validateKnowledge(kind,input,data);if(data[kind].length>=20000&&!exists(data,kind,item.id))throw fail('知识条目数量已达上限');data[kind]=data[kind].filter(x=>x.id!==item.id);data[kind].push(item);return item;});},
    remove(kind,id){if(!['subjects','sources','entries'].includes(kind))throw fail('未知知识类型');return transaction(data=>{if(!exists(data,kind,id))throw fail('条目不存在',404);if(kind==='subjects'&&data.entries.some(x=>x.subjectId===id))throw fail('请先移除该档案的知识条目',409);if(kind==='sources'&&data.entries.some(x=>x.sourceIds.includes(id)))throw fail('该来源仍被引用，请先调整关联条目',409);data[kind]=data[kind].filter(x=>x.id!==id);return {ok:true};});},
    import(input){const checked=validateKnowledgeBundle(input);return transaction(data=>{for(const kind of ['subjects','sources','entries'])data[kind]=checked[kind];return {ok:true};});},
    lookup({spaceId='',placeId='',query=''}={},admin=false){
      let subjects=state.subjects.filter(s=>(!spaceId||s.bindings.some(b=>b.spaceId===spaceId&&(!placeId||b.placeId===placeId))));
      const q=norm(query);if(q)subjects=subjects.filter(s=>[s.name,...s.aliases].some(n=>norm(n).includes(q))||state.entries.some(e=>e.subjectId===s.id&&(admin||e.status==='published')&&norm([e.title,e.summary,e.body,...e.tags].join(' ')).includes(q)));
      let entries=state.entries.filter(e=>subjects.some(s=>s.id===e.subjectId)&&(admin||e.status==='published'));
      if(!admin)subjects=subjects.filter(s=>entries.some(e=>e.subjectId===s.id)).map(({notes,...s})=>s);
      const sourceIds=new Set(entries.flatMap(e=>e.sourceIds));
      return {version:1,subjects:structuredClone(subjects),entries:structuredClone(entries),sources:state.sources.filter(s=>sourceIds.has(s.id)).map(s=>admin?structuredClone(s):(({notes,...v})=>v)(s)),needsDisambiguation:!!q&&subjects.length>1};
    },
    cardsFor(spaceId,places){
      const cards=[];
      for(const subject of state.subjects)for(const binding of subject.bindings.filter(b=>b.spaceId===spaceId&&places.some(p=>p.id===b.placeId))){
        for(const entry of state.entries.filter(e=>e.subjectId===subject.id&&e.status==='published')){
          const sources=state.sources.filter(s=>entry.sourceIds.includes(s.id));
          cards.push({id:'kb-'+entry.id+'-'+binding.placeId,placeId:binding.placeId,type:entry.category,title:entry.title,summary:entry.summary||entry.body.slice(0,200),body:entry.body,time:entry.time,status:'published',verification:entry.verification,sourceLabel:sources.map(s=>s.title).join(' · ')||'手动录入 · 待核实',sourceUrl:sources.find(s=>s.url)?.url||'',sources:sources.map(s=>({title:s.title,url:s.url})),updatedAt:entry.updatedAt,knowledgeEntryId:entry.id,searchText:[subject.name,...subject.aliases,...entry.tags].join(' ')});
        }
      }return cards;
    }
  };
}
