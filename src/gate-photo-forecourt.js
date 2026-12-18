import * as THREE from 'three';
export function addPhotoGateForecourt({group,mats,box,instanced,sign}){
 const cube=new THREE.BoxGeometry(1,1,1),asphalt=new THREE.MeshLambertMaterial({color:0x626b6e,flatShading:true}),yellow=new THREE.MeshBasicMaterial({color:0xcbbd72}),stone=new THREE.MeshLambertMaterial({color:0xaeb6b3,flatShading:true});
 const part=(name,x,y,z,w,h,d,m)=>{const o=box(group,x,y,z,w,h,d,m,false);o.name=name;return o;};
 part('south-gate-photo-entry-apron',0,.19,-11,76,.09,50,asphalt);
 const ellipse=new THREE.Shape();ellipse.absellipse(0,0,11,3.9,0,Math.PI*2,false);const grassShape=new THREE.Shape();grassShape.absellipse(0,0,10.75,3.65,0,Math.PI*2,false);
 for(const [shape,y,mat,name]of [[ellipse,.30,stone,'south-gate-arrival-island-curb'],[grassShape,.33,mats.grass,'south-gate-arrival-island-lawn']]){const geo=new THREE.ShapeGeometry(shape,48);geo.rotateX(-Math.PI/2);const o=new THREE.Mesh(geo,mat);o.position.set(0,y,-24);o.name=name;o.receiveShadow=true;group.add(o);}
 const letters=sign(group,'We R 1st Class',0,1.0,-23.7,15.0,1.0,'#e8ece5','#6e8a57');letters.name='south-gate-arrival-lettering';const lc=letters.material.map.image,lctx=lc.getContext('2d');lctx.clearRect(0,0,lc.width,lc.height);lctx.fillStyle='#e8ece5';lctx.font='bold 90px Arial';lctx.textAlign='center';lctx.textBaseline='middle';lctx.fillText('We R 1st Class',lc.width/2,lc.height/2,970);letters.material.transparent=true;letters.material.map.needsUpdate=true;
 const stripes=[];function line(x1,z1,x2,z2,width=.075){stripes.push({x:(x1+x2)/2,y:.246,z:(z1+z2)/2,w:width,h:.012,d:Math.hypot(x2-x1,z2-z1),ry:Math.atan2(x2-x1,z2-z1)});}
 // Clip the yellow diamond grid to the central outside forecourt rectangle.
 function diagonal(k,slope){const hits=[];for(const x of [-14,14]){const z=slope*x+k;if(z>=3&&z<=13)hits.push([x,z]);}for(const z of [3,13]){const x=(z-k)/slope;if(x>=-14&&x<=14)hits.push([x,z]);}if(hits.length>=2)line(...hits[0],...hits[1]);}
 for(let k=-15;k<=30;k+=2.8){diagonal(k,.5);diagonal(k,-.5);}line(-14,3,14,3);line(-14,13,14,13);line(-14,3,-14,13);line(14,3,14,13);
 const mesh=instanced(group,cube,yellow,stripes,false);mesh.name='south-gate-yellow-no-parking-diamonds';
 const laneLines=[];for(const side of [-1,1])for(let z=-19;z<=10;z+=5)laneLines.push({x:side*14.2,y:.248,z,w:.10,h:.01,d:2.2});instanced(group,cube,mats.trim,laneLines,false).name='south-gate-two-lane-guides';
 const leaves=[];for(let i=0;i<18;i++)leaves.push({x:-8.5+i,z:1.62,y:.37,w:.72,h:.38,d:.5});instanced(group,new THREE.IcosahedronGeometry(.5,0),new THREE.MeshLambertMaterial({color:0x4f7754,flatShading:true}),leaves,false).name='south-gate-name-wall-flowerbed';
    const petals=[];for(let i=0;i<42;i++)petals.push({x:-8.6+i*17.2/41,y:.58+Math.sin(i*1.7)*.04,z:1.68+(i%3-1)*.10,w:.10,h:.09,d:.10});instanced(group,new THREE.IcosahedronGeometry(.6,0),new THREE.MeshLambertMaterial({color:0xb95d66,flatShading:true}),petals,false).name='south-gate-name-wall-flower-colour';
    // Low hazard barriers are stowed at the name wall, outside both vehicle lanes.
    const amber=new THREE.MeshLambertMaterial({color:0xc5a268,flatShading:true});
    for(const side of [-1,1]){
      const x=side*10.15;part('south-gate-stowed-barrier-top',x,1.04,1.5,1.35,.07,.07,amber);
      for(const dx of [-.48,.48]){const foot=part('south-gate-stowed-barrier-leg',x+dx,.65,1.5,.07,.83,.08,amber);foot.rotation.z=dx>0?.3:-.3;}
      part('south-gate-stowed-barrier-foot',x,.25,1.5,1.6,.06,.6,amber);
    }
 group.userData.photoForecourt={reference:'user photograph 1',guardhouseFrontWidth:16.8,nameWallWidth:18,twoSeparateGuardhouses:true,recessedOffices:true,island:{centre:[0,-24],radii:[11,3.9]},yellowDiamondArea:[-14,14,3,13],dimensionsEstimated:true};
 group.updateWorldMatrix(true,true);const points=[[-38,-36],[38,-36],[38,14],[-38,14]].map(([x,z])=>group.localToWorld(new THREE.Vector3(x,0,z)));
 return {id:'gate-paved-forecourt',minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minZ:Math.min(...points.map(p=>p.z)),maxZ:Math.max(...points.map(p=>p.z)),role:'paved-planting-exclusion'};
}
