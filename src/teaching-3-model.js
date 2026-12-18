import * as THREE from 'three';
import { fifthConcreteMap, fifthCourtRing, buildFifthAerialDetails } from './teaching-5-details.js';

// V39 supplies the geometry of both buildings. Its pin points along the
// window wall normal, while V44's pin already points out of the short end.
function axes(outer, normal) {
  const candidates = outer.map(([x,z],i) => {
    const [u,v] = outer[(i+1)%outer.length];
    return new THREE.Vector2(z-v,u-x).normalize();
  });
  const n = candidates.sort((a,b) => b.dot(normal)-a.dot(normal))[0];
  const project = ([x,z]) => new THREE.Vector2(x*n.y-z*n.x,x*n.x+z*n.y);
  const bounds = new THREE.Box2().setFromPoints(outer.map(project));
  return {n,project,center:bounds.getCenter(new THREE.Vector2()),size:bounds.getSize(new THREE.Vector2())};
}

export function teachingTemplate(outer, holes, [dx,dz], {outwardNormal=false}={}) {
  const basis=axes(outer,outwardNormal?new THREE.Vector2(dx,dz):new THREE.Vector2(dz,-dx));
  const courts=holes.map(ring=>ring.map(point=>basis.project(point).sub(basis.center).toArray()));
  return {basis,width:basis.size.x,depth:basis.size.y,courts};
}

export function createTeachingBuilding({group,spec,outer,template,cube,instanced,sign}) {
  const {width,depth}=template;
  const second=spec.id==='teaching';
  const fifth=spec.id==='teaching5';
  const {n,center:c}=second ? axes(outer,new THREE.Vector2(...spec.entrance[1])) : template.basis;
  const direction=n.toArray();
  const frame=part(group,'parcel');
  frame.rotation.y=Math.atan2(n.x,n.y);
  frame.position.set(c.x*n.y+c.y*n.x,0,c.y*n.y-c.x*n.x);
  const X=width/2, Z=depth/2;
  const courts=fifth ? [fifthCourtRing(X,Z)] : template.courts;
  // Ratios of the visible elevation, scaled to the map. The central bay is open
  // under the header for its full height. Only the roof bridges this void.
  const height=fifth ? width*.378 : depth*.36;
  const wing=width*.317, bay=width*(fifth ? .182 : .19);
  const landing=fifth ? .22 : .96, doorHead=height*.211, screenTop=height*.802, lintel=height*.864;
  const reveal=fifth ? width*.088 : 3.62, wallZ=Z-reveal, stairTop=Z-1.53;
  const storey=(height-.66-landing)/spec.floors;
  Object.assign(group.userData,{
    source:fifth?'V05 outer parcel; four elevations and open court reconstructed from DJI 001–045':'Fitted V39 footprint and entrance photograph',
    photoRefined:true,modelFamily:fifth?'photo-teaching-five':'photo-teaching-pair',
    entrance:{hallAnchor:spec.entrance[0],direction,recess:reveal},
  });
  function part(parent,name,y=0) {
    const node=new THREE.Group();node.name=spec.id+'-'+name;node.position.y=y;parent.add(node);return node;
  }
  function finish(color,surfaceRole) {
    const m=new THREE.MeshLambertMaterial({color});
    m.userData.surfaceRole=surfaceRole;
    // The main entrance faces away from the campus sun. Allow for skylight
    // reflected into the deep portico, fading with the campus day/night cycle.
    if(surfaceRole!=='glass' && surfaceRole!=='roof')m.userData.daylightBounce=.26;
    return m;
  }
  const stone=finish(fifth?0x7b8b95:0xb5b5bf,'wall'), joint=finish(fifth?0x777a7d:0x9c9da7,'wall'), sill=finish(fifth?0xd7d3cc:0xd3ced0,'trim');
  const ivory=finish(fifth?0xf0eee7:0xf7f3ed,'trim'), tile=finish(0xcfc5bf,'base'), riser=finish(0x968d8a,'base');
  const red=finish(fifth?0x994644:0x91494c,'accent'), clay=finish(fifth?0x622e3d:0x7e3e41,'accent'), oxblood=finish(fifth?0x35181b:0x50252a,'accent');
  const glass=finish(fifth?0x4b6476:0x37454f,'glass'), shade=finish(0x202632,'glass'), metal=finish(0x706d6c,'trim');
  const roofMat=finish(fifth?0x777879:0x858991,'roof'), rail=finish(0xb9b5a8,'trim');
  if(fifth){stone.map=fifthConcreteMap();roofMat.map=fifthConcreteMap(true);}
  const block=(x,y,z,w,h,d,ry=0)=>({x,y,z,w,h,d,ry});
  const batch=(parent,name,material,items,shadow=true)=>{
    const mesh=instanced(parent,cube,material,items,shadow);mesh.name=spec.id+'-'+name;return mesh;
  };
  const shell=part(frame,'envelope');
  const roof=part(frame,'roof');
  const floors=[];
  const courtEdges=courts.flatMap(ring=>ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length], length=Math.hypot(u-x,v-z);
    return {x:(x+u)/2,z:(z+v)/2,length,ry:Math.atan2(z-v,u-x)};
  }));
  function plate(parent,name,ring,base,thickness,material,holes=courts) {
    const path=points=>points.map(([x,z])=>new THREE.Vector2(x,-z));
    const shape=new THREE.Shape(path(ring));
    for(const court of holes)shape.holes.push(new THREE.Path(path(court)));
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=spec.id+'-'+name;
    mesh.position.y=base;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  const edge=X-.52, lip=Z-.78, setback=wallZ-.46;
  const notch=bay+.24;
  const frontEdge=[[-edge,lip],[-notch,lip],[-notch,setback],[notch,setback],[notch,lip],[edge,lip]];
  const plan=[...frontEdge,...(fifth ? [[edge,-lip],[-edge,-lip]] : frontEdge.map(([x,z])=>[-x,-z]))];
  if(!fifth)plate(shell,'foundation',plan,.025,landing-.165,riser);
  plate(roof,'courtyard-deck',[[-X+.14,Z-.14],[X-.14,Z-.14],[X-.14,-Z+.14],[-X+.14,-Z+.14]],height-.66,fifth?.14:.48,roofMat);
  const run=depth-2.6, bays=Math.round(run/3.7), module=run/bays;
  if(!fifth){
    const parapets=courtEdges.map(({x,z,length,ry})=>block(x,height-.1,z,length+.12,.4,.18,ry));
    for(const s of [-1,1]){
      parapets.push(block(0,height-.12,s*(Z-.1),width,.24,.2),block(s*(X-.1),height-.12,0,.2,.24,depth-.4));
    }
    batch(roof,'roof-coping',stone,parapets);

    // Long elevations: keep the classroom spacing along both window walls. Window
    // jambs project past the glass, and each sill sits on its own red apron.
    const piers=[], ledges=[], sidePanels=[], spandrels=[], dividers=[], apronJoints=[];
    for(const s of [-1,1]){
      for(const end of [-1,1])sidePanels.push(block(s*(X-.34),height/2,end*(Z-.99),.68,height,.74));
      sidePanels.push(block(s*(X-.34),height-.69,0,.68,1.38,run));
      sidePanels.push(block(s*(X-.34),landing/2,0,.68,landing,run));
      for(let i=0;i<=bays;i++){
        const z=module*(i-bays/2);
        piers.push(block(s*(X-.33),(height-1.36)/2,z,.72,height-1.36,.275));
        if(i===bays)continue;
        // The two outside edges of each group carry a double reveal.
        for(const d of [-1,1])dividers.push(block(s*(X-.30),(height-1.4)/2,z+module/2+d*(module/2-.19),.39,height-1.4,.07));
      }
      for(let i=0;i<spec.floors;i++)for(let j=0;j<bays;j++){
        const z=module*(j-bays/2+.5);
        for(const k of [-1,0,1])apronJoints.push(block(s*(X-.35),landing+storey*i+.38,z+k*(module-.31)/4,.125,.46,.068));
      }
      for(let i=0;i<=spec.floors;i++){
        const y=landing+storey*i;
        ledges.push(block(s*(X-.34),y-.06,0,.62,.43,run));
        if(i<spec.floors)spandrels.push(block(s*(X-.45),y+.379,0,.21,.46,run));
      }
    }
    batch(shell,'side-walls',stone,sidePanels);
    batch(shell,'side-piers',ivory,piers);
    batch(shell,'side-casings',sill,dividers);
    batch(shell,'side-beams',ivory,ledges);
    batch(shell,'side-spandrels',clay,spandrels);
    batch(shell,'apron-joints',sill,apronJoints,false);
  }
  for(let i=0;i<spec.floors;i++){
    const level=i+1, floor=part(frame,'floor-'+level,landing+i*storey);
    const facade=part(floor,'facade-'+level), interior=part(floor,'interior-'+level);
    Object.assign(floor.userData,{level,facade,interior});
    interior.visible=false;floors.push(floor);
    if(!fifth || i>0)plate(floor,'slab-'+level,plan,-.14,.14,tile);
    if(fifth)continue;
    const panes=[], frames=[], transoms=[], walls=[], partitions=[];
    function pane(x,y,z,w,h,ry) {
      const halfX=Math.cos(ry)*w/2, halfZ=-Math.sin(ry)*w/2;
      panes.push(block(x,y,z,w,h,.063,ry));
      for(const s of [-1,1])frames.push(block(x+s*halfX,y,z+s*halfZ,.056,h+.055,.13,ry));
      for(const s of [-1,1])frames.push(block(x,y+s*h/2,z,w,.055,.13,ry));
      transoms.push(block(x,y+h*.26,z,w,.04,.1,ry));
    }
    for(const s of [-1,1]){
      for(let j=0;j<bays;j++){
        const z=(j-bays/2+.5)*module, span=(module-.31)/4;
        const top=i===spec.floors-1?storey-.70:storey-.24;
        const bottom=.58;
        for(let k=0;k<4;k++)pane(s*(X-.438),(top+bottom)/2,z+(k-1.5)*span,span,top-bottom,Math.PI/2);
        if(j>0)partitions.push(block(s*(X-3.08),.53,z-module/2,5.06,1.06,.11));
      }
    }
    for(const {x,z,length,ry} of courtEdges){
      const n=Math.max(1,Math.round(length/1.48));
      walls.push(block(x,.375,z,length+.08,.75,.2,ry),block(x,storey-.23,z,length+.08,.46,.2,ry));
      for(let j=0;j<n;j++){
        const offset=((j+.5)/n-.5)*length;
        pane(x+Math.cos(ry)*offset,(storey+.29)/2,z-Math.sin(ry)*offset,length/n,storey-1.21,ry);
      }
    }
    batch(facade,'courtyard-walls-'+level,stone,walls);
    batch(facade,'window-panes-'+level,glass,panes,false);
    batch(facade,'window-frames-'+level,sill,frames,false);
    batch(facade,'transoms-'+level,metal,transoms,false);
    batch(interior,'cutaway-partitions-'+level,ivory,partitions);
    batch(interior,'cutaway-rail-'+level,rail,courtEdges.map(({x,z,length,ry})=>block(x,.34,z,length,.68,.145,ry)));
  }

  if(fifth){
    buildFifthAerialDetails({shell,roof,frame,floors,part,finish,block,batch,sign,instanced,
      X,Z,H:height,storey,landing,court:courts[0],stone,ivory,sill,clay,shade,glass,tile});
    buildFifthEntrance({shell,frame,part,finish,block,batch,sign,width,height,Z,bay,wallZ,storey,landing,
      stone,ivory,sill,red,clay,oxblood,shade,glass,metal,tile});
  }else buildPairPorticos();

  function buildPairPorticos(){
    // Build the portico once and turn it through 180 degrees for the rear.
    const entry=part(shell,'front-portico');
    const concrete=[], strips=[], slots=[], trim=[], joints=[], insets=[], lights=[];
    const blades=[], bands=[], backing=[], ends=[], columns=[], screen=[], hardware=[];
    const shoulder=height*.897, slit=wing+width*.036;
    const slabDepth=Z-setback;
    concrete.push(block(0,(height+lintel)/2,Z-slabDepth/2,bay*2,height-lintel,slabDepth));
    for(const s of [-1,1]){
      // Full-height corner masses. The narrow vertical stair window is cut out
      // between two masonry jambs and interrupted by five pale landings.
      const slitW=.50, inner=slit-slitW/2, outer=slit+slitW/2;
      for(const [a,b] of [[wing,inner],[outer,X]]){
        concrete.push(block(s*(a+b)/2,height/2,Z-.41,b-a,height,.82));
        const n=Math.max(1,Math.round((b-a)/1.24));
        for(let i=1;i<n;i++)joints.push(block(s*(a+(b-a)*i/n),height/2,Z+.004,.011,height,.009));
        for(let i=1;i<15;i++)joints.push(block(s*(a+b)/2,height*i/15,Z+.004,b-a,.013,.009));
      }
      concrete.push(block(s*slit,(height+shoulder)/2,Z-.41,slitW,height-shoulder,.82));
      slots.push(block(s*slit,shoulder/2,Z-.32,slitW,shoulder,.14));
      for(let i=0;i<5;i++){
        const y=shoulder-(i+.35)*shoulder/5;
        trim.push(block(s*slit,y,Z-.167,slitW,.88,.24));
        strips.push(block(s*slit,y-.71,Z-.24,slitW,.05,.08));
      }
      // Only the earlier teaching-building facade has the decorative square insets.
      for(let i=0;i<6;i++)for(let j=0;j<6;j++){
        const x=s*(X-width*(.0255+.00925*i)), y=height-1.52-width*.00925*j;
        insets.push(block(x,y,Z+.012,.235,.235,.028));
        lights.push(block(x,y,Z+.033,.162,.162,.035));
      }
      const panelW=wing-bay, panelCenter=(bay+wing)/2, mid=s*panelCenter, panelInner=panelCenter-panelW/2;
      concrete.push(block(mid,(height+shoulder)/2,Z-.63,panelW,height-shoulder,1.2));
      joints.push(block(s*wing,(height+shoulder)/2,Z+.005,.055,height-shoulder,.023));
      for(let j=1;j<5;j++)joints.push(block(s*(panelInner+panelW*j/5),(height+shoulder)/2,Z-.026,.012,height-shoulder,.012));
      backing.push(block(mid,shoulder/2,Z-.62,panelW,shoulder,.40));
      const pitch=(shoulder-.05)/5;
      for(let row=0;row<5;row++){
        const low=.05+pitch*row, bandH=.54, gap=pitch-bandH;
        bands.push(block(mid,low+pitch-bandH/2,Z-.32,panelW,bandH,.38));
        // Louvers continue around the inside corner to meet the recessed wall.
        ends.push(block(s*(panelInner+.117),low+pitch-bandH/2,(wallZ+Z-.55)/2,.23,bandH,reveal+.27));
        for(let j=0;j<13;j++){
          const y=low+(j+.5)*gap/13;
          blades.push({...block(mid,y,Z-.29,panelW,.091,.33),rx:.092});
          blades.push(block(s*(panelInner+.092),y,(wallZ+Z-.66)/2,.18,.091,reveal+.18));
        }
      }
      backing.push(block(s*(panelInner+.205),shoulder/2,(wallZ+Z-.83)/2,.19,shoulder,reveal+.07));
      for(const x of [width*.063,width*.106]){
        columns.push(block(s*x,(landing+lintel)/2,Z-2.14,.53,lintel-landing,.75));
      }
    }
    batch(entry,'end-walls-and-header',stone,concrete);
    batch(entry,'cladding-joints',joint,joints,false);
    batch(entry,'stairwell-glass',glass,slots,false);
    batch(entry,'stairwell-trim',ivory,trim);
    batch(entry,'stairwell-mullions',metal,strips,false);
    batch(entry,'square-reveals',joint,insets,false);
    batch(entry,'square-inlays',ivory,lights,false);
    batch(entry,'louver-cavities',oxblood,backing);
    batch(entry,'louver-bands',red,bands);
    batch(entry,'louver-returns',clay,ends);
    batch(entry,'louver-blades',clay,blades,false);
    batch(entry,'portico-columns',ivory,columns);
    for(const [i,glyph] of [...(second?'②教学楼':'③教学楼')].entries()){
      sign(entry,glyph,X-width*.111,height-1.65-.91*i,Z+.06,6.52,1.02,'#fffdf1','transparent').name=spec.id+'-lettering';
    }

    // Deep reveals between solid red ribs. The dark glazing is behind the ribs,
    // leaving the actual sides of each slot visible from an oblique view.
    const screenWidth=bay*2, spacing=screenWidth/33, slotWidth=spacing*.41, pitch=height*.167;
    for(let row=0;row<3;row++){
      const y=doorHead+pitch*row, sillH=.49;
      screen.push(block(0,y+sillH/2,wallZ-.18,screenWidth,sillH,.36));
      for(let i=0;i<=33;i++){
        const w=(spacing-slotWidth)*(i===0||i===33 ? .5 : 1);
        const x=-screenWidth/2+i*spacing+(i===0?w/2:i===33?-w/2:0);
        screen.push(block(x,y+(pitch+sillH)/2,wallZ-.065,w,pitch-sillH,.13));
      }
    }
    const capY=doorHead+pitch*3;
    screen.push(block(0,(capY+screenTop)/2,wallZ-.18,screenWidth,screenTop-capY,.36));
    batch(entry,'slotted-brick-screen',red,screen);
    batch(entry,'recess-glass',shade,[block(0,(landing+screenTop)/2,wallZ-.41,screenWidth,screenTop-landing,.08)]);
    const clerestory=[], doors=[], pulls=[];
    const highWindows=[];
    for(let i=0;i<8;i++) {
      const x=(i-3.5)*screenWidth/8, y=(screenTop+lintel)/2;
      highWindows.push(block(x,y,wallZ-.94,screenWidth*.1225,lintel-screenTop,.08));
      clerestory.push(block(x,y,wallZ-.87,.053,lintel-screenTop,.12));
    }
    batch(entry,'upper-glazing',finish(0xb2b8bc,'glass'),highWindows,false);
    for(let i=0;i<=16;i++){
      const x=screenWidth*(i/16-.5);
      hardware.push(block(x,(landing+doorHead)/2,wallZ-.153,.063,doorHead-landing,.11));
      if(i%2===0)clerestory.push(block(x,(screenTop+lintel)/2,wallZ-.18,.16,lintel-screenTop,.36));
      if(i===16)continue;
      const w=bay/8;
      doors.push(block(x+w/2,(landing+doorHead)/2,wallZ-.235,w-.045,doorHead-landing,.05));
      if([2,3,7,8,12,13].includes(i)){
        const hand=x+([2,7,12].includes(i)?w-.105:.105);
        pulls.push(block(hand,landing+1.02,wallZ-.085,.028,.58,.06));
      }
    }
    for(const y of [landing+.07,doorHead-.29,doorHead-.035])hardware.push(block(0,y,wallZ-.154,screenWidth,.065,.11));
    batch(entry,'clerestory-piers',ivory,clerestory);
    batch(entry,'entrance-glazing',glass,doors,false);
    batch(entry,'door-mullions',metal,hardware);
    batch(entry,'door-pulls',ivory,pulls,false);

    // The first tread starts outside the recess. The upper treads run between
    // the two returns. At the top, the same stone platform supports all columns.
    const stair=part(entry,'recessed-stair'), treads=[], risers=[], seams=[];
    const count=6, rise=landing/count, going=.39, nosing=.048;
    for(let i=0;i<count;i++){
      const y=landing-i*rise, z=stairTop+(i+.5)*going;
      risers.push(block(0,(y-nosing)/2,z,bay*2,y-nosing,going));
      treads.push(block(0,y-nosing/2,z+.013,bay*2,nosing,going+.026));
      for(let j=-5;j<=5;j++)seams.push(block(j*bay/6,y+.002,z,.01,.005,going));
    }
    batch(stair,'stair-risers',riser,risers);
    batch(stair,'stair-treads',tile,treads);
    batch(stair,'tread-joints',riser,seams,false);
    batch(stair,'entrance-landing',tile,[block(0,landing/2,(stairTop+setback)/2,2*bay,landing,stairTop-setback)]);
    const rear=entry.clone();rear.name=spec.id+'-rear-portico';rear.rotation.y=Math.PI;shell.add(rear);

    frame.userData.viewBounds=[[-X,0,-Z],[X,height,Z]];
    stair.userData.viewBounds=[[-bay-.42,0,wallZ-.15],[bay+.42,4.32,stairTop+count*going]];
  }
  const world=(x,y,z)=>frame.localToWorld(new THREE.Vector3(x,y,z)).toArray();
  return {group,frame,floors,roof,height,footprintWidth:width,currentFloor:0,
    focus:{position:fifth ? world(width*.59,height*.84,Z+width*1.12) : world(-30,22,Z+41),target:world(0,height*.46,0)},
    setFloor(level){
      this.currentFloor=level;
      roof.visible=shell.visible=level===0;
      floors.forEach((floor,i)=>{
        floor.visible=level===0||level===i+1;
        floor.userData.facade.visible=level===0;
        floor.userData.interior.visible=level!==0;
      });
    }
  };
}

// The frontal photograph is cropped at the two louvre banks. Keep the
// unbroken grey end walls visible in the full elevation and corner views.
function buildFifthEntrance({shell,frame,part,finish,block,batch,sign,width,height:H,Z,bay:B,wallZ,storey,landing,
  stone,ivory,sill,red,clay,oxblood,shade,glass,metal,tile}){
  const X=width/2, wing=width*.328, deck=landing+storey, head=deck+storey*.82;
  const beam=H*.915, crown=beam-H*.044, inset=Z-wallZ;
  const entry=part(shell,'front-portico'), stair=part(entry,'recessed-stair');
  const stonework=[], seams=[], ribs=[], fins=[], dark=[], blades=[], rails=[], supports=[];
  const lobby=[], inner=[], warm=[], lamps=[], frames=[], glazing=[], platformWalls=[];
  const granite=finish(0x70747a,'base'), graphite=finish(0x424750,'base');
  const detail=finish(0x444e59,'wall'), silver=finish(0xa8afb4,'trim');
  const cream=finish(0xc8c6bc,'trim'), bulb=finish(0xf3ead6,'trim'), honey=finish(0x8b7a63,'glass');
  bulb.emissive.setHex(0xffda86);bulb.emissiveIntensity=.24;
  honey.emissive.setHex(0x654021);honey.emissiveIntensity=.30;
  const put=(name,mat,items,shadow=true)=>batch(entry,name,mat,items,shadow);
  stonework.push(block(0,(beam+H)/2,Z-.196,2*wing,H-beam,.392));
  for(let j=-9;j<=9;j++)seams.push(block(j*wing/10,(H+beam)/2,Z+.004,.012,H-beam,.01));
  const panel=wing-B;
  for(const s of [-1,1]){
    const cx=s*(wing+X)/2, mid=s*(B+wing)/2;
    stonework.push(block(cx,H/2,Z-.196,X-wing,H,.392));
    for(let j=1;j<5;j++)seams.push(block(s*(wing+j*(X-wing)/5),H/2,Z+.004,.011,H,.01));
    for(let j=1;j<10;j++)seams.push(block(cx,j*H/10,Z+.004,X-wing,.012,.01));
    dark.push(block(mid,beam/2,Z-.69,panel,beam,.15),block(s*(B+.22),beam/2,Z-inset/2-.25,.18,beam,inset));
    for(let row=0;row<5;row++){
      const pitch=beam/5,y=row*pitch,cy=y+pitch*.50,wx=s*(B+panel*.25);
      const ww=panel*.19,wh=pitch*.53;
      (row===2?glazing:warm).push(block(wx,cy,Z-.57,ww,wh,.06));
      frames.push(block(wx,cy,Z-.513,.042,wh,.05),block(wx,cy+.18*wh,Z-.513,ww,.045,.05));
      fins.push(block(mid,y+pitch*.954,Z-.225,panel,pitch*.092,.25),block(s*(B+.08),y+pitch*.954,Z-inset/2-.1,.16,pitch*.092,inset));
      for(let j=0;j<17;j++){
        const yy=y+pitch*.908*(j+.5)/17,th=pitch*.029;
        blades.push({...block(mid,yy,Z-.225,panel,th,.265),rx:.115},block(s*(B+.077),yy,Z-inset/2-.11,.154,th,inset));
      }
    }
    for(const x of [.34,.565])supports.push(block(s*B*x,(deck+crown)/2,Z-.76,B*.079,crown-deck,B*.091));
    for(const x of [.34,.565,1,wing/B])ribs.push(block(s*B*x,(beam+crown)/2,Z-.37,.24,beam-crown,.96));
    for(const x of [.64,.94])inner.push(block(s*B*x,head/2,wallZ+.49,.32,head,.39));
  }
  ribs.push(block(0,(beam+crown)/2,Z-.87,2*wing,beam-crown,.72));
  for(const [i,glyph] of [...'⑤教学楼'].entries()){
    sign(entry,glyph,-(wing+X)/2,H*(.858-i*.061),Z+.035,H*.455,H*.071,'#fff7de','transparent').name='teaching5-lettering';
  }
  // Three tiers of masonry, each with deep vertical slots and recessed panes.
  const n=29, dx=2*B/n, pitch=(crown-head)/3, gap=dx*.455;
  for(let row=0;row<3;row++){
    const y=head+row*pitch,cy=y+pitch*.51;
    ribs.push(block(0,y+.118*pitch,wallZ-.15,B*2,.236*pitch,.30));
    for(let i=0;i<=n;i++){
      const w=(dx-gap)*(i===0||i===n?.5:1),x=-B+i*dx+(i===0?w/2:i===n?-w/2:0);
      ribs.push(block(x,y+pitch*.618,wallZ-.15,w,pitch*.764,.30));
      if(i===n)continue;
      const px=-B+(i+.5)*dx;
      (row===0?warm:glazing).push(block(px,cy,wallZ-.453,dx,pitch,.065));
      frames.push(block(px,y+pitch*.69,wallZ-.39,dx,.048,.07));
      if(!row && i%4===1)lamps.push(block(px,y+.75*pitch,wallZ-.36,.046,.44,.038));
    }
  }
  ribs.push(block(0,crown-.13,wallZ-.15,2*B,.26,.3));
  dark.push(block(0,(crown+beam)/2,wallZ-.18,2*B,beam-crown,.42));
  // Open lower passage and upper lobby behind the stair. No glazed wall at the stair head.
  const top=Z-.12, back=wallZ-.46;
  // The outer half of the landing is a projecting concrete gallery. The
  // pillars under it are visible before the two open ground-floor passages.
  for(const s of [-1,1]){
    platformWalls.push(block(s*B*.85,deck-.24,top,B*.30,.48,.15));
    inner.push(block(s*B*.87,(deck-.30)/2,top-.245,.40,deck-.30,.44));
  }
  put('landing-concrete-edges',sill,platformWalls);
  const slabs=[block(0,deck-.15,(top+back)/2,2*B,.30,top-back),block(0,.055,(top+back)/2,2*B,.11,top-back)];
  for(const hi of [deck-.30,head]){
    // Both levels open into the building. Only the overhead soffit spans the bay.
    lobby.push(block(0,hi-.059,(back+wallZ+1.065)/2,2*B,.118,wallZ+1.065-back));
    lamps.push(block(0,hi-.104,wallZ+1.06,2*B-.13,.06,.07));
    for(let i=-2;i<=2;i++)lamps.push(block(i*B*.393,hi-.14,wallZ+.75,.30,.047,.30));
  }
  put('end-walls-and-header',stone,stonework);put('cladding-joints',detail,seams,false);
  put('louver-cavities',oxblood,dark);put('louver-bands',clay,fins);put('louver-blades',clay,blades,false);
  put('portico-columns',ivory,supports);
  put('inner-piers',sill,inner);
  put('slotted-brick-screen',red,ribs);put('recess-glass',glass,glazing,false);
  put('corridor-windows',honey,warm,false);
  put('lit-soffits',cream,lobby,false);
  put('lobby-lights',bulb,lamps,false);
  put('screen-mullions',metal,frames,false);put('entrance-landing',tile,slabs);
  // The two cheeks carry inclined handrails. Leave space either side at street level.
  const count=17, run=deck*1.76, rise=deck/count, going=run/count, half=B*.728;
  const steps=[],treads=[],joints=[],cheeks=[],slope=Math.atan2(deck,run),len=Math.hypot(deck,run);
  for(let i=0;i<count;i++){
    const y=deck-i*rise,z=top+going*(i+.5);
    const stepBody=Math.min(y-.038,rise+.095);
    steps.push(block(0,y-.038-stepBody/2,z,2*half,stepBody,going));
    treads.push(block(0,y-.019,z+.012,2*half,.038,going+.024));
    for(let j=-5;j<=5;j++)joints.push(block((j+(i%2)*.5)*half/6,y+.002,z,.012,.004,going));
  }
  for(const s of [-1,1]){
    const x=s*(half+.109), railH=H*.061;
    cheeks.push({...block(x,deck/2+.04,top+run/2,.218,.45,len),rx:slope});
    for(const y of [.24,railH])rails.push({...block(x,deck/2+y,top+run/2,.052,.055,len),rx:slope});
    for(let i=0;i<=count*2;i++){
      const t=i/(count*2);
      rails.push(block(x,deck*(1-t)+railH/2+.075,top+run*t,.024,railH-.15,.024));
    }
    const span=B-Math.abs(x);
    for(const y of [.18,railH])rails.push(block(x+s*span/2,deck+y,top,.044+span,.052,.052));
    for(let i=0;i<=12;i++)rails.push(block(x+s*span*i/12,deck+railH/2,top,.023,railH,.023));
  }
  batch(stair,'stair-risers',graphite,steps);batch(stair,'stair-treads',granite,treads);
  batch(stair,'sloped-stair-slab',sill,[{...block(0,deck/2-.10,top+run/2,2*half,.18,len-.15),rx:slope}]);
  batch(stair,'tread-joints',graphite,joints,false);batch(stair,'stair-cheeks',sill,cheeks);
  batch(stair,'handrails',silver,rails,false);
  frame.userData.viewBounds=[[-X-.52,0,-Z-2.6],[X+.52,H+1.05,Z]];
  stair.userData.viewBounds=[[-wing,0,wallZ],[wing,H,top+run]];
}
