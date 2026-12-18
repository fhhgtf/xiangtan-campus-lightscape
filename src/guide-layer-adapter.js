// Campus is one host. All content/UI/GPS/sharing live in the independent service.
import { MODEL_ZONES } from './spatial-model-zones.js';
export function createSpatialGuide({entries,getPosition,navigate,onGPSPoint,onGPSMode,onZones,pause,toast}){
  const override=new URLSearchParams(location.search).get('guideServer');
  const serverUrl=override||`${location.protocol}//${location.hostname}:4180`;
  let guide=null,last=0,gpsActive=false,zones=[...MODEL_ZONES],destroyed=false;
  onZones(zones);
  import(new URL('/sdk.js',serverUrl).href).then(({createGuide})=>{
    if(destroyed)return;
    guide=createGuide({serverUrl,spaceId:'campus-test',offset:{right:18,bottom:108},onNavigate:({placeId})=>{if(entries.has(placeId))navigate(placeId,{visit:true});},onGPSMode(active,valid){gpsActive=active;onGPSMode(active,valid);},onPosition(p){onGPSPoint({x:p.point[0],z:p.point[1]},{metersPerUnit:p.metersPerUnit});},onZones(items,space){const rules=items.map(z=>({...z,origin:'user',...(z.geometry.type==='polygon'?{points:z.geometry.points}:{x:z.geometry.center[0],z:z.geometry.center[1],radius:z.geometry.radius/(space?.metersPerUnit||1)})}));zones=[...MODEL_ZONES,...rules];onZones(zones);},onNearby(place){if(place){const p=getPosition();if(zones.some(z=>z.origin!=='model'&&z.confirmed&&z.kind==='restricted'&&((z.points&&inside([p.x,p.z],z.points))||(!z.points&&Math.hypot(p.x-z.x,p.z-z.z)<=z.radius))))pause('当前位置进入已确认限制区域，模拟导航已暂停。');}},onError:message=>toast(message)});
    guide.ready.catch(()=>{guide?.destroy();guide=null;});
  }).catch(()=>toast('独立导览服务尚未连接，请启动 guide-layer/server.mjs（4180）。'));
  const unload=()=>{destroyed=true;guide?.destroy();};window.addEventListener('pagehide',unload,{once:true});
  return {update(){const now=Date.now();if(guide&&!gpsActive&&now-last>500){last=now;const p=getPosition();guide.setPosition({coordinateSystem:'local',point:[p.x,p.z],source:'simulation',timestamp:now});}},drawMap(){},inspect(id){guide?.inspectPlace(id);},get gpsActive(){return gpsActive;},get zones(){return zones;},open(tab){guide?.open(tab);},destroy:unload};
}
function inside(p,points){let value=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])value=!value;}return value;}
