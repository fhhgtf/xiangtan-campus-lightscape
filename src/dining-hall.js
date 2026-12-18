import * as THREE from 'three';

// Pixel coordinates on the supplied 585 × 528 plan. +Z points down the drawing.
export function diningHall(kit) {
  const {box,sign,mats:m,landmark}=kit;
  const hall=new THREE.Group(); hall.name='GEO-一食堂';
  const project=([x,z])=>[(x-304)*.15,(z-292)*.15];
  // Preserve both ends of the frontage. The centre lies on the chord bisector.
  const start=new THREE.Vector2(...project([520,151]));
  const end=new THREE.Vector2(...project([171,494]));
  const chord=end.clone().sub(start);
  const centre=start.clone().lerp(end,.5).addScaledVector(new THREE.Vector2(-chord.y,chord.x),.405);
  const radius=start.distanceTo(centre);
  const theta=p=>Math.atan2(p.y-centre.y,p.x-centre.x);
  const first=theta(start), sweep=theta(end)-first;
  const bays=24, samples=bays*8;
  const arc=(t,d=0)=>[centre.x+(radius+d)*Math.cos(first+t*sweep),centre.y+(radius+d)*Math.sin(first+t*sweep)];
  const front=Array.from({length:samples+1},(_,i)=>arc(i/samples));
  const plan=[...[[86,92],[466,89],[468,123]].map(project),...front,...[[170,370],[88,372]].map(project)];
  const court=[[135,179],[135,255],[175,254],[174,179]].map(project);
  for(const [key,color] of Object.entries({wall:0xb9bcb9,trim:0xe7e7df,roof:0xa4a6a3,glass:0x486c79,dark:0x35434b,concrete:0xbfc0bb})) m[key].color.setHex(color);
  const metal=new THREE.MeshLambertMaterial({color:0x758689});
  const low=new THREE.MeshLambertMaterial({color:0x294652});
  const granite=new THREE.MeshLambertMaterial({color:0x80878a});
  const path=ring=>ring.map(([x,z])=>new THREE.Vector2(x,-z));
  const shape=new THREE.Shape(path(plan));shape.holes.push(new THREE.Path(path(court)));
  // Two bays across the return and two bays deep along the west wall.
  const entryEdge=plan.length-2, west=plan.length-1;
  const corner=new THREE.Vector2(...plan[west]);
  const across=new THREE.Vector2(...plan[entryEdge]).sub(corner);
  const side=new THREE.Vector2(...plan[0]).sub(corner);
  const width=across.length(), depth=side.length()*2/Math.round(side.length()/5.4);
  const stairEnd=depth*1.5, rear=corner.clone().addScaledVector(side,stairEnd/side.length());
  const right=new THREE.Vector2(...plan[entryEdge]);
  const inward=new THREE.Vector2(across.y,-across.x).normalize();
  const inside=(x,d)=>right.clone().addScaledVector(across,x/width).addScaledVector(inward,d).toArray();
  // Leave the full right bay open and turn behind the stair, short of the light well.
  const turn=stairEnd-width/2;
  const lower=new THREE.Shape(path([...plan.slice(0,west),inside(0,turn),inside(9,turn),inside(9,stairEnd),inside(-width/2,stairEnd),rear.toArray()]));
  lower.holes.push(new THREE.Path(path(court)));
  function slab(name,y,depth,mat,profile=shape){
    const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth,bevelEnabled:false}),mat);
    mesh.name=name;mesh.rotation.x=-Math.PI/2;mesh.position.y=y;mesh.castShadow=mesh.receiveShadow=true;hall.add(mesh);
  }
  slab('GEO-基座',0,.62,m.concrete);slab('GEO-首层',.62,3.48,low,lower);
  slab('GEO-二层',4.1,3.02,m.wall,lower);
  slab('GEO-三层',7.12,3.51,m.wall);slab('GEO-屋面',10.63,.27,m.roof);
  // All horizontal profiles share the same angular samples as the roof.
  function band(name,y,h,inside,outside,mat,from=0,to=bays){
    const points=[];
    const steps=Math.ceil((to-from)*8);
    const at=i=>(from+(to-from)*i/steps)/bays;
    for(let i=0;i<=steps;i++)points.push(arc(at(i),outside));
    for(let i=steps;i>=0;i--)points.push(arc(at(i),inside));
    const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(path(points)),{depth:h,bevelEnabled:false}),mat);
    mesh.name='GEO-'+name;mesh.rotation.x=-Math.PI/2;mesh.position.y=y;
    mesh.castShadow=mesh.receiveShadow=true;hall.add(mesh);
  }
  for(let j=0;j<4;j++)band(`弧形踏步-${j+1}`,j*.152,.152,-.05,2.8-j*.39,m.concrete);
  band('女儿墙',10.89,.5,-.12,.12,m.wall);
  band('压顶',11.38,.075,-.16,.16,metal);
  band('弧形檐口',10.30,.52,-.58,1.53,m.trim);
  band('首层腰线',3.91,.34,-.49,.51,granite);
  band('标识墙',.61,10.14,-.11,.95,granite,22,24);
  band('端墙',.61,10.14,-.11,.95,granite,0,1);
  band('门楣',3.26,.075,.1,.2,metal,1,22);
  for(let f=0;f<2;f++){
    const y=4.27+3.02*f;
    band('蓝灰窗带',y+.01,2.86,.01,.17,m.glass,1,22);
    band('窗裙',y,.78,.045,.395,granite,1,22);
    band('窗台',y+.76,.07,.065,.43,metal,1,22);
    band('横框',y+2.16,.085,.17,.255,metal,1,22);
  }
  function radial(i){
    const g=new THREE.Group(), [x,z]=arc(i/bays);
    g.name=`GEO-弧廊-${i}`;g.position.set(x,0,z);g.rotation.y=Math.PI/2-first-sweep*i/bays;
    hall.add(g);return g;
  }
  const panel=radial(23);
  for(const [j,c] of [...'一食堂'].entries())sign(panel,c,0,8.43-j*1.4,.97,9,1.55,'#fffdf2','transparent');
  // Six equal arcs between seven ground columns. Divide each span into three equal openings.
  const spans=6, inset=.25, pitch=(22-1-2*inset)/spans;
  for(let k=0;k<=spans;k++){
    const base=1+inset+k*pitch;
    box(radial(base),0,5.46,1.16,.78,9.72,.86,granite).name=`GEO-首层柱-${k+1}`;
    box(radial(base),0,2.28,.4,.78,3.34,.7,granite).name='GEO-柱后收口-'+k;
    if(k===spans)break;
    // Four equal clear widths measured along the glass, excluding the pier edges.
    const scale=bays/(sweep*(radius+.105));
    const margin=.39*scale, frame=.065*scale;
    const step=(pitch-2*margin+frame)/4, door=k===3||k===5;
    const division=j=>base+margin-frame/2+j*step;
    if(door)band('入口雨棚',3.61,.16,-.08,1.78,m.dark,division(1),division(3));
    for(let j=0;j<4;j++){
      band(`首层玻璃-${k+1}-${j+1}`,.63,3.31,.01,.105,low,division(j),division(j+1));
      if(j===0)continue;
      const mullion=radial(division(j));
      box(mullion,0,2.3,.145,.065,3.35,.09,door?m.trim:metal,false);
      if(door&&j===2)for(const side of [-1,1])box(mullion,side*.096,1.91,.24,.045,.68,.075,m.trim,false);
    }
    for(const fraction of [1/3,2/3]){
      box(radial(base+pitch*fraction),0,7.12,.97,.84,6.48,1.08,m.trim).name=`GEO-二三层白柱-${k+1}-${Math.round(fraction*3)}`;
    }
  }
  for(let q=4;q<=88;q++){
    const g=radial(q/4);
    for(let f=0;f<2;f++)box(g,0,6.1+3.02*f,.21,.063,2.06,.105,metal,false);
  }
  const entry=new THREE.Group();entry.name='GEO-侧入口';hall.add(entry);
  entry.position.set(corner.x,0,corner.y);entry.rotation.y=-Math.atan2(across.y,across.x);
  entry.userData.viewBounds=[[0,.1,-depth],[width,11.3,.3]];
  const part=(name,...args)=>{const mesh=box(entry,...args);mesh.name='GEO-'+name;return mesh;};
  // The first two bays are clear. The flight rises behind them in the next bay.
  const half=width/2, landing=stairEnd-.95, level=4.25;
  const stairGlass=low.clone();stairGlass.transparent=true;stairGlass.opacity=.68;stairGlass.depthWrite=false;
  // Bake the light falloff into the lining so it survives the GLB export.
  function lining(name,x,y,z,w,h,d,tint){
    const mat=new THREE.MeshLambertMaterial({color:tint,vertexColors:true});
    const geo=new THREE.BoxGeometry(w,h,d,Math.ceil(w),1,Math.ceil(d*2));
    const pos=geo.attributes.position, colors=[];
    for(let i=0;i<pos.count;i++){
      const distance=-z-pos.getZ(i)+Math.max(0,x+pos.getX(i)-width);
      const light=.002+.998*Math.exp(-.028*distance*distance);
      colors.push(light,light,light);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mesh=new THREE.Mesh(geo,mat);mesh.name='GEO-'+name;mesh.position.set(x,y,z);
    mesh.receiveShadow=true;entry.add(mesh);
  }
  lining('平走道',half*1.5,.627,-stairEnd/2,half,.014,stairEnd,0xc2c3bc);
  lining('内廊顶面',half*1.5,7.10,-stairEnd/2,half,.04,stairEnd,0x898e8e);
  lining('内廊右侧',width-.04,3.87,-turn/2,.08,6.5,turn,0xb9bcb9);
  lining('内廊转弯',width+4.5,.627,-turn-half/2,9,.014,half,0xc2c3bc);
  lining('内廊转角顶面',width+4.5,7.10,-turn-half/2,9,.04,half,0x898e8e);
  lining('转角内侧',width+4.5,3.87,-turn-.04,9,.08,6.5,0x818789);
  lining('转角外侧',half+(half+9)/2,3.87,-stairEnd+.055,half+9,6.5,.11,0x565d61);
  lining('内廊深处',width+8.94,3.87,-turn-half/2,.12,6.5,half,0x181c20);
  part('楼梯平台',half/2,4.1,-(stairEnd+landing)/2,half,.3,stairEnd-landing,m.concrete);
  lining('梯侧收边',half-.055,3.87,-(depth+stairEnd)/2,.11,6.5,stairEnd-depth,0x929898);
  part('楼梯背墙',half/2,3.87,-stairEnd+.06,half,6.5,.12,m.wall);
  part('平台内门',half/2,5.5,-stairEnd+.15,2.5,2.5,.08,low);
  part('门框',half/2,5.5,-stairEnd+.2,.055,2.5,.05,metal);
  const steps=18, startD=depth-.45, run=(landing-startD)/steps, rise=(level-.62)/steps;
  const stairX=half/2, stairW=half-.48;
  for(let j=0;j<steps;j++){
    const h=(j+1)*rise,d=startD+(j+.5)*run;
    part('上行踏步-'+j,stairX,.62+(h-.04)/2,-d,stairW,h-.04,run,granite);
    part('踏面-'+j,stairX,.62+h-.02,-d+.01,stairW+.04,.04,run+.02,m.trim);
  }
  for(const x of [stairX-stairW/2+.08,stairX+stairW/2-.08]){
    for(let j=0;j<=steps;j+=2)part('梯栏杆',x,1.12+j*rise,-startD-j*run,.055,1,.055,m.dark);
    for(const y of [1.22,1.64])part('扶手',x,y+steps*rise/2,-startD-steps*run/2,.085,.085,Math.hypot(run,rise)*steps,metal).rotation.x=Math.atan2(rise,run);
  }
  function edge(ring,i){
    const [x,z]=ring[(i+1)%ring.length],dx=ring[i][0]-x,dz=ring[i][1]-z;
    const L=Math.hypot(dx,dz),inner=ring===court;
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=-Math.atan2(dz,dx);hall.add(g);
    g.name=`GEO-${inner?'天井':'侧翼'}-${i}`;
    const block=(...args)=>box(g,...args);
    block(L/2,11.14,0,L+.15,.5,.24,m.wall);
    block(L/2,11.42,0,L+.19,.075,.32,metal);
    block(L/2,10.56,.16,L+.32,.52,.64,m.trim);
    block(L/2,4.08,.17,L+.22,.34,.52,m.wall);
    const n=Math.max(1,Math.round(L/(inner?3.4:5.4))), w=L/n;
    for(let k=0;k<n;k++){
      const x=(k+.5)*w;
      if(!inner&&i===1){block(x,5.67,.42,w+.01,10.16,1.06,granite);continue;}
      const open=!inner&&i===entryEdge;
      if(!open){
        const stairWindow=!inner&&i===west&&k===n-3;
        block(x,2.32,.055,w-.04,3.34,.1,stairWindow?stairGlass:low,false);
        for(let j=0;j<4;j++)block(k*w+j*w/4,2.3,.145,.055,3.35,.09,metal,false);
        block(x,3.3,.15,w,.075,.095,metal,false);
      }
      for(let f=open?1:0;f<2;f++){
        const y=4.27+3.02*f;
        block(x,y+1.44,.09,w-.12,2.86,.16,m.glass,false);
        block(x,y+.24,.22,w,.48,.35,m.wall);
        block(x,y+.49,.28,w,.075,.43,m.trim,false);
        block(x,y+2.31,.207,w,.055,.07,metal,false);
        for(let j=1;j<4;j++)block(k*w+j*w/4,y+1.68,.21,.063,2.36,.105,metal,false);
      }
    }
    for(let j=0;j<=n;j++){
      block(j*w,7.3,.2,.36,6.3,.52,m.trim);
      block(j*w,2.32,.16,.49,3.46,.42,m.wall);
    }
  }
  plan.forEach((_,i)=>{if(i<3||i>=3+samples)edge(plan,i);});
  court.forEach((_,i)=>edge(court,i));
  // Clip the roof joints to both polygon boundaries, leaving the light well open.
  for(const axis of [0,1])for(let t=-27;t<=28;t+=6){
    const cuts=[];
    for(const ring of [plan,court])ring.forEach((a,i)=>{
      const b=ring[(i+1)%ring.length],other=1-axis;
      if((a[axis]>t)!==(b[axis]>t))cuts.push(a[other]+(b[other]-a[other])*(t-a[axis])/(b[axis]-a[axis]));
    });
    cuts.sort((a,b)=>a-b);
    for(let j=0;j<cuts.length;j+=2){
      const mid=(cuts[j]+cuts[j+1])/2,len=cuts[j+1]-cuts[j];
      box(hall,axis?mid:t,10.904,axis?t:mid,axis?len:.036,.012,axis?.036:len,granite,false);
    }
  }
  const item=landmark('southDining','一食堂','CAMPUS DINING HALL','食堂','三层食堂，扇形弧廊、蓝灰窗带与西侧露天天井。',[0,16,0],{position:[0,18,85],target:[0,6,0]},hall,{});
  item.shortLabel='一食堂';return item;
}
