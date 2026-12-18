import * as THREE from 'three';

export const libraryAngle = Math.atan(1/3);
const cs=Math.cos(libraryAngle), sn=Math.sin(libraryAngle);
function world(origin, x,z) {return [origin.x+cs*x+sn*z,origin.z-sn*x+cs*z];}
function local(origin,x,z) {return [cs*(x-origin.x)-sn*(z-origin.z),sn*(x-origin.x)+cs*(z-origin.z)];}

// Keep both approach branches connected to explicit nodes on the rounded loop.
// The union renderer and walking graph consume this same centreline list.
export function photoLibraryLayout(layout, roadWidth=3.6) {
  const origin=layout.library, points=[], width=roadWidth, radius=7.5;
  const add=(x,z)=>points.push(world(origin,x,z));
  let east,west;
  for(const [index,[cx,cz,start]] of [[18.5,21.5,0],[-16.5,21.5,90],[-16.5,-26.5,180],[18.5,-26.5,270]].entries()) {
    for(let k=0;k<=6;k++) {
      const a=(start+k*15)*Math.PI/180;
      add(cx+radius*Math.cos(a),cz+radius*Math.sin(a));
      if(index===0 && k===3)east=points.at(-1);
    }
    if(index===0){add(-8,29);west=points.at(-1);}
  }
  const roads=layout.roads.filter(r=>!r[6].startsWith('library-loop-')).map(r=>{
    const start=r[6]==='library-south-east-1'?east:r[6]==='library-south-west-1'?west:null;
    return start?[...start,...r.slice(2)]:r;
  });
  const roadAreas=layout.roadAreas.filter(a=>!a.id.startsWith('library-loop-'));
  points.forEach((p,i)=>{
    roads.push([...p,...points[(i+1)%points.length],width,'branch',`library-loop-${i+1}`]);
    roadAreas.push({id:`library-loop-join-${i}`,points:Array.from({length:12},(_,j)=>[p[0]+Math.cos(j*Math.PI/6)*width/2,p[1]+Math.sin(j*Math.PI/6)*width/2])});
  });
  return {...layout,roads,roadAreas,libraryRoadWidth:width};
}

export function studioLibraryRoads(layout) {
  const roads=layout.roads.filter(r=>r[6].startsWith('library-loop-'));
  for(const r of layout.roads.filter(r=>/^library-south-(east|west)-1$/.test(r[6]))) {
    const [x,z,xx,zz]=r, t=Math.min(1,13.6/Math.hypot(xx-x,zz-z));
    roads.push([x,z,x+(xx-x)*t,z+(zz-z)*t,...r.slice(4)]);
  }
  return {roads,areas:layout.roadAreas.filter(a=>a.id.startsWith('library-loop-'))};
}

export function librarySite({layout,box,instanced,studio=false}) {
  const group=new THREE.Group(), origin=layout.library;
  group.name='library-approach-and-bank';group.position.set(origin.x,0,origin.z);group.rotation.y=libraryAngle;
  const mat=(color,role)=>{const m=new THREE.MeshLambertMaterial({color});m.userData.surfaceRole=role;return m;};
  const paving=mat(0xc1bfb5,'base'),joint=mat(0xa9a79e,'base'),soil=mat(0x899064,'green');
  const leaves=[0x718454,0x526b48,0x899464].map(c=>mat(c,'green'));
  const cube=new THREE.BoxGeometry(1,1,1), foliage=new THREE.IcosahedronGeometry(1,1);
  function flat(name,points,y,m) {
    const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
    const geo=new THREE.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geo,m);mesh.name=name;mesh.position.y=y;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  // Extends under the building plinth to meet the lowest steps, then out to the curb.
  const courtEnd=28.8-layout.libraryRoadWidth/2;
  flat('library-forecourt',[[-17,14.5],[17,14.5],[17.8,21.9],[15.8,courtEnd],[-15.8,courtEnd],[-17.8,21.9]],.206,paving);
  const seams=[];
  for(let i=-7;i<=7;i++)seams.push({x:i*2.2,y:.212,z:22.42,w:.034,h:.01,d:8.88});
  for(let i=0;i<5;i++)seams.push({x:0,y:.212,z:18.05+i*1.9,w:31.5,h:.01,d:.034});
  instanced(group,cube,joint,seams,false).name='library-paving-joints';
  const shrubs=[[],[],[]],trees=[],trunks=[];
  function bush(x,y,z,r,i){shrubs[i%3].push({x,y:y+r*.53,z,w:r,h:r*.67,d:r*.85,ry:i*.97});}
  const rim=[],crowns=[];
  for(const s of [-1,1]) {
    const x=s*15.23, z=18.86;
    box(group,x,.29,z,1.82,.20,1.82,paving).name='library-raised-planter';
    box(group,x,.385,z,1.55,.034,1.55,mat(0x746754,'green'));
    for(const side of [-1,1]) {
      rim.push({x:x+side*.84,y:.43,z,w:.18,h:.09,d:1.86},
        {x,y:.43,z:z+side*.84,w:1.5,h:.09,d:.18});
    }
    trunks.push({x,y:1.03,z,w:.16,h:1.3,d:.16});
    crowns.push({x,y:2.36,z,w:1.06,h:1.18,d:1.06});
    for(let i=0;i<150;i++) {
      const a=i*2.4, h=(i+.5)/75-1, r=.98*Math.sqrt(1-h*h);
      crowns.push({x:x+r*Math.sin(a),y:2.36+1.10*h,z:z+r*Math.cos(a),w:.18,h:.18,d:.18,ry:a});
    }
  }
  instanced(group,cube,mat(0xd6d0be,'base'),rim).name='library-planter-rims';
  instanced(group,new THREE.IcosahedronGeometry(1,0),mat(0x40563a,'green'),crowns).name='library-planter-crowns';
  // A low planted shoulder between the west verge and the existing east lake walk.
  const shoreline=layout.lake.shoreline.slice(1,7).map(([x,z])=>local(origin,x+layout.lake.x,z+layout.lake.z));
  const verts=[], cols=6, bankGrid=[];
  for(let row=0;row<shoreline.length;row++) {
    const [x,z]=shoreline[row], rowPts=[];
    for(let col=0;col<cols;col++) {
      const t=col/(cols-1), taper=Math.sin(Math.PI*row/(shoreline.length-1));
      rowPts.push([THREE.MathUtils.lerp(x+2.5,-27.4,t),.055+Math.sin(Math.PI*t)*taper*1.75,z]);
    }
    bankGrid.push(rowPts);
  }
  for(let j=0;j<bankGrid.length-1;j++)for(let k=0;k<cols-1;k++) {
    const a=bankGrid[j][k],b=bankGrid[j+1][k],c=bankGrid[j][k+1],d=bankGrid[j+1][k+1];verts.push(...a,...b,...c,...c,...b,...d);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.computeVertexNormals();
  const bank=new THREE.Mesh(geo,soil);bank.name='library-planted-bank';bank.receiveShadow=true;group.add(bank);
  // Stagger mixed-height clusters along the slope while keeping the bank walk open.
  let seed=528;
  const sample=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let j=0;j<bankGrid.length-1;j++)for(let i=0;i<18;i++) {
    const along=.04+.92*sample(), across=.06+.88*sample();
    const [x0,z0]=shoreline[j], [x1,z1]=shoreline[j+1];
    const x=THREE.MathUtils.lerp(x0+(x1-x0)*along+2.5,-27.4,across), z=z0+(z1-z0)*along;
    const y=.055+Math.sin(Math.PI*across)*Math.sin(Math.PI*(j+along)/(shoreline.length-1))*1.75;
    const r=.48+.69*sample();bush(x,y-.09,z,r,i+j);
    if(i%5===0) {
      const h=1.75+1.75*sample();trunks.push({x,y:y+h*.38,z,w:.17,h:h*.78,d:.17});
      trees.push({x,y:y+h,z,w:h*.46,h:h*.60,d:h*.42,ry:i});
      trees.push({x:x+h*.22,y:y+h*.86,z:z+.16,w:h*.35,h:h*.43,d:h*.33,ry:j});
    }
  }
  shrubs.forEach((parts,i)=>instanced(group,foliage,leaves[i],parts).name='library-shrubs-'+i);
  instanced(group,cube,mat(0x766650,'accent'),trunks).name='library-tree-trunks';
  instanced(group,foliage,leaves[1],trees).name='library-tree-crowns';
  if(studio) flat('library-context-lawn',[[-80,-37],[-76,-40],[32,-40],[34,-37],[34,39],[30,44],[-65,48],[-81,39]],-.04,mat(0xa4ae88,'green')).userData.contextOnly=true;
  const corners=[[-18,14],[18,14],[18,27],[-18,27]].map(p=>world(origin,...p));
  return {group,forecourtBounds:new THREE.Box2().setFromPoints(corners.map(p=>new THREE.Vector2(...p)))};
}
