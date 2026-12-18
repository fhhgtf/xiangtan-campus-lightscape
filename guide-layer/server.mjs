import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {validateModelAsset} from './model-asset.js';
import {createStore,fail,identifier,validateSpace,validateEntity,validateBundle,publicBundle,point} from './storage.mjs';
import {coarsePoint} from './core.js';
import {createResearch} from './research.mjs';
import {createKnowledgeStore,knowledgeCategories} from './knowledge-store.mjs';
export const ROOT=fileURLToPath(new URL('.',import.meta.url));
const shell=['/','/index.html','/embed.html','/style.css','/workbench.css','/scene.css','/entry.js','/scene.js','/app.js','/core.js','/map.js','/map-native.js','/sharing.js','/gps.js','/assets/garden.svg'];
const local=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&['127.0.0.1','localhost','[::1]'].includes(new URL('http://'+req.headers.host).hostname);
const equal=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function createGuideServer({storeFile=process.env.GUIDE_DATA_FILE||path.join(ROOT,'data','guide.json'),researchFetch=fetch}={}){
  const staticRoot=await fs.realpath(ROOT),modelDir=storeFile+'.models';
  const store=await createStore(storeFile),adminToken=randomBytes(24).toString('hex'),sessions=new Map(),notes=new Map();
  const research=await createResearch({store,configFile:storeFile+'.research.json',fetcher:researchFetch});
  const knowledge=await createKnowledgeStore(storeFile+'.knowledge.json');
  const json=(res,v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(v));};
  const get=(state,id)=>{const b=state.spaces.find(b=>b.space.id===id);if(!b)throw fail('空间不存在',404);return b;};
  const admin=req=>{if(!local(req)||!equal(req.headers['x-guide-admin'],adminToken))throw fail('后台仅允许服务器本机管理员操作',403);};
  async function body(req,max=2e6){let n=0,chunks=[];for await(const c of req){n+=c.length;if(n>max)throw fail('请求超过'+max/1e6+'MB',413);chunks.push(c);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail('JSON 格式无效');}}
  function cleanup(){const now=Date.now();for(const [id,s]of sessions)if(now-s.last>60000){sessions.delete(id);for(const[k,n]of notes)if(n.owner===id)notes.delete(k);}for(const[id,n]of notes)if(now-n.created>7200000)notes.delete(id);}
  const timer=setInterval(cleanup,5000);timer.unref();
  const session=(req,id,spaceId,token)=>{const s=sessions.get(id);if(!s||s.spaceId!==spaceId||!equal(token||req.headers['x-guide-session'],s.token))throw fail('共享会话已失效',401);return s;};
  const server=http.createServer(async(req,res)=>{
    try{
      const origin='http://'+req.headers.host,url=new URL(req.url,origin),p=url.pathname,method=req.method;
      if(p.startsWith('/api/')){
        if(req.headers.origin&&req.headers.origin!==origin&&req.headers.origin!=='https://'+req.headers.host)throw fail('不允许跨来源 API 请求；请通过嵌入模块接入',403);
        if(p==='/api/v1/spaces'&&method==='GET'){json(res,store.read().spaces.map(b=>({...b.space,placeCount:b.places.length,cardCount:b.cards.filter(c=>c.status==='published').length})));return;}
        if(p==='/api/v1/admin/session'&&method==='GET'){if(!local(req))throw fail('后台仅允许服务器本机操作',403);json(res,{token:adminToken});return;}
        if(p==='/api/v1/knowledge'&&method==='GET'){json(res,knowledge.lookup({spaceId:url.searchParams.get('spaceId')||'',placeId:url.searchParams.get('placeId')||'',query:url.searchParams.get('q')||''}));return;}
        if(p.startsWith('/api/v1/admin/knowledge')){
          admin(req);const route=p.slice('/api/v1/admin/knowledge'.length);
          if(!route&&method==='GET')json(res,{...knowledge.read(),categories:knowledgeCategories});
          else if(route==='/lookup'&&method==='GET')json(res,knowledge.lookup({spaceId:url.searchParams.get('spaceId')||'',placeId:url.searchParams.get('placeId')||'',query:url.searchParams.get('q')||''},true));
          else if(route==='/import'&&method==='POST')json(res,await knowledge.import(await body(req,16e6)));
          else if(route==='/remove'&&method==='POST'){const input=await body(req);json(res,await knowledge.remove(input.kind,identifier(input.id)));}
          else if(['/subjects','/entries','/sources'].includes(route)&&method==='POST'){
            const input=await body(req);if(route==='/subjects')for(const b of input.bindings||[]){if(!get(store.read(),b.spaceId).places.some(p=>p.id===b.placeId))throw fail('绑定的沙盘地点不存在');}
            json(res,await knowledge.save(route.slice(1),input));
          }else throw fail('接口不存在',404);return;
        }
        if(p==='/api/v1/admin/models'&&method==='POST'){
          admin(req);const input=await body(req,72e6);let asset;try{asset=validateModelAsset(input.asset);}catch(e){throw fail(e.message);}
          const data=JSON.stringify(asset),assetId=createHash('sha256').update(data).digest('hex').slice(0,40);await fs.mkdir(modelDir,{recursive:true});
          const target=path.join(modelDir,assetId+'.json'),temp=target+'.'+randomBytes(6).toString('hex')+'.tmp';try{await fs.writeFile(temp,data);await fs.rename(temp,target);}finally{await fs.rm(temp,{force:true});}
          json(res,{assetId,fileName:asset.entry.split('/').at(-1),format:path.extname(asset.entry).slice(1).toUpperCase()});return;
        }
        const modelMatch=/^\/api\/v1\/models\/([a-f0-9]{40})$/.exec(p);
        if(modelMatch&&method==='GET'){const data=await fs.readFile(path.join(modelDir,modelMatch[1]+'.json'));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'});res.end(data);return;}
        if(p==='/api/v1/admin/research-config'){admin(req);if(method==='GET')json(res,research.settings());else if(method==='POST')json(res,await research.configure(await body(req)));else throw fail('方法不支持',405);return;}
        if(p==='/api/v1/admin/spaces'&&method==='POST'){
          admin(req);const input=await body(req,8e6);const model3d=(input.bundle?.space||input.space)?.model3d;if(model3d){if(!/^[a-f0-9]{40}$/.test(model3d.assetId||''))throw fail('3D模型引用无效');try{await fs.access(path.join(modelDir,model3d.assetId+'.json'));}catch{throw fail('请先导入模型文件，再保存空间');}}
          const result=await store.transaction(state=>{
            const bundle=input.bundle?validateBundle(input.bundle):null,s=bundle?.space||validateSpace(input.space),old=state.spaces.find(v=>v.space.id===s.id);
            if(old&&input.createOnly)throw fail('空间标识已存在',409);
            if(old&&old.space.coordinateSystem!==s.coordinateSystem&&(old.places.length||old.zones.length))throw fail('已有地点的空间不能直接改变坐标类型；请新建空间',409);
            if(!old&&state.spaces.length>=200)throw fail('空间数量已达上限');
            if(old){if(bundle)Object.assign(old,bundle);else old.space=s;return old;}
            const b=bundle||{space:s,places:[],cards:[],zones:[]};state.spaces.push(b);return b;
          });json(res,result);return;
        }
        const match=/^\/api\/v1\/spaces\/([a-zA-Z0-9_-]+)(?:\/(.*))?$/.exec(p);if(!match)throw fail('接口不存在',404);
        const [,id,route='bundle']=match,bundle=get(store.read(),id);
        if(route==='bundle'&&method==='GET'){const result=publicBundle(bundle);result.cards.push(...knowledge.cardsFor(id,bundle.places));json(res,result);return;}
        if(route==='offline-manifest'&&method==='GET'){json(res,{files:[...new Set([...shell,...(bundle.space.background?[bundle.space.background]:[])])]});return;}
        if(route.startsWith('admin/')){
          admin(req);
          if(route==='admin/data'&&method==='GET'){json(res,bundle);return;}
          const task=/^admin\/research(?:\/([a-zA-Z0-9_-]+)(?:\/(select|cancel))?)?$/.exec(route);
          if(task){const [,jobId,action]=task;if(!jobId&&method==='POST')json(res,research.start(id,await body(req)),202);else if(jobId&&!action&&method==='GET')json(res,research.get(id,jobId));else if(jobId&&action==='select'&&method==='POST')json(res,await research.select(id,jobId,await body(req)));else if(jobId&&action==='cancel'&&method==='POST')json(res,research.cancel(id,jobId));else throw fail('方法不支持',405);return;}
          if(route==='admin/publish'&&method==='POST'){
            const {ids}=await body(req);if(!Array.isArray(ids)||!ids.length||ids.length>200||new Set(ids).size!==ids.length)throw fail('请选择1至200张不同卡片');
            const result=await store.transaction(state=>{const b=get(state,id);for(const cid of ids){const c=b.cards.find(c=>c.id===cid);if(!c)throw fail('选中的卡片不存在',404);if(!c.sourceUrl||c.verification!=='referenced')throw fail('批量发布仅用于附有来源的草稿，请逐条编辑其他资料');c.status='published';c.updatedAt=new Date().toISOString();}return {published:ids.length};});json(res,result);return;
          }
          if(method!=='POST')throw fail('方法不支持',405);
          const input=await body(req),kind=route.slice(6);
          if(!['places','cards','zones','remove'].includes(kind))throw fail('接口不存在',404);
          const result=await store.transaction(state=>{const b=get(state,id);
            if(kind==='remove'){
              if(!['places','cards','zones'].includes(input.kind))throw fail('未知类型');
              const list=b[input.kind],item=list.find(v=>v.id===input.id);if(!item)throw fail('条目不存在',404);
              if(input.kind==='places'&&b.cards.some(c=>c.placeId===input.id))throw fail('请先移除该地点的资料，避免悬空引用',409);
              b[input.kind]=list.filter(v=>v.id!==input.id);return {ok:true};
            }
            const item=validateEntity(kind,input,b),max={places:5000,cards:10000,zones:500}[kind];if(b[kind].length>=max&&!b[kind].some(v=>v.id===item.id))throw fail('条目数量已达上限');b[kind]=[...b[kind].filter(v=>v.id!==item.id),item];return item;
          });json(res,result);return;
        }
        cleanup();
        if(route==='room/join'&&method==='POST'){
          const b=await body(req),room=identifier(b.room);if(room.length<4||room.length>32)throw fail('房间码须为4至32位');
          if(sessions.size>=1000||[...sessions.values()].filter(s=>s.spaceId===id&&s.room===room).length>=12)throw fail('房间已满',429);
          const s={id:randomBytes(10).toString('hex'),token:randomBytes(24).toString('hex'),spaceId:id,room,name:'同行者'+Math.floor(100+Math.random()*900),last:Date.now(),point:null,trail:[],source:'simulation'};sessions.set(s.id,s);json(res,{id:s.id,token:s.token,name:s.name});return;
        }
        if(route==='room'&&method==='GET'){
          const own=session(req,url.searchParams.get('id'),id);json(res,{peers:[...sessions.values()].filter(s=>s.spaceId===id&&s.room===own.room&&s.id!==own.id&&s.point).map(s=>({id:s.id,name:s.name,point:s.point,trail:s.trail,source:s.source})),notes:[...notes.values()].filter(n=>n.spaceId===id&&n.room===own.room).map(({spaceId,room,owner,...n})=>({...n,mine:owner===own.id}))});return;
        }
        if(/^room\/(position|note|leave|remove-note)$/.test(route)&&method==='POST'){
          const input=await body(req),own=session(req,input.id,id,input.token);own.last=Date.now();
          if(route==='room/leave'){sessions.delete(own.id);for(const[k,n]of notes)if(n.owner===own.id)notes.delete(k);}
          if(route==='room/position'){
            const p=coarsePoint(point(input.point,bundle.space),bundle.space);own.point=p;own.source=input.source==='gps'?'gps':'simulation';if(!own.trail.length||own.trail.at(-1).some((v,i)=>v!==p[i]))own.trail.push(p);own.trail=own.trail.slice(-40);
          }
          if(route==='room/note'){
            if(typeof input.text!=='string'||!input.text.trim()||input.text.length>160)throw fail('留言须为1至160字');
            if([...notes.values()].filter(n=>n.owner===own.id).length>=3)throw fail('每人最多3条留言');
            const n={id:randomBytes(8).toString('hex'),spaceId:id,room:own.room,owner:own.id,text:input.text.trim(),name:own.name,created:Date.now(),point:coarsePoint(point(input.point,bundle.space),bundle.space)};notes.set(n.id,n);
          }
          if(route==='room/remove-note'){const n=notes.get(input.noteId);if(!n||n.owner!==own.id)throw fail('仅能撤回自己的留言',403);notes.delete(n.id);}
          json(res,{ok:true});return;
        }
        throw fail('接口不存在',404);
      }
      if(!['GET','HEAD'].includes(method))throw fail('方法不支持',405);
      let pathname=decodeURIComponent(p);if(pathname==='/')pathname='/index.html';if(pathname==='/admin')pathname='/admin.html';if(pathname==='/create')pathname='/create.html';if(pathname==='/research')pathname='/research.html';if(pathname==='/scene')pathname='/index.html';if(pathname==='/knowledge')pathname='/assets/knowledge.html';
      if(!/^\/(?:index.html|embed.html|admin.html|sample-host.html|scene.css|entry.js|scene.js|workbench.css|create.html|research.html|style.css|app.js|admin.js|import.js|research-page.js|model-import.js|model-asset.js|model-loader.js|model-viewer.js|model-page.js|model.css|space-view.js|core.js|map.js|map-native.js|sharing.js|gps.js|sdk.js|sw.js|assets\/[\w./-]+|vendor\/[\w./-]+)$/.test(pathname)||pathname.split('/').some(v=>v==='..'||v.startsWith('.')))throw fail('资源不存在',404);
      const file=path.resolve(ROOT,'.'+pathname),real=await fs.realpath(file),relative=path.relative(staticRoot,real);if(relative.startsWith('..')||path.isAbsolute(relative))throw fail('无权访问',403);
      const data=await fs.readFile(real),ext=path.extname(file),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.webp':'image/webp'};
      const headers={'Content-Type':(mime[ext]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
      if(pathname==='/sdk.js')headers['Access-Control-Allow-Origin']='*'; // Public, credential-free module; APIs remain same-origin.
      if(pathname==='/embed.html'){const b=get(store.read(),url.searchParams.get('spaceId')||'demo-garden');headers['Content-Security-Policy']="frame-ancestors 'self' "+b.space.allowedOrigins.join(' ');}
      else if(['/admin.html','/create.html','/research.html','/assets/knowledge.html'].includes(pathname))headers['Content-Security-Policy']="frame-ancestors 'none'";
      res.writeHead(200,headers);res.end(method==='HEAD'?undefined:data);
    }catch(e){if(!res.headersSent)json(res,{error:e.status?e.message:e.code==='ENOENT'?'资源不存在':'服务处理失败'},e.status||(e.code==='ENOENT'?404:500));else res.end();}
  });
  server.on('close',()=>{clearInterval(timer);void research.close();});return {server,store,research,knowledge};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.argv[2]||4180);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('端口须为1024至65535');
  const {server}=await createGuideServer();server.on('error',e=>{console.error(e.message);process.exitCode=1;});server.listen(port,process.argv.includes('--lan')?'0.0.0.0':'127.0.0.1',()=>console.log(`Guide: http://127.0.0.1:${port}/\nAdmin: http://127.0.0.1:${port}/admin`));
}
