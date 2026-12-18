import * as THREE from 'three';

// Reuse the actual approved 5–6 hall, turned to the right end of each pair.
export function createDorm2527Hall({root,dorms,buildingGroups,landmark,templateHall,templateCentre}){
 const angle=-40*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),uv=p=>[c*p.x+s*p.z,-s*p.x+c*p.z];
 const wings=[27,26,25].map(number=>{const record=dorms.find(b=>b.number===number);let roof;record.group.traverse(o=>{if(o.name.endsWith('-measured-roof'))roof=o;});roof.updateWorldMatrix(true,false);const pos=roof.geometry.attributes.position,points=[];for(let i=0;i<pos.count;i++)points.push(uv(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(roof.matrixWorld)));const us=points.map(p=>p[0]),vs=points.map(p=>p[1]);return {number,u:(Math.max(...us)+Math.min(...us))/2,v:(Math.max(...vs)+Math.min(...vs))/2,minV:Math.min(...vs),maxV:Math.max(...vs)};});
 const group=new THREE.Group();group.name='dorm-25-27-hall';group.userData={category:'dorm-hall',linkedDormNumbers:[25,26,27],side:'right',templateVersion:'hall-width-1-5-12'};root.add(group);
 const spans=[];
 for(let i=0;i<2;i++){
  const a=wings[i],b=wings[i+1],u=(a.u+b.u)/2,v=(a.v+b.v)/2;
  const frame=new THREE.Group();frame.position.set(c*u-s*v,0,s*u+c*v);frame.rotation.y=-(angle+12*Math.PI/180)+Math.PI;group.add(frame);
  const carrier=new THREE.Group();carrier.position.set(-templateCentre[0],0,-templateCentre[1]);frame.add(carrier);
  const hall=templateHall.clone(true);hall.name='hall-'+a.number+'-'+b.number;carrier.add(hall);
  const roof=hall.getObjectByName('hall-flat-roof');roof.name='hall-25-27-flat-roof-'+i;
  frame.updateWorldMatrix(true,true);const p=roof.geometry.attributes.position,points=[];for(let j=0;j<p.count;j++){const q=new THREE.Vector3().fromBufferAttribute(p,j).applyMatrix4(roof.matrixWorld);points.push([q.x,q.z]);}
  spans.push({between:[a.number,b.number],depth:5.7869358575886265,points,roofName:roof.name,templateHall:true});
 }
 group.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(group),centre=bounds.getCenter(new THREE.Vector3());
 const item=landmark(group.name,'25–27栋右侧贯通大厅','CONNECTED RESIDENCE HALL','宿舍大厅','25、26、27栋等长平行、两端对齐。右侧两段连接直接复用你确认的5–6栋单层大厅、退入式宽台阶、玻璃雨棚与门面，连接27–26、26–25；不加发光框线或方格。',[centre.x,bounds.max.y+2,centre.z],{position:[centre.x,50,centre.z+75],target:[centre.x,4,centre.z]},group,{});
 item.shortLabel='25–27栋贯通大厅';item.navigationName=item.name;
 buildingGroups.push({id:group.name,name:item.name,x:centre.x,z:centre.z,height:4.76,floors:1,group,linkedDormNumbers:[25,26,27]});
 return {group,spans,linkedDormNumbers:[25,26,27],side:'right',wings};
}
