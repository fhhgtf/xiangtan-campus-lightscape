// Models are analysed on the user's device. No model or texture is sent to a research provider.
const MAX_BYTES=50*1024*1024,MAX_NODES=20000;
const ident=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1e9;
function mul(a,b){const out=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out;}
function transform(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];}
function matrix(n){
  if(n.matrix){if(n.matrix.length!==16||!n.matrix.every(finite))throw Error('模型节点矩阵无效');return n.matrix;}
  const t=n.translation||[0,0,0],s=n.scale||[1,1,1],q=n.rotation||[0,0,0,1];if(t.length!==3||s.length!==3||q.length!==4||![...t,...s,...q].every(finite))throw Error('模型节点变换无效');
  const len=Math.hypot(...q);if(!len)throw Error('节点旋转无效');const [x,y,z,w]=q.map(v=>v/len),xx=x*x,yy=y*y,zz=z*z,xy=x*y,xz=x*z,yz=y*z,wx=w*x,wy=w*y,wz=w*z;
  return [(1-2*(yy+zz))*s[0],2*(xy+wz)*s[0],2*(xz-wy)*s[0],0,2*(xy-wz)*s[1],(1-2*(xx+zz))*s[1],2*(yz+wx)*s[1],0,2*(xz+wy)*s[2],2*(yz-wx)*s[2],(1-2*(xx+yy))*s[2],0,...t,1];
}
function hull(points){
  const sorted=[...new Map(points.filter(p=>p.every(finite)).map(p=>[p.map(v=>v.toFixed(5)).join(','),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(sorted.length<3)return [];
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=list=>{const out=[];for(const p of list){while(out.length>=2&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out;};
  const a=half(sorted),b=half([...sorted].reverse());a.pop();b.pop();const all=a.concat(b),step=Math.max(1,Math.ceil(all.length/64));return all.filter((_,i)=>i%step===0).map(p=>p.map(v=>+v.toFixed(5)));
}
const generic=name=>/^(?:mesh|node|object|cube|plane|sphere|cylinder|group|default|scene|collection|立方体|平面|球体|圆柱体|集合)(?:[\s_.\d-]*)$/i.test(name);
function finish(shapes,nodes,fileName,format,warnings){
  if(!shapes.length)throw Error('未找到可投影的几何体。压缩模型请先在建模软件导出未压缩的 GLB / OBJ。');
  if(shapes.length>1600)throw Error('模型包含超过1600个独立几何体，请先合并细碎对象再导出');
  const points=shapes.flatMap(s=>s.points),min=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1]))],max=[Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))],pad=Math.max(max[0]-min[0],max[1]-min[1],1)*.06;
  const bounds=[min.map(v=>v-pad),max.map(v=>v+pad)],center=min.map((v,i)=>(v+max[i])/2);
  return {fileName:fileName.slice(0,160),format,shapes,nodes:nodes.filter(n=>!generic(n.name)&&n.name.trim()).slice(0,1500),bounds,center,warnings:[...new Set(warnings)],nodeCount:nodes.length};
}
export async function analyseModel(files,{upAxis='y'}={}){
  files=Array.from(files);if(!files.length)throw Error('请选择模型文件');if(files.reduce((s,f)=>s+f.size,0)>MAX_BYTES)throw Error('模型与配套文件合计请控制在50MB内');
  const file=files.find(f=>/\.(glb|gltf|obj)$/i.test(f.name));if(!file)throw Error('支持 GLB、glTF（同时选中 .bin）和 OBJ');
  if(/\.obj$/i.test(file.name))return analyseOBJ(await file.text(),file.name,{upAxis});
  let doc,bin=null;
  if(/\.glb$/i.test(file.name)){
    const raw=await file.arrayBuffer(),dv=new DataView(raw);if(raw.byteLength<20||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==raw.byteLength)throw Error('GLB文件头或长度无效');
    let offset=12;while(offset<raw.byteLength){if(offset+8>raw.byteLength)throw Error('GLB分块不完整');const size=dv.getUint32(offset,true),type=dv.getUint32(offset+4,true);offset+=8;if(size%4||offset+size>raw.byteLength)throw Error('GLB分块长度无效');if(type===0x4e4f534a){if(doc)throw Error('GLB重复JSON块');doc=JSON.parse(new TextDecoder().decode(raw.slice(offset,offset+size)).trim());}else if(type===0x004e4942)bin=raw.slice(offset,offset+size);offset+=size;}
  }else doc=JSON.parse(await file.text());
  if(doc?.asset?.version!=='2.0'||!Array.isArray(doc.nodes)||doc.nodes.length>MAX_NODES)throw Error('需要 glTF 2.0，且节点不超过20000个');
  const buffers=[];for(const [i,b]of (doc.buffers||[]).entries()){
    if(!b.uri){if(i!==0||!bin)throw Error('缺少模型二进制缓冲区');buffers.push(bin);}
    else if(/^data:application\/(?:octet-stream|gltf-buffer);base64,/i.test(b.uri)){const value=atob(b.uri.split(',')[1]);if(value.length>MAX_BYTES)throw Error('模型缓冲区过大');buffers.push(Uint8Array.from(value,c=>c.charCodeAt(0)).buffer);}
    else {let uri;try{uri=decodeURIComponent(b.uri);}catch{throw Error('缓冲区文件名无效');}if(/^[a-z]+:|^[/\\]|(?:^|[/\\])\.\.(?:[/\\]|$)/i.test(uri))throw Error('不读取模型中的网络地址或上级目录，请导出单文件GLB');const related=files.find(f=>f.name===uri||f.webkitRelativePath===uri);if(!related)throw Error('请同时选择配套文件：'+uri);buffers.push(await related.arrayBuffer());}
    if(!Number.isInteger(b.byteLength)||b.byteLength<0||b.byteLength>buffers.at(-1).byteLength)throw Error('缓冲区长度与声明不符');
  }
  const warnings=[],shapes=[],nodes=[],active=new Set(),visited=new Set(),cache=new Map();
  function vertices(index){
    if(cache.has(index))return cache.get(index);const a=doc.accessors?.[index];if(!a||a.type!=='VEC3'||a.componentType!==5126||!Number.isInteger(a.count)||a.count<1||a.count>1e7)throw Error('POSITION需要有效的浮点VEC3访问器');
    if(a.sparse)throw Error('暂不支持稀疏POSITION，请重新导出常规GLB');const view=doc.bufferViews?.[a.bufferView],raw=buffers[view?.buffer];if(!raw){warnings.push('部分压缩几何体无法读取，请使用未压缩模型');return [];}
    const start=(view.byteOffset||0)+(a.byteOffset||0),stride=view.byteStride||12,viewEnd=(view.byteOffset||0)+view.byteLength;
    if(!Number.isInteger(start)||start<0||!Number.isInteger(stride)||stride<12||stride>252||!Number.isInteger(view.byteLength)||start+(a.count-1)*stride+12>Math.min(raw.byteLength,viewEnd))throw Error('模型顶点缓冲越界');
    const dv=new DataView(raw),out=[],step=Math.max(1,Math.ceil(a.count/4096));if(step>1)warnings.push('大型网格已抽样为轮廓示意');for(let i=0;i<a.count;i+=step){const p=[0,1,2].map(j=>dv.getFloat32(start+i*stride+j*4,true));if(!p.every(finite))throw Error('顶点包含无效坐标');out.push(p);}cache.set(index,out);return out;
  }
  function walk(index,parent,depth){
    if(!Number.isInteger(index)||!doc.nodes[index]||depth>128||active.has(index)||visited.has(index))throw Error('模型节点层级无效、循环或重复引用');active.add(index);visited.add(index);const n=doc.nodes[index],world=mul(parent,matrix(n)),all=[];
    if(n.skin!==undefined)warnings.push('骨骼与动画按静态姿态处理');
    if(n.mesh!==undefined){const mesh=doc.meshes?.[n.mesh];if(!mesh||!Array.isArray(mesh.primitives))throw Error('缺少引用网格');for(const primitive of mesh.primitives){if(primitive.extensions?.KHR_draco_mesh_compression){warnings.push('Draco压缩网格未投影，请导出未压缩GLB');continue;}if(primitive.attributes?.POSITION===undefined)continue;const ps=vertices(primitive.attributes.POSITION).map(p=>transform(world,p)),projected=ps.map(p=>[p[0],p[2]]),outline=hull(projected);all.push(...projected);if(outline.length>=3){const color=doc.materials?.[primitive.material]?.pbrMetallicRoughness?.baseColorFactor;const fill=Array.isArray(color)&&color.length>=3?'#'+color.slice(0,3).map(v=>Math.max(0,Math.min(255,Math.round(Number(v)*255))).toString(16).padStart(2,'0')).join(''):'#aebda3';shapes.push({points:outline,fill:/^#[0-9a-f]{6}$/.test(fill)?fill:'#aebda3'});}}}
    for(const child of n.children||[]){const result=walk(child,world,depth+1);all.push(...result);if(all.length>12000){const sample=all.filter((_,i)=>i%2===0);all.length=0;all.push(...sample);}}
    if(n.name&&typeof n.name==='string'){const p=all.length?[all.reduce((s,p)=>s+p[0],0)/all.length,all.reduce((s,p)=>s+p[1],0)/all.length]:[world[12],world[14]];nodes.push({id:'node-'+index,name:n.name.slice(0,100),point:p.map(v=>+v.toFixed(5))});}
    active.delete(index);return all;
  }
  const roots=doc.scenes?.[doc.scene??0]?.nodes||doc.nodes.map((_,i)=>i).filter(i=>!doc.nodes.some(n=>n.children?.includes(i)));for(const root of roots)walk(root,ident(),0);
  return finish(shapes,nodes,file.name,'glTF 2.0',warnings);
}
export function analyseOBJ(text,fileName='model.obj',{upAxis='y'}={}){
  if(text.length>MAX_BYTES)throw Error('OBJ超过50MB');const vertices=[],groups=[];let current={name:'',indices:new Set()};groups.push(current);
  for(const raw of text.split(/\r?\n/)){const [kind,...args]=raw.trim().split(/\s+/);if(kind==='v'){const p=args.slice(0,3).map(Number);if(p.length!==3||!p.every(finite))throw Error('OBJ顶点无效');vertices.push(p);if(vertices.length>1e6)throw Error('OBJ顶点过多，请简化模型');}else if(kind==='o'||kind==='g'){current={name:args.join(' ').slice(0,100),indices:new Set()};groups.push(current);if(groups.length>1600)throw Error('OBJ对象过多，请先合并细碎对象');}else if(kind==='f'){for(const ref of args){const v=Number(ref.split('/')[0]),i=v<0?vertices.length+v:v-1;if(!Number.isInteger(i)||i<0||!vertices[i])throw Error('OBJ面索引无效');current.indices.add(i);}}}
  const shapes=[],nodes=[];for(const [i,g]of groups.entries()){const ps=[...g.indices].map(i=>[vertices[i][0],vertices[i][upAxis==='z'?1:2]]),outline=hull(ps);if(outline.length<3)continue;shapes.push({points:outline,fill:'#aebda3'});const x=outline.map(p=>p[0]),y=outline.map(p=>p[1]);if(g.name)nodes.push({id:'obj-'+i,name:g.name,point:[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2]});}
  return finish(shapes,nodes,fileName,'OBJ',['显示静态俯视轮廓，不包含材质贴图和室内细节']);
}
export const normaliseName=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
export function matchNode(name,nodes){const key=normaliseName(name);if(!key)return null;const exact=nodes.filter(n=>normaliseName(n.name)===key);if(exact.length===1)return exact[0];if(exact.length>1)return null;const possible=nodes.filter(n=>{const k=normaliseName(n.name);return key.length>=2&&k.length>=2&&(k.includes(key)||key.includes(k));});return possible.length===1?possible[0]:null;}
function csvRow(line,separator){const fields=[];let value='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===separator&&!quoted){fields.push(value.trim());value='';}else value+=c;}if(quoted)throw Error('地点列表有未闭合的引号');fields.push(value.trim());return fields;}
export function parsePlaceList(text,nodes=[]){
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(lines.length>501)throw Error('每次最多500个地点');if(!lines.length)return nodes.map(n=>({name:n.name,nodeId:n.id,point:n.point,content:'',matched:true}));
  const isCSV=/^(?:name|名称|地点名称)\s*,/i.test(lines[0]),head=isCSV?csvRow(lines.shift(),',').map(s=>s.toLowerCase()):null;
  return lines.map(line=>{let name,target,content,x,y;if(isCSV){const values=csvRow(line,','),cell=(...keys)=>values[head.findIndex(h=>keys.includes(h))]||'';name=cell('name','名称','地点名称');target=cell('node','节点','模型节点');content=cell('content','内容','简介');x=cell('x','经度');y=cell('z','纬度');}else [name,target='',content='']=line.split(/\s*[|｜\t]\s*/);if(!name||name.length>100)throw Error('地点名称不能为空且不能超过100字');if(content.length>10000)throw Error('单个地点内容最多10000字');
    const direct=(target||'').match(/^\s*(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)\s*$/),node=matchNode(target||name,nodes),point=x!==''&&y!==''&&x!==undefined&&y!==undefined?[Number(x),Number(y)]:direct?[+direct[1],+direct[2]]:node?.point;
    if(point&&!point.every(finite))throw Error('地点坐标无效');return {name,content,nodeId:node?.id||'',point:point?[...point]:null,matched:!!point};});
}
export function modelSVG(model,bounds){const [[x,y],[mx,my]]=bounds;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${mx-x} ${my-y}"><rect x="${x}" y="${y}" width="${mx-x}" height="${my-y}" fill="#e9eedf"/>${model.shapes.map(s=>`<polygon points="${s.points.map(p=>p.join(',')).join(' ')}" fill="${/^#[\da-f]{6}$/i.test(s.fill)?s.fill:'#aebda3'}" stroke="#64775b" stroke-width="${Math.max(mx-x,my-y)/1200}" stroke-linejoin="round"/>`).join('')}</svg>`;}
