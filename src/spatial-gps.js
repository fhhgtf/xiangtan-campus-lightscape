import { createGeoTransform } from './guide-core.js';
import { CAMPUS } from './layout.js';
export function createSpatialGPS({ root, places, onPoint, onMode }) {
  const $=id=>root.querySelector('#'+id);let watch=null,transform=null,lastFix=0,valid=false,latest=null;
  const message=text=>{$('sp-gps-status').textContent=text;};
  for(const key of ['a','b'])for(const p of places){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;$('sp-geo-place-'+key).append(option);}
  $('sp-geo-place-a').value='gate';$('sp-geo-place-b').value='library';
  function anchors(){return ['a','b'].map(key=>{const p=places.find(p=>p.id===$('sp-geo-place-'+key).value),lat=$('sp-geo-lat-'+key).value,lon=$('sp-geo-lon-'+key).value;if(!lat.trim()||!lon.trim())throw Error('请填写两个地点的完整经纬度');return {...p,lat:Number(lat),lon:Number(lon)};});}
  try{const stored=JSON.parse(localStorage.getItem('campus-geo-anchors-v1')||'null');if(stored){for(const [i,key]of ['a','b'].entries()){if(!places.some(p=>p.id===stored[i].id))throw Error('地点已改变');$('sp-geo-place-'+key).value=stored[i].id;$('sp-geo-lat-'+key).value=stored[i].lat;$('sp-geo-lon-'+key).value=stored[i].lon;}transform=createGeoTransform(...anchors());$('sp-geo-feedback').textContent='已读取本浏览器保存的两点校准。';}}catch{}
  function markInvalid(text){valid=false;onMode(watch!==null,false);message(text);}
  function receive(position){latest=position;const c=position.coords;lastFix=position.timestamp||Date.now();$('sp-gps-detail').textContent=`精度约 ${Math.round(c.accuracy)} 米 · 位置只在当前浏览器使用，开启共享后发送粗略模型位置。`;
    if(Date.now()-lastFix>30000)return markInvalid('位置已过期，等待新定位');
    if(!transform)return markInvalid('已收到位置，请先完成两点地图校准');
    if(!Number.isFinite(c.accuracy)||c.accuracy>50)return markInvalid('定位精度不足，暂不更新模型位置');
    const p=transform.toScene({lat:c.latitude,lon:c.longitude}),b=CAMPUS.campusBounds;
    if(p.x<b.minX-30||p.x>b.maxX+30||p.z<b.minZ-30||p.z>b.maxZ+30)return markInvalid('当前位置在已校准校园范围之外');
    valid=true;onMode(true,true);onPoint(p,{metersPerUnit:transform.metersPerUnit});message('真实 GPS 同步中 · 地图比例来自两点校准');
  }
  function stop(){if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;valid=false;latest=null;lastFix=0;$('sp-gps-start').disabled=false;$('sp-gps-stop').disabled=true;onMode(false,false);message('GPS 已停止 · 可继续模拟探索');}
  $('sp-gps-start').onclick=()=>{if(!window.isSecureContext||!navigator.geolocation)return message('真实定位需要 HTTPS 或本机 localhost。手机通过局域网 HTTP 访问可使用全景与模拟导览。');if(watch!==null)return;$('sp-gps-start').disabled=true;$('sp-gps-stop').disabled=false;message('等待浏览器授权与定位…');watch=navigator.geolocation.watchPosition(receive,e=>{if(e.code===1){stop();message('位置授权未通过，可继续全景或模拟探索');}else markInvalid(e.code===3?'定位超时，等待信号恢复':'暂时无法定位，等待信号恢复');},{enableHighAccuracy:true,maximumAge:1000,timeout:15000});onMode(true,false);};
  $('sp-gps-stop').onclick=stop;
  $('sp-geo-save').onclick=()=>{try{const points=anchors();transform=createGeoTransform(...points);localStorage.setItem('campus-geo-anchors-v1',JSON.stringify(points.map(({id,lat,lon})=>({id,lat,lon}))));$('sp-geo-feedback').textContent='校准已保存。比例和方向需在现场复核。';if(latest)receive(latest);}catch(e){$('sp-geo-feedback').textContent=e.message;}};
  for(const key of ['a','b'])$('sp-geo-capture-'+key).onclick=()=>{if(!latest||Date.now()-(latest.timestamp||lastFix)>30000||latest.coords.accuracy>30){$('sp-geo-feedback').textContent='先开启定位，待精度优于30米后在对应地点采集。';return;}$('sp-geo-lat-'+key).value=latest.coords.latitude;$('sp-geo-lon-'+key).value=latest.coords.longitude;$('sp-geo-feedback').textContent='已填入当前位置，请确认你位于选中的地点。';};
  window.addEventListener('pagehide',stop);
  return { get active(){return watch!==null;},get valid(){return valid;},stop,update(){if(valid&&lastFix&&Date.now()-lastFix>30000)markInvalid('定位信号已过期，暂不跟随');} };
}
