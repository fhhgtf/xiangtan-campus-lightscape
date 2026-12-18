import * as THREE from 'three';

// A repeating stone course. UVs are measured in the building's local units so
// horizontal joints stay level even under a raking parapet.
function masonry(source, color) {
  const size=256, data=new Uint8Array(size*size*4);
  let seed=79;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const edge=Math.min(x%64,y%64);
    const shade=239+(seed>>>28)-((x>>6)*5+(y>>6)*7)%9-(edge===0?74:edge===1?27:0);
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=shade;data[i+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  const material=source.clone();material.map=map;material.color.setHex(color);
  return material;
}

// +Z faces the court. Build the right side once and mirror the entire walk,
// including the mitres, landings and stone cheeks, across the entrance.
export function createLibraryStairs({group,stone,concrete,sill,metal,riser}) {
  const floor=.18, first=.94, turn=1.99, pause=2.73, terrace=3.30;
  const mouth=7.02, start=8.30, elbow=12.08, outer=14.78, end=17.14;
  const rear=11.94, divider=13.54, landing=13.90, edge=15.58, front=17.86;
  const right=new THREE.Group();right.name='library-right-turning-stair';
  right.userData.viewBounds=[[mouth,floor,rear],[end+.40,4.15,front+.82]];
  const panels=masonry(stone,0xc5c4ca), paving=masonry(concrete,0x9999a1), caps=masonry(sill,0xd1d1d3);
  const trim=sill.clone();trim.color.setHex(0xd1ced1);
  const steps=concrete.clone();steps.color.setHex(0xc4c4c8);
  steps.vertexColors=panels.vertexColors=riser.vertexColors=true;
  const batches=new Map();
  function quad(material,a,b,c,d,shadowEdge=-1) {
    if(!batches.has(material))batches.set(material,{vertices:[],uv:[],tones:[]});
    const {vertices,uv,tones}=batches.get(material);
    const points=[a,b,c,d];
    // Contact shade along the foot of each riser and beneath the cap.
    const brightness=[1,1,1,1];
    if(material===panels)brightness[0]=brightness[1]=.78;
    if(material===riser)brightness[2]=brightness[3]=.46;
    if(material===steps && shadowEdge>=0)brightness[shadowEdge]=brightness[(shadowEdge+1)%4]=.69;
    for(const index of [0,1,2,0,2,3]) {
      const p=points[index],t=brightness[index];
      vertices.push(...p);
      if(material.vertexColors)tones.push(t,t,t);
      if(material===paving)uv.push(p[0]/1.14,p[2]/1.14);
      else if(material===caps)uv.push(p[0]/2.5,p[2]/2.5);
      else uv.push((a[0]===c[0]?p[2]:p[0])/3.22,(p[1]-floor)/1.02);
    }
  }
  function flat(x0,x1,z0,z1,h,mat=paving,shadowEdge) {
    quad(mat,[x0,h,z1],[x1,h,z1],[x1,h,z0],[x0,h,z0],shadowEdge);
  }
  // Front is +Z. Walking the perimeter clockwise as seen from above keeps
  // the outside faces lit on both the original mesh and its reflected copy.
  function face(mat,x,z,X,Z,low,high,lowEnd=low,highEnd=high) {
    quad(mat,[x,low,z],[X,lowEnd,Z],[X,highEnd,Z],[x,high,z]);
  }
  function parapet(x,X,z,Z,h,H=h,ends='') {
    const cap=.102, lip=.022;
    for(const [mat,a,b,lo,hi,Lo,Hi] of [
      [panels,z,Z,floor,h-cap,floor,H-cap],
      [trim,z-lip,Z+lip,h-cap,h,H-cap,H]
    ]) {
      face(mat,x,b,X,b,lo,hi,Lo,Hi);
      face(mat,X,a,x,a,Lo,Hi,lo,hi);
      if(ends.includes('l'))face(mat,x,a,x,b,lo,hi);
      if(ends.includes('r'))face(mat,X,b,X,a,Lo,Hi);
    }
    quad(caps,[x,h,Z+lip],[X,H,Z+lip],[X,H,z-lip],[x,h,z-lip]);
  }

  // Each course wraps continuously around the corner: two trapezoids, one
  // shared diagonal, and two full risers. No overlapping stair boxes.
  const count=8, run=.17;
  for(let i=0;i<count;i++) {
    const x=start+i*run,z=front-i*run, y=floor+i*(first-floor)/count, h=y+(first-floor)/count;
    face(riser,x,z,elbow,z,y,h);
    face(riser,x,landing,x,z,y,h);
    function strip(a,b,mat) {
      quad(mat,[x+a,h,z-a],[elbow,h,z-a],[elbow,h,z-b],[x+b,h,z-b],2);
      quad(mat,[x+a,h,z-a],[x+b,h,z-b],[x+b,h,landing],[x+a,h,landing],1);
    }
    strip(0,.028,trim);strip(.028,run,steps);
  }
  flat(start+run*count,elbow,landing,front-run*count,first);

  // Straight flights run in opposite directions on either side of the
  // divider. The final tread of each meets the next landing at its level.
  function flight(x,X,z,Z,bottom,top,n) {
    const dx=(X-x)/n,dy=(top-bottom)/n, nose=.028*Math.sign(dx);
    for(let i=0;i<n;i++) {
      const a=x+dx*i, b=x+dx*(i+1), y=bottom+dy*i, h=y+dy;
      face(riser,a,dx>0?z:Z,a,dx>0?Z:z,y,h);
      flat(Math.min(a,a+nose),Math.max(a,a+nose),z,Z,h,trim);
      flat(Math.min(a+nose,b),Math.max(a+nose,b),z,Z,h,steps,dx>0?1:3);
    }
  }
  flight(elbow,outer,landing,edge,first,turn,11);
  flat(outer,end,rear,edge,turn);
  flight(outer,11.78,rear+.16,divider,turn,pause,10);
  flat(9.65,11.78,rear,divider,pause);
  flight(9.65,mouth,rear,divider,pause,terrace,7);

  // Level wall alongside the wraparound steps, butted into the cross wall.
  const toe=first+.44, join=edge+.40, rail=toe-.102;
  face(panels,elbow,join,elbow,front,floor,rail);
  face(panels,elbow,front,elbow+.40,front,floor,rail);
  face(panels,elbow+.40,front,elbow+.40,join,floor,rail);
  face(trim,elbow,join+.022,elbow,front,rail,toe);
  face(trim,elbow,front,elbow+.40,front,rail,toe);
  face(trim,elbow+.40,front,elbow+.40,join+.022,rail,toe);
  flat(elbow,elbow+.40,join+.022,front,toe,caps);
  // The outer wall and divider follow the two opposite flights.
  parapet(elbow,outer,edge,join,toe,turn+.47,'l');
  parapet(outer,end,edge,edge+.40,turn+.47);
  parapet(end,end+.40,rear,edge+.40,turn+.47,turn+.47,'lr');
  parapet(mouth,9.65,divider,landing,terrace+.26,pause+.26);
  parapet(9.65,11.78,divider,landing,pause+.26);
  parapet(11.78,outer,divider,landing,pause+.26,turn+.26,'r');
  // Back of the turn, under the gallery. Leave the outermost bay open.
  face(panels,mouth,rear,outer,rear,floor,terrace-.44);
  face(panels,outer,rear,outer,7.4,floor,terrace-.44);
  face(panels,mouth,7.4,mouth,landing,floor,terrace);
  face(panels,end+.40,rear,outer,rear,floor,turn);
  parapet(11.78,outer,rear,rear+.16,pause+.22,turn+.22,'lr');

  for(const [material,name] of [[steps,'steps'],[riser,'faces'],[trim,'nosings'],[paving,'landings'],[panels,'cheeks'],[caps,'coping']]) {
    const {vertices,uv,tones}=batches.get(material), geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    if(material.vertexColors)geo.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,material);mesh.name='library-stair-'+name;
    mesh.castShadow=mesh.receiveShadow=true;right.add(mesh);
  }
  const left=right.clone();left.name='library-left-turning-stair';left.scale.x=-1;group.add(left,right);

  // The deck projects only over the drive-through. Its two short edges
  // meet the last risers without intruding into either return flight.
  const outline=[[-19,-16.87],[19,-16.87],[19,rear],[mouth,rear],[mouth,landing],[-mouth,landing],[-mouth,rear],[-19,rear]];
  const shape=new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,-z)));
  const deck=new THREE.ExtrudeGeometry(shape,{depth:.44,bevelEnabled:false});deck.rotateX(-Math.PI/2);
  const slab=new THREE.Mesh(deck,concrete);slab.position.y=terrace-.44;slab.name='library-entrance-terrace';
  slab.castShadow=slab.receiveShadow=true;group.add(slab);

  // Metal and glass are confined to the gallery behind the stairs.
  const bars=[],panes=[];
  for(const sign of [-1,1]) {
    const span=18.9-mouth, mid=sign*(mouth+span/2),z=rear-.10;
    for(let i=0;i<=17;i++)bars.push([sign*(mouth+i*span/17),terrace+.28,z,.026,.56,.026]);
    for(const y of [.055,.56])bars.push([mid,terrace+y,z,span,.031,.037]);
    panes.push([mid,terrace+.30,z,span,.48,.009]);
  }
  const glass=new THREE.MeshStandardMaterial({color:0x789595,transparent:true,opacity:.23,depthWrite:false});
  glass.userData.surfaceRole='glass';
  const cube=new THREE.BoxGeometry(), transform=new THREE.Object3D();
  for(const [parts,mat,name] of [[bars,metal,'rails'],[panes,glass,'glass']]) {
    const mesh=new THREE.InstancedMesh(cube,mat,parts.length);
    parts.forEach(([x,y,z,w,h,d],i)=>{
      transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    });
    mesh.name='library-gallery-'+name;mesh.receiveShadow=true;group.add(mesh);
  }
}
