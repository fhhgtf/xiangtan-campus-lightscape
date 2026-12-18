import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {validPoint,geoTransform} from './core.js';
import {initialStore} from './seeds.mjs';
export const fail=(message,status=400)=>Object.assign(Error(message),{status});
const str=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw fail('文本为空或超过长度限制');return v.trim();};
export function identifier(v){const s=str(v,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(s))throw fail('标识只支持字母、数字、短横线及下划线');return s;}
const positive=(v,fallback,max=100000)=>{v=v??fallback;if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>max)throw fail('范围或比例无效');return v;};
export function publicUrl(v){if(!v)return '';try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();return u.href;}catch{throw fail('网址须为有效的 http/https 地址');}}
export function point(v,space){if(!validPoint(v,space.coordinateSystem))throw fail('坐标无效，请检查坐标类型');return [...v];}
export function validateSpace(input){
  if(!input||typeof input!=='object')throw fail('缺少空间');
  if(!['local','wgs84'].includes(input.coordinateSystem))throw fail('请选择坐标类型');
  const s={id:identifier(input.id),name:str(input.name,100,true),description:str(input.description||'',500),coordinateSystem:input.coordinateSystem,metersPerUnit:positive(input.metersPerUnit,1,10000),allowedOrigins:[],anchors:[]};
  if(s.metersPerUnit<0.000001)throw fail('每个单位的米数至少为0.000001');
  s.center=point(input.center||[0,0],s);
  if(s.coordinateSystem==='local'){
    s.bounds=(input.bounds||[[-100,-100],[100,100]]).map(p=>point(p,s));
    if(s.bounds.length!==2||s.bounds[0].some((v,i)=>v>=s.bounds[1][i]))throw fail('平面范围须按左上角、右下角填写');
  }
  if(input.background){if(typeof input.background!=='string'||!/^\/assets\/[a-zA-Z0-9_./-]+\.(svg|png|jpg|jpeg|webp)$/.test(input.background)||input.background.includes('..'))throw fail('底图应放在独立包 assets 目录内');s.background=input.background;if(s.coordinateSystem!=='local')throw fail('自备平面图仅适用于虚拟坐标空间');}
  if(input.tileUrl){const u=publicUrl(input.tileUrl.replaceAll('{s}','a').replaceAll('{z}','0').replaceAll('{x}','0').replaceAll('{y}','0'));if(!u||!['{z}','{x}','{y}'].every(v=>input.tileUrl.includes(v)))throw fail('地图模板需包含 {z}/{x}/{y}');s.tileUrl=input.tileUrl;s.tileAttribution=str(input.tileAttribution||'自定义地图',150);}
  if(!Array.isArray(input.allowedOrigins)||input.allowedOrigins.length>30)throw fail('允许接入来源无效');
  s.allowedOrigins=input.allowedOrigins.map(v=>{if(typeof v!=='string'||!v)throw fail('接入来源无效');const u=new URL(publicUrl(v));if(u.origin!==v)throw fail('接入来源仅填写协议、主机和端口，不包含路径');return u.origin;});
  if(input.anchors?.length){if(s.coordinateSystem!=='local')throw fail('真实地理空间无需虚拟坐标校准');s.anchors=input.anchors.map(a=>({point:point(a.point,s),longitude:a.longitude,latitude:a.latitude}));const t=geoTransform(s.anchors);s.metersPerUnit=t.metersPerUnit;}
  s.researchContext=str(input.researchContext||'',200);s.isExample=input.isExample===true||s.id==='demo-garden';
  if(input.model){
    if(s.coordinateSystem!=='local')throw fail('模型轮廓仅用于虚拟坐标空间');const m=input.model;
    if(!Array.isArray(m.shapes)||!m.shapes.length||m.shapes.length>1600)throw fail('模型轮廓数量须为1至1600');
    s.model={fileName:str(m.fileName||'model',160),format:str(m.format||'',30),nodeCount:Math.round(positive(m.nodeCount,1,20000)),shapes:m.shapes.map(shape=>{
      if(!Array.isArray(shape.points)||shape.points.length<3||shape.points.length>64||!/^#[\da-f]{6}$/i.test(shape.fill||''))throw fail('模型轮廓无效');
      const points=shape.points.map(p=>point(p,s));if(points.some(p=>p.some((v,i)=>v<s.bounds[0][i]||v>s.bounds[1][i])))throw fail('模型轮廓超出空间范围');return {points,fill:shape.fill};
    })};
  }
  if(input.model3d){
    if(s.coordinateSystem!=='local')throw fail('3D沙盘需要虚拟场景坐标');const m=input.model3d;
    if(!/^[a-f0-9]{40}$/.test(m.assetId||''))throw fail('3D模型引用无效');
    s.model3d={assetId:m.assetId,fileName:str(m.fileName,160,true),format:str(m.format||'',30)};
  }
  return s;
}
export function validateEntity(kind,input,bundle){
  if(!input||typeof input!=='object')throw fail('缺少数据');
  const s=bundle.space,id=input.id?identifier(input.id):randomUUID();
  if(kind==='places')return {id,name:str(input.name,100,true),point:point(input.point,s),radius:positive(input.radius,30)};
  if(kind==='cards'){
    if(!bundle.places.some(p=>p.id===input.placeId))throw fail('请选择当前空间中的地点');
    const c={id,placeId:input.placeId,type:str(input.type||'导览',30,true),title:str(input.title,100,true),summary:str(input.summary,240,true),body:str(input.body,10000,true),time:str(input.time||'',100),sourceLabel:str(input.sourceLabel||'管理员录入',160),sourceUrl:publicUrl(input.sourceUrl),verification:['referenced','model','demo'].includes(input.verification)?input.verification:'pending',status:input.status==='published'?'published':'draft',updatedAt:new Date().toISOString()};
    if(c.verification==='referenced'&&!c.sourceUrl)throw fail('已附来源的资料必须填写来源网址');
    if(input.sources){if(!Array.isArray(input.sources)||input.sources.length>8)throw fail('来源数量超过限制');c.sources=input.sources.map(s=>({title:str(s.title,200,true),url:publicUrl(s.url),retrievedAt:str(s.retrievedAt||'',40)}));if(c.sources.some(s=>!s.url))throw fail('来源需要网址');}
    if(input.generated){const g=input.generated;c.generated={provider:str(g.provider,30,true),query:str(g.query,400,true),fingerprint:identifier(g.fingerprint),generatedAt:str(g.generatedAt,40,true)};}
    return c;
  }
  if(kind==='zones'){
    const g=input.geometry;if(!g||!['circle','polygon'].includes(g.type))throw fail('区域须为圆形或多边形');
    const geometry=g.type==='circle'?{type:'circle',center:point(g.center,s),radius:positive(g.radius,20)}:{type:'polygon',points:Array.isArray(g.points)?g.points.map(p=>point(p,s)):[]};
    if(g.type==='polygon'&&(geometry.points.length<3||geometry.points.length>100))throw fail('多边形须包含3到100个顶点');
    if(g.type==='polygon'&&Math.abs(geometry.points.reduce((sum,p,i)=>{const q=geometry.points[(i+1)%geometry.points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))<1e-12)throw fail('多边形不能退化为直线');
    return {id,name:str(input.name,100,true),reason:str(input.reason,1000,true),geometry,kind:input.kind==='restricted'?'restricted':'caution',confirmed:input.confirmed===true,enabled:input.enabled!==false};
  }
  throw fail('未知的数据类型');
}
export function validateBundle(input){
  const bundle={space:validateSpace(input.space),places:[],cards:[],zones:[]};
  for(const kind of ['places','cards','zones']){
    if(!Array.isArray(input[kind])||input[kind].length>({places:5000,cards:10000,zones:500}[kind]))throw fail('导入数量超过限制');
    const ids=new Set();for(const v of input[kind]){const item=validateEntity(kind,v,bundle);if(ids.has(item.id))throw fail('导入数据包含重复标识');ids.add(item.id);bundle[kind].push(item);}
  }
  return bundle;
}
export function publicBundle(b){return {...b,cards:b.cards.filter(c=>c.status==='published'),zones:b.zones.filter(z=>z.enabled)};}
export async function createStore(file){
  let state;try{state=JSON.parse(await fs.readFile(file,'utf8'));if(state.version!==1||!Array.isArray(state.spaces))throw Error('Unsupported guide store');}catch(e){if(e.code!=='ENOENT')throw e;state=initialStore();}
  let queue=Promise.resolve();
  async function transaction(change){const task=queue.then(async()=>{const next=structuredClone(state),result=await change(next);await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temp,JSON.stringify(next,null,2));await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true});}state=next;return result;});queue=task.catch(()=>{});return task;}
  return {read:()=>structuredClone(state),transaction};
}
