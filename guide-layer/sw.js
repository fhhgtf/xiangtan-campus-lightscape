const SHELL='guide-shell-v1',SPACE_PREFIX='guide-space-v1:';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const baseKey=url=>new URL(url.pathname,self.location.origin).href;
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname==='/sw.js')return;
  const bundle=/^\/api\/v1\/spaces\/([a-zA-Z0-9_-]+)\/bundle$/.exec(url.pathname);
  if(url.pathname.startsWith('/api/')&&!bundle)return;
  event.respondWith((async()=>{try{return await fetch(request);}catch(error){const cache=await caches.open(bundle?SPACE_PREFIX+bundle[1]:SHELL),saved=await cache.match(bundle?request.url:baseKey(url));if(saved)return saved;throw error;}})());
});
self.addEventListener('message',event=>{
  if(event.data?.type!=='DOWNLOAD')return;
  const port=event.ports[0],id=event.data.spaceId;if(!port||!/^[a-zA-Z0-9_-]{1,80}$/.test(id||''))return;
  event.waitUntil((async()=>{try{
    const prefix='/api/v1/spaces/'+id,manifest=await fetch(prefix+'/offline-manifest'),bundleResponse=await fetch(prefix+'/bundle');if(!manifest.ok||!bundleResponse.ok)throw Error('无法获取离线资料');
    const {files}=await manifest.json();if(!Array.isArray(files)||files.length>100||files.some(f=>typeof f!=='string'||!f.startsWith('/')||f.startsWith('//')||f.includes('..')||f.startsWith('/api/')))throw Error('资源清单无效');
    const responses=[];let count=0;for(const file of files){const r=await fetch(file,{cache:'reload'});if(!r.ok)throw Error('保存失败：'+file);responses.push([file,r]);port.postMessage({count:++count,total:files.length+1});}
    const shell=await caches.open(SHELL);for(const [file,r]of responses)await shell.put(new URL(file,self.location.origin).href,r);
    const data=await caches.open(SPACE_PREFIX+id);await data.put(new URL(prefix+'/bundle',self.location.origin).href,bundleResponse);port.postMessage({done:true,count:++count,total:files.length+1});
  }catch(e){port.postMessage({error:e.message});}})());
});
