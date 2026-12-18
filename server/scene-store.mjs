import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getPlace, places, bindings, roleNames, ranges, defaults, roomColors } from '../src/scene-catalog.js';

function reject(message, status=400) { throw Object.assign(Error(message),{status}); }
function normalize(place, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) reject('场景参数无效');
  const result=defaults(place.room);
  for (const key of Object.keys(result)) {
    if (key==='colors') continue;
    const value=input[key] ?? result[key];
    if (ranges[key]) {
      const [min,max]=ranges[key];
      if (!Number.isInteger(value) || value<min || value>max) reject('尺寸或数量超出了编辑范围');
    } else if (typeof value!=='boolean') reject('开关参数无效');
    result[key]=value;
  }
  if (!input.colors || typeof input.colors!=='object' || Array.isArray(input.colors)) reject('缺少配色');
  for (const [role,color] of Object.entries(input.colors)) {
    if (!Object.hasOwn(place.room?roomColors:roleNames,role) || typeof color!=='string' || !/^#[0-9a-f]{6}$/i.test(color)) reject('配色无效');
    result.colors[role]=color;
  }
  if (place.id==='library' && input.photoLibrary!==undefined) {
    if(typeof input.photoLibrary!=='boolean')reject('图书馆版本无效');
    result.photoLibrary=input.photoLibrary;
    if (input.photoLibrary && input.libraryRoadWidth!==undefined) {
      if(![2.8,3.6,4.4].includes(input.libraryRoadWidth))reject('馆前车道宽度无效');
      result.libraryRoadWidth=input.libraryRoadWidth;
    }
  }
  if (place.unbound && input.binding) {
    if (!bindings.has(input.binding)) reject('只能关联未命名楼体');
    result.binding=input.binding;
  }
  return result;
}

export function publicScenes(records) {
  return Object.fromEntries(Object.entries(records).filter(([,r])=>r.published).map(([id,r])=>[id,r.published]));
}

// Saves are scoped to a single address. A stale tab cannot overwrite a newer edit.
export function changeScene(records, request) {
  const {id,action,revision,design}=request ?? {};
  const place=getPlace(id);
  if (!place) reject('找不到该场景');
  const old=records[id] ?? {revision:0};
  if (old.revision!==revision) reject('另一页已保存这个地点，请刷新后再编辑。',409);
  if (!records[id] && Object.keys(records).length>=5000) reject('已达到场景数量上限');
  const next={...old,revision:revision+1,updatedAt:Date.now()};
  if (action==='save' || action==='publish') next.draft=normalize(place,design);
  if (action==='publish') {
    if (place.room && places.get(place.parent).unbound && !records[place.parent]?.published) reject('请先关联并投放所属教学楼');
    if (place.unbound && !next.draft.binding) reject('请先选择校园中的楼体');
    const target=next.draft.binding ?? id;
    if (bindings.has(target)) {
      for (const [other,value] of Object.entries(records)) {
        if (other!==id && value.published && (value.published.binding ?? other)===target) reject('该楼体已有其他投放，请先撤回对应场景。',409);
      }
    }
    next.published=next.draft;
    next.publishedAt=next.updatedAt;
  } else if (action==='withdraw') {
    if (!old.published) reject('此处尚未投放');
    if (place.unbound && Object.keys(records).some(key=>key.startsWith(`room:${id}:`) && records[key].published)) reject('请先撤回此楼已投放的教室');
    delete next.published;
    delete next.publishedAt;
  } else if (action!=='save') reject('未知场景操作');
  return {...records,[id]:next};
}

export function sceneStore(file) {
  let queue=Promise.resolve();
  async function read() {
    try { return JSON.parse(await fs.readFile(file,'utf8')); }
    catch(e) { if(e.code==='ENOENT') return {}; throw e; }
  }
  function write(request) {
    const operation=queue.then(async()=>{
      const next=changeScene(await read(),request);
      await fs.mkdir(path.dirname(file),{recursive:true});
      const temp=file+'.'+randomUUID()+'.tmp';
      await fs.writeFile(temp,JSON.stringify(next,null,2));
      await fs.rename(temp,file);
      return next;
    });
    queue=operation.catch(()=>{});
    return operation;
  }
  return {read,write};
}
