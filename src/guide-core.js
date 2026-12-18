// Road routing and two-anchor GPS registration. No browser or rendering dependency.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function projectSegment(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
 const t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;
 const point={x:a.x+t*dx,z:a.z+t*dz};return {...point,t,distance:distance(p,point)};
}
export function buildRoadGraph(roads,tolerance=1.5){
 const segments=roads.map(r=>({a:{x:r[0],z:r[1]},b:{x:r[2],z:r[3]},cuts:[0,1]})).filter(s=>distance(s.a,s.b)>.001);
 const addCut=(s,p)=>{const q=projectSegment(p,s.a,s.b);if(q.distance<=tolerance)s.cuts.push(q.t);};
 for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
  const a=segments[i],b=segments[j],rx=a.b.x-a.a.x,rz=a.b.z-a.a.z,sx=b.b.x-b.a.x,sz=b.b.z-b.a.z,den=rx*sz-rz*sx;
  if(Math.abs(den)>1e-8){const qx=b.a.x-a.a.x,qz=b.a.z-a.a.z,t=(qx*sz-qz*sx)/den,u=(qx*rz-qz*rx)/den;if(t>=0&&t<=1&&u>=0&&u<=1){a.cuts.push(t);b.cuts.push(u);}}
  for(const p of [a.a,a.b])addCut(b,p);for(const p of [b.a,b.b])addCut(a,p);
 }
 const nodes=[],edges=[];
 function node(p){let i=nodes.findIndex(n=>distance(n,p)<=tolerance);if(i<0){i=nodes.length;nodes.push({...p,links:[]});}return i;}
 function edge(a,b){if(a===b)return;const weight=distance(nodes[a],nodes[b]);nodes[a].links.push({to:b,weight});nodes[b].links.push({to:a,weight});edges.push({a,b,weight});}
 for(const s of segments){const cuts=[...new Set(s.cuts)].sort((a,b)=>a-b),ids=cuts.map(t=>node({x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t}));for(let i=1;i<ids.length;i++)edge(ids[i-1],ids[i]);}
 return {nodes,edges};
}
export function closestRoad(graph,p){
 let best=null;
 for(const e of graph.edges){const q=projectSegment(p,graph.nodes[e.a],graph.nodes[e.b]);if(!best||q.distance<best.distance)best={...q,edge:e};}
 return best;
}
export function routeBetween(graph,from,to){
 const start=closestRoad(graph,from),end=closestRoad(graph,to);if(!start||!end)throw new Error('尚无可用道路');
 const n=graph.nodes.length,cost=Array(n).fill(Infinity),prev=Array(n).fill(-1),done=new Set();
 for(const i of [start.edge.a,start.edge.b])cost[i]=distance(start,graph.nodes[i]);
 while(done.size<n){let at=-1;for(let i=0;i<n;i++)if(!done.has(i)&&(at<0||cost[i]<cost[at]))at=i;if(at<0||!Number.isFinite(cost[at]))break;done.add(at);for(const l of graph.nodes[at].links)if(cost[at]+l.weight<cost[l.to]){cost[l.to]=cost[at]+l.weight;prev[l.to]=at;}}
 let finish=end.edge.a;if(cost[end.edge.b]+distance(end,graph.nodes[end.edge.b])<cost[finish]+distance(end,graph.nodes[finish]))finish=end.edge.b;
 let length=cost[finish]+distance(end,graph.nodes[finish]),points=[];
 if(start.edge===end.edge&&distance(start,end)<=length){points=[start,end];}
 else {if(!Number.isFinite(length))throw new Error('这两处道路尚未连通，请更换起点或目的地');for(let at=finish;at!==-1;at=prev[at])points.unshift(graph.nodes[at]);points=[start,...points,end];}
 points=points.filter((p,i)=>!i||distance(p,points[i-1])>.001).map(p=>({x:p.x,z:p.z}));
 return makePath(points.length>1?points:[points[0],{...points[0]}]);
}
export function makePath(points){let total=0;const cumulative=[0];for(let i=1;i<points.length;i++){total+=distance(points[i-1],points[i]);cumulative.push(total);}return {points,cumulative,length:total};}
export function combinePaths(paths){return makePath(paths.flatMap((p,i)=>i?p.points.slice(1):p.points));}
export function samplePath(path,travel){
 const d=Math.max(0,Math.min(path.length,travel));let i=1;while(i<path.cumulative.length-1&&path.cumulative[i]<d)i++;
 const a=path.points[i-1],b=path.points[i],span=path.cumulative[i]-path.cumulative[i-1],t=span?(d-path.cumulative[i-1])/span:0;
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,dx:b.x-a.x,dz:b.z-a.z};
}
export function projectPath(path,p){let best=null;for(let i=1;i<path.points.length;i++){const q=projectSegment(p,path.points[i-1],path.points[i]);if(!best||q.distance<best.distance)best={...q,travel:path.cumulative[i-1]+q.t*(path.cumulative[i]-path.cumulative[i-1])};}return best;}
export function validateGeo(p){return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;}
export function createGeoTransform(first,second){
 if(!validateGeo(first)||!validateGeo(second))throw new Error('请输入有效纬度和经度');
 const lat0=(first.lat+second.lat)/2*Math.PI/180,cos=Math.cos(lat0),factor=6371008.8*Math.PI/180;
 // World Z follows image-down. Use geographic south to preserve handedness.
 const east=(second.lon-first.lon)*factor*cos,north=-(second.lat-first.lat)*factor,dx=second.x-first.x,dz=second.z-first.z,den=east*east+north*north,sceneLength=Math.hypot(dx,dz);
 if(Math.sqrt(den)<15||sceneLength<10)throw new Error('两个校准点至少相隔15米，并选择不同的校园地点');
 const a=(dx*east+dz*north)/den,b=(dz*east-dx*north)/den,unitsPerMeter=Math.hypot(a,b);
 if(!Number.isFinite(unitsPerMeter)||unitsPerMeter<.05||unitsPerMeter>20)throw new Error('两点比例异常，请核对地点及经纬度');
 return {metersPerUnit:1/unitsPerMeter,toScene(p){if(!validateGeo(p))throw new Error('定位坐标无效');const e=(p.lon-first.lon)*factor*cos,n=-(p.lat-first.lat)*factor;return {x:first.x+a*e-b*n,z:first.z+b*e+a*n};}};
}
