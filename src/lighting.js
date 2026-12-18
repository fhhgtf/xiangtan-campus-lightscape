import * as THREE from 'three';

// Two complete light rigs share the same astronomical time slider.
export function createLighting(scene) {
  scene.background=new THREE.Color(0x071422);
  scene.fog=new THREE.Fog(0x13283e,360,1000);
  const hemi=new THREE.HemisphereLight(0x8baeda,0x263d34,.78);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xaacaff,1.35);sun.position.set(-75,110,55);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-195;sun.shadow.camera.right=195;sun.shadow.camera.top=195;sun.shadow.camera.bottom=-195;
  sun.shadow.camera.near=1;sun.shadow.camera.far=480;sun.shadow.bias=-.0003;sun.shadow.normalBias=.09;sun.shadow.radius=2.5;scene.add(sun);
  const fill=new THREE.DirectionalLight(0x6e9bd1,.42);fill.position.set(95,60,-100);scene.add(fill);
  const rim=new THREE.DirectionalLight(0x82c9e7,.20);rim.position.set(-110,45,-95);scene.add(rim);
  let mode='cool',lastValue=87.5,lastLamps=null;
  const palettes={
    cool:{sky:0x081727,fog:0x213a54,key:0xa1bde4,fill:0x5795d1,ground:0x263d34,accent:0x83daff,window:0xffdda6},
    warm:{sky:0x211a25,fog:0x5b4946,key:0xffd4ac,fill:0x9b8dad,ground:0x4c4437,accent:0xffcc80,window:0xffcb86},
  };
  function setTime(value,lamps=lastLamps){
    lastLamps=lamps;lastValue=Number.isFinite(Number(value))?Number(value):87.5;
    const hour=6+THREE.MathUtils.clamp(lastValue,0,100)/100*16;
    const daylight=Math.max(0,Math.sin((hour-6)/13.1*Math.PI));
    const night=THREE.MathUtils.smoothstep(hour,17.3,20);
    const dusk=THREE.MathUtils.smoothstep(hour,15.5,18.4)*(1-THREE.MathUtils.smoothstep(hour,19.3,20.6));
    const p=palettes[mode],warm=mode==='warm';
    const daySky=new THREE.Color(warm?0xb6bec7:0xa9c1d4),nightSky=new THREE.Color(p.sky);
    scene.background.copy(daySky.lerp(nightSky,night));
    scene.fog.color.copy(new THREE.Color(warm?0xcac4ba:0xb8cbd5).lerp(new THREE.Color(p.fog),night));
    scene.fog.near=360;scene.fog.far=1050;
    sun.color.copy(new THREE.Color(warm?0xffe5c6:0xf6f6ed).lerp(new THREE.Color(p.key),night));
    if(!warm)sun.color.lerp(new THREE.Color(0xffd2aa),dusk*.32);
    sun.intensity=THREE.MathUtils.lerp(1.65,1.28,night);
    sun.position.set(-75,95+daylight*35,65);
    hemi.color.copy(new THREE.Color(0xd3e1e6).lerp(new THREE.Color(warm?0xbca6a3:0x89a8cf),night));
    hemi.groundColor.set(p.ground);hemi.intensity=1.02-night*.32;
    fill.color.set(p.fill);fill.intensity=.22+night*.21;
    rim.color.set(warm?0xffcb92:0x7dbee4);rim.intensity=.10+night*.20;
    if(lamps){lamps.material.emissive.set(warm?0xffce90:0xd0edff);lamps.material.emissiveIntensity=.02+night*1.8;lamps.heads.material.color.set(night>.5?0xffe6b6:0xe5e7df);}
    return hour;
  }
  function setTheme(next){mode=next==='warm'?'warm':'cool';setTime(lastValue,lastLamps);return state();}
  function state(){const p=palettes[mode];return {mode,night:THREE.MathUtils.smoothstep(6+lastValue*.16,17.3,20),accent:p.accent,window:p.window};}
  return {sun,hemi,fill,rim,setTime,setTheme,get state(){return state();}};
}
