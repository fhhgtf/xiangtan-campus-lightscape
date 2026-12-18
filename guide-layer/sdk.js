export function createGuide({serverUrl=new URL('.',import.meta.url).origin,spaceId,container=document.body,onNavigate,onPosition,onGPSMode,onZones,onNearby,onError=()=>{},offset={right:20,bottom:24}}={}){
  if(!spaceId)throw Error('createGuide 需要 spaceId');
  const origin=new URL(serverUrl).origin,parentOrigin=location.origin,instance=crypto.randomUUID();
  if(!/^https?:/.test(parentOrigin))throw Error('请通过 HTTP(S) 网页接入导览层');
  const frame=document.createElement('iframe');frame.title='迹间 · 空间导览';frame.dataset.guideLayer=spaceId;
  frame.src=new URL('embed.html?'+new URLSearchParams({spaceId,parentOrigin,instance}),origin+'/').href;
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');
  Object.assign(frame.style,{position:'fixed',right:offset.right+'px',bottom:offset.bottom+'px',width:'56px',height:'56px',border:'0',background:'transparent',zIndex:'10030',colorScheme:'light',maxWidth:'calc(100vw - 24px)'});
  let ready=false,destroyed=false,latest=null,watch=null,resolveReady,rejectReady,lastFix=0,gpsActive=false,gpsValid=false,activeSpace=null;
  const pending=[],promise=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const send=(action,payload={})=>{if(!destroyed)frame.contentWindow?.postMessage({channel:'guide-layer',version:1,instance,action,...payload},origin);};
  const queue=(action,payload)=>{if(destroyed)return;if(ready)send(action,payload);else pending.push([action,payload]);};
  function gpsState(active,valid,message){gpsActive=active;gpsValid=valid;send('gps-state',{state:{active,valid,message}});onGPSMode?.(active,valid);}
  function stopGPS(){if(watch!==null)navigator.geolocation?.clearWatch(watch);watch=null;lastFix=0;gpsState(false,false,'定位已关闭');}
  function startGPS(){if(watch!==null)return;if(!isSecureContext||!navigator.geolocation)return gpsState(false,false,'定位需要 HTTPS 或本机 localhost');gpsState(true,false,'等待宿主的位置授权…');watch=navigator.geolocation.watchPosition(p=>{lastFix=p.timestamp||Date.now();if(Date.now()-lastFix>30000||p.coords.accuracy>50)return gpsState(true,false,'定位精度不足，暂停位置同步');send('gps-position',{position:{coordinateSystem:'wgs84',point:[p.coords.longitude,p.coords.latitude],accuracy:p.coords.accuracy,timestamp:lastFix,source:'gps'}});},e=>{if(e.code===1){stopGPS();gpsState(false,false,'未获得位置授权，可继续探索');}else gpsState(true,false,'等待有效位置');},{enableHighAccuracy:true,maximumAge:1000,timeout:15000});}
  function receive(e){const d=e.data;if(destroyed||e.source!==frame.contentWindow||e.origin!==origin||!d||d.channel!=='guide-layer'||d.version!==1||d.instance!==instance)return;
    if(d.action==='ready'&&!ready){ready=true;activeSpace=d.space;clearTimeout(timeout);for(const [action,payload]of pending.splice(0))send(action,payload);if(latest)send('position',{position:latest});resolveReady(d.space);}
    if(d.action==='resize'){const sizes={closed:[56,56],nearby:[310,164],open:[410,720]},size=sizes[d.mode];if(size){frame.style.width=size[0]+'px';frame.style.height=`min(${size[1]}px, calc(100dvh - ${offset.bottom+24}px))`;}}
    if(d.action==='navigate'&&typeof d.placeId==='string')onNavigate?.({placeId:d.placeId,point:d.point});
    if(d.action==='position'&&d.position?.source==='gps'){gpsState(true,true,'GPS 同步中');onPosition?.(d.position);}
    if(d.action==='zones'&&Array.isArray(d.zones)){if(d.space?.id===spaceId)activeSpace=d.space;onZones?.(d.zones,activeSpace);}
    if(d.action==='nearby')onNearby?.(d.place||null);
    if(d.action==='gps-start')startGPS();if(d.action==='gps-stop')stopGPS();
    if(d.action==='gps-invalid')gpsState(true,false,d.message||'位置暂不可用');
    if(d.action==='error')onError(d.message);
  }
  window.addEventListener('message',receive);
  frame.addEventListener('load',()=>send('hello',{capabilities:{navigate:typeof onNavigate==='function',gps:true}}));container.append(frame);
  const hello=setInterval(()=>{if(!ready)send('hello',{capabilities:{navigate:typeof onNavigate==='function',gps:true}});if(gpsActive&&gpsValid&&Date.now()-lastFix>30000)gpsState(true,false,'定位已过期，等待新位置');},1000);
  const timeout=setTimeout(()=>{if(!ready&&!destroyed){const error=Error('导览连接超时，请检查服务与允许接入来源');rejectReady(error);onError(error.message);}},15000);
  function destroy(){if(destroyed)return;stopGPS();send('destroy');destroyed=true;clearInterval(hello);clearTimeout(timeout);window.removeEventListener('message',receive);window.removeEventListener('pagehide',destroy);frame.remove();if(!ready)rejectReady(Error('导览已关闭'));}
  window.addEventListener('pagehide',destroy);
  return {ready:promise,element:frame,setPosition(position){latest=position;if(ready)send('position',{position});},inspectPlace(placeId){queue('inspect',{placeId});},open(tab='knowledge'){queue('open',{tab});},destroy};
}
