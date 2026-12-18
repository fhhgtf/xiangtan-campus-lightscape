export function createGPS({onPosition,onState,delegate=null}){
  let watch=null,active=false,valid=false,last=0,destroyed=false;
  const state=(a,v,message)=>{active=a;valid=v;onState({active,valid,message});};
  function receive(position){if(destroyed||!active)return;const {coords:c,timestamp}=position;last=timestamp||Date.now();if(Date.now()-last>30000||!Number.isFinite(c.accuracy)||c.accuracy>50)return state(true,false,'定位暂不可用，等待更清晰的信号');try{onPosition({coordinateSystem:'wgs84',point:[c.longitude,c.latitude],accuracy:c.accuracy,timestamp:last,source:'gps'});state(true,true,`定位中 · 精度约 ${Math.round(c.accuracy)} 米`);}catch(e){state(true,false,e.message);}}
  function stop(){if(watch!==null)navigator.geolocation?.clearWatch(watch);watch=null;if(delegate&&active)delegate('stop');state(false,false,'定位已关闭');}
  function start(){if(active||destroyed)return;if(delegate){state(true,false,'等待宿主提供 GPS 定位');delegate('start');return;}if(!isSecureContext||!navigator.geolocation)return state(false,false,'定位需要 HTTPS 或本机 localhost');state(true,false,'等待位置授权…');watch=navigator.geolocation.watchPosition(receive,e=>{if(e.code===1){stop();state(false,false,'未获得位置授权，可继续点选探索');}else state(true,false,'暂未收到有效位置，请稍后再试');},{enableHighAccuracy:true,maximumAge:1000,timeout:15000});}
  const timer=setInterval(()=>{if(active&&valid&&Date.now()-last>30000)state(true,false,'定位已过期，等待新的位置');},1000);
  return {start,stop,receiveExternal(input){if(destroyed||!active)return;last=input.timestamp||Date.now();onPosition(input);state(true,true,`定位中 · 精度约 ${Math.round(input.accuracy)} 米`);},externalState(s){state(s.active,s.valid,s.message);},get active(){return active;},destroy(){stop();destroyed=true;clearInterval(timer);}};
}
