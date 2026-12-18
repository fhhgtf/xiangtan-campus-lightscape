import * as T from './vendor/three/three.module.js';
import {validateModelAsset} from './model-asset.js';
const bytes=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
const text=data=>new TextDecoder().decode(bytes(data));
const generic=name=>/^(?:mesh|node|object|cube|plane|sphere|cylinder|group|default|scene|collection|立方体|平面|球体|集合)(?:[\s_.\d-]*)$/i.test(name);
export function disposeModel(root){const geometry=new Set(),materials=new Set(),textures=new Set();root?.traverse(o=>{if(o.geometry)geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometry.forEach(g=>g.dispose());}
export async function loadModelAsset(input){
  const asset=validateModelAsset(input),urls=[],warnings=[];
  const resolve=(uri,base=asset.entry)=>{
    let name;try{name=decodeURIComponent(uri);}catch{throw Error('配套资源文件名无效');}
    if(/^data:(?:image\/(?:png|jpeg|webp)|application\/(?:octet-stream|gltf-buffer));base64,/i.test(uri))return uri;
    if(/^[a-z]+:|^[/\\]|(?:^|[/\\])\.\.(?:[/\\]|$)/i.test(name))throw Error('模型资源需要一起导入，不读取模型中的网络或上级路径');
    const relative=(base.includes('/')?base.slice(0,base.lastIndexOf('/')+1):'')+name.replaceAll('\\','/').replace(/^\.\//,'');
    const exact=asset.files.find(f=>f.name===relative||f.name===name),matches=asset.files.filter(f=>f.name.split('/').at(-1)===name.split('/').at(-1)),file=exact||(matches.length===1?matches[0]:null);
    if(!file)throw Error('缺少配套文件：'+name+'，请与模型一起选择');return file;
  };
  const raw=uri=>typeof uri==='string'?bytes(uri.split(',')[1]):bytes(uri.data);
  const textureLoader=new T.TextureLoader();
  async function texture(resource){let url;if(typeof resource==='string')url=resource;else {const ext=resource.name.split('.').at(-1).toLowerCase(),type=ext==='jpg'?'jpeg':ext;url=URL.createObjectURL(new Blob([bytes(resource.data)],{type:'image/'+type}));urls.push(url);}return textureLoader.loadAsync(url);}
  let root;
  try{
    const entry=asset.files.find(f=>f.name===asset.entry);
    if(/\.json$/i.test(asset.entry)){
      const json=JSON.parse(text(entry.data));if(!json.object||!json.metadata||!Array.isArray(json.geometries))throw Error('需要 Three.js 导出的完整场景 JSON，不是地点列表');
      for(const image of json.images||[]){const check=v=>{if(typeof v==='string'&&!/^data:image\/(png|jpeg|webp);base64,/i.test(v))throw Error('场景 JSON 的贴图必须内嵌，请从校园导出或使用 GLB');};if(Array.isArray(image.url))image.url.forEach(check);else check(image.url);}
      root=await new T.ObjectLoader().parseAsync(json);
    }else if(/\.obj$/i.test(asset.entry))root=await loadOBJ(text(entry.data),asset,resolve,texture,warnings);
    else root=await loadGLTF(entry,asset,resolve,raw,texture,urls,warnings);
    if(asset.upAxis==='z'&&/\.(obj|json)$/i.test(asset.entry)){const g=new T.Group();g.rotation.x=-Math.PI/2;g.add(root);root=g;}
    root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true);
    if(box.isEmpty()||![...box.min.toArray(),...box.max.toArray()].every(v=>Number.isFinite(v)&&Math.abs(v)<1e9))throw Error('模型没有有效的立体网格或尺寸超出范围');
    let meshes=0,triangles=0;const nodes=[];
    root.traverse(o=>{
      if(o.isMesh){meshes++;triangles+=Math.floor((o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3)*(o.isInstancedMesh?o.count:1);}
      if(o.name&&!generic(o.name)&&nodes.length<1500){const b=new T.Box3().setFromObject(o,true);if(!b.isEmpty()){const c=b.getCenter(new T.Vector3());nodes.push({id:o.uuid,name:o.name.slice(0,100),point:[c.x,c.z]});}}
    });
    if(!meshes)throw Error('文件不包含可显示的3D网格');
    const size=box.getSize(new T.Vector3()),pad=Math.max(size.x,size.z,1)*.06;
    return {root,asset,meshes,triangles,nodes,box,bounds:[[box.min.x-pad,box.min.z-pad],[box.max.x+pad,box.max.z+pad]],center:[(box.min.x+box.max.x)/2,(box.min.z+box.max.z)/2],fileName:asset.entry.split('/').at(-1),format:/\.obj$/i.test(asset.entry)?'OBJ':/\.json$/i.test(asset.entry)?'Three.js JSON':'glTF 2.0',warnings:[...new Set(warnings)],nodeCount:nodes.length};
  }catch(e){disposeModel(root);throw e;}finally{urls.forEach(u=>URL.revokeObjectURL(u));}
}

async function loadGLTF(entry,asset,resolve,raw,texture,urls,warnings){
  let doc,bin;const data=bytes(entry.data);
  if(/\.glb$/i.test(entry.name)){
    const d=new DataView(data.buffer);if(data.length<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==data.length)throw Error('GLB文件头或长度无效');
    for(let p=12;p<data.length;){if(p+8>data.length)throw Error('GLB分块不完整');const n=d.getUint32(p,true),type=d.getUint32(p+4,true);p+=8;if(n%4||p+n>data.length)throw Error('GLB分块长度无效');if(type===0x4e4f534a)doc=JSON.parse(new TextDecoder().decode(data.subarray(p,p+n)).trim());if(type===0x004e4942)bin=data.slice(p,p+n);p+=n;}
  }else doc=JSON.parse(new TextDecoder().decode(data));
  if(doc?.asset?.version!=='2.0'||!Array.isArray(doc.nodes)||doc.nodes.length>20000)throw Error('需要 glTF 2.0，节点最多20000个');
  const supported=new Set(['KHR_materials_unlit','KHR_texture_transform','KHR_materials_emissive_strength','KHR_mesh_quantization','EXT_mesh_gpu_instancing']);
  for(const ext of doc.extensionsRequired||[])if(!supported.has(ext))throw Error('暂不支持 '+ext+'，请导出未压缩的静态 GLB');
  if(doc.skins?.length)throw Error('请将骨骼模型转为静态场景后导出 GLB');if(doc.animations?.length)warnings.push('显示完整静态场景，动画暂不播放');
  const buffers=(doc.buffers||[]).map((b,i)=>{const v=b.uri?raw(resolve(b.uri)):i===0?bin:null;if(!v||!Number.isInteger(b.byteLength)||b.byteLength<0||b.byteLength>v.length)throw Error('模型缓冲区缺失或长度无效');return v;});
  function view(index){const v=doc.bufferViews?.[index],b=buffers[v?.buffer];if(!b||!Number.isInteger(v.byteLength)||v.byteLength<0||!Number.isInteger(v.byteOffset||0)||(v.byteOffset||0)<0||(v.byteOffset||0)+v.byteLength>b.length)throw Error('模型缓冲区越界');return {v,bytes:b.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)};}
  const types={5120:[Int8Array,'getInt8',1],5121:[Uint8Array,'getUint8',1],5122:[Int16Array,'getInt16',2],5123:[Uint16Array,'getUint16',2],5125:[Uint32Array,'getUint32',4],5126:[Float32Array,'getFloat32',4]},sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},cache=new Map();
  function accessor(index){
    if(cache.has(index))return cache.get(index);const a=doc.accessors?.[index],spec=types[a?.componentType],size=sizes[a?.type];if(!spec||!size||!Number.isInteger(a.count)||a.count<1||a.count>5e6)throw Error('模型顶点访问器无效');
    const [ArrayType,get,width]=spec,values=new ArrayType(a.count*size);
    if(a.bufferView!==undefined){const {v,bytes:b}=view(a.bufferView),d=new DataView(b.buffer,b.byteOffset,b.byteLength),start=a.byteOffset||0,stride=v.byteStride||size*width;if(!Number.isInteger(start)||start<0||!Number.isInteger(stride)||stride<size*width||start+(a.count-1)*stride+size*width>b.length)throw Error('顶点访问器越界');for(let i=0;i<a.count;i++)for(let j=0;j<size;j++)values[i*size+j]=d[get](start+i*stride+j*width,true);}
    if(a.sparse){const s=a.sparse,ispec=types[s.indices?.componentType];if(!ispec||![5121,5123,5125].includes(s.indices.componentType)||!Number.isInteger(s.count)||s.count<0||s.count>a.count)throw Error('稀疏访问器无效');const ib=view(s.indices.bufferView).bytes,vb=view(s.values.bufferView).bytes,iv=new DataView(ib.buffer,ib.byteOffset,ib.length),vv=new DataView(vb.buffer,vb.byteOffset,vb.length);for(let i=0;i<s.count;i++){const k=iv[ispec[1]]((s.indices.byteOffset||0)+i*ispec[2],true);if(k>=a.count)throw Error('稀疏索引越界');for(let j=0;j<size;j++)values[k*size+j]=vv[get]((s.values.byteOffset||0)+(i*size+j)*width,true);}}
    if(!values.every(Number.isFinite))throw Error('顶点数据包含无效数值');const result=new T.BufferAttribute(values,size,a.normalized===true);cache.set(index,result);return result;
  }
  const images=await Promise.all((doc.images||[]).map(async image=>{if(image.uri)return texture(resolve(image.uri));const b=view(image.bufferView).bytes;if(!/^image\/(png|jpeg|webp)$/.test(image.mimeType||''))throw Error('贴图需要 PNG、JPEG 或 WebP');const u=URL.createObjectURL(new Blob([b],{type:image.mimeType}));urls.push(u);return texture(u);}));
  function tex(info,color=false){if(!info)return null;const def=doc.textures?.[info.index],source=images[def?.source];if(!source)throw Error('贴图引用无效');const t=source.clone(),s=doc.samplers?.[def.sampler]||{},wrap={33071:T.ClampToEdgeWrapping,33648:T.MirroredRepeatWrapping,10497:T.RepeatWrapping},filter={9728:T.NearestFilter,9729:T.LinearFilter,9984:T.NearestMipmapNearestFilter,9985:T.LinearMipmapNearestFilter,9986:T.NearestMipmapLinearFilter,9987:T.LinearMipmapLinearFilter};t.flipY=false;t.wrapS=wrap[s.wrapS]||T.RepeatWrapping;t.wrapT=wrap[s.wrapT]||T.RepeatWrapping;if(filter[s.magFilter])t.magFilter=filter[s.magFilter];if(filter[s.minFilter])t.minFilter=filter[s.minFilter];t.channel=info.texCoord||0;const x=info.extensions?.KHR_texture_transform;if(x){if(x.offset)t.offset.fromArray(x.offset);if(x.scale)t.repeat.fromArray(x.scale);if(x.rotation)t.rotation=x.rotation;if(x.texCoord!==undefined)t.channel=x.texCoord;}if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;}
  const materials=(doc.materials||[]).map(m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],unlit=!!m.extensions?.KHR_materials_unlit,mat=unlit?new T.MeshBasicMaterial():new T.MeshStandardMaterial();mat.name=m.name||'';mat.color.fromArray(c);mat.opacity=c[3];mat.transparent=m.alphaMode==='BLEND';mat.alphaTest=m.alphaMode==='MASK'?(m.alphaCutoff??.5):0;mat.side=m.doubleSided?T.DoubleSide:T.FrontSide;mat.map=tex(p.baseColorTexture,true);if(!unlit){mat.metalness=p.metallicFactor??1;mat.roughness=p.roughnessFactor??1;mat.metalnessMap=mat.roughnessMap=tex(p.metallicRoughnessTexture);mat.normalMap=tex(m.normalTexture);if(m.normalTexture?.scale!==undefined)mat.normalScale.setScalar(m.normalTexture.scale);mat.aoMap=tex(m.occlusionTexture);mat.aoMapIntensity=m.occlusionTexture?.strength??1;mat.emissive.fromArray(m.emissiveFactor||[0,0,0]);mat.emissiveMap=tex(m.emissiveTexture,true);mat.emissiveIntensity=m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1;}return mat;});
  const fallback=new T.MeshStandardMaterial({color:0xc5ccca,metalness:0,roughness:.85}),meshCache=new Map();
  function mesh(index){if(meshCache.has(index))return meshCache.get(index).clone(true);const def=doc.meshes?.[index];if(!def?.primitives?.length)throw Error('模型网格引用无效');const group=new T.Group();group.name=def.name||'';
    for(const p of def.primitives){if(p.extensions?.KHR_draco_mesh_compression)throw Error('请导出未压缩GLB，当前不包含Draco解码器');const geometry=new T.BufferGeometry(),names={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',COLOR_0:'color',TANGENT:'tangent'};for(const [key,i]of Object.entries(p.attributes||{}))if(names[key])geometry.setAttribute(names[key],accessor(i));if(!geometry.attributes.position)throw Error('网格缺少位置顶点');if(p.indices!==undefined){const a=accessor(p.indices);if(a.itemSize!==1||!a.array.every(v=>Number.isInteger(v)&&v>=0&&v<geometry.attributes.position.count))throw Error('网格面索引越界');geometry.setIndex(a);}
      const mode=p.mode??4;if([5,6].includes(mode)){const src=geometry.index?.array||Array.from({length:geometry.attributes.position.count},(_,i)=>i),idx=[];for(let i=2;i<src.length;i++)if(mode===6)idx.push(src[0],src[i-1],src[i]);else idx.push(src[i-2+(i%2)],src[i-1-(i%2)],src[i]);geometry.setIndex(idx);}else if(mode!==4)throw Error('当前沙盘导入需要三角面网格');
      if(!geometry.attributes.normal)geometry.computeVertexNormals();const mat=(materials[p.material]||fallback).clone();if(geometry.attributes.color)mat.vertexColors=true;const object=new T.Mesh(geometry,mat);group.add(object);}
    meshCache.set(index,group);return group.clone(true);}
  const active=new Set(),visited=new Set();
  function node(index,depth=0){const n=doc.nodes[index];if(!Number.isInteger(index)||!n||depth>128||active.has(index)||visited.has(index))throw Error('模型节点循环或重复引用');active.add(index);visited.add(index);const g=new T.Group();g.name=n.name||'';
    if(n.matrix){if(n.matrix.length!==16||!n.matrix.every(Number.isFinite))throw Error('节点矩阵无效');g.matrix.fromArray(n.matrix);g.matrix.decompose(g.position,g.quaternion,g.scale);}else {for(const [key,size]of [['translation',3],['rotation',4],['scale',3]])if(n[key]&&(n[key].length!==size||!n[key].every(Number.isFinite)))throw Error('节点变换无效');if(n.translation)g.position.fromArray(n.translation);if(n.rotation)g.quaternion.fromArray(n.rotation).normalize();if(n.scale)g.scale.fromArray(n.scale);}
    if(n.mesh!==undefined){const base=mesh(n.mesh),inst=n.extensions?.EXT_mesh_gpu_instancing?.attributes;if(inst){const attrs=Object.fromEntries(Object.entries(inst).map(([k,v])=>[k,accessor(v)])),count=Object.values(attrs)[0]?.count;if(!count||Object.values(attrs).some(a=>a.count!==count))throw Error('实例数量无效');base.updateMatrixWorld(true);base.traverse(o=>{if(!o.isMesh)return;const im=new T.InstancedMesh(o.geometry,o.material,count),dummy=new T.Object3D();for(let i=0;i<count;i++){dummy.position.set(0,0,0);dummy.quaternion.identity();dummy.scale.set(1,1,1);if(attrs.TRANSLATION)dummy.position.fromBufferAttribute(attrs.TRANSLATION,i);if(attrs.ROTATION)dummy.quaternion.fromArray(attrs.ROTATION.array,i*4);if(attrs.SCALE)dummy.scale.fromBufferAttribute(attrs.SCALE,i);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix.clone().multiply(o.matrixWorld));}g.add(im);});}else g.add(base);}
    for(const c of n.children||[])g.add(node(c,depth+1));active.delete(index);return g;}
  const root=new T.Group(),roots=doc.scenes?.[doc.scene??0]?.nodes||doc.nodes.map((_,i)=>i).filter(i=>!doc.nodes.some(n=>n.children?.includes(i)));for(const i of roots)root.add(node(i));images.forEach(t=>t.dispose());return root;
}

async function loadOBJ(source,asset,resolve,texture,warnings){
  const positions=[],uvs=[],normals=[],groups=[],materials=new Map();let current={name:'',material:'',p:[],uv:[],n:[]};groups.push(current);let objectName='';
  const split=()=>{current={name:objectName,material:current.material,p:[],uv:[],n:[]};groups.push(current);};
  for(const raw of source.split(/\r?\n/)){const [kind,...args]=raw.trim().split(/\s+/);if(['v','vn','vt'].includes(kind)){const count=kind==='vt'?2:3,p=args.slice(0,count).map(Number);if(p.length!==count||!p.every(Number.isFinite))throw Error('OBJ顶点数据无效');(kind==='v'?positions:kind==='vt'?uvs:normals).push(p);}else if(kind==='o'||kind==='g'){objectName=args.join(' ');split();}else if(kind==='usemtl'){split();current.material=args.join(' ');}else if(kind==='mtllib'){
      const file=resolve(args.join(' '));let m=null;for(const line of text(file.data).split(/\r?\n/)){const [k,...a]=line.trim().split(/\s+/);if(k==='newmtl'){m=new T.MeshStandardMaterial({color:0xcccccc,roughness:.8,metalness:0,side:T.DoubleSide});m.name=a.join(' ');materials.set(m.name,m);}else if(m){if(k==='Kd')m.color.fromArray(a.slice(0,3).map(Number));if(k==='d'||k==='Tr'){m.opacity=k==='Tr'?1-Number(a[0]):Number(a[0]);m.transparent=m.opacity<1;}if(k==='map_Kd'){if(a[0]?.startsWith('-'))throw Error('MTL贴图选项请先烘焙后导出GLB');m.map=await texture(resolve(a.join(' '),file.name));m.map.colorSpace=T.SRGBColorSpace;}}}
    }else if(kind==='f'){if(args.length<3)throw Error('OBJ面至少需要三个顶点');const refs=args.map(a=>a.split('/').map(Number));for(let j=2;j<refs.length;j++)for(const ref of [refs[0],refs[j-1],refs[j]]){for(const [i,list,target,count]of [[0,positions,current.p,3],[1,uvs,current.uv,2],[2,normals,current.n,3]]){if(!ref[i]&&i>0)continue;const index=ref[i]<0?list.length+ref[i]:ref[i]-1,p=list[index];if(!Number.isInteger(index)||!p)throw Error('OBJ面索引无效');target.push(...p.slice(0,count));}}}}
  const root=new T.Group();for(const g of groups){if(!g.p.length)continue;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(g.p,3));if(g.uv.length===g.p.length/3*2)geometry.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));if(g.n.length===g.p.length)geometry.setAttribute('normal',new T.Float32BufferAttribute(g.n,3));else geometry.computeVertexNormals();const mesh=new T.Mesh(geometry,materials.get(g.material)||new T.MeshStandardMaterial({color:0xbfcac8,roughness:.85,metalness:0,side:T.DoubleSide}));mesh.name=g.name;root.add(mesh);}if(!materials.size)warnings.push('OBJ未附MTL，使用中性材质；带贴图建议导出GLB');return root;
}
