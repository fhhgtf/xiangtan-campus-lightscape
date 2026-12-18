import * as THREE from 'three';
import { roomColors } from './scene-catalog.js';

// A cutaway study model. No surveyed dimensions or real room list are assumed.
export function classroomModel() {
  const scene=new THREE.Scene(), group=new THREE.Group();scene.add(group);
  const materials=Object.fromEntries(Object.entries({...roomColors,metal:'#536466',chalk:'#e9f6f3',gold:'#dfac57',base:'#597274',green:'#548863'}).map(([key,color])=>[key,new THREE.MeshStandardMaterial({color,roughness:.84})]));
  const cube=new THREE.BoxGeometry(1,1,1);
  let last='';
  function apply(design) {
    for (const [key,color] of Object.entries(roomColors)) materials[key].color.set(design.colors[key] ?? color);
    const layout=[design.rows,design.columns,design.screen,design.aisle].join('-');
    if (last===layout) return;
    last=layout;
    for(const mesh of group.children) mesh.dispose();
    group.clear();
    const pieces=new Map(), object=new THREE.Object3D();
    function box(role,x,y,z,w,h,d) {
      if(!pieces.has(role)) pieces.set(role,[]);
      object.position.set(x,y,z);object.scale.set(w,h,d);object.updateMatrix();
      pieces.get(role).push(object.matrix.clone());
    }
    const w=10,d=12;
    box('base',0,-.18,0,w+.22,.32,d+.2);
    box('floor',0,0,0,w,.09,d);
    for(let i=-4;i<=4;i++) box('trim',i,.049,0,.012,.008,d);
    for(let i=-5;i<=5;i++) box('trim',0,.049,i,w,.008,.012);
    box('wall',0,1.87,-5.95,10.1,3.75,.18);
    box('wall',-4.94,.48,0,.17,.96,12);
    box('wall',-4.94,3.55,0,.17,.4,12);
    box('trim',-4.8,.94,0,.44,.1,12);
    for(let i=0;i<6;i++) {
      const z=-5+2*i;
      box('glass',-4.95,2.14,z,.065,2.42,1.92);
      box('trim',-4.91,2.14,z-1,.16,2.42,.13);
      box('trim',-4.9,2.82,z,.17,.08,1.98);
      box('trim',-4.9,1.85,z,.14,1.81,.05);
    }
    box('trim',-4.91,2.14,5.92,.18,2.42,.16);
    box('base',0,.12,-4.78,8,.18,2.15);
    box('desk',0,.22,-4.78,8.02,.08,2.16);
    box('metal',0,2.05,-5.8,6.56,1.98,.13);
    box('board',0,2.05,-5.71,6.42,1.84,.09);
    box('trim',0,1.08,-5.62,6.6,.08,.2);
    for(let side of [-1,1]) box('metal',2.05*side,3.38,-5.72,3.2,.1,.24);
    box('trim',0,3.21,-5.54,3.8,.14,.2);
    if(design.screen) box('chalk',0,2.26,-5.53,3.6,1.84,.05);
    for(let n=0;n<3;n++) box('chalk',-2.72+n*.17,1.15,-5.55,.12,.035,.045);
    box('desk',-.5,.75,-4.12,1.65,1,.65);box('trim',-.5,1.28,-4.12,1.87,.09,.8);
    box('metal',-.5,1.53,-4.12,.67,.4,.065);box('glass',-.5,1.53,-4.075,.57,.31,.025);
    box('desk',3.85,.56,-5.19,1.25,1.05,.93);
    for(let n=0;n<3;n++) box('trim',3.85,.29+n*.31,-4.715,1.15,.27,.04);
    box('base',3.82,1.3,-5.28,.48,.42,.48);
    for(let n=-1;n<=1;n++) box('green',3.82+n*.18,1.69-.1*Math.abs(n),-5.28+n*.1,.23,.52,.24);
    const gap=design.aisle ? .85 : 0, dx=(9.1-gap)/design.columns, dz=8.22/design.rows;
    const width=Math.min(1.37,dx*.86), depth=Math.min(.58,dz*.46);
    for(let row=0;row<design.rows;row++) for(let col=0;col<design.columns;col++) {
      const x=(col-(design.columns-1)/2)*dx+(col<Math.floor(design.columns/2)?-1:1)*gap/2;
      const z=-3.39+(row+.48)*dz;
      box('desk',x,.84,z,width,.095,depth);
      box('desk',x,.64,z-depth*.36,width*.9,.32,.06);
      box('seat',x,.49,z+.48,.53,.085,.41);box('seat',x,.81,z+.67,.55,.33,.08);
      for(const side of [-1,1]) {
        box('metal',x+side*width*.4,.44,z,.06,.76,depth*.73);
        box('metal',x+side*.195,.28,z+.49,.05,.47,.31);
        box('metal',x+side*.195,.62,z+.65,.05,.47,.055);
      }
      if ((row*3+col)%5===0) {
        box('seat',x-.09,.905,z,.36,.04,depth*.73);
        box('chalk',x-.09,.93,z,.34,.02,depth*.69);
      }
    }
    for (const [role,matrices] of pieces) {
      const mesh=new THREE.InstancedMesh(cube,materials[role],matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.name='room-'+role;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
    }
  }
  return {scene,item:{group},roles:roomColors,apply,dispose(){cube.dispose();Object.values(materials).forEach(m=>m.dispose());}};
}
