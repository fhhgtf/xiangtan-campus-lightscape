import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createSpatialApi} from './server/spatial-api.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.argv[2]||4173);
const host=process.argv.includes('--lan')?'0.0.0.0':'127.0.0.1';
const api=await createSpatialApi({root,storeFile:process.env.CAMPUS_DATA_FILE});
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Use a port between 1024 and 65535.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(await api(req,res,url))return;
  let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
  const relative=path.relative(root,file);
  if(relative.startsWith('..')||path.isAbsolute(relative)||relative.split(path.sep).some(part=>part.startsWith('.'))||['data','server','checks','exports','deliverables','guide-layer'].includes(relative.split(path.sep)[0].toLowerCase())){res.writeHead(403);res.end('Forbidden');return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end('Method not allowed');return;}
  if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
  const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
}).on('error',error=>{console.error(error.code==='EADDRINUSE'?`Port ${port} is busy. Try: node serve.mjs ${port+1}`:error.message);process.exitCode=1;}).listen(port,host,()=>console.log(`Campus: http://127.0.0.1:${port}/index.html\nKnowledge admin: http://127.0.0.1:${port}/knowledge-admin.html${host==='0.0.0.0'?'\nLAN sharing enabled; use this computer LAN IP on other devices. GPS on mobile requires HTTPS.':''}`));
