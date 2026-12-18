import * as THREE from 'three';

// DJI 0001/0030 show a single rectangular opening at roof level. The three
// holes in V05 trace spaces *between* the lower courtyard buildings instead.
export function fifthCourtRing(X,Z) {
  const cx=X*.69, front=Z*.625, rear=-Z*.695;
  return [[-cx,front],[cx,front],[cx,rear],[-cx,rear]];
}

// A small deterministic tonal map, shared by all copies of V05. The geometry
// stays editable; no photo is baked over an opening or used as a billboard.
export function fifthConcreteMap(waterproof=false) {
  const size=128, bytes=new Uint8Array(size*size*4);
  function noise(x,y,n,seed){
    const f=t=>t*t*(3-2*t), mix=(a,b,t)=>a+(b-a)*t;
    const ix=Math.floor(x*n), iy=Math.floor(y*n);
    const cell=(a,b)=>{
      const k=Math.imul((a%n)+seed,0x45d9f3b)^Math.imul((b%n)+13,0x119de1f3);
      return ((Math.imul(k^(k>>>16),0x85ebca77)>>>0)&65535)/65535;
    };
    const u=f(x*n-ix),v=f(y*n-iy);
    return mix(mix(cell(ix,iy),cell(ix+1,iy),u),mix(cell(ix,iy+1),cell(ix+1,iy+1),u),v);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const a=noise(u,v,5,7)*.5+noise(u,v,12,17)*.33+noise(u,v,27,23)*.17;
    const patch=THREE.MathUtils.smoothstep(a,.43,.66);
    const grain=noise(u,v,64,37);
    const tone=waterproof?224-37*patch+15*grain:238-32*patch-16*patch*v+9*grain;
    bytes.set([tone,tone,tone,255],4*(y*size+x));
  }
  const tex=new THREE.DataTexture(bytes,size,size);
  tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  if(waterproof)tex.repeat.set(.23,.23); // Extruded ring deck UVs are in building units.
  return tex;
}

export function buildFifthAerialDetails({shell,roof,frame,floors,part,finish,block,batch,sign,instanced,
  X,Z,H,storey:S,landing:L,court,stone,ivory,sill,clay,shade,glass,tile}) {
  const [cx,front]=court[1], rear=court[2][1], span=front-rear, cy=(front+rear)/2;
  // Keep the exterior rim fixed; enlarge the entrance-side covered gallery into the court.
  const returnD=span*(.078*3), returnEdge=front-returnD, returnZ=(front+returnEdge)/2;
  const deck=H-.52, concrete=finish(0xc2c0b8,'wall'), plaster=finish(0xdedbd0,'wall');
  const mortar=finish(0x8e8b82,'trim'), seam=finish(0x63676a,'trim'), neutral=finish(0xb1ae9f,'wall');
  const gray=finish(0x839097,'wall'), roofMat=finish(0x69655e,'roof'), tape=finish(0x3b4043,'roof');
  gray.map=stone.map;roofMat.map=fifthConcreteMap();
  const mullion=finish(0x9aa2a0,'trim');
  const terracotta=finish(0xae6559,'accent'), sash=finish(0x536064,'trim'), door=finish(0x32464b,'accent');
  const soil=finish(0x747852,'base'), path=finish(0x484d4d,'base'), blue=finish(0x3a6687,'accent');
  const light=finish(0xe4e3d9,'trim'), leaves=finish(0x3d573d,'base');
  const bark=finish(0x63503c,'base'), foliage=new THREE.IcosahedronGeometry(1,1);
  const add=(p,n,m,list,c=true)=>{if(list.length)batch(p,n,m,list,c);};
  const B=block;
  function sashGrid(panes,bars,x,y,z,w,h,axis=0,n=3) {
    const b=(u,v,a,e,d)=>axis ? B(x,y+v,z+u,d,e,a) : B(x+u,y+v,z,a,e,d);
    panes.push(b(0,0,w,h,.052));
    for(let i=0;i<=n;i++)bars.push(b(w*(i/n-.5),0,axis?.047:.034,h+.036,.089));
    for(const v of [-.5,.13,.5])bars.push(b(0,h*v,w,.028,.088));
  }
  function finishPlanters(parent,name,locations){
    if(!locations.length)return;
    const pots=[], stems=[], crowns=[];
    for(const [x,y,z,r] of locations){
      if(r<.3)pots.push(B(x,y+r*.4,z,r*.83,r*.8,r*.83));
      else stems.push(B(x,y+r*.7,z,r*.16,r*1.4,r*.16));
      for(const [a,b,c,k] of [[0,.1,0,1],[-.52,-.11,.19,.66],[.47,-.14,-.15,.65],[0,-.14,.48,.62]]){
        crowns.push(B(x+a*r,y+r*(r<.3?1.53:2.03)+b*r,z+c*r,r*k,r*k*.88,r*k));
      }
    }
    add(parent,name+'-pots',neutral,pots);add(parent,name+'-stems',bark,stems);
    instanced(parent,foliage,leaves,crowns,true).name='teaching5-'+name+'-foliage';
  }

  // Side elevation facing the annex: six wide groups with vertical window
  // stacks on both ends. Farm-facing elevation: seven groups and one stack.
  for(const side of [-1,1]){
    const exterior=part(shell,side<0?'annex-side':'field-side'), run=Z-.26;
    const left=-run+(side<0?4.13:4.18), right=run-(side<0?3.94:.43);
    const count=side<0?6:7, module=(right-left)/count;
    const x=side*X, px=side*(X-.195), inset=side*(X-.385);
    const piers=[], wall=[], grayWall=[], glazing=[], bars=[], sills=[], louvers=[], housings=[], joints=[], pipes=[];
    wall.push(B(px,H-.50,0,.39,1,2*run),B(px,L*.5,0,.41,L,2*run));
    for(let i=0;i<=count;i++){
      const z=left+i*module;
      wall.push(B(px+side*.028,(H-1)/2,z,.41,H-1,.38));
      if(i%2===1)pipes.push(B(x+side*.038,(H-1.05)/2,z+.115,.053,H-1.05,.075));
    }
    for(let i=0;i<5;i++){
      const y=L+i*S, bottom=y+S*(i===0?.21:.31), height=S*(i===0?.62:.52);
      for(let j=0;j<count;j++){
        const z=left+(j+.5)*module, w=module-.43;
        wall.push(B(inset,(bottom+y)/2,z,.13,bottom-y,w+.065));
        // The solid lintel and sill surround the recessed four-light window.
        wall.push(B(inset,(bottom+height+Math.min(y+S,H-.9))/2,z,.14,Math.max(.025,Math.min(y+S,H-.9)-bottom-height),w+.07));
        sashGrid(glazing,bars,inset,bottom+height/2,z,w,height,1,4);
        sills.push(B(side*(X-.29),bottom-.025,z,.22,.067,w+.07));
        const pair=j%3!==1, offsets=pair?[-.34,.34]:[0];
        if(i>0 || (j%2===0&&side<0))for(const offset of offsets){
          const zz=z+offset*w, bw=w*(pair?.25:.42), xx=x+side*.08;
          housings.push(B(xx,bottom+.095,zz,.49,.32,bw), B(xx,bottom-.083,zz,.56,.055,bw+.05));
          for(let k=0;k<6;k++)louvers.push(B(x+side*.333,bottom-.044+k*.052,zz,.045,.022,bw+.016));
        }
      }
      for(const [a,b] of [[-run,left],[right,run]]){
        const w=(b-a)/3, full=b-a;
        if(full<1){grayWall.push(B(px-side*.018,y+S/2,(a+b)/2,.38,S,full));continue;}
        const low=y+S*.20, high=y+S*.84;
        const face=side<0?grayWall:wall;
        face.push(B(px,y+(low-y)/2,(a+b)/2,.40,low-y,full),B(px,(high+Math.min(y+S, H))/2,(a+b)/2,.40,Math.min(y+S,H)-high,full));
        for(let j=0;j<3;j++){
          const z=a+(j+.5)*w, gw=w*.39;
          sashGrid(glazing,bars,side*(X-.41),(low+high)/2,z,gw,high-low,1,1);
          for(const s of [-1,1])face.push(B(px,(low+high)/2,z+s*(gw+w)/4,.40,high-low,(w-gw)/2));
          sills.push(B(px,low-.11,z,.42,.21,gw+.02));
        }
      }
      if(i>0)joints.push(B(x+side*.034,L+i*S-.005,0,.011,.017,2*run));
    }
    const join=left+module*Math.floor(count/2);
    piers.push(B(x+side*.022,(H-.22)/2,join,.073,H-.22,.23));
    for(let k=0;k<34;k++)joints.push(B(x+side*.034,H-.5,-run+(2*k+1)*run/34,.014,.98,.014));
    add(exterior,'side-limestone',side<0?concrete:plaster,wall);add(exterior,'side-tower-cladding',gray,grayWall);
    add(exterior,'side-expansion-cover',neutral,piers);add(exterior,'side-window-sills',ivory,sills);
    add(exterior,'side-window-glass',glass,glazing,false);add(exterior,'side-window-sashes',mullion,bars,false);
    add(exterior,'side-ac-enclosures',clay,housings);add(exterior,'side-ac-louvers',shade,louvers,false);
    add(exterior,'side-joints',mortar,joints,false);add(exterior,'side-downpipes',seam,pipes);
  }

  // The rear is not a copy of the front: three tall ground-level glazed
  // bays, six recessed windows per middle floor, and deep open side portals.
  const back=part(shell,'rear-elevation'), rz=-Z, redEdge=X*.643, middle=X*.365;
  const stonework=[], cladding=[], red=[], panes=[], rearBars=[], trim=[], plaza=[], doorPanes=[], doorBars=[];
  stonework.push(B(0,H-.46,rz+.30,2*X,.92,.60));
  for(const side of [-1,1]){
    const w=X-redEdge, x=side*(redEdge+X)/2;
    stonework.push(B(x,H/2,rz+.31,w,H,.62));
    for(let i=1;i<9;i++)cladding.push(B(x,i*H/9,rz-.008,w,.017,.012));
    for(let i=1;i<10;i++)cladding.push(B(side*(redEdge+i*w/10),H/2,rz-.009,.017,H,.012));
    red.push(B(side*(redEdge-.143),(H-.9)/2,rz+.30,.286,H-.9,.646));
  }
  for(let i=0;i<5;i++){
    const y=L+i*S, z=rz+.32, head=y+S*.83, sillY=y+(i===0?.05:S*.14);
    red.push(B(0,(head+Math.min(y+S,H-.88))/2,z,2*redEdge,Math.max(.13,Math.min(y+S,H-.88)-head),.65));
    if(i>0)red.push(B(0,(y+sillY)/2,z,2*redEdge,sillY-y,.65));
    const slots=i===4?[[-redEdge,redEdge,44]]:i>0?[[-redEdge,-middle,8],[middle,redEdge,8]]:[];
    for(const [a,b,n] of slots){
      const pitch=(b-a)/n, w=pitch*.48;
      for(let j=0;j<=n;j++)red.push(B(a+j*pitch,(sillY+head)/2,z+.009,w,head-sillY,.61));
      panes.push(B((a+b)/2,(sillY+head)/2,rz+.91,b-a,head-sillY,.065));
      trim.push(B((a+b)/2,sillY+.017,rz+.63,b-a,.045,.50));
    }
    if(i===4)continue;
    const n=i===0?3:6, pitch=2*middle/n, pier=i===0?.49:.30;
    for(let j=0;j<=n;j++)red.push(B(-middle+j*pitch,(sillY+head)/2,z,pier,head-sillY,.64));
    for(let j=0;j<n;j++){
      const x=-middle+(j+.5)*pitch, w=pitch-pier;
      sashGrid(i===0?doorPanes:panes,i===0?doorBars:rearBars,x,(sillY+head)/2,rz+.83,w,head-sillY,0,i===0?5:3);
      trim.push(B(x,sillY+.028,rz+.55,w,.052,.54));
    }
  }
  for(const x of [-.34,.33]){
    doorBars.push(B(x,L+S*.32,rz+.765,.037,S*.62,.06));
    trim.push(B(x+Math.sign(x)*.06,L+S*.36,rz+.729,.028,.35,.022));
  }
  for(let i=0;i<4;i++)plaza.push(B(0,.04*(4-i),rz+.14-i*.25,2*middle+.26,.08*(4-i),.29));
  add(back,'rear-slate-cladding',stone,stonework);add(back,'rear-panel-joints',seam,cladding,false);
  add(back,'rear-red-screen',terracotta,red);add(back,'rear-recessed-windows',glass,panes,false);
  add(back,'rear-window-sashes',mullion,rearBars,false);add(back,'rear-entry-glazing',glass,doorPanes,false);
  add(back,'rear-entry-sashes',mullion,doorBars,false);add(back,'rear-window-trim',sill,trim);
  add(back,'rear-entry-steps',neutral,plaza);
  for(const [i,glyph] of [...'⑤教学楼'].entries()){
    const label=sign(back,glyph,(X+redEdge)/2,H*(.90-i*.051),rz-.033,H*.38,H*.06,'#faf8ef','transparent');
    label.rotation.y=Math.PI;label.name='teaching5-rear-lettering';
  }

  // All five levels have open air at the courtyard edge. The corridor runs
  // between a low concrete parapet and the classroom wall, not behind glazing.
  const cw=2*cx, backSet=1.24;
  const edges=[{len:cw,n:5,z:rear,s:-1}, {len:cw,n:5,z:front,s:1},
    {len:span,n:6,x:-cx,s:-1}, {len:span,n:6,x:cx,s:1}];
  for(const [i,floor] of floors.entries()){
    const beams=[], piers=[], caps=[], walls=[], dado=[], doors=[], handles=[], panes=[], bars=[], pipes=[], signs=[], lamps=[], potted=[];
    for(const edge of edges){
      const {len,n,x,z,s}=edge, alongX=x===undefined, m=len/n;
      const frontSide=alongX && s>0, rearSide=alongX && s<0;
      const d=(u,y,v,w,h,t)=>alongX?B(u,y,z+s*v,w,h,t):B(x+s*v,y,cy+u,t,h,w);
      for(let j=0;j<n;j++){
        const u=(j+.5)*m-len/2, portal=rearSide&&(j===0||j===n-1), entrance=frontSide&&(j===0||j===2||j===n-1);
        // Skip parapets where stairs, grade-level routes and connecting wings meet the gallery.
        if(i!==0 && !(i===1&&entrance) && !(i<2&&portal)){
          beams.push(d(u,.39,-.02,m+.02,.94,.21));
          caps.push(d(u,.884,-.02,m+.02,.052,.24));
        }
        beams.push(d(u,S-.166,.01,m+.012,.33,.29));
        const clear=(i===0&&(portal||entrance)) || (i===1&&entrance);
        if(!clear){
          const v=backSet, dh=S*.75, lo=S*.44, wh=S*.31, dw=Math.min(.57,m*.18), ww=m*.173;
          const openings=[[-m*.28,ww,lo,wh],[-m*.045,ww,lo,wh],[m*.292,dw,0,dh]];
          let cursor=-m/2;
          for(const [t,w,b,h] of openings){
            const a=t-w/2, bEnd=t+w/2;
            if(a>cursor)walls.push(d(u+(a+cursor)/2,S/2,v,a-cursor+.004,S,.125));
            if(b>0)walls.push(d(u+t,b/2,v,w,b,.125));
            walls.push(d(u+t,(b+h+S)/2,v,w,S-b-h,.125));
            if(b===0){
              doors.push(d(u+t,dh/2,v+.043,w,dh,.051));
              handles.push(d(u+t+w*.31,dh*.52,v-.05,.022,.11,.023));
              signs.push(d(u+t+w*.77,dh*.88,v-.079,.16,.21,.02));
            }else{
              panes.push(d(u+t,b+h/2,v+.042,w,h,.048));
              for(const k of [-.5,0,.5]) bars.push(d(u+t+w*k,b+h/2,v-.018,.032,h,.055));
              for(const k of [-.5,.5])bars.push(d(u+t,b+h/2+h*k,v-.019,w,.032,.055));
            }
            cursor=bEnd;
          }
          if(cursor<m/2)walls.push(d(u+(cursor+m/2)/2,S/2,v,m/2-cursor,S,.125));
          dado.push(d(u,.043,v-.07,m,.084,.025));
          lamps.push(d(u,S-.235,backSet*.47,.56,.036,.07));
          if(i>0&&(rearSide||j%2===0))potted.push(alongX?[u-.13,0,z+s*(v-.23),.15]:[x+s*(v-.23),0,cy+u-.13,.15]);
        }
      }
      for(let j=0;j<=n;j++){
        const u=j*m-len/2;
        piers.push(d(u,(S-.025)/2,.015,j===0||j===n?.25:.24,S-.025,.32));
        if(j%2===1 || j===n)for(const k of [0,.074])pipes.push(d(u+.136+k,S/2,-.179,.044,S,.053));
      }
    }
    // A structural layer stays visible in both full-building and floor views.
    add(floor,'open-gallery-parapets-'+(i+1),concrete,beams);add(floor,'open-gallery-columns-'+(i+1),ivory,piers);
    add(floor,'gallery-capstones-'+(i+1),sill,caps);add(floor,'classroom-back-walls-'+(i+1),plaster,walls);
    add(floor,'gallery-skirts-'+(i+1),shade,dado,false);add(floor,'classroom-doors-'+(i+1),door,doors,false);
    add(floor,'classroom-door-handles-'+(i+1),light,handles,false);add(floor,'classroom-windows-'+(i+1),glass,panes,false);
    add(floor,'classroom-window-bars-'+(i+1),sash,bars,false);add(floor,'room-plates-'+(i+1),blue,signs,false);
    add(floor,'gallery-drains-'+(i+1),light,pipes,false);add(floor,'gallery-lights-'+(i+1),light,lamps,false);
    finishPlanters(floor,'gallery-'+(i+1),potted);
  }

  // Ground and the lower volumes visible inside the rectangular lightwell.
  const courtGround=part(shell,'court-ground'), low=part(shell,'court-lower-buildings');
  add(courtGround,'court-grass',soil,[B(0,.002,cy,cw,.012,span)]);
  const pathHalf=cx*.78;
  add(courtGround,'gallery-ground-paving',tile,[
    B(-cx-.59,.092,cy,1.18,.18,span+2.3),B(cx+.59,.092,cy,1.18,.18,span+2.3),
    B(0,.092,front+.59,cw,.18,1.18), B(0,.092,rear-.63,2*(pathHalf-.90),.18,1.26)]);
  for(const s of [-1,1]){
    const outer=cx-pathHalf-.90;
    add(courtGround,'rear-gallery-return-'+s,tile,[B(s*(cx-outer/2),.092,rear-.63,outer,.18,1.26)]);
  }
  const curveZ=returnEdge-1.12, runZ=curveZ-2.35;
  const roadZ=-Z-1.69, turn=.92;
  const track=[[-X+.31,roadZ],[-pathHalf-turn,roadZ]];
  for(let i=1;i<=8;i++){
    const a=Math.PI*.5*i/8;
    track.push([-pathHalf-turn+turn*Math.sin(a),roadZ+turn*(1-Math.cos(a))]);
  }
  track.push([-pathHalf,runZ]);
  for(let i=1;i<=24;i++){
    const a=Math.PI*(1-i/24);
    track.push([pathHalf*Math.cos(a),runZ+2.35*Math.sin(a)]);
  }
  track.push([pathHalf,roadZ+turn]);
  for(let i=1;i<=8;i++){
    const a=Math.PI*.5*i/8;
    track.push([pathHalf+turn*(1-Math.cos(a)),roadZ+turn*(1-Math.sin(a))]);
  }
  track.push([X-.31,roadZ]);
  function ribbon(name,width,y,mat){
    const xy=[], ix=[];
    for(let i=0;i<track.length;i++){
      const a=track[Math.max(0,i-1)],b=track[Math.min(track.length-1,i+1)],p=track[i];
      const d=Math.hypot(b[0]-a[0],b[1]-a[1]), u=(b[1]-a[1])*width/(2*d), v=(a[0]-b[0])*width/(2*d);
      xy.push(p[0]+u,y,p[1]+v,p[0]-u,y,p[1]-v);
      if(i){const j=i*2;ix.push(j-2,j-1,j,j-1,j+1,j);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(xy,3));g.setIndex(ix);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,mat);mesh.name='teaching5-'+name;mesh.receiveShadow=true;courtGround.add(mesh);
  }
  ribbon('court-route-curbs',1.76,.028,concrete);ribbon('court-u-shaped-route',1.60,.047,path);
  const coreW=cw*.434, coreF=cy+span*.116, coreR=rear+.24, coreTop=L+S*2.39;
  const membranes=[], caps=[], joints=[], walls=[], glazing=[], bars=[], pads=[], posts=[], greenery=[];
  function flatRoof(x,z,w,d,y,nx,nz){
    membranes.push(B(x,y-.075,z,w,.15,d));
    for(let i=0;i<=nx;i++)joints.push(B(x+w*(i/nx-.5),y+.008,z,.034,.016,d));
    for(let i=0;i<=nz;i++)joints.push(B(x,y+.009,z+d*(i/nz-.5),w,.018,.034));
    for(const s of [-1,1]){
      caps.push(B(x+s*(w/2-.046),y+.083,z,.092,.166,d),B(x,y+.083,z+s*(d/2-.047),w,.166,.094));
    }
  }
  flatRoof(0,(coreR+coreF)/2,coreW,coreF-coreR,coreTop,4,5);
  const wingTop=L+S*1.87, wingDepth=2.18, wingZ=coreF-wingDepth/2;
  const linkY=L+S*1.04;
  for(const s of [-1,1]){
    const w=cx-coreW/2, x=s*(cx+coreW/2)/2;
    flatRoof(x,wingZ,w,wingDepth,wingTop,3,1);
    walls.push(B(x,wingTop-.34,coreF-.05,w,.55,.19),B(x,linkY+.26,coreF-.05,w,.68,.19));
    pads.push(B(x,linkY-.11,wingZ,w,.21,wingDepth));
    for(let j=0;j<=2;j++)posts.push(B(s*(coreW/2+j*w/2),wingTop/2,coreF-.16,.29,wingTop,.29));
    walls.push(B(s*coreW/2,coreTop/2,(coreF+coreR)/2,.23,coreTop,coreF-coreR));
    // Low corner rooms adjoining the front return gallery in the overhead images.
    const podW=cw*.232,podX=s*(cx-podW/2),podD=span*.14,podZ=front-podD/2,podY=L+S*1.56;
    flatRoof(podX,podZ,podW,podD,podY,2,2);
    walls.push(B(podX,podY/2,podZ,podW,podY,podD));
    for(let j=0;j<3;j++)sashGrid(glazing,bars,podX+(j-1)*podW*.28,podY*.67,podZ-podD/2-.025,podW*.25,.43,0,2);
    for(let j=0;j<5;j++)greenery.push([s*(coreW/2+.62+(j%2)*.25),.023,rear+2.18+j*(wingZ-rear-3.15)/5,.41+(j%3)*.115]);
  }
  // Front return: lower projecting, roofed galleries, open in the clear strip.
  const returnTop=L+S*2.93;
  flatRoof(0,returnZ,cw,returnD,returnTop,10,2);
  for(let i=0;i<3;i++){
    const y=L+i*S, z=returnEdge;
    pads.push(B(0,y-.095,returnZ,cw,.19,returnD));
    if(i>0)walls.push(B(0,y+.35,z,cw,.79,.19));
    walls.push(B(0,y+S-.21,z,cw,.39,.22));
  }
  for(let j=0;j<=5;j++)posts.push(B(cx*(2*j/5-1),returnTop/2,returnEdge,.29,returnTop,.34));
  walls.push(B(0,coreTop-.64,coreF-.09,coreW,1.16,.19),B(0,.19,coreF-.09,coreW,.36,.19));
  walls.push(B(0,(linkY+coreTop-1.08)/2,coreF-.59,coreW,coreTop-1.08-linkY,.14));
  for(let j=0;j<4;j++){
    const x=(j-1.5)*coreW/4;
    glazing.push(B(x,linkY+.34,coreF-.51,coreW*.15,.37,.043));
    posts.push(B((j-1.5)*coreW/3,coreTop/2,coreF-.115,.32,coreTop,.32));
    greenery.push([x,.021,coreF+.98,.235]);
  }
  pads.push(B(0,linkY-.125,(coreR+coreF)/2,coreW,.25,coreF-coreR),B(0,.126,(coreR+coreF)/2,coreW,.25,coreF-coreR));
  add(low,'court-lower-roofs',roofMat,membranes);add(low,'court-roof-flashing',tape,joints,false);
  add(low,'court-roof-upstands',seam,caps);add(low,'court-lower-walls',concrete,walls);
  add(low,'court-lower-columns',ivory,posts);add(low,'court-lower-walkways',tile,pads);
  add(low,'court-lower-windows',glass,glazing,false);add(low,'court-lower-window-frames',sash,bars,false);
  finishPlanters(courtGround,'court-trees',greenery);

  // Ring roof: raised inner coping, membrane seams, run-off pipes and the
  // concentrated front-corner condenser banks visible in 0001/0029/0041.
  const fascia=[], coping=[], bitumen=[], ducts=[], vents=[], skids=[], cases=[], grilles=[], fans=[], access=[];
  for(const s of [-1,1]){
    const z=s>0?front:rear, roofWidth=Z-Math.abs(z);
    fascia.push(B(0,H-.69,z,2*cx,1.38,.24),B(0,deck+.245,s*(Z-.106),2*X,.49,.23));
    coping.push(B(0,H+.018,z,cw+.25,.061,.29),B(0,H+.026,s*(Z-.106),2*X,.06,.295));
    fascia.push(B(s*cx,H-.69,cy,.24,1.38,span),B(s*(X-.108),deck+.245,0,.23,.49,2*Z));
    coping.push(B(s*cx,H+.018,cy,.28,.061,span),B(s*(X-.108),H+.026,0,.28,.06,2*Z));
    for(let j=0;j<20;j++)bitumen.push(B((j-9.5)*X/10,deck+.011,z+s*roofWidth/2,.035,.022,roofWidth-.14));
    for(let j=0;j<17;j++)bitumen.push(B(s*(X+cx)/2,deck+.011,cy+(j-8)*span/17,X-cx-.14,.022,.035));
    ducts.push(B(0,deck+.263,z+s*.58,cw,.053,.059),B(s*(cx+.59),deck+.263,cy,.062,.057,span+1.16));
    ducts.push(B(s*(X-.67),deck+.102,0,.18,.096,2*Z-1.06));
    for(let j=0;j<12;j++){
      const u=(j-5.5)*cw/12, v=cy+u*span/cw;
      vents.push(B(u,deck+.123,z+s*(roofWidth*.52+(j%2)*.49),.045,.23,.047));
      vents.push(B(s*(cx+1.58+(j%3)*.46),deck+.11,v,.046,.22,.046));
      coping.push(B(u,deck+.12,z+s*.58,.071,.24,.071),B(s*(cx+.59),deck+.12,v,.072,.24,.072));
    }
    vents.push(B(0,deck+.102,z+s*roofWidth/2,.15,.19,roofWidth-.12),B(s*(X+cx)/2,deck+.102,0,X-cx-.13,.19,.14));
  }
  const hz=Z-2.16, hx=cx-1.36;
  access.push(B(hx,deck+.298,hz,3.85,.59,2.15));
  skids.push(B(hx,deck+.626,hz,4.02,.106,2.34));
  access.push(B(hx-.78,deck+.31,hz-1.08,.42,.52,.038));
  for(const [side,end,rows,count] of [[1,1,2,6],[-1,1,2,5],[1,-1,1,5],[-1,-1,1,5]]){
    const rootX=side*(X-1.46), rootZ=end*(Z-2.28-(rows===2?.51:0));
    skids.push(B(rootX,deck+.077,rootZ,rows*.78+.16,.15,count*.66+.14));
    for(let r=0;r<rows;r++)for(let j=0;j<count;j++){
      if(side===1&&end===1&&r===1&&j===count-1)continue;
      const z=rootZ+(j-(count-1)/2)*.66, x=rootX+(r-(rows-1)/2)*.79;
      cases.push(B(x,deck+.48,z,.61,.64,.52));
      grilles.push(B(x-side*.311,deck+.46,z,.025,.48,.44));
      for(let t=0;t<6;t++)vents.push(B(x-side*.329,deck+.27+t*.075,z,.016,.012,.44));
      fans.push(B(x,deck+.809,z,.386,.025,.386));
    }
  }
  add(roof,'roof-inner-and-outer-parapets',stone,fascia);add(roof,'roof-coping-and-brackets',neutral,coping);
  add(roof,'roof-membrane-seams',tape,bitumen,false);add(roof,'roof-pipework',seam,ducts);
  add(roof,'roof-vents-and-hvac-grille-bars',light,vents,false);add(roof,'roof-service-hatch',gray,access);
  add(roof,'roof-equipment-plinths',seam,skids);add(roof,'roof-hvac-cabinets',ivory,cases);
  add(roof,'roof-hvac-grilles',sash,grilles,false);
  instanced(roof,new THREE.CylinderGeometry(.5,.5,1,16),sash,fans,false).name='teaching5-roof-hvac-fans';

  // Use a separate local focus box for the new aerial view (no street or stair).
  const focus=part(frame,'court-focus');
  focus.userData.viewBounds=[[-X,3.1,-Z],[X,H+1,Z]];
  const gallery=part(frame,'gallery-focus');
  gallery.userData.viewBounds=[[-cx*.68,L+S*1.65,rear-.65],[cx*.68,H,rear+.14]];
}
