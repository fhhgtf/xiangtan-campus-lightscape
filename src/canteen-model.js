import * as THREE from 'three';

// The photo determines the order of the openings. The V33 plan supplies the
// depth and the stepped rear corner. Local +Z points out through the shops.
export function buildCanteen({group, spec, cube, instanced, sign}) {
  const {width:w, depth:d, height:h}=spec, X=w/2, Z=d/2;
  const at=t=>w*(t-.5), base=.16, cornice=h*.816, pitch=(cornice-base)/3;
  const stairEnd=at(.208), split=at(.086), windowStart=at(.326), windowEnd=X-.49;
  const recess=Math.min(d*.24,8.05), inner=Z-recess, frontLanding=Z-1.68, backLanding=inner+1.48;
  const entrance=at(.645), portalWidth=w*.228, portalTop=h*.694;
  const {stepX,stepZ,elbow,backX}=spec.rearStep ?? {stepX:at(.35),stepZ:-Z+d*.25,elbow:-Z+d*.11,backX:at(.45)};
  const rear=[[X,-Z],[backX,-Z],[stepX,elbow],[stepX,stepZ],[-X,stepZ]];
  const perimeter=[[-X,Z],[X,Z],...rear];
  const finish=(hex,role)=>{
    const material=new THREE.MeshLambertMaterial({color:hex});
    material.userData.surfaceRole=role;
    if(role!=='glass' && role!=='roof') material.userData.daylightBounce=.26;
    return material;
  };
  const stone=finish(0xb5b5bf,'wall'), seam=finish(0x9c9da7,'wall'), trim=finish(0xf7f3ed,'trim');
  const sill=finish(0xd3ced0,'trim'), metal=finish(0x706d6c,'trim'), floorMat=finish(0xcfc9c5,'base');
  const claret=finish(0x7e3e41,'accent'), brick=finish(0x91494c,'accent'), fin=finish(0x542a2f,'accent');
  const red=finish(0xc33739,'accent'), edge=finish(0x922b30,'accent');
  const pane=finish(0x37454f,'glass'), dark=finish(0x202632,'glass'), door=finish(0x455662,'glass');
  const roofMat=finish(0x858991,'roof'), rail=finish(0xb9b5ad,'trim');
  function part(parent,name,data={}) {
    const g=new THREE.Group(); g.name='canteen-'+name; Object.assign(g.userData,data);parent.add(g);return g;
  }
  const levels=Array.from({length:3},(_,i)=>part(group,'level-'+(i+1),{liftIndex:i}));
  const facades=levels.map((level,i)=>part(level,'front-'+(i+1),{sectionCover:true}));
  const roof=part(group,'roof',{liftIndex:3,sectionCover:true});
  const stairView=part(group,'recessed-stair-focus');
  stairView.userData.viewBounds=[[-X-.05,0,inner],[stairEnd+.22,base+2*pitch+1.12,Z+.12]];
  Object.assign(group.userData,{
    floors:3,sectionHeight:cornice,localEnvelope:{minX:-X,maxX:X,minZ:-Z,maxZ:Z+1.3},
    viewBounds:[[-X,0,-Z],[X,h+1.38,Z+1.22]],floorSeparation:pitch*.82,
    plan:perimeter,modelFamily:'photo-canteen',
  });

  // Keep each storey and its detachable front in separate instance batches.
  const batches=new Map();
  function block(parent,mat,x,y,z,width,height,depth,ry=0,rx=0) {
    if(!batches.has(parent)) batches.set(parent,new Map());
    const batch=batches.get(parent);
    if(!batch.has(mat)) batch.set(mat,[]);
    batch.get(mat).push({x,y,z,w:width,h:height,d:depth,ry,rx});
  }
  function plate(parent,name,ring,y,thickness,mat){
    const outline=new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const geometry=new THREE.ExtrudeGeometry(outline,{depth:thickness,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geometry,mat);mesh.position.y=y-thickness;
    mesh.name='canteen-'+name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  function lettering(parent,text,x,y,z,width,height,color){
    const mesh=sign(parent,text,x,y,z,width,height,color,'transparent');
    mesh.name='canteen-lettering-'+text;
    // Center the text on the sign canvas without stretching narrow lettering.
    const map=mesh.material.map;
    map.repeat.x=Math.min(1,width/height*map.image.height/map.image.width);
    map.offset.x=(1-map.repeat.x)/2;
    mesh.material.side=THREE.FrontSide;
    return mesh;
  }
  // Wall coordinates run along an edge, positive depth faces the exterior.
  function wall(parent,[x,z],[u,v]) {
    const length=Math.hypot(u-x,v-z), c=(u-x)/length, s=(v-z)/length, yaw=Math.atan2(-s,c);
    function put(mat,a,y,b,width,height,depth){
      block(parent,mat,x+c*a-s*b,y,z+s*a+c*b,width,height,depth,yaw);
    }
    function ashlar(start,end,low,high,thickness=.45,face=0) {
      const mid=(start+end)/2,cy=(low+high)/2,width=end-start,height=high-low;
      put(stone,mid,cy,face-thickness/2,width,height,thickness);
      const cols=Math.max(1,Math.round(width/.94)),rows=Math.max(1,Math.round(height/.91));
      for(let j=1;j<cols;j++)put(seam,start+width*j/cols,cy,face+.003,.014,height,.008);
      for(let j=1;j<rows;j++)put(seam,mid,low+height*j/rows,face+.003,width,.014,.008);
    }
    return {put,ashlar,length};
  }
  // Four individually seated lights per bay, with recessed glazing, separate
  // burgundy aprons, metal transoms and deep structural jambs.
  function windowRun(face,a,b,low,count,side=false) {
    const {put}=face, stride=(b-a)/count, light=(stride-.255)/4;
    const bottom=low+.61, top=low+pitch-.195, height=top-bottom;
    const recess=side ? .225 : .359;
    put(trim,(a+b)/2,low+.014,-.205,b-a,.31,.52);
    put(trim,(a+b)/2,top+.035,-.23,b-a,.085,.38);
    for(let i=0;i<=count;i++){
      const x=a+i*stride;
      put(trim,x,low+pitch/2,-.18,.19,pitch,side ? .50 : .62);
      if(i===count) break;
      for(const sign of [-1,1]) put(sill,x+stride/2+sign*(stride/2-.116),low+pitch/2,-.21,.055,pitch,.34);
      put(sill,x+stride/2,bottom,-.21,stride-.24,.06,.36);
      for(let j=0;j<4;j++){
        const u=x+.1275+(j+.5)*light;
        put(pane,u,(bottom+top)/2,-recess,light-.022,height,.082);
        put(claret,u,low+.38,-recess+.02,light-.033,.44,.08);
        put(metal,u,top-.39,-recess+.052,light,.032,.048);
      }
      for(let j=1;j<4;j++) put(sill,x+.1275+j*light,(low+.14+top)/2,-recess+.051,.042,top-low-.14,.051);
    }
  }
  // Rear step and chamfer follow the mapped outline on every floor. The
  // upper slabs stop at the edge of the stairwell. Only the landings span it.
  const sideStart=4.36;
  for(let i=0;i<3;i++) {
    const level=levels[i], front=facades[i], y=base+i*pitch, high=y+pitch;
    const outline=[[i?stairEnd:-X+.33,Z-.38],[X-.33,Z-.38],[X-.33,-Z+.33],
      [backX+.15,-Z+.33],[stepX+.33,elbow+.14],[stepX+.33,stepZ+.33],[-X+.33,stepZ+.33]];
    if(i) outline.push([-X+.33,inner],[stairEnd,inner]);
    plate(level,'structural-floor-plate-'+(i+1),outline,y,base,floorMat);
    const right=wall(level,[X,Z],[X,-Z]);
    right.ashlar(0,sideStart,y-base,high-base);
    right.ashlar(d-.74,d,y-base,high-base);
    windowRun(right,sideStart,d-.74,y,10,true);
    // The stone end wall picks up the campus model’s vertical strip and square screen.
    right.put(dark,3.11,y+pitch*.5,.007,.28,pitch-.5,.025);
    right.put(trim,3.11,y+.02,.034,.31,.54,.092);
    if(i===2){
      for(let row=0;row<6;row++)for(let col=0;col<6;col++){
        const u=1.02+col*.207,cy=high-.46-row*.204;
        right.put(seam,u,cy,.021,.162,.162,.032);
        right.put(trim,u,cy,.048,.118,.118,.066);
      }
    }
    for(let j=0;j<rear.length-1;j++){
      const face=wall(level,rear[j],rear[j+1]), L=face.length;
      if(j===1 || j===2) face.ashlar(0,L,y-base,high-base);
      else {
        face.ashlar(0,.61,y-base,high-base);face.ashlar(L-.61,L,y-base,high-base);
        windowRun(face,.61,L-.61,y,Math.round((L-1.22)/3.08));
      }
    }
    const left=wall(level,[-X,stepZ],[-X,Z]), L=left.length;
    left.ashlar(0,.7,y-base,high-base);
    windowRun(left,.7,L-recess-.48,y,5,true);
    left.ashlar(L-recess-.48,L-recess+.1,y-base,high-base);
    left.ashlar(L-.46,L,y-base,high-base);
    left.put(trim,L-recess/2,y-.027,-.17,recess-.6,.256,.43);
    for(let j=0;j<21;j++)left.put(j%3===0?brick:fin,L-recess+.22+(recess-.82)*j/20,y+pitch/2-.16,-.18,.101,pitch,.45);

    const main=wall(front,[-X,Z],[X,Z]);
    main.ashlar(w-.49,w,y-base,high-base);
    if(i>0){
      const slot=(windowStart-stairEnd)/3;
      for(let j=0;j<3;j++){
        const u=stairEnd+X+slot*j, width=slot*.57;
        main.ashlar(u,u+(slot-width)/2,y-base,high-base);
        main.ashlar(u+(slot+width)/2,u+slot,y-base,high-base);
        main.put(pane,u+slot/2,(y+high)/2,-.285,width,pitch,.095);
        main.put(trim,u+slot/2,y+.04,-.168,width,.4,.32);
        main.put(metal,u+slot/2,high-.74,-.204,width,.044,.09);
      }
      windowRun(main,X+windowStart,X+windowEnd,y,8);
    }
    // A light structural grid is visible only once the glass is taken away.
    for(const z of [Z-3.8,Z-10.7,0,-6.8,-Z+3.1]){
      const leftEdge=z>inner?stairEnd+.33:z<stepZ?stepX+1.6:-X+1.1;
      for(let k=0;k<=5;k++){
        const x=-X+1.12+k*(w-2.24)/5;
        if(x>leftEdge-.01)block(level,sill,x,y+(pitch-.16)/2,z,.33,pitch-.16,.33);
      }
      block(level,stone,(leftEdge+X-.4)/2,high-.285,z,X-.4-leftEdge,.25,.3);
    }
  }
  // The left opening is two bays wide. One flight climbs away from the
  // observer. Its return spans the covered passage, landing on the front gallery.
  const stairLeft=-X+.46, midX=(stairLeft+stairEnd)/2, stairW=stairEnd-stairLeft;
  for(let i=0;i<3;i++){
    const level=levels[i], y=base+i*pitch, center=y+pitch/2-.08;
    block(level,stone,-X+.218,center,Z-.21,.436,pitch,.48);
    block(level,trim,split,center,Z-.2,.178,pitch,.39);
    block(level,stone,stairEnd-.1,center,Z-.19,.34,pitch,.49);
    // Keep an opening at the bridge into level three.
    const end=i===2?frontLanding:Z;
    block(level,seam,stairEnd-.115,center,(inner+end)/2,.23,pitch,end-inner);
    block(level,seam,midX,center,inner-.12,stairW,pitch,.24);
    if(i===2) continue; // Third-floor access is beside the front gallery.
    const entry=i===1?(stairLeft+split)/2:(stairEnd+split)/2;
    block(level,dark,entry,y+1.07,inner+.02,1.98,2.14,.11);
    for(const s of [-1,0,1])block(level,rail,entry+.935*s,y+1.07,inner+.086,.052,2.14,.055);
    block(level,trim,entry,y+2.17,inner+.055,2.05,.11,.14);
  }
  // Tie the open side of the upper gallery into the slab.
  block(levels[2],floorMat,stairEnd-.08,base+2*pitch-.08,Z-.94,.23,.16,1.22);
  function flight(index,xa,xb,z0,z1) {
    const parent=part(levels[index],'recess-stair-flight-'+(index+1));
    const n=17, rise=pitch/n, y0=base+pitch*index, step=(z1-z0)/n;
    const x=(xa+xb)/2, width=xb-xa, slope=-Math.atan(pitch/(z1-z0));
    const cy=y0+pitch/2,cz=(z0+z1)/2, length=Math.hypot(pitch,z1-z0);
    block(parent,sill,x,cy-.106,cz,width,.184,length,0,slope);
    for(let i=0;i<n;i++){
      const y=y0+rise*(i+1),z=z0+step*(i+.5);
      block(parent,seam,x,y-rise/2-.023,z,width,rise+.039,Math.abs(step));
      block(parent,trim,x,y-.024,z-step*.055,width+.022,.048,Math.abs(step)*1.12);
      if(i%2===0)for(const edge of [xa+.065,xb-.065])block(parent,metal,edge,y+.362,z,.041,.76,.041);
    }
    for(const edge of [xa+.065,xb-.065])for(const dy of [.42,.814]){
      block(parent,dy>.5?trim:rail,edge,cy+dy,cz,.06,.053,length,0,slope);
    }
  }
  flight(0,stairLeft+.04,split-.07,frontLanding,backLanding);
  flight(1,split+.07,stairEnd-.26,backLanding,frontLanding);
  block(levels[1],sill,midX,base+pitch-.11,(inner+backLanding)/2,stairW,.22,backLanding-inner);
  block(levels[2],trim,midX,base+2*pitch-.12,(frontLanding+Z)/2,stairW,.24,Z-frontLanding);
  block(levels[2],stone,midX,base+2*pitch-.207,Z-.035,stairW,.25,.13);
  function guard(start,end,z){
    const y=base+2*pitch;
    for(const dy of [.15,.45,.82])block(levels[2],rail,(start+end)/2,y+dy,z,end-start,.048,.047);
    const count=Math.ceil((end-start)/.53);
    for(let j=0;j<=count;j++)block(levels[2],metal,start+(end-start)*j/count,y+.413,z,.039,.826,.04);
  }
  guard(stairLeft,stairEnd-.12,Z-.14);
  guard(stairLeft,split,frontLanding+.055);
  for(const x of [stairLeft+.105,split-.135,split+.135,stairEnd-.325]){
    const postY=base+pitch;
    block(levels[1],metal,x,postY+.41,backLanding,.04,.82,.04);
    for(const dy of [.42,.814])block(levels[1],rail,x,postY+dy,backLanding-.18,.057,.048,.36);
  }
  // Visible shopfront order only. The glazed entrance is set further back
  // than the storefronts and has its own side returns, soffit and threshold.
  const shops=facades[0], leftPost=entrance-portalWidth/2, rightPost=entrance+portalWidth/2;
  function shop(a,b,text,bg,ink,main=false){
    const width=b-a, x=(a+b)/2, z=Z-(main?1.06:.34), count=main?10:6;
    const head=base+pitch-.26, doorH=head-base-.63, span=(width-.18)/count;
    for(let i=0;i<count;i++){
      const u=a+.09+span*(i+.5),leaf=i===count/2||i===count/2-1;
      block(shops,leaf?door:pane,u,base+doorH/2,z,span-.038,doorH,.074);
      if(leaf) block(shops,rail,x+Math.sign(u-x)*.095,base+.85,z+.095,.034,.46,.057);
      else block(shops,stone,u,base+.10,z+.014,span-.02,.2,.11);
    }
    for(let i=0;i<=count;i++)block(shops,sill,a+.09+i*span,base+doorH/2,z+.02,.05,doorH,.126);
    block(shops,metal,x,base+doorH-.36,z+.05,width,.049,.11);
    for(const s of [-1,1])block(shops,stone,x+s*(width/2-.053),head/2,Z-(main ? .54 : .17),.106,head,main?1.14:.46);
    block(shops,trim,x,head+.05,Z-(main ? .18 : .015),width,.28,main?1.82:.86);
    const fasciaWidth=main?width*.77:width-.05, labelZ=Z+(main ? .85 : .41);
    if(main)block(shops,dark,x,head-.32,z,width,.68,.12);
    block(shops,bg,x,head-.317,labelZ-.16,fasciaWidth,.626,.32);
    if(text==='肯德基')for(const s of [-1,1])for(const offset of [.305,.436]){
      block(shops,red,x+s*offset*width,head-.317,labelZ+.008,.19,.624,.025);
    }
    const offset=b===leftPost ? -.2 : a===rightPost ? .2 : 0;
    lettering(shops,text,x+offset,head-.324,labelZ+.024,Math.min(fasciaWidth*.95,3.8),offset ? .467 : .54,ink);
  }
  shop(stairEnd,windowStart,'肯德基',trim,'#4c2b30');
  shop(windowStart,at(.426),'必胜客',sill,'#812f38');
  shop(at(.426),leftPost,'BUSY BAKING',brick,'#fff6e8');
  shop(leftPost,rightPost,'天猫校园  TMALL',red,'#fff8ef',true);
  shop(rightPost,at(.864),'0090 汉堡工厂',claret,'#fff8ef');
  shop(at(.864),X-.49,'兰州牛肉拉面',trim,'#81353b');
  block(shops,floorMat,entrance,.092,Z-.12,portalWidth,.145,2.1);
  const jamb=.79;
  for(let i=0;i<3;i++)for(const x of [leftPost,rightPost]){
    const low=i?base+pitch*i-.16:0,top=i===2?portalTop-.81:base+pitch*(i+1)-.16;
    block(facades[i],red,x,(low+top)/2,Z+.39,jamb,top-low,.86);
    block(facades[i],edge,x,(low+top)/2,Z-.15,jamb-.05,top-low,.22);
  }
  // A continuous extruded lintel with the two rounded ears of the red portal.
  const shape=new THREE.Shape(), r=(portalWidth+jamb)/2;
  shape.moveTo(-r,-.81);shape.lineTo(r,-.81);shape.lineTo(r,.36);
  shape.bezierCurveTo(r,.91,r-.58,.98,r-.81,.46);
  shape.bezierCurveTo(r-.97,.08,r-1.09,0,r-1.35,0);
  shape.lineTo(-r+1.35,0);shape.bezierCurveTo(-r+1.09,0,-r+.97,.08,-r+.81,.46);
  shape.bezierCurveTo(-r+.58,.98,-r,.91,-r,.36);shape.closePath();
  const portal=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.86,bevelEnabled:false,curveSegments:12}),red);
  portal.position.set(entrance,portalTop,Z-.04);portal.name='canteen-red-entry-portal-head';
  portal.castShadow=portal.receiveShadow=true;facades[2].add(portal);
  // Slot openings cut through the parapet. Coping and roof deck follow the
  // same outline as the storeys. No equipment layout is assumed.
  const slotLow=h-.97, slotHigh=h-.72;
  plate(roof,'roof-deck',perimeter,cornice+.21,.38,roofMat);
  for(let i=0;i<perimeter.length;i++){
    const face=wall(roof,perimeter[i],perimeter[(i+1)%perimeter.length]), L=face.length;
    if(i===0 || i===perimeter.length-1){
      face.ashlar(0,L,cornice-.16,slotLow,.49,.015);
      face.ashlar(0,L,slotHigh,h,.49,.015);
      const count=Math.round(L/4.15);
      for(let j=0;j<=count;j++){
        const u=THREE.MathUtils.clamp(L*j/count,.34,L-.34);
        face.put(stone,u,slotLow+.125,-.23,.68,.25,.49);
      }
    }else face.ashlar(0,L,cornice-.16,h,.42,.015);
    face.put(sill,L/2,h+.037,-.217,L+.036,.074,.509);
  }
  const signZ=Z-.21;
  function rooftop(text,x,width,height,ink){
    const y=h+.23+height/2;
    lettering(roof,text,x,y,signZ,width,height,ink);
    const span=width*(text==='GEELY' ? .48 : .58);
    for(const s of [-1,1])block(roof,metal,x+s*span/2,h+.345,signZ-.049,.031,.61,.038);
    block(roof,metal,x,h+.525,signZ-.046,span+.18,.027,.04);
  }
  rooftop('GEELY',at(.155),5.65,1.31,'#25466a');
  [...'湘潭理工学院'].forEach((letter,j)=>rooftop(letter,at(.352+.085*j),1.18,1.28,'#243b54'));
  block(roof,seam,entrance,cornice+.365,Z+.046,5.86,.64,.117);
  lettering(roof,'天猫校园 TMALL',entrance,cornice+.365,Z+.132,5.61,.71,'#fffdf5');
  for(let i=0;i<7;i++)block(roof,red,entrance-3.07-i*.115,cornice+.37,Z+.121,.082,i===0||i===6 ? .54 : .408,.144);
  for(const [parent,batch] of batches)for(const [mat,items] of batch){
    const mesh=instanced(parent,cube,mat,items,mat!==pane && mat!==dark && mat!==door && mat!==seam);
    mesh.name=parent.name+'-'+mat.userData.surfaceRole+'-'+mat.color.getHexString();
  }
  return group;
}
