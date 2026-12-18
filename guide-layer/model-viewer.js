import * as T from './vendor/three/three.module.js';
import {OrbitControls} from './vendor/three/OrbitControls.js';
import {disposeModel} from './model-loader.js';
export function createModelViewer(container,{onPoint=()=>{},onSelect=()=>{}}={}){
  container.replaceChildren();container.classList.add('model-viewport');
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-label','可旋转缩放的立体3D沙盘');canvas.dataset.cameraType='PerspectiveCamera';canvas.dataset.guideEnabled='false';container.append(canvas);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  const scene=new T.Scene();scene.background=new T.Color('#afc4cc');const camera=new T.PerspectiveCamera(42,1,.01,10000),controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.485;controls.screenSpacePanning=true;
  scene.add(new T.HemisphereLight(0xe5f4ff,0x697756,2.7));const sun=new T.DirectionalLight(0xfff4dc,3);sun.position.set(120,200,100);scene.add(sun);
  let model=null,bundle=null,markers=[],selected='',grid=null,down=null,dead=false;
  const hint=document.createElement('div');hint.className='model-gesture';hint.textContent='拖动旋转 · 滚轮缩放 · 右键平移 · 触屏双指缩放';container.append(hint);
  const empty=document.createElement('div');empty.className='model-empty';empty.textContent='导入完整3D沙盘，在这里查看建筑、道路与景观';container.append(empty);
  const ray=new T.Raycaster(),pointer=new T.Vector2();
  function resize(){const w=Math.max(container.clientWidth,1),h=Math.max(container.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const observer=new ResizeObserver(resize);observer.observe(container);
  function pose(){container.dataset.camera=JSON.stringify({position:camera.position.toArray(),target:controls.target.toArray()});}
  function fit(){const box=model?.box||new T.Box3(new T.Vector3(-50,0,-50),new T.Vector3(50,10,50)),size=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3()),r=Math.max(size.length()/2,1),distance=r/Math.sin(T.MathUtils.degToRad(camera.fov/2)/Math.max(1,1/camera.aspect))*1.05;controls.target.copy(c);camera.position.copy(c).add(new T.Vector3(.85,.65,1).normalize().multiplyScalar(distance));camera.near=Math.max(.001,r/10000);camera.far=Math.max(100,r*40);camera.updateProjectionMatrix();controls.minDistance=Math.max(.03,r*.015);controls.maxDistance=r*20;controls.update();pose();}
  controls.addEventListener('change',pose);
  function clearMarkers(){for(const m of markers)m.remove();markers=[];}
  function replace(next){bundle=next;clearMarkers();for(const p of next?.places||[]){const el=document.createElement('button');el.type='button';el.className='model-pin';el.textContent=p.name;el.onclick=()=>{selected=p.id;onSelect(p.id);};container.append(el);markers.push(el);el._point=p;}}
  function setModel(next){if(model?.root){scene.remove(model.root);disposeModel(model.root);}model=next;if(grid){scene.remove(grid);grid.geometry.dispose();grid.material.dispose();grid=null;}empty.hidden=!!model;if(model){scene.add(model.root);container.dataset.meshes=String(model.meshes);container.dataset.triangles=String(model.triangles);container.dataset.bounds3d=JSON.stringify({min:model.box.min.toArray(),max:model.box.max.toArray()});}else{grid=new T.GridHelper(100,20,0x829ca3,0xa2b7bc);scene.add(grid);delete container.dataset.meshes;}resize();fit();container.dataset.sceneReady=model?'true':'false';}
  function pick(event){const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=model?ray.intersectObject(model.root,true)[0]:null;if(hit)return hit.point;return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());}
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5&&e.button===0){const p=pick(e);if(p)onPoint([p.x,p.z]);}down=null;});canvas.addEventListener('contextmenu',e=>e.preventDefault());
  function focus(id){selected=id;const p=bundle?.places.find(p=>p.id===id);if(p){const offset=camera.position.clone().sub(controls.target);controls.target.set(p.point[0],model?.box.min.y||0,p.point[1]);camera.position.copy(controls.target).add(offset);controls.update();}}
  function render(){if(dead)return;controls.update();pose();for(const el of markers){const p=el._point,v=new T.Vector3(p.point[0],(model?.box.max.y||0)+.01,p.point[1]).project(camera);el.hidden=v.z>1||v.z< -1||Math.abs(v.x)>1||Math.abs(v.y)>1;el.style.left=(v.x*.5+.5)*100+'%';el.style.top=(-v.y*.5+.5)*100+'%';el.classList.toggle('selected',p.id===selected);}renderer.render(scene,camera);}
  renderer.setAnimationLoop(render);setModel(null);
  return {setModel,replace,fit,select:focus,sketch(){},resize,destroy(){dead=true;observer.disconnect();renderer.setAnimationLoop(null);controls.dispose();clearMarkers();if(model)disposeModel(model.root);grid?.geometry.dispose();grid?.material.dispose();renderer.dispose();renderer.forceContextLoss();container.replaceChildren();container.classList.remove('model-viewport');},get model(){return model;}};
}
