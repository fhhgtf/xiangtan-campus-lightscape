export const MODEL_LIMIT=50*1024*1024;
const allowed=/\.(?:glb|gltf|bin|obj|mtl|json|png|jpe?g|webp)$/i;
export function validateModelAsset(input){
  if(!input||!Array.isArray(input.files)||!input.files.length||input.files.length>250)throw Error('请选择模型及配套文件（最多250个）');
  const seen=new Set();let total=0;
  const files=input.files.map(f=>{
    if(typeof f.name!=='string'||f.name.length>240||!allowed.test(f.name)||/^[\/\\]|[:\u0000-\u001f]/.test(f.name)||f.name.split(/[\/\\]/).some(v=>!v||v==='..'||v==='.')||seen.has(f.name))throw Error('模型文件名、类型或重复文件无效');
    seen.add(f.name);if(typeof f.data!=='string'||!f.data.length||f.data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(f.data))throw Error('模型文件编码无效');
    total+=f.data.length/4*3-(f.data.endsWith('==')?2:f.data.endsWith('=')?1:0);if(total>MODEL_LIMIT)throw Error('模型和贴图合计不能超过50MB');return {name:f.name,data:f.data};
  });
  if(!files.some(f=>f.name===input.entry&&/\.(?:glb|gltf|obj|json)$/i.test(f.name)))throw Error('缺少3D模型主文件');
  return {version:1,entry:input.entry,upAxis:input.upAxis==='z'?'z':'y',files};
}
export async function packModelFiles(files,{upAxis='y'}={}){
  files=Array.from(files);if(files.reduce((s,f)=>s+f.size,0)>MODEL_LIMIT)throw Error('模型和贴图合计不能超过50MB');
  const entry=files.find(f=>/\.(glb|gltf|obj|json)$/i.test(f.name));if(!entry)throw Error('请选择 GLB、glTF、OBJ 或 Three.js 场景 JSON');
  const packed=[];for(const file of files){const bytes=new Uint8Array(await file.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));packed.push({name:file.webkitRelativePath||file.name,data:btoa(text)});}
  return validateModelAsset({entry:entry.webkitRelativePath||entry.name,upAxis,files:packed});
}
