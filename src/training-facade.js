import * as THREE from 'three';

// Units follow the original V41/V42 survey drawing. The end elevation is
// estimated from the photograph; the centre of each ground passage is fixed.
export const RECESS = 2.85;
export const HALL = 10.2;

export function trainingFinishes() {
  const finish = (color, surfaceRole) => {
    const material = new THREE.MeshLambertMaterial({ color });
    material.userData.surfaceRole = surfaceRole;
    return material;
  };
  return {
    ash:finish(0xbfc0c9,'wall'), joint:finish(0x999ba6,'wall'), stone:finish(0xb7b8c1,'wall'),
    chalk:finish(0xf7f3ed,'trim'), ivory:finish(0xfaf2e4,'trim'), groove:finish(0xb3a795,'trim'),
    wine:finish(0x813a40,'accent'), red:finish(0x914347,'accent'), shadow:finish(0x602b30,'accent'),
    glass:finish(0x35444e,'glass'), smoked:finish(0x293741,'glass'), blue:finish(0x425360,'glass'),
    steel:finish(0x51575b,'trim'), dark:finish(0x212930,'trim'), trim:finish(0xd6d4ce,'trim'),
    tile:finish(0xcfc5ba,'base'), step:finish(0x9e948e,'base'), roof:finish(0x858991,'roof'), facade:finish(0xe4e3df,'wall'), reveal:finish(0xc8c8c3,'trim'),
    sill:finish(0xaaa9a4,'trim'), roofBand:finish(0x222b33,'roof'), lobby:finish(0x263640,'glass'),
    banner:finish(0xc4a456,'accent'),
  };
}

// Model in entrance coordinates: +Z points out, the long classroom fronts
// run back along -Z. Batch repeated courses, fins and panes by finish.
export function trainingFacade({frame,roof,floors,side,outerX,outerZ,innerX,innerZ,story,halfDoor,instanced,cube,id,mat}) {
  const sides = new THREE.Group();
  sides.name=id+'-side-elevations';frame.add(sides);
  const portal = new THREE.Group();
  portal.name=id+'-portico';
  portal.position.x=side*outerX;
  portal.rotation.y=side*Math.PI/2;
  frame.add(portal);
  const crown = new THREE.Group();
  crown.position.copy(portal.position);crown.rotation.copy(portal.rotation);roof.add(crown);
  const height=roof.position.y+.24, head=story*(floors.length-1)-.72, sill=.45;
  const sideWidth=outerZ-HALL, back=-RECESS;
  const batches=new Map();
  function part(name,material,x,y,z,w,h,d,ry=0,rx=0) {
    if(!batches.has(name))batches.set(name,{material,items:[]});
    batches.get(name).items.push({x,y,z,w,h,d,ry,rx});
  }
  function flush(parent) {
    for(const [name,{material,items}] of batches) {
      const shadow=!/joint|grid|sash|blade|rail|support|glass/.test(name);
      const mesh=instanced(parent,cube,material,items,shadow);
      mesh.name=id+'-'+name;
      mesh.receiveShadow=!/joint|blade|grid/.test(name);
    }
    batches.clear();
  }

  // Four shafts in two pairs. The bases and stepped capitals are wider than
  // the shafts; inset courses wrap the return faces of each column.
  for(const sign of [-1,1]) {
    for(const axis of [4.58,8.05]) {
      const x=sign*axis, z=-.72;
      const foot=sill+.47, top=head-.66;
      part('column-plinth',mat.groove,x,sill+.10,z,1.32,.20,1.32);
      part('column-foot',mat.ivory,x,sill+.335,z,1.21,.27,1.21);
      part('column-core',mat.groove,x,(foot+top)/2,z,1.07,top-foot,1.07);
      const courses=Math.round((top-foot)/.60), pitch=(top-foot)/courses;
      for(let row=0;row<courses;row++)part('column-stone',mat.ivory,x,foot+(row+.5)*pitch,z,1.10,pitch-.026,1.10);
      for(const [offset,h,w] of [[.14,.28,1.22],[.37,.16,1.39],[.56,.20,1.52]])
        part('column-capital',mat.ivory,x,top+offset,z,w,h,w);
    }
    part('portal-reveal',mat.stone,sign*(HALL+.06),head/2,back/2,.17,head,-back+.14);
    part('portal-edge',mat.ash,sign*(HALL+.135),height/2,.12,.32,height,.26);
  }
  part('soffit',mat.trim,0,head+.045,back/2,2*HALL,.09,-back+.32);
  part('header',mat.stone,0,head+.46,back/2,2*HALL,.84,-back+.38);
  part('header-fascia',mat.stone,0,(height+head)/2,.08,2*HALL,height-head,.23);
  part('porch',mat.tile,0,.45,back/2,HALL*2,.06,-back+.52);
  for(let i=0;i<5;i++) {
    const depth=1.67-i*.29,y=.09*(i+1),w=HALL*2+.6-i*.12;
    part('step-riser',mat.step,0,y/2,depth/2,w,y,depth);
    part('step-nosing',mat.tile,0,y+.008,depth-.149,w+.024,.032,.323);
  }

  // Dark curtain wall at the back of the gallery, split around the door.
  // Mullions cross storey lines, as in the photograph.
  const jamb=halfDoor, baysPerSide=6, pitch=(HALL-jamb)/baysPerSide, doorHead=3.25;
  // Keep the door at ground level and space transoms below the top-floor beam.
  const lights=Math.round((head-doorHead)/1.48);
  const rows=[sill,1.85,doorHead];
  for(let i=1;i<=lights;i++)rows.push(doorHead+(head-doorHead)*i/lights);
  const right=Array.from({length:baysPerSide+1},(_,i)=>jamb+i*pitch);
  const axes=[...right.map(x=>-x).reverse(),-jamb/3,jamb/3,...right];
  for(let i=0;i<axes.length;i++) {
    const x=axes[i], base=Math.abs(x)<jamb?doorHead:sill;
    part('curtain-mullion',mat.dark,x,(base+head)/2,back+.159,.071,head-base,.135);
    if(i===axes.length-1)break;
    const width=axes[i+1]-x, cx=x+width/2;
    for(let j=0;j<rows.length-1;j++) {
      const low=rows[j], high=rows[j+1];
      if(Math.abs(cx)<jamb && low<doorHead)continue;
      const light=(i===3||i===9||i===12)&&(j===3||j===rows.length-3);
      const tint=light?'blue':(i+j*2)%5<2?'glass':'smoked';
      part('curtain-glass-'+tint,mat[tint],cx,(low+high)/2,back+.082,width-.019,high-low-.021,.115);
      part('curtain-grid',mat.dark,cx,low,back+.15,width,.066,.115);
      if(light)part('awning-sash',mat.steel,cx,low+.27,back+.23,width-.05,.52,.055,0,-.26);
    }
  }
  // Dark anodised stile and a light pull on the open entrance leaves.
  for(const s of [-1,1]){
    part('door-post',mat.steel,s*(jamb-.055),(doorHead+sill)/2,back+.18,.12,doorHead-sill,.16);
    part('door-pull',mat.trim,s*(jamb-.19),1.66,back+.233,.045,1.04,.052);
  }
  part('door-transom',mat.steel,0,doorHead-.045,back+.17,2*jamb,.10,.15);
  // A continuous inset top floor: clear central lights and ivory blades
  // over both column pairs, framed by the ash-grey parapet.
  const bottom=head+.81, top=height-1.05, mid=(bottom+top)/2;
  for(const [cx,width,count] of [[-7.12,5.64,5],[0,7.66,9],[7.12,5.64,5]]) {
    const bay=width/count;
    for(let i=0;i<count;i++) {
      const x=cx+(i+.5-count/2)*bay;
      part('clerestory-glass',mat.glass,x,mid,.218,bay-.028,top-bottom,.04);
      part('clerestory-grid',mat.dark,x-bay/2,mid,.257,.05,top-bottom,.068);
      if(cx && i)part('clerestory-fins',mat.chalk,x-bay/2,mid,.327,.31,top-bottom+.01,.235);
    }
    for(const t of [0,.24,.73,1])part('clerestory-rails',mat.steel,cx,bottom+t*(top-bottom),.259,width,.062,.066);
    for(const s of [-1,1])part('clerestory-reveal',mat.stone,cx+s*(width/2+.067),mid,.269,.13,top-bottom+.03,.161);
    part('clerestory-ledge',mat.stone,cx,bottom-.075,.285,width+.25,.15,.19);
    part('clerestory-lintel',mat.stone,cx,top+.074,.276,width+.25,.146,.171);
  }
  for(let i=-Math.floor(HALL);i<=HALL;i++)part('header-joints',mat.joint,i,height-.52,.204,.018,1.01,.022);
  part('parapet-cap',mat.ash,0,height-.067,.207,outerZ*2,.134,.35);

  // Recessed oxblood screens, with actual slats and dark window slots behind.
  for(const s of [-1,1]) {
    const corner=1.56, width=sideWidth-.32-corner, x=s*(HALL+.32+width/2);
    part('screen-shadow',mat.shadow,x,(height-.12)/2,.093,width,height-.38,.18);
    for(let i=0;i<floors.length;i++) {
      const y=.23+i*story;
      part('screen-apron',mat.wine,x,y+.36,.214,width,.72,.27);
      for(const off of [-.25,.25])part('screen-glass',mat.smoked,x+off*width,y+2.01,.196,width*.32,2.44,.046);
      for(let j=0;j<21;j++)part('screen-blades',mat.red,x,y+.785+j*.134,.315,width,.078,.135,0,.12);
      part('screen-shadow-joint',mat.shadow,x,y+.72,.343,width,.05,.076);
    }
    const edge=s*(outerZ-corner/2);
    part('corner-stone',mat.ash,edge,height/2,.114,corner,height,.29);
    part('screen-cap',mat.ash,x,height-.412,.187,width,.824,.365);
    const courses=Math.round(height/1.1);
    for(let i=1;i<courses;i++)part('stone-joints',mat.joint,edge,i*height/courses,.265,corner,.018,.015);
    part('corner-joint',mat.joint,edge,height/2,.266,.017,height,.02);
  }
  flush(portal);

  // Paired glass bays on the two long sides. Leave the four-sided passage
  // clear and continue the window rows around the inner courtyard.
  const start=halfDoor+.36, end=outerX-.92, bays=Math.round((end-start)/3.35), bay=(end-start)/bays;
  for(const s of [-1,1]) {
    part('side-parapet',mat.ash,side*outerX/2,height-.69,s*(outerZ+.142),outerX,1.38,.32);
    part('side-socle',mat.stone,side*(start+outerX)/2,.35,s*(outerZ+.12),outerX-start,.7,.29);
    part('side-edge',mat.ash,side*(outerX-.46),height/2,s*(outerZ+.152),.92,height,.34);
    for(let i=0;i<=bays;i++) {
      const x=side*(start+i*bay);
      part('side-pier',mat.chalk,x,(height-1.29)/2,s*(outerZ+.181),.248,height-1.29,.355);
      if(i===bays)continue;
      const cx=x+side*bay/2;
      for(let j=0;j<floors.length;j++) {
        const y=j*story+.33;
        part('side-apron',mat.wine,cx,y+.515,s*(outerZ+.13),bay-.24,.55,.138);
        part('side-ledge',mat.trim,cx,y+.057,s*(outerZ+.156),bay-.24,.385,.258);
        for(let k=-1;k<=1;k++)part('apron-joints',mat.trim,cx+k*(bay-.29)/4,y+.5,s*(outerZ+.207),.05,.54,.035);
      }
    }
  }
  flush(sides);
  const returnFacades=[];
  for(const face of [-1,1]){
    const facade=new THREE.Group();facade.name=id+'-return-facade-'+(face<0?'north':'south');
    facade.position.z=face*outerZ;frame.add(facade);returnFacades.push(facade);
    const surfaces=new Map();
    function layer(name,material,u,y,z,width,h,depth){
      if(!surfaces.has(name))surfaces.set(name,{material,items:[]});
      surfaces.get(name).items.push({x:side*u,y,z:face*z,w:width,h,d:depth});
    }
    function flushFacade(){
      for(const [name,{material,items}] of surfaces){
        const mesh=instanced(facade,cube,material,items,false);mesh.name=id+'-return-'+name+'-'+(face<0?'north':'south');
        mesh.castShadow=!/glass|pane|grid|louver|letter|mullion/.test(name);mesh.receiveShadow=!/glass|pane|grid/.test(name);
      }
      surfaces.clear();
    }
    const bays=[];for(let u=3.4;u<outerX-.9;u+=4.45)bays.push(u);
    for(let level=0;level<floors.length;level++){
      const base=level*story,top=base+story;
      // White horizontal belts bridge the gallery while keeping door openings clear.
      function belt(y,h,name,z=.30){
        const skip=[[0,2.1]].map(([a,b])=>[Math.max(0,a),Math.min(outerX,b)]).filter(([a,b])=>b>a);
        let cursor=0;
        for(const [a,b] of skip){if(a>cursor)layer(name,mat.chalk,(cursor+a)/2,y,z,a-cursor,h,.24);cursor=Math.max(cursor,b);}
        if(cursor<outerX)layer(name,mat.chalk,(cursor+outerX)/2,y,z,outerX-cursor,h,.24);
      }
      belt(base+.23,.33,'base-course');
      belt(top-.28,.55,'floor-belt');
      belt(base+story-.075,.12,'floor-belt-shadow',.26);
      for(let u=3.4;u<outerX;u+=4.45){
        layer('vertical-piers',mat.chalk,u,base+story/2,.32,.39,story-.54,.29);
      }
      for(let u of bays){
        const bottom=base+(level===0?.72:.79),upper=top-.62,h=upper-bottom,w=2.67;
        // Two vertical panes, black metal frame, centre mullion and transom.
        layer('window-panes',mat.lobby,u,(bottom+upper)/2,.205,w-.13,h,.085);
        layer('window-sashes',mat.dark,u-w/2+.055,(bottom+upper)/2,.305,.11,h+.07,.135);
        layer('window-sashes',mat.dark,u+w/2-.055,(bottom+upper)/2,.305,.11,h+.07,.135);
        layer('window-sashes',mat.dark,u,(bottom+upper)/2,.306,.085,h+.07,.14);
        layer('window-sashes',mat.dark,u,bottom,.307,w,.085,.14);
        layer('window-sashes',mat.dark,u,upper,.307,w,.085,.14);
        layer('window-sashes',mat.dark,u,bottom+h*.61,.315,w-.08,.075,.15);
        layer('window-sills',mat.reveal,u,bottom-.13,.36,w+.25,.15,.25);
        if(level===0)layer('window-lights',mat.banner,u,upper-.16,.271,.10,.09,.035);
      }
    }
    // Paired burgundy vertical panels, with the same window rhythm on both sides.
    const detailBottom=story*1.26,detailHeight=story*1.68;
    for(const u of [21.7,27.35]){
      layer('burgundy-panels',mat.wine,u,detailBottom+detailHeight/2,.05,1.28,detailHeight,.22);
      layer('panel-reveals',mat.chalk,u-0.69,detailBottom+detailHeight/2,.195,.16,detailHeight+.08,.20);
      layer('panel-reveals',mat.chalk,u+0.69,detailBottom+detailHeight/2,.195,.16,detailHeight+.08,.20);
    }
    // One continuous charcoal roof band ties the symmetric elevations together.
    layer('charcoal-roof-band',mat.roofBand,outerX/2,height-.69,.02,outerX,1.33,.68);
    layer('roof-coping',mat.dark,outerX/2,height-.045,.05,outerX+.36,.11,.79);
    for(let u=3;u<outerX;u+=4.45)layer('roof-band-joints',mat.joint,u,height-.69,.376,.022,1.29,.018);
    flushFacade();
  }
  floors.forEach((floor,i)=>{
    const panes=[],frames=[];
    function windowBay(x,z,width,h,y,ry=0) {
      const dx=Math.cos(ry)*width/2,dz=-Math.sin(ry)*width/2;
      panes.push({x,y,z,w:width,h,d:.088,ry});
      for(const s of [-1,1])frames.push({x:x+s*dx,y,z:z+s*dz,w:.049,h:h+.02,d:.127,ry});
      for(const s of [-1,1])frames.push({x,y:y+s*h/2,z,w:width,h:.049,d:.127,ry});
    }
    for(const s of [-1,1]) {
      const low=.81, high=story-(i===floors.length-1?1.13:.09);
      for(let j=0;j<bays;j++) {
        const span=(bay-.285)/4, cx=side*(start+(j+.5)*bay);
        for(let k=0;k<4;k++)windowBay(cx+(k-1.5)*span,s*(outerZ+.077),span,high-low,(high+low)/2);
        part('side-sash',mat.steel,cx,high-.49,s*(outerZ+.143),bay-.28,.049,.044);
      }
      if(i) {
        windowBay(side*start/2,s*(outerZ+.088),start-.34,2.17,1.78);
        part('side-sash',mat.steel,side*start/2,1.78,s*(outerZ+.149),.06,2.17,.042);
      }
      for(let j=0;j<9;j++)windowBay(side*(start+(j+.5)*(innerX-start)/9),s*(innerZ-.07),2.17,2.01,1.81);
      const returnBay=(innerZ-halfDoor)/2;
      for(let j=0;j<2;j++)windowBay(side*(innerX-.067),s*(halfDoor+(j+.5)*returnBay),returnBay-.58,2.01,1.81,Math.PI/2);
    }
    instanced(floor,cube,mat.glass,panes,false).name=id+'-window-panes-'+i;
    instanced(floor,cube,mat.trim,frames,false).name=id+'-window-frames-'+i;
    flush(floor);
  });

  for(const h of [.32,.94])part('terrace-rail',mat.steel,0,h,-.26,HALL*2,.038,.043);
  for(let k=-36;k<=36;k++)part('rail-post',mat.steel,k*HALL/36,.59,-.26,.023,.70,.025);
  flush(crown);
  portal.userData.viewBounds=[[-outerZ-.36,.02,-outerX],[outerZ+.36,height+.81,1.68]];
  // The photograph identifies one roof sign. Put it only over the main west
  // portico so the opposite roof does not repeat the inscription in reverse.
  if(side>0)return {portal,sides,returnFacades};
  for(let k=0;k<6;k++) {
    const x=(k-2.5)*1.92;
    for(const s of [-1,1]) {
      part('letter-support',mat.steel,x+s*.762,1.45,-.49,.035,2.38,.035);
      part('support-brace',mat.steel,x+s*.762,.85,-.95,.036,1.48,.038,0,.66);
    }
    for(const y of [1.03,2.64])part('letter-support',mat.steel,x,y,-.49,1.55,.034,.035);
  }
  flush(crown);
  const canvas=document.createElement('canvas');canvas.width=2304;canvas.height=384;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 326px KaiTi, STKaiti, "Kaiti SC", serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#29538b';
  [...'湘潭理工学院'].forEach((char,i)=>ctx.fillText(char,192+384*i,207));
  const ink=new THREE.CanvasTexture(canvas);ink.colorSpace=THREE.SRGBColorSpace;ink.anisotropy=4;
  const letters=new THREE.Mesh(new THREE.PlaneGeometry(11.52,1.92),new THREE.MeshBasicMaterial({map:ink,alphaTest:.38}));
  letters.name=id+'-roof-title';letters.position.set(0,1.85,-.424);crown.add(letters);
  portal.userData.viewBounds=[[-outerZ-.36,.02,-outerX],[outerZ+.36,height+2.56,1.68]];
  return {portal,sides,returnFacades};
}
