import * as THREE from 'three';

// A local, repeatable grass carpet for distant lawns. Close views are backed
// by the real instanced blades in grass.js; no photograph or texture download.
export function createGrassGroundTexture(){
 const size=256,data=new Uint8Array(size*size*4);let state=31903;
 const random=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
 function pixel(x,y,value){const i=(((y+size)%size)*size+(x+size)%size)*4;data[i]=value;data[i+1]=Math.min(255,value+3);data[i+2]=value;data[i+3]=255;}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const patch=Math.sin(x*.042)*Math.sin(y*.035)+Math.cos(x*.018+y*.025)*.55;
  pixel(x,y,Math.round(230+patch*7+(random()-.5)*12));
 }
 for(let i=0;i<2600;i++){
  const x=Math.floor(random()*size),y=Math.floor(random()*size),length=3+Math.floor(random()*10),bend=(random()-.5)*4,value=Math.round(188+random()*56);
  for(let j=0;j<length;j++)pixel(x+Math.round(bend*j/length),y+j,value);
 }
 const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(.2,.2);
 texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;
 texture.name='procedural-mown-grass';return texture;
}
