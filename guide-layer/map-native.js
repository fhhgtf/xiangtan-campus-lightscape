// Dependency-free 2D renderer. The optional Leaflet adapter exposes the same interface.
const NS='http://www.w3.org/2000/svg',R=6378137;
const merc=p=>[(p[0]+180)/360,(1-Math.log(Math.tan(Math.PI/4+p[1]*Math.PI/360))/Math.PI)/2];
const unmerc=p=>[p[0]*360-180,Math.atan(Math.sinh(Math.PI*(1-2*p[1])))*180/Math.PI];
const svg=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;};
export function createNativeMap(container,initial,{onSelect=()=>{},onPoint=()=>{}}={}){
  let bundle=initial,space=bundle.space,geo=space.coordinateSystem==='wgs84',center=geo?merc(space.center):[...space.center],scale=geo?256*2**14:1,width=1,height=1,position=null,selected='',peerData={peers:[],notes:[]},sketch=[],destroyed=false,drag=null,tilesFailed=false;
  const world=p=>geo?merc(p):p,canonical=p=>geo?unmerc(p):p;
  const project=p=>{const q=world(p);return [(q[0]-center[0])*scale+width/2,(q[1]-center[1])*scale+height/2];};
  const inverse=p=>canonical([(p[0]-width/2)/scale+center[0],(p[1]-height/2)/scale+center[1]]);
  container.classList.add('native-map');container.innerHTML='<div class="native-tiles"></div><svg class="native-vector" aria-hidden="true"></svg><div class="native-pins"></div><div class="native-zoom"><button type="button" aria-label="放大地图">＋</button><button type="button" aria-label="缩小地图">−</button></div><div class="native-attribution"></div>';
  const raster=container.querySelector('.native-tiles'),vector=container.querySelector('svg'),pins=container.querySelector('.native-pins'),attribution=container.querySelector('.native-attribution'),tileCache=new Map(),buttons=new Map();
  if(geo){const a=document.createElement('a');a.href='https://www.openstreetmap.org/copyright';a.target='_blank';a.rel='noopener noreferrer';a.textContent=space.tileUrl?(space.tileAttribution||'自定义地图'):'© OpenStreetMap contributors';attribution.append(a);}else attribution.textContent='迹间 · 空间示意图';
  function fit(bounds=space.bounds){if(!bounds)return;center=[(bounds[0][0]+bounds[1][0])/2,(bounds[0][1]+bounds[1][1])/2];scale=Math.min(width/(bounds[1][0]-bounds[0][0]),height/(bounds[1][1]-bounds[0][1]))*.9;}
  function tileLayer(){if(!geo)return;const zoom=Math.max(2,Math.min(19,Math.floor(Math.log2(scale/256)))),count=2**zoom,tileSize=scale/count,left=center[0]*count-width/(2*tileSize),top=center[1]*count-height/(2*tileSize),needed=new Set();
    for(let y=Math.max(0,Math.floor(top));y<=Math.min(count-1,Math.ceil(top+height/tileSize));y++)for(let x=Math.max(0,Math.floor(left));x<=Math.min(count-1,Math.ceil(left+width/tileSize));x++){
      const key=zoom+'/'+x+'/'+y;needed.add(key);let image=tileCache.get(key);if(!image){image=document.createElement('img');image.alt='';image.referrerPolicy='strict-origin-when-cross-origin';image.draggable=false;image.src=(space.tileUrl||'https://tile.openstreetmap.org/{z}/{x}/{y}.png').replace('{z}',zoom).replace('{x}',x).replace('{y}',y).replace('{s}','a');image.onerror=()=>{image.style.opacity='0';if(!tilesFailed){tilesFailed=true;container.dispatchEvent(new CustomEvent('basemaperror',{bubbles:true}));}};tileCache.set(key,image);raster.append(image);}Object.assign(image.style,{left:((x-left)*tileSize)+'px',top:((y-top)*tileSize)+'px',width:(tileSize+.5)+'px',height:(tileSize+.5)+'px'});
    }
    for(const [key,img]of tileCache)if(!needed.has(key)){img.remove();tileCache.delete(key);}
  }
  const line=(points,attrs={})=>svg('polyline',{points:points.map(p=>project(p).join(',')).join(' '),fill:'none',...attrs});
  function dot(point,radius,color,title=''){const p=project(point),circle=svg('circle',{cx:p[0],cy:p[1],r:radius,fill:color,stroke:'#fff','stroke-width':2});if(title){const t=svg('title');t.textContent=title;circle.append(t);}return circle;}
  function render(){if(destroyed)return;tileLayer();vector.replaceChildren();vector.setAttribute('viewBox',`0 0 ${width} ${height}`);
    if(!geo&&space.background){const p=project(space.bounds[0]),q=project(space.bounds[1]);vector.append(svg('image',{href:space.background,x:p[0],y:p[1],width:q[0]-p[0],height:q[1]-p[1],preserveAspectRatio:'none'}));}
    if(!geo&&space.model)for(const shape of space.model.shapes)vector.append(svg('polygon',{points:shape.points.map(p=>project(p).join(',')).join(' '),fill:shape.fill,stroke:'#728566','stroke-width':.8,'stroke-linejoin':'round'}));
    for(const z of bundle.zones.filter(z=>z.enabled)){const attrs={stroke:z.confirmed&&z.kind==='restricted'?'#bd5a43':'#b99558','stroke-width':1.6,fill:z.confirmed&&z.kind==='restricted'?'#bd5a4320':'#b995581d','stroke-dasharray':z.confirmed?'':'5 5'};let shape;
      if(z.geometry.type==='polygon')shape=svg('polygon',{points:z.geometry.points.map(p=>project(p).join(',')).join(' '),...attrs});else{const g=z.geometry,p=project(g.center),radius=geo?g.radius/(2*Math.PI*R*Math.cos(g.center[1]*Math.PI/180))*scale:g.radius/space.metersPerUnit*scale;shape=svg('circle',{cx:p[0],cy:p[1],r:radius,...attrs});}const title=svg('title');title.textContent=z.name+(z.confirmed?'':' · 待核实');shape.append(title);vector.append(shape);
    }
    for(const p of peerData.peers){vector.append(line(p.trail,{stroke:'#a28bbc','stroke-width':2}));vector.append(dot(p.point,6,'#9982b3',p.name));}
    for(const n of peerData.notes)vector.append(dot(n.point,6,'#c8a35b',n.name+'：'+n.text));
    if(sketch.length){vector.append(line(sketch,{stroke:'#c58053','stroke-width':2,'stroke-dasharray':'4 4'}));for(const p of sketch)vector.append(dot(p,4,'#c58053'));}
    if(position)vector.append(dot(position.point,8,position.source==='gps'?'#408ab8':'#315948','当前位置'));
    const ids=new Set(bundle.places.map(p=>p.id));for(const [id,button]of buttons)if(!ids.has(id)){button.remove();buttons.delete(id);}
    for(const p of bundle.places){let button=buttons.get(p.id);if(!button){button=document.createElement('button');button.type='button';button.className='native-pin map-pin';button.title=p.name;const symbol=document.createElement('span'),label=document.createElement('b');symbol.textContent='⌖';label.textContent=p.name;button.append(symbol,label);button.addEventListener('click',e=>{e.stopPropagation();onSelect(p.id);});buttons.set(p.id,button);pins.append(button);}button.lastElementChild.textContent=p.name;const xy=project(p.point);button.style.left=xy[0]+'px';button.style.top=xy[1]+'px';button.classList.toggle('selected',p.id===selected);}
  }
  let first=true;const observer=new ResizeObserver(()=>{width=Math.max(1,container.clientWidth);height=Math.max(1,container.clientHeight);if(first&&!geo){fit();first=false;}render();});observer.observe(container);
  const clamp=v=>Math.max(geo?256*2**2:.05,Math.min(geo?256*2**20:50,v));
  function zoom(factor,at=[width/2,height/2]){const before=inverse(at);scale=clamp(scale*factor);const w=world(before);center=[w[0]-(at[0]-width/2)/scale,w[1]-(at[1]-height/2)/scale];render();}
  const zoomButtons=container.querySelectorAll('.native-zoom button');zoomButtons[0].onclick=()=>zoom(1.5);zoomButtons[1].onclick=()=>zoom(1/1.5);
  const loc=e=>{const r=container.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];};
  const down=e=>{if(e.target.closest('button,a'))return;drag={start:loc(e),center:[...center],id:e.pointerId,moved:false};container.setPointerCapture(e.pointerId);};
  const move=e=>{if(!drag||drag.id!==e.pointerId)return;const p=loc(e),dx=p[0]-drag.start[0],dy=p[1]-drag.start[1];if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){center=[drag.center[0]-dx/scale,drag.center[1]-dy/scale];if(geo)center[1]=Math.max(0,Math.min(1,center[1]));render();}};
  const up=e=>{if(!drag||drag.id!==e.pointerId)return;const prev=drag;drag=null;if(!prev.moved){const point=inverse(loc(e));if(!geo||Math.abs(point[1])<=85)onPoint(point);}};
  const wheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.18:1/1.18,loc(e));};
  container.addEventListener('pointerdown',down);container.addEventListener('pointermove',move);container.addEventListener('pointerup',up);container.addEventListener('pointercancel',()=>{drag=null;});container.addEventListener('wheel',wheel,{passive:false});
  return {map:{fitBounds(bounds){if(geo){const b=bounds.map(p=>merc([p[1],p[0]]));center=[(b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2];scale=Math.min(width/Math.abs(b[1][0]-b[0][0]),height/Math.abs(b[1][1]-b[0][1]))*.9;}else fit(bounds.map(p=>[p[1],-p[0]]).sort((a,b)=>a[0]-b[0]));render();},setView(latlng,zoomLevel){center=world([latlng[1],latlng[0]]);if(geo)scale=256*2**zoomLevel;render();}},replace(next){bundle=next;space=next.space;render();},select(id){selected=id;const p=bundle.places.find(p=>p.id===id);if(p)center=world(p.point);render();},position(p,follow=false){position=p;if(p&&follow)center=world(p.point);render();},peers(data){peerData=data;render();},sketch(points){sketch=points;render();},resize(){render();},destroy(){destroyed=true;observer.disconnect();container.removeEventListener('pointerdown',down);container.removeEventListener('pointermove',move);container.removeEventListener('pointerup',up);container.removeEventListener('wheel',wheel);container.replaceChildren();}};
}
