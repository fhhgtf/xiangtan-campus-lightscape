import * as THREE from 'three';
import { places, getPlace, targetOf, studioUrl } from './scene-catalog.js';

// Edit only the materials on this object. Most original campus materials are
// shared between buildings, including the instanced panes and facade frames.
function surfaceRole(mesh,mats) {
  const m=mesh.material, n=mesh.name;
  if (!mesh.isMesh || !m?.color || mesh.userData.visualOnly || (m.map?.isCanvasTexture && !m.userData.surfaceRole)) return;
  if (mesh.userData.contextOnly)return;
  if (m.userData.surfaceRole)return m.userData.surfaceRole;
  if (m===mats.grass || m===mats.grass2 || /grass|crown|foliage|reeds/.test(n)) return 'green';
  if (m===mats.road) return 'road';
  if (m===mats.track || /running-surface/.test(n)) return 'track';
  if (/water-surface|lake-water/.test(n)) return 'water';
  if (m===mats.roof || /roof|canopy-top/.test(n)) return 'roof';
  if (m===mats.trim || /mullion|window-frame|trim|fins|slab|column|railing|stripe/.test(n)) return 'trim';
  if (m===mats.glass || /glass|glaz|windows|window-panes|window-bands|reading-hall/.test(n)) return 'glass';
  if (m===mats.curb || m===mats.concrete || /step|paving|platform|footprint-base|stair/.test(n)) return 'base';
  if (m===mats.wall || /wall|wing|facade|stone|body/.test(n)) return 'wall';
  return 'accent';
}

// Keep original transforms so slider changes never accumulate rounding errors.
export function buildingEditor(group,mats,site) {
  const startHeight=group.scale.y, roles={}, surfaces=[], windows=[];
  for(const root of [group,site].filter(Boolean))root.traverse(mesh=>{
    const role=surfaceRole(mesh,mats);
    if (!role) return;
    roles[role] ??= '#'+mesh.material.color.getHexString();
    surfaces.push({mesh,role,source:mesh.material});
    if (!mesh.isInstancedMesh || !/-window-panes-\d+$/.test(mesh.name)) return;
    const frame=mesh.parent.children.find(o=>o.name===mesh.name.replace('-panes-','-frames-'));
    if (!mesh.count || frame?.count!==mesh.count*4) return;
    windows.push({mesh,frame,panes:mesh.instanceMatrix.array.slice(),frames:frame.instanceMatrix.array.slice()});
  });
  const owned = new Map();
  function apply(design) {
    group.scale.y=startHeight * design.height/100;
    for (const item of surfaces) {
      const {mesh,source,role}=item, color=design.colors[role];
      if (!color) {mesh.material=source;continue;}
      const key=role+':'+source.uuid;
      if (!owned.has(key)) owned.set(key,source.clone());
      mesh.material=owned.get(key);
      mesh.material.color.set(color);
      mesh.material.userData.studioColor=color;
      mesh.material.userData.studioRole=role;
    }
    const sx=design.paneWidth/100, sy=design.paneHeight/100;
    for(const {mesh,frame,panes,frames} of windows) {
      const p=mesh.instanceMatrix.array, f=frame.instanceMatrix.array;
      p.set(panes); f.set(frames);
      for(let i=0;i<mesh.count;i++) {
        const k=i*16;
        for(const axis of [0,1,2]) {p[k+axis]*=sx;p[k+4+axis]*=sy;}
        for(let edge=0;edge<4;edge++) {
          const j=(i*4+edge)*16;
          for (const axis of [0,1,2]) {
            f[j+12+axis]=p[k+12+axis]+(frames[j+12+axis]-p[k+12+axis])*(axis===1?sy:sx);
            if(edge<2) f[j+4+axis]*=sy; else f[j+axis]*=sx;
          }
        }
      }
      for(const part of [mesh,frame]) {part.instanceMatrix.needsUpdate=true;part.boundingBox=null;part.boundingSphere=null;}
    }
    group.updateWorldMatrix(true,true);
  }
  return {roles,apply,hasPanes:!!windows.length,dispose(){owned.forEach(m=>m.dispose());}};
}

export async function loadPublished() {
  const key='campus-scenes-v1';
  try {
    const res=await fetch('/api/scenes',{cache:'no-store',signal:AbortSignal.timeout(3500)});
    if (!res.ok) throw Error();
    const data=await res.json();
    try {localStorage.setItem(key,JSON.stringify(data));} catch {}
    return data;
  } catch {
    try {return JSON.parse(localStorage.getItem(key)) || {};} catch {return {};}
  }
}

export function applyPublished(campus, published) {
  const items=new Map(campus.landmarks.map(item=>[item.id,item]));
  for (const [id,design] of Object.entries(published)) {
    const place=getPlace(id);
    if (!place || place.room) continue;
    const item=items.get(targetOf(place,published));
    if (!item) continue;
    if (place.unbound) {
      item.name=item.shortLabel=item.navigationName=place.name;
      item.group.userData.unverified=false;
      item.group.userData.positionStatus='visible';
      item.description='由场景工作台指定的校园楼体。';
    }
    item.studioId=id;
    buildingEditor(item.group,campus.mats,id==='library'?campus.librarySite:null).apply(design);
    item.position.y=Math.max(3,new THREE.Box3().setFromObject(item.group).max.y+1.5);
  }
}

export function connectStudio(campus,published,canvas) {
  const card=document.querySelector('.guide-destination');
  if (!card) return;
  const row=document.createElement('div');row.className='studio-links';
  const edit=document.createElement('a'), enter=document.createElement('button');
  edit.textContent='单独编辑 ↗';edit.target='_blank';edit.rel='noopener';
  enter.type='button';row.append(edit,enter);card.append(row);
  let rooms=[];
  function update() {
    const item=campus.landmarks.find(p=>p.id===canvas.dataset.guideDestination);
    const id=item?.studioId ?? item?.id;
    edit.hidden=!places.has(id) || !['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    edit.href=studioUrl(id);
    rooms=Object.keys(published).filter(key=>key.startsWith('room:'+id+':')).map(getPlace).filter(Boolean)
      .sort((a,b)=>a.floor-b.floor || a.number.localeCompare(b.number,'zh-CN',{numeric:true}));
    enter.textContent=`进入教室 · ${rooms.length}`;enter.hidden=!rooms.length;
    row.hidden=edit.hidden && enter.hidden;
  }
  async function openRoom(room) {
    const {showClassroom}=await import('./scene-room-viewer.js');
    showClassroom(rooms,room,published);
  }
  enter.onclick=()=>openRoom(rooms[0]);
  new MutationObserver(update).observe(canvas,{attributes:true,attributeFilter:['data-guide-destination']});
  update();
  const initial=rooms.find(r=>r.id===new URLSearchParams(location.search).get('room'));
  if (initial) openRoom(initial);
}
