// The screenshot pair is confirmed as the four-floor training courtyard.
// Both wings and all floors share the same widened courtyard and mirror axis.
export function symmetricBadmintonFootprints(features){
 const east=features.find(f=>f.key==='V42'),west=features.find(f=>f.key==='V41');
 const angle=Math.atan2(-14,121),c=Math.cos(angle),s=Math.sin(angle);
 const plan=([x,y])=>[c*x+s*y,-s*x+c*y],source=([u,v])=>[c*u-s*v,s*u+c*v];
 const e=east.points.map(plan),w=west.points.map(plan),mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length;
 // Average the traced runs, removing every one-pixel step while keeping the right block's proportions.
 const tracedTop=mean(e.slice(0,15).map(p=>p[1])),bottom=mean(e.slice(35,45).map(p=>p[1]));
 const open=mean([14,15,33,34,35].map(i=>e[i][0])),outer=mean([0,45,46,47,48,49,50,51,52].map(i=>e[i][0]));
 const spine=mean(e.slice(23,27).map(p=>p[0]));
 const innerTop=mean(e.slice(15,23).map(p=>p[1])),innerBottom=mean(e.slice(27,34).map(p=>p[1]));
 // Widen towards the lawn, keeping the long street frontage clear of the curb.
 // Split the additional span between the two teaching wings and the open court.
 const addedSpan=(bottom-tracedTop)*.60;
 const top=tracedTop-addedSpan;
 const thickness=((innerTop-tracedTop)+(bottom-innerBottom))/2+addedSpan/4;
 const mirrorU=(Math.max(...w.map(p=>p[0]))+open)/2;
 const right=[[mirrorU,top],[outer,top],[outer,bottom],[mirrorU,bottom],[mirrorU,bottom-thickness],[spine,bottom-thickness],[spine,top+thickness],[mirrorU,top+thickness]];
 const left=right.map(([u,v])=>[2*mirrorU-u,v]).reverse();
 // Move the complete symmetric pair slightly into its lawn parcel to clear the fixed road and curb.
 const shift=[5.6,-8.9],out=new Map();
 for(const [original,outline]of [[east,right],[west,left]]){
  const points=outline.map(([u,v])=>source([u+shift[0],v+shift[1]]));
  const area=Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  const bounds=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
  const courtyardPlan={side:original.key==='V42'?'east':'west',angle,centre:[mirrorU+shift[0],(top+bottom)/2+shift[1]],outer:[2*mirrorU-outer+shift[0],outer+shift[0],top+shift[1],bottom+shift[1]],inner:[2*mirrorU-spine+shift[0],spine+shift[0],top+thickness+shift[1],bottom-thickness+shift[1]]};
  out.set(original.key,{...original,points,holes:[],area,bounds,courtyardPlan,shapeRefinement:{referenceKey:'V42',mirrorAxisAngle:angle,mirrorAxisU:mirrorU+shift[0],translation:shift,straightEdges:true,mirroredPair:['V41','V42']}});
 }
 return out;
}
