// Fit long architectural wall runs instead of extruding the raster trace's one-pixel steps.
// Source SVG data and site anchors stay intact; this only supplies cleaner mesh contours.
const EPS=1e-8;
export function signedArea(points){return points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2;}
function segmentDistance(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],length=dx*dx+dz*dz,t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/length)):0;return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);}
function simplify(points,tolerance){
 let start=0,end=1,furthest=-1;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const d=(points[i][0]-points[j][0])**2+(points[i][1]-points[j][1])**2;if(d>furthest){start=i;end=j;furthest=d;}}
 const arc=(a,b)=>{const ids=[a];while(a!==b){a=(a+1)%points.length;ids.push(a);}return ids;};
 function reduce(ids){let max=tolerance,at=-1;for(let i=1;i<ids.length-1;i++){const d=segmentDistance(points[ids[i]],points[ids[0]],points[ids.at(-1)]);if(d>max){max=d;at=i;}}return at<0?[ids[0],ids.at(-1)]:[...reduce(ids.slice(0,at+1)).slice(0,-1),...reduce(ids.slice(at))];}
 return [...reduce(arc(start,end)).slice(0,-1),...reduce(arc(end,start)).slice(0,-1)].sort((a,b)=>a-b);
}
function dominantAxis(points,ids){let x=0,z=0;for(let i=0;i<ids.length;i++){const a=points[ids[i]],b=points[ids[(i+1)%ids.length]],dx=b[0]-a[0],dz=b[1]-a[1],weight=dx*dx+dz*dz,theta=Math.atan2(dz,dx);x+=Math.cos(4*theta)*weight;z+=Math.sin(4*theta)*weight;}return Math.atan2(z,x)/4;}
function fit(points,tolerance,axis){
 let ids=simplify(points,tolerance);if(ids.length<3)return points.map(p=>p.slice());
 if(axis===undefined)axis=dominantAxis(points,ids);
 function heading(a,b){const theta=Math.atan2(b[1]-a[1],b[0]-a[0]),snap=axis+Math.round((theta-axis)/(Math.PI/2))*(Math.PI/2);return Math.abs(Math.sin(theta-snap))<Math.sin(Math.PI/10)?snap:theta;}
 // Adjacent runs assigned to one wall become one segment, not another tiny kink.
 let merged=true;while(merged&&ids.length>3){merged=false;for(let i=0;i<ids.length;i++){const a=points[ids[(i+ids.length-1)%ids.length]],b=points[ids[i]],c=points[ids[(i+1)%ids.length]],h1=heading(a,b),h2=heading(b,c);if(Math.cos(h1-h2)>.99999&&segmentDistance(b,a,c)<tolerance*1.4){ids.splice(i,1);merged=true;break;}}}
 const edges=ids.map((id,i)=>{const end=ids[(i+1)%ids.length],theta=heading(points[id],points[end]),normal=[-Math.sin(theta),Math.cos(theta)];let sum=0,total=0,j=id;while(j!==end){const next=(j+1)%points.length,p=points[j],q=points[next],weight=Math.hypot(p[0]-q[0],p[1]-q[1]);sum+=((p[0]+q[0])*normal[0]+(p[1]+q[1])*normal[1])*.5*weight;total+=weight;j=next;}return {normal,offset:sum/total};});
 const ring=ids.map((id,i)=>{const a=edges[(i+edges.length-1)%edges.length],b=edges[i],det=a.normal[0]*b.normal[1]-a.normal[1]*b.normal[0];if(Math.abs(det)<.10)return points[id].slice();return [(a.offset*b.normal[1]-a.normal[1]*b.offset)/det,(a.normal[0]*b.offset-a.offset*b.normal[0])/det];});
 return ring;
}
function inside(p,ring){let result=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result;}return result;}
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function intersects(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS;}
function simple(ring){if(ring.length<3||Math.abs(signedArea(ring))<1)return false;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if(Math.hypot(b[0]-a[0],b[1]-a[1])<.05)return false;for(let j=i+1;j<ring.length;j++){if(j===i+1||i===0&&j===ring.length-1)continue;if(intersects(a,b,ring[j],ring[(j+1)%ring.length]))return false;}}return true;}
function ringsIntersect(a,b){return a.some((p,i)=>b.some((q,j)=>intersects(p,a[(i+1)%a.length],q,b[(j+1)%b.length])));}
function valid(points,holes,original){if(!simple(points)||Math.sign(signedArea(points))!==Math.sign(signedArea(original.points)))return false;for(let i=0;i<holes.length;i++){if(!simple(holes[i])||holes[i].some(p=>!inside(p,points))||ringsIntersect(holes[i],points))return false;for(let j=0;j<i;j++)if(ringsIntersect(holes[i],holes[j])||inside(holes[i][0],holes[j])||inside(holes[j][0],holes[i]))return false;}return true;}
function insetOutline(points,distance){
 const sign=Math.sign(signedArea(points)),edges=points.map((p,i)=>{const q=points[(i+1)%points.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]),normal=[sign*(p[1]-q[1])/len,sign*(q[0]-p[0])/len];return {normal,offset:normal[0]*p[0]+normal[1]*p[1]+distance};});
 return points.map((p,i)=>{const a=edges[(i+edges.length-1)%edges.length],b=edges[i],det=a.normal[0]*b.normal[1]-a.normal[1]*b.normal[0];if(Math.abs(det)<EPS)return p.slice();return [(a.offset*b.normal[1]-a.normal[1]*b.offset)/det,(a.normal[0]*b.offset-a.offset*b.normal[0])/det];});
}
// The fitted corners at these two fixed roadside parcels need a sub-unit setback.
const ROAD_CLEARANCE_INSETS={V14:.6,V38:1.4};
export function straightenArchitecturalFootprint(spec){
 const tolerance=spec.area<220?1.25:2.4,axis=dominantAxis(spec.points,simplify(spec.points,tolerance));
 // Use the same axes for courtyard walls, preserving every original opening and floor plan.
 for(const factor of [1,.75,.5]){
  const fitted=fit(spec.points,tolerance*factor,axis),setback=ROAD_CLEARANCE_INSETS[spec.key]??0,points=setback?insetOutline(fitted,setback):fitted,holes=spec.holes.map(h=>fit(h,1.2*factor,axis));
  const originalArea=Math.abs(signedArea(spec.points))-spec.holes.reduce((sum,h)=>sum+Math.abs(signedArea(h)),0),newArea=Math.abs(signedArea(points))-holes.reduce((sum,h)=>sum+Math.abs(signedArea(h)),0);
  if(!valid(points,holes,spec)||Math.abs(newArea/originalArea-1)>.12)continue;
  const maxDeviation=Math.max(...points.map(p=>Math.min(...spec.points.map((a,i)=>segmentDistance(p,a,spec.points[(i+1)%spec.points.length])))));
  if(maxDeviation>Math.max(3.5,tolerance*1.7))continue;
  return {...spec,points,holes,footprintArea:spec.footprintArea*newArea/originalArea,lineRefinement:{source:'straight wall runs fitted from original SVG',axis,sourcePixelSetback:setback,tolerance:tolerance*factor,originalVertexCount:spec.points.length+spec.holes.reduce((n,h)=>n+h.length,0),vertexCount:points.length+holes.reduce((n,h)=>n+h.length,0),holeCount:holes.length,areaChange:newArea/originalArea-1,maxSourcePixelDeviation:maxDeviation}};
 }
 // Degenerate tiny traces still get their collinear raster steps removed without changing corners.
 const points=simplify(spec.points,.65).map(i=>spec.points[i]),holes=spec.holes.map(h=>simplify(h,.65).map(i=>h[i]));
 if(!valid(points,holes,spec))return spec;
 return {...spec,points,holes,lineRefinement:{source:'topology-preserving straight-segment simplification',axis,tolerance:.65,originalVertexCount:spec.points.length+spec.holes.reduce((n,h)=>n+h.length,0),vertexCount:points.length+holes.reduce((n,h)=>n+h.length,0),holeCount:holes.length}};
}
