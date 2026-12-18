import * as THREE from 'three';
import { createLibraryStairs } from './library-stairs.js';

// Four elevations share the same seven-bay grid. Local +Z is the entrance.
export function createPhotoLibrary({box, instanced}) {
  const group = new THREE.Group();
  group.name = 'library-refined-model';
  group.userData.referenceFeatures = {bays:7, tallWindowRows:3, upperRibbon:true, sideSymmetry:true};
  const cube = new THREE.BoxGeometry(1,1,1);
  function material(color, role) {
    const m = new THREE.MeshLambertMaterial({color});
    m.userData.surfaceRole = role;
    return m;
  }
  const stone=material(0xa6a7a5,'wall'), pier=material(0x929493,'wall'), concrete=material(0xbab9b2,'base');
  const frame=material(0x556363,'trim'), sill=material(0xd0cdc1,'trim');
  const glass=material(0x779198,'glass'), upperGlass=material(0x495e68,'glass'), panel=material(0x9ba8a9,'glass');
  const red=material(0x713d31,'roof'), soffit=material(0x59372f,'roof'), roof=material(0x776360,'roof');
  const shadow=material(0x394244,'accent');
  function block(name, x,y,z,w,h,d,m,parent=group) {
    const mesh=box(parent,x,y,z,w,h,d,m);mesh.name=name;return mesh;
  }
  function batch(name,m,parts,parent=group) {
    const mesh=instanced(parent,cube,m,parts);mesh.name=name;return mesh;
  }
  const cz=-2.5, width=38, depth=29;
  block('library-entrance-plaza',0,.09,0,39.6,.18,35.8,concrete);
  block('library-ground-core',0,1.66,cz-1.6,32,3.0,23,stone);
  block('library-setback-reading-hall',0,4.62,cz-1.35,33.6,2.75,24.5,glass);
  const columns=[], doorParts=[];
  for(const s of [-1,1]) {
    for(let i=0;i<8;i++) {
      const x=(i-3.5)*4.55,z=cz+(i-3.5)*3.58;
      columns.push({x,y:4.63,z:cz+s*14.1,w:.49,h:2.66,d:.55},
        {x:s*18.35,y:4.63,z,w:.55,h:2.66,d:.49});
      columns.push({x:s*18.35,y:1.55,z,w:.52,h:2.95,d:.52});
    }
    // The central void runs back to the ground-floor doors underneath the terrace.
    for (let j=0;j<3;j++) doorParts.push({x:s*(.88+j*1.78),y:1.51,z:7.46,w:1.66,h:2.6,d:.12});
  }
  batch('library-ground-colonnade',stone,columns);
  block('library-recessed-entrance',0,1.57,7.35,12.2,2.78,.14,shadow);
  batch('library-door-glass',glass,doorParts);
  // Recessed portal with a dark soffit, jambs and three pairs of entrance doors.
  block('library-portal-soffit',0,2.89,10.70,13.9,.16,6.30,shadow);
  for(const side of [-1,1])block('library-portal-jamb',side*6.88,1.50,10.65,.25,2.75,6.40,shadow);
  block('library-entry-sign',0,2.47,7.58,4.9,.46,.09,material(0x773e35,'accent'));
  const railMetal=new THREE.MeshStandardMaterial({color:0x68716f,metalness:.36,roughness:.36});
  railMetal.userData.surfaceRole='trim';
  createLibraryStairs({group,stone,concrete,sill,metal:railMetal,riser:material(0x747679,'base')});
  block('library-terrace-parapet',0,3.38,13.72,14.04,.16,.36,stone);
  block('library-terrace-coping',0,3.51,13.72,14.04,.10,.404,sill);

  // Recess glazing behind a deep masonry grid. End piers, window reveals and
  // horizontal spandrels cast real shadows, including along the lakeside face.
  const walls=[],endPiers=[],panes=[],topPanes=[],aprons=[],mullions=[],sills=[];
  const frontZ = cz + depth / 2;
  const frontProjection = .52;
  const returnStone = material(0x60666a,'wall');
  // The pale signed pier stands forward of the glazing. A narrower wall behind
  // its outer edge steps sideways, with its lower edge above the colonnade.
  for (const sign of [-1, 1]) {
    const end = sign < 0 ? 'left' : 'right';
    const returnDepth = 4.1;
    block(`library-${end}-outer-return`, sign * (width/2 + .36), 13.54,
      frontZ - .4 - returnDepth/2, .86, 13.32, returnDepth, returnStone);
  }
  for(let face=0;face<4;face++) {
    const side=face>=2, sign=face%2===0?1:-1;
    const span=side?depth:width, plane=(side?width:depth)/2;
    const edge=side?1.7:2.8, pitch=(span-2*edge)/7, opening=pitch-.55;
    function part(list,u,y,offset,w,h,d) {
      const v=sign*(plane+offset);
      list.push(side?{x:v,y,z:cz+u,w:d,h,d:w}:{x:u,y,z:cz+v,w,h,d});
    }
    const projection = face===0 ? frontProjection : 0;
    for(const s of [-1,1]) part(endPiers,s*(span/2-edge/2),12.78,-.22+projection/2,edge,13.68,.46+projection);
    for(let i=1;i<7;i++) part(walls,(i-3.5)*pitch,12.78,-.22,.55,13.68,.46);
    for(const [y,h] of [[6.2,.53],[9.78,.47],[13.07,.47],[16.36,.52],[19.27,.7]])
      part(walls,0,y,-.235,span-2*edge,h,.43);
    for(let i=0;i<7;i++) {
      const u=(i-3)*pitch;
      for(let row=0;row<4;row++) {
        const top=row===3, bottom=[6.46,10.01,13.30,16.62][row], high=[3.09,2.83,2.80,2.30][row], y=bottom+high/2;
        part(top?topPanes:panes,u,y,-.29,opening+.06,high,.1);
        for(let j=0;j<=5;j++) {
          const solid=!top && (j===1||j===4);
          part(solid?sills:mullions,u+(j/5-.5)*opening,y,solid?-.015:-.15,solid?.13:.062,high,solid?.26:.14);
        }
        if(!top) part(aprons,u,bottom+.3,-.185,opening-.08,.51,.035);
        part(mullions,u,bottom+(top?1.28:.60),-.105,opening,.07,.07);
        part(sills,u,bottom+.035,-.035,opening+.08,.075,.29);
      }
    }
  }
  batch('library-main-block',stone,walls);batch('library-solid-end-piers',pier,endPiers);
  batch('library-window-panes',glass,panes);batch('library-clerestory-window-panes',upperGlass,topPanes);
  // Subtle reflected sky and uneven blinds keep broad bays readable from the lake.
  const image=document.createElement('canvas');image.width=48;image.height=96;
  const sky=image.getContext('2d'), wash=sky.createLinearGradient(0,0,18,96);
  wash.addColorStop(0,'#eef6fa');wash.addColorStop(.45,'#dce4e8');wash.addColorStop(.65,'#a4b3b5');wash.addColorStop(1,'#76898d');
  sky.fillStyle=wash;sky.fillRect(0,0,48,96);
  for(let i=0;i<5;i++){sky.fillStyle=i%2?'#eef2ee33':'#48565d1c';sky.fillRect(i*9.6,18+i%3*7,8.7,57);}
  glass.map=new THREE.CanvasTexture(image);glass.map.colorSpace=THREE.SRGBColorSpace;
  glass.emissive.setHex(0x1c292e);glass.emissiveIntensity=.52;
  batch('library-window-spandrel-panels',panel,aprons);batch('library-window-mullions',frame,mullions);batch('library-pale-window-fins',sill,sills);
  block('library-upper-roof-deck',0,19.58,cz,38.3,.21,29.3,stone);
  const posts=[],beams=[];
  for(const s of [-1,1]) {
    for(let i=0;i<7;i++) posts.push({x:(i-3)*5.05,y:20.55,z:cz+s*12.6,w:.23,h:1.85,d:.26});
    for(let i=1;i<6;i++) posts.push({x:s*15.15,y:20.55,z:cz+(i-3)*4.2,w:.23,h:1.85,d:.26});
  }
  batch('library-air-floor-columns',concrete,posts);
  block('library-setback-service-core',0,20.33,cz,20.5,1.45,12,shadow);
  const eaves=new THREE.Group();eaves.name='library-roof-eaves';group.add(eaves);
  block('library-roof-fascia',0,21.60,cz,40.5,.20,31.6,red,eaves);
  block('library-soffit',0,21.46,cz,40.3,.12,31.4,soffit,eaves);
  for(let i=-16;i<=16;i++) beams.push({x:i*1.22,y:21.33,z:cz,w:.13,h:.19,d:31.35});
  batch('library-eave-rafters',red,beams,eaves);
  block('library-folded-metal-roof',0,21.75,cz,39.9,.13,31.0,roof,eaves);
  const ribs=[];
  for(let i=-16;i<=16;i++)ribs.push({x:i*1.18,y:21.835,z:cz,w:.038,h:.045,d:30.87});
  batch('library-roof-standing-seams',roof,ribs,eaves);
  const canvas=document.createElement('canvas');canvas.width=112;canvas.height=420;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#eeeae2';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='64px "Microsoft YaHei", sans-serif';
  ['图','书','馆'].forEach((ch,i)=>ctx.fillText(ch,56,66+i*121));
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const title=new THREE.Mesh(new THREE.PlaneGeometry(1.12,3.98),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  title.name='library-vertical-title';title.position.set(-17.5,16.32,frontZ+frontProjection+.045);group.add(title);
  return group;
}
