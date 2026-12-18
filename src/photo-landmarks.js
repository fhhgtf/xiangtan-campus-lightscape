import { elevation as profile } from './jishiyu-proportions.js';
import * as THREE from 'three';

export const PHOTO_REFINEMENT={source:'user facade photograph, 2026-12-14',trainingFloors:4,trainingUpperRows:2,pilotisStoreys:2,floorCountBasis:'four storeys with a double-height colonnade and two upper window bands',estimatedDimensions:true};
function toolsFor(group,mats,box,instanced){const cube=new THREE.BoxGeometry(1,1,1),white=new THREE.MeshLambertMaterial({color:0xe1e3df,flatShading:true}),silver=new THREE.MeshLambertMaterial({color:0xaab6be,flatShading:true}),glass=new THREE.MeshLambertMaterial({color:0x6f94a4,flatShading:true,transparent:true,opacity:.62,side:THREE.DoubleSide}),dark=new THREE.MeshLambertMaterial({color:0x3e4c54,flatShading:true});
 const part=(p,name,x,y,z,w,h,d,m=white,shadow=true)=>{const o=box(p,x,y,z,w,h,d,m,shadow);o.name=name;return o;};
 const batch=(p,name,m,items)=>{const o=instanced(p,cube,m,items,false);o.name=name;return o;};
 function beam(p,name,a,b,width,material=silver){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),o=new THREE.Mesh(cube,material);o.name=name;o.position.copy(start).add(end).multiplyScalar(.5);o.scale.set(width,start.distanceTo(end),width);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());p.add(o);return o;}
 return {part,batch,beam,white,silver,glass,dark};}
function frameFromOutline(group,spec,vectorToWorld,scale,angle){const c=Math.cos(angle),s=Math.sin(angle),p=spec.points.map(([x,z])=>[c*x+s*z,-s*x+c*z]),ranges=[0,1].map(k=>[Math.min(...p.map(q=>q[k])),Math.max(...p.map(q=>q[k]))]),u=(ranges[0][0]+ranges[0][1])/2,v=(ranges[1][0]+ranges[1][1])/2,[x,z]=vectorToWorld([c*u-s*v,s*u+c*v]),frame=new THREE.Group();frame.name=spec.id+'-photo-frame';frame.position.set(x-spec.x,0,z-spec.z);frame.rotation.y=-angle;group.add(frame);return {frame,w:(ranges[0][1]-ranges[0][0])*scale,d:(ranges[1][1]-ranges[1][0])*scale};}
// Local +Z faces the plaza. Keep the existing parcel transform and the existing
// approach, so the campus and the single-building studio use the same entrance.
export function createJishiyuPhotoModel({group,spec,vectorToWorld,scale,mats,box,instanced,sign}) {
 const {frame,w,d}=frameFromOutline(group,spec,vectorToWorld,scale,Math.atan2(-58,-13));
 frame.rotation.y+=Math.PI;
 const {part,batch,white,silver,dark}=toolsFor(group,mats,box,instanced);
 const stone=color=>new THREE.MeshLambertMaterial({color,flatShading:true});
 const porcelain=stone(0xf9f6ee), ivory=stone(0xeee7db), reveal=stone(0x938c81);
 const glazing=stone(0x31414a), graphite=stone(0x5e5961), steel=stone(0x657784);
 const floors=PHOTO_REFINEMENT.trainingFloors, upperRows=PHOTO_REFINEMENT.trainingUpperRows;
 // The fitted origin is the lower left of the outer screen. All dimensions
 // share a single scale. Recess the wall behind that screen by 0.006 widths.
 const base=1.12,left=-w/2,right=w/2,back=-d/2,mainW=w/profile.outer;
 const X=u=>left+u*mainW,Y=v=>base+v*mainW;
 const screen=d/2-11.5+.5,front=screen-.006*mainW,end=X(1),mid=X(.5);
 const core=mainW*profile.core,leftInside=left+core,span=end-leftInside,wing=5.3,bridge=mainW*.253;
 const underside=Y(profile.clear),top=Y(profile.height),split=Y(profile.split);
 const levels=[base,Y(profile.clear/2),underside,split,top-.27];
 const courtyard={minX:leftInside,maxX:end-4.3,minZ:back+wing,maxZ:front-bridge};
 const {minZ:rearFace,maxZ:soffitBack,maxX:inner}=courtyard;
 const floorGroups=[],panes=[],frames=[],fins=[],bands=[],columns=[],returns=[],courtyardPanes=[];
 part(frame,'jishiyu-raised-platform',0,.57,(back+front)/2,w,1.1,front-back,mats.concrete,false);
 part(frame,'jishiyu-open-courtyard-paving',(leftInside+inner)/2,base+.022,(rearFace+soffitBack)/2,inner-leftInside,.04,soffitBack-rearFace,mats.concrete,false);
 // All four wings share one roofline. Only the top two storeys span the entrance.
 for(let level=0;level<floors;level++) {
  const floor=new THREE.Group();floor.name='training-floor-'+(level+1);floor.position.y=levels[level];
  floor.userData.level=level+1;frame.add(floor);floorGroups.push(floor);
  const story=levels[level+1]-levels[level],y=floor.position.y+story/2;
  part(floor,'jishiyu-rear-wing-'+level,mid,story/2,back+wing/2,mainW,story,wing,ivory);
  for(const z of [back-.045,rearFace+.045])for(let i=0;i<9;i++){
   const pitch=mainW/9;
   const x=left+pitch*(i+.5);
   courtyardPanes.push({x,y,z,w:pitch*.63,h:story*.66,d:.075});
   frames.push({x,y,z:z+(z<back?-.045:.045),w:.052,h:story*.66,d:.055});
  }
  part(floor,'jishiyu-left-core-wall-'+level,left+core/2,story/2,(rearFace+front)/2,core,story,front-rearFace,ivory);
  part(floor,'jishiyu-right-rear-wing-'+level,(end+inner)/2,story/2,(rearFace+soffitBack)/2,end-inner,story,soffitBack-rearFace,ivory);
  for(let i=0;i<7;i++){
   const z=back+(i+.5)*(front-back)/7;
   courtyardPanes.push({x:left-.04,y,z,w:.07,h:1.74,d:1.84});
   if(i<5 && level<2) courtyardPanes.push({x:end+.04,y,z,w:.07,h:1.74,d:1.84});
  }
  for(let i=0;i<4;i++)for(const x of [leftInside+.04,inner-.04]){
   const z=rearFace+(i+.5)*(soffitBack-rearFace)/4;
   courtyardPanes.push({x,y,z,w:.075,h:1.8,d:1.84});
  }
  if(level<2)continue;
  part(floor,'jishiyu-upper-bridge-wall-'+level,(leftInside+end)/2,story/2,front-bridge/2,span,story,bridge,ivory);
  part(floor,'jishiyu-upper-bridge-floor-slab-'+level,(leftInside+end)/2,.045,front-bridge/2,span,.15,bridge+.1,porcelain,false);
  // Both rows share the same jambs. Slim openings alternate with wider groups.
  const [sill,head]=level===2?[.164,.204]:[.226,.267];
  const wy=Y((sill+head)/2),wh=(head-sill)*mainW;
  for(const [a,b] of profile.windows){
   const x=X((a+b)/2),ww=(b-a)*mainW,z=front+.018;
   panes.push({x,y:wy,z,w:ww,h:wh,d:.034});
   const cells=Math.max(1,Math.round((b-a)/.015));
   for(let j=0;j<=cells;j++)frames.push({x:X(a)+ww*j/cells,y:wy,z:z+.035,w:.032,h:wh+.04,d:.032});
   for(const offset of [-.5,.29,.5])frames.push({x,y:wy+wh*offset,z:z+.035,w:ww+.03,h:.031,d:.035});
   courtyardPanes.push({x,y:wy,z:soffitBack-.045,w:ww,h:wh,d:.08});
  }
 }
 batch(frame,'jishiyu-photo-window-panes',glazing,panes);
 batch(frame,'jishiyu-aluminium-window-mullions',silver,frames);
 batch(frame,'jishiyu-courtyard-window-panes',stone(0x526b74),courtyardPanes);
 // The screen turns the corner. Horizontal shadow reveals separate the two
 // storeys, while the narrow stair tower carries the screen down to the ground.
 const finPitch=mainW*.988/66,trimDepth=screen-front;
 for(let i=0;i<=66;i++){
  const x=X(.004)+i*finPitch;
  fins.push({x,y:(underside+top-.27)/2,z:screen-trimDepth/2,w:.096,h:top-.27-underside,d:trimDepth});
  if(x<leftInside)returns.push({x,y:(base+underside)/2,z:screen-trimDepth/2,w:.096,h:underside-base,d:trimDepth});
 }
 const count=Math.round((screen-back)/finPitch);
 for(let i=0;i<count;i++)returns.push({x:end+.045,y:(underside+top-.27)/2,z:screen-(i+.5)*(screen-back)/count,w:.09,h:top-.27-underside,d:.085});
 for(let i=0;i<4;i++){
  const narrow=i<2,y=levels[i]+(i===2?.08:0);
  bands.push({x:narrow?left+core/2:mid,y,z:screen-.093,w:narrow?core:mainW,h:.158,d:.19});
  if(!narrow)bands.push({x:end+.035,y,z:(screen+back)/2,w:.14,h:.158,d:screen-back});
 }
 batch(frame,'jishiyu-silver-white-vertical-fins',porcelain,fins);
 batch(frame,'jishiyu-left-core-continuous-fins',porcelain,returns);
 batch(frame,'jishiyu-porcelain-trim',porcelain,bands);
 part(frame,'jishiyu-recessed-soffit',(end+leftInside)/2,underside+.043,front-bridge/2,span,.086,bridge,reveal);
 for(const u of profile.columns)for(const depth of profile.rows){
  columns.push({x:X(u),y:(base+underside)/2,z:screen-depth*mainW,w:.0124*mainW,h:underside-base,d:.0124*mainW});
 }
 const supports=batch(frame,'jishiyu-two-storey-open-pilotis-columns',porcelain,columns);supports.castShadow=true;
 // Keep the through route beneath the bridge open, with the lobby to one side.
 const lobbyZ=soffitBack+.12,clear=underside-base;
 part(frame,'jishiyu-lobby-glass',end-3.4,base+clear/2,lobbyZ,6.8,clear,.12,glazing);
 const slats=[];
 for(let i=0;i<19;i++)slats.push({x:end-6.7+i*.14,y:base+clear/2,z:lobbyZ+.14,w:.071,h:clear,d:.15});
 batch(frame,'jishiyu-entrance-slats',stone(0x87503c),slats);
 for(let i=0;i<=4;i++)part(frame,'jishiyu-lobby-mullion',end-4+i,base+clear/2,lobbyZ+.09,.055,clear,.07,steel,false);
 part(frame,'jishiyu-lobby-transom',end-2,base+2.1,lobbyZ+.09,4,.075,.07,steel,false);
 const roof=new THREE.Group();roof.name='training-photo-roof';roof.position.y=levels[4];frame.add(roof);
 for(const [name,x,z,rw,rd] of [
  ['left',left+core/2,(rearFace+front)/2,core,front-rearFace],
  ['back',mid,back+wing/2,mainW,wing],
  ['right',(inner+end)/2,(rearFace+soffitBack)/2,end-inner,soffitBack-rearFace],
  ['bridge',(leftInside+end)/2,front-bridge/2,span,bridge]
 ])part(roof,'jishiyu-flat-roof-'+name,x,.08,z,rw,.16,rd,mats.roof,false);
 const capH=.014*mainW;
 part(frame,'jishiyu-front-parapet',mid,top-capH/2,screen-.16,mainW,capH,.32,porcelain);
 part(frame,'jishiyu-return-parapet',end-.04,top-capH/2,(screen+back)/2,.16,capH,screen-back,porcelain);
 part(frame,'jishiyu-coping-trim',mid,top-.016,screen-.15,mainW,.032,.34,steel,false);
 const hallZ=screen-profile.glassDepth*mainW,hallBack=back+1.5,hallRight=X(profile.glassRight),hallLeft=end;
 const hallW=hallRight-hallLeft,hallD=hallZ-hallBack,hallX=(hallRight+hallLeft)/2;
 const crown=Y(.177);
 const glassTiles=[],grid=[],sideGrid=[],steelwork=[],handles=[];
 const tileH=(crown-base-.36)/6,pitch=hallW/17;
 const tint=[0x627883,0x637887,0x465d69,0x293f4c,0x20343f,0x324750];
 const curtain=stone(0xffffff);
 function tintedBatch(name,tiles){
  const mesh=batch(frame,name,curtain,tiles);
  tiles.forEach((t,i)=>mesh.setColorAt(i,new THREE.Color(t.tint).multiplyScalar(.92+.055*(i*7%4))));
 }
 for(let i=0;i<17;i++){
  const x=hallLeft+(i+.5)*pitch;
  for(let j=0;j<6;j++)glassTiles.push({x,y:base+(j+.5)*tileH,z:hallZ,w:pitch,h:tileH,d:.062,tint:tint[j]});
  grid.push({x:x-pitch/2,y:(base+crown)/2,z:hallZ+.062,w:.04,h:crown-base,d:.10});
 }
 for(let j=0;j<=6;j++)grid.push({x:hallX,y:base+j*tileH,z:hallZ+.06,w:hallW,h:.048,d:.09});
 tintedBatch('jishiyu-glass-atrium-front',glassTiles);
 batch(frame,'jishiyu-atrium-aluminium-mullions',steel,grid);
 const sideTiles=[];
 for(let i=0;i<21;i++){
  const z=hallZ-(i+.5)*hallD/21;
  for(let j=0;j<6;j++)sideTiles.push({x:hallRight,y:base+(j+.5)*tileH,z,w:.062,h:tileH,d:hallD/21,tint:tint[j]});
  sideGrid.push({x:hallRight+.06,y:(base+crown)/2,z:z+hallD/42,w:.1,h:crown-base,d:.05});
 }
 for(let j=0;j<=6;j++)sideGrid.push({x:hallRight+.06,y:base+j*tileH,z:hallZ-hallD/2,w:.1,h:.05,d:hallD});
 tintedBatch('jishiyu-glass-atrium-side',sideTiles);
 batch(frame,'jishiyu-side-mullions',steel,sideGrid);
 part(frame,'jishiyu-atrium-rear-wall',hallX,(base+crown)/2,hallBack,hallW,crown-base,.18,mats.wall);
 part(frame,'jishiyu-atrium-flat-roof',hallX,crown-.21,hallZ-hallD/2,hallW,.35,hallD,mats.roof);
 part(frame,'jishiyu-atrium-shadow-line',hallX,crown-.47,hallZ+.07,hallW,.26,.18,graphite);
 for(const i of [6,7,10,11]){
  const x=hallLeft+pitch*(i+.5);
  steelwork.push({x,y:base+tileH,z:hallZ+.13,w:pitch-.045,h:2*tileH-.06,d:.07});
  handles.push({x,y:base+1,z:hallZ+.25,w:.035,h:.44,d:.06});
 }
 batch(frame,'jishiyu-atrium-door-glass',stone(0x243945),steelwork);
 batch(frame,'jishiyu-atrium-door-handles',silver,handles);
 const fasciaZ=hallZ+.016*mainW;
 function foldedPanel(name,outline,depth){
  const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
  const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  const mesh=new THREE.Mesh(geo,graphite);mesh.name=name;mesh.position.z=fasciaZ-depth;
  mesh.castShadow=mesh.receiveShadow=true;frame.add(mesh);
 }
 // Front contour of the folded canopy, including its short horizontal lip.
 const [lip,toe,knee,corner,tip,peak,heel,outerFoot,innerFoot]=profile.fascia.map(([u,v])=>[X(u),Y(Math.max(0,v))]);
 foldedPanel('jishiyu-folded-canopy',[[end-.1,lip[1]],lip,toe,knee,corner,tip,peak,heel,[end-.1,heel[1]]],.65);
 foldedPanel('jishiyu-inclined-dark-atrium-end',[corner,tip,outerFoot,innerFoot],.65);
 part(frame,'jishiyu-atrium-edge',hallRight+.09,crown-.14,hallZ-hallD/2,.31,.3,hallD,graphite);
 part(frame,'jishiyu-atrium-rear-pier',hallRight+.09,base+(crown-base)/2,hallBack,.54,crown-base,.55,graphite);
 // A narrow border and panel seams make the roofs legible from the aerial view.
 const roofTrim=[];
 for(const x of [left+.09,leftInside-.08,inner+.08])roofTrim.push({x,y:top-.095,z:(rearFace+soffitBack)/2,w:.14,h:.19,d:soffitBack-rearFace});
 roofTrim.push({x:mid,y:top-.095,z:soffitBack+.06,w:mainW,h:.19,d:.13});
 for(let i=1;i<15;i++)roofTrim.push({x:left+i*mainW/15,y:top-.106,z:front-bridge/2,w:.021,h:.012,d:bridge});
 batch(frame,'jishiyu-roof-trim',silver,roofTrim);
 // The entrance plaque belongs by the left pier, below the screen.
 const plaque=new THREE.Group();plaque.position.set(X(.257),base,screen-.54);plaque.rotation.y=.36;frame.add(plaque);
 part(plaque,'jishiyu-entry-plaque',0,.78,0,2.16,1.46,.22,stone(0x172b6a));
 sign(plaque,'吉时雨培训中心',0,.89,.114,2.1,.48,'#ffffff','#172b6a');
 // Photo 3: paired lawns, axial walk, cross walk and a wide eight-tread descent to the roadside.
 const stairStart=d/2-.5,stairEnd=d/2+2.5,plazaDepth=stairStart-front,plazaW=w*.92;part(frame,'jishiyu-front-terrace',0,.57,(front+stairStart)/2,plazaW,1.1,plazaDepth,mats.concrete,false);
 const pathW=mainW*.087,pathX=X(.55),lawnStart=screen+mainW*.132,lawnDepth=stairStart-1.65-lawnStart,lawnZ=lawnStart+lawnDepth/2;for(const side of [-1,1]){const lo=side<0?-plazaW/2+.5:pathX+pathW/2+.5,hi=side<0?pathX-pathW/2-.5:plazaW/2-.5,lawnW=hi-lo,x=(lo+hi)/2;part(frame,'jishiyu-forecourt-lawn-'+side,x,base+.045,lawnZ,lawnW,.07,lawnDepth,mats.grass,false);for(const sx of [-1,1])part(frame,'jishiyu-lawn-edge',x+sx*(lawnW/2+.04),base+.065,lawnZ,.08,.10,lawnDepth+.15,mats.curb,false);for(const sz of [-1,1])part(frame,'jishiyu-lawn-cross-edge',x,base+.065,lawnZ+sz*(lawnDepth/2+.04),lawnW+.15,.10,.08,mats.curb,false);}
 part(frame,'jishiyu-central-paved-axis',pathX,base+.015,(front+stairStart)/2,pathW,.04,plazaDepth,mats.concrete,false);
 for(const z of [front+.65,stairStart-.65])part(frame,'jishiyu-cross-paved-walk',0,base+.018,z,plazaW,.045,1.25,mats.concrete,false);
 for(let i=0;i<8;i++){const h=(base-.17)*(8-i)/8,z=stairStart+(i+.5)*(stairEnd-stairStart)/8;part(frame,'jishiyu-broad-step-'+i,0,.17+h/2,z,plazaW,h,(stairEnd-stairStart)/8,mats.concrete,false);}
 const landscapeTrunks=[],landscapeCrowns=[];for(const [x,z]of [[X(.44),lawnStart+.5],[X(.657),lawnStart+.5],[X(.44),lawnZ+2.25],[X(.67),lawnZ+2.25]]){landscapeTrunks.push({x,y:base+.55,z,w:.084,h:1.1,d:.084});landscapeCrowns.push({x,y:base+1.19,z,w:1.07,h:1.1,d:1.07});}batch(frame,'jishiyu-forecourt-tree-trunks',mats.wood,landscapeTrunks);instanced(frame,new THREE.IcosahedronGeometry(.7,2),new THREE.MeshLambertMaterial({color:0x66885a,flatShading:true}),landscapeCrowns,false).name='jishiyu-forecourt-tree-crowns';
 for(const x of [pathX-2,pathX+2])for(const z of [stairStart-1.2])part(frame,'jishiyu-path-bollard',x,base+.3,z,.20,.6,.20,mats.curb,false);
 const lamps=[];for(const x of [-plazaW/2+.7,plazaW/2-.6]){lamps.push({x,y:base+1.8,z:stairStart-.25,w:.10,h:3.6,d:.10});part(frame,'jishiyu-terrace-lamp-head',x,base+3.6,stairStart-.25,.6,.13,.22,white,false);}batch(frame,'jishiyu-terrace-lamp-posts',silver,lamps);
 // Inset utility covers are paving details rather than extra buildings.
 for(const [x,z]of [[pathX,stairStart-.8],[plazaW*.37,front+.7]])part(frame,'jishiyu-paving-inspection-cover',x,base+.055,z,.48,.025,.48,dark,false);
 const joints=[];for(let x=-plazaW/2;x<=plazaW/2;x+=1.6)joints.push({x,y:base+.04,z:(front+stairStart)/2,w:.018,h:.012,d:plazaDepth});for(let z=front;z<stairStart;z+=1.6)joints.push({x:0,y:base+.04,z,w:plazaW,h:.012,d:.018});batch(frame,'jishiyu-forecourt-paving-joints',mats.curb,joints);
 group.userData.photoRefinement={...PHOTO_REFINEMENT,width:w,depth:d,height:top,frontZ:screen,base,story:clear/2,levels,pilotisHeight:clear,upperWindowRows:upperRows,lowerOpenStoreys:2,facadeWidthHeightRatio:mainW/(top-base),bridgeWidth:mainW,bridgeTop:top,atriumWidth:hallW,courtyard,plazaStairCount:8,plazaEnd:stairEnd,estimated:true};group.userData.modelFamily='photo-jishiyu-pilotis';group.userData.floors=floors;return {frame,floors:floorGroups,roof,height:top};
}
export function createTrackGrandstand({group,spec,vectorToWorld,scale,mats,box,instanced,sign}){
 const {frame,w,d}=frameFromOutline(group,spec,vectorToWorld,scale,Math.atan2(-110,-4)),{part,batch,beam,white,silver,dark}=toolsFor(group,mats,box,instanced),tiers=14,rise=.23,landingDepth=1.1,run=(d-2.4-landingDepth)/tiers,front=d/2,back=-d/2,aisles=[-w*.31,0,w*.31],aisleWidth=1.15,portals=[-w*.15,w*.15],portalWidth=1.8,segments=[];let start=-w/2;for(const x of aisles){segments.push([start,x-aisleWidth/2]);start=x+aisleWidth/2;}segments.push([start,w/2]);
 // Stepped sections stay open at the two lower access portals.
 for(let row=0;row<tiers;row++){const z=front-1.1-(row+.5)*run-(row>=7?landingDepth:0),h=.4+(row+1)*rise;for(const [a,b]of segments){const cuts=portals.filter(x=>x>a&&x<b),ranges=[];let left=a;for(const x of cuts){ranges.push([left,x-portalWidth/2]);left=x+portalWidth/2;}ranges.push([left,b]);for(const [lo,hi]of ranges)if(hi-lo>.1){part(frame,'grandstand-seat-tier-'+row,(lo+hi)/2,h/2,z,hi-lo,h,run,mats.concrete,false);part(frame,'grandstand-seat-nosing-'+row,(lo+hi)/2,h+.025,z+run*.32,hi-lo,.045,.10,mats.curb,false);}for(const x of cuts)if(h>1.95)part(frame,'grandstand-over-passage-tier-'+row,x,(h+1.95)/2,z,portalWidth,h-1.95,run,mats.concrete,false);}}
 const landingZ=front-1.1-7*run-landingDepth/2,landingY=.4+7*rise;
 part(frame,'grandstand-middle-cross-concourse',0,landingY-.045,landingZ,w,.09,landingDepth,mats.concrete,false);
 for(const x of aisles)for(let i=0;i<28;i++){const z=front-1.1-(i+.5)*run/2-(i>=14?landingDepth:0),h=.4+(i+1)*rise/2;part(frame,'grandstand-spectator-stair',x,h/2,z,aisleWidth,h,run/2,mats.concrete,false);}
 for(const x of aisles)for(const side of [-1,1]){
  const xx=x+side*(aisleWidth/2+.035);
  for(const [first,last]of [[0,13],[14,27]]){const z0=front-1.1-(first+.5)*run/2-(first>=14?landingDepth:0),z1=front-1.1-(last+.5)*run/2-(last>=14?landingDepth:0);beam(frame,'grandstand-aisle-sloping-handrail',[xx,.4+(first+1)*rise/2+.88,z0],[xx,.4+(last+1)*rise/2+.88,z1],.045,silver);}
  for(const i of [1,7,13,15,21,27]){const z=front-1.1-(i+.5)*run/2-(i>=14?landingDepth:0),y=.4+(i+1)*rise/2;part(frame,'grandstand-aisle-handrail-post',xx,y+.44,z,.045,.88,.045,silver,false);}
 }
 for(const x of portals){part(frame,'grandstand-access-passage-paving',x,.19,front-2.2,portalWidth,.06,4.4,mats.curb,false);for(const sx of [-1,1])part(frame,'grandstand-access-jamb',x+sx*(portalWidth/2+.10),.95,front-1.95,.20,1.6,3.3,mats.wall,false);part(frame,'grandstand-access-lintel',x,1.86,front-1.95,portalWidth+.4,.22,3.3,mats.wall,false);}
 const roofY=w/9.4,roofDepth=d+.65;part(frame,'grandstand-rear-walkway',0,.4+tiers*rise,back+.65,w,.22,1.45,mats.concrete,false);
 const columns=[];for(let i=0;i<=12;i++){const x=-w/2+i*w/12;columns.push({x,y:(roofY+.25)/2,z:back+.5,w:.32,h:roofY-.25,d:.42});beam(frame,'grandstand-roof-cantilever',[x,roofY-.12,back+.5],[x,roofY-.12,front+.3],.10,silver);beam(frame,'grandstand-roof-brace',[x,roofY-1.1,back+.5],[x,roofY-.12,back+2.2],.10,silver);}
 batch(frame,'grandstand-open-rear-support-columns',dark,columns);part(frame,'grandstand-thin-canopy-roof',0,roofY+.15,0,w+1,.18,roofDepth,new THREE.MeshLambertMaterial({color:0xb2bec4,flatShading:true}),false);
 const trussZ=front+.23;for(let i=0;i<24;i++){const x0=-w/2+i*w/24,x1=x0+w/24;beam(frame,'grandstand-front-truss-diagonal',[x0,roofY-.6,trussZ],[x1,roofY-.05,trussZ],.075,silver);beam(frame,'grandstand-front-truss-diagonal',[x0,roofY-.05,trussZ],[x1,roofY-.6,trussZ],.075,silver);}for(const y of [roofY-.6,roofY-.05])part(frame,'grandstand-truss-chord',0,y,trussZ,w,.085,.085,silver,false);
 for(const x of [-w/2,w/2]){for(let i=0;i<tiers;i++)part(frame,'grandstand-side-retaining-step',x,.35+(i+1)*rise/2,front-1.1-(i+.5)*run-(i>=7?landingDepth:0),.20,.7+(i+1)*rise,run,mats.wall,false);}
 // Front rails and low retaining walls stop at the access portals and stair aisles.
 const frontSections=[];for(const [a,b]of segments){let lo=a;for(const x of portals.filter(x=>x>a&&x<b)){frontSections.push([lo,x-portalWidth/2-.12]);lo=x+portalWidth/2+.12;}frontSections.push([lo,b]);}
 for(const [a,b]of frontSections)if(b>a){part(frame,'grandstand-low-front-retaining-wall',(a+b)/2,.39,front-.47,b-a,.46,.16,mats.wall,false);part(frame,'grandstand-front-safety-top-rail',(a+b)/2,1.35,front-.45,b-a,.045,.045,silver,false);for(let x=a+.2;x<b;x+=1.9)part(frame,'grandstand-front-safety-post',x,.98,front-.45,.045,.74,.045,silver,false);}
 for(const [a,b]of segments){part(frame,'grandstand-rear-safety-top-rail',(a+b)/2,4.65,back+.25,b-a,.055,.055,silver,false);for(let x=a+.3;x<b;x+=1.9)part(frame,'grandstand-rear-safety-post',x,4.17,back+.25,.045,.96,.045,silver,false);}
 const purlins=[];for(let z=back+.25;z<front;z+=1.3)purlins.push({x:0,y:roofY-.09,z,w,h:.065,d:.065});batch(frame,'grandstand-longitudinal-roof-purlins',silver,purlins);
 const seams=[];for(let x=-w/2;x<w/2;x+=1.4)seams.push({x,y:roofY+.248,z:0,w:.025,h:.015,d:roofDepth-.15});batch(frame,'grandstand-metal-roof-standing-seams',silver,seams);
 const masts=[],arms=[],lights=[];for(const x of [-w*.34,0,w*.34]){masts.push({x,y:3.6,z:front+1.0,w:.10,h:7.2,d:.10});arms.push({x,y:7.1,z:front+1.0,w:1.15,h:.09,d:.09});for(const side of [-1,1])lights.push({x:x+side*.47,y:7.2,z:front+1.08,w:.32,h:.16,d:.24});}batch(frame,'grandstand-three-floodlight-masts',silver,masts);batch(frame,'grandstand-floodlight-arms',silver,arms);batch(frame,'grandstand-floodlight-heads',white,lights);
 sign(frame,'田径场看台',0,1.05,front+.10,w*.23,.55,'#f4f1e9','#8d4e46');
 group.userData.modelFamily='photo-track-grandstand';group.userData.photoRefinement={source:'user photograph 4',tierCount:tiers,lowerRows:7,upperRows:7,middleConcourse:true,stairAisles:3,accessPortals:2,canopyHeight:roofY+.24,roofTruss:true,length:w,depth:d,estimated:true};return {frame,height:roofY+.24};
}
