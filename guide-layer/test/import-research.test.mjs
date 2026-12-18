import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {analyseModel,analyseOBJ,matchNode,parsePlaceList} from '../model-import.js';
import {decideMatch,searchPublic} from '../research.mjs';
import {createGuideServer} from '../server.mjs';
import {createStore} from '../storage.mjs';
import {createResearch} from '../research.mjs';

const excerpt='示例园区的测试介绍，用于验证摘录与来源的对应关系，不是真实历史资料。这个地点可以从地图点击，也可以在附近触发知识卡片。'.repeat(3);
function gltf(overrides={}){
  const f=new Float32Array([0,0,0,4,0,0,4,2,4,0,2,4]),uri='data:application/octet-stream;base64,'+Buffer.from(f.buffer).toString('base64');
  return {asset:{version:'2.0'},buffers:[{uri,byteLength:f.byteLength}],bufferViews:[{buffer:0,byteOffset:0,byteLength:f.byteLength}],accessors:[{bufferView:0,componentType:5126,count:4,type:'VEC3'}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],nodes:[{name:'校园',translation:[10,0,20],children:[1]},{name:'图书馆',mesh:0,translation:[5,0,3]}],scenes:[{nodes:[0]}],scene:0,...overrides};
}
const file=doc=>new File([JSON.stringify(doc)],'model.gltf');
test('model import applies hierarchy and GLB chunks, extracts named positions and rejects unsafe references',async()=>{
  const model=await analyseModel([file(gltf())]);assert.equal(model.shapes.length,1);assert.deepEqual(model.nodes.find(n=>n.name==='图书馆').point,[17,25]);assert.ok(model.bounds[0][0]<15);assert.ok(model.bounds[1][1]>27);
  const doc=gltf(),bytes=Buffer.from(new Float32Array([0,0,0,4,0,0,4,2,4,0,2,4]).buffer);delete doc.buffers[0].uri;let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const length=12+8+json.length+8+bytes.length,glb=Buffer.alloc(length);glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(length,8);glb.writeUInt32LE(json.length,12);glb.writeUInt32LE(0x4e4f534a,16);json.copy(glb,20);glb.writeUInt32LE(bytes.length,20+json.length);glb.writeUInt32LE(0x004e4942,24+json.length);bytes.copy(glb,28+json.length);
  assert.equal((await analyseModel([new File([glb],'scene.glb')])).nodes.length,2);
  const rotated=gltf();rotated.nodes[0].rotation=[0,Math.SQRT1_2,0,Math.SQRT1_2];rotated.nodes[0].scale=[2,1,2];const r=await analyseModel([file(rotated)]);assert.deepEqual(r.nodes.find(n=>n.name==='图书馆').point,[20,6]);
  const cyclic=gltf();cyclic.nodes[1].children=[0];await assert.rejects(analyseModel([file(cyclic)]),/循环/);
  const external=gltf();external.buffers[0].uri='https://attacker.invalid/model.bin';await assert.rejects(analyseModel([file(external)]),/网络地址/);
  external.buffers[0].uri='../private.bin';await assert.rejects(analyseModel([file(external)]),/上级目录/);
  const bad=gltf();bad.accessors[0].count=1000;await assert.rejects(analyseModel([file(bad)]),/越界/);
  await assert.rejects(analyseModel([new File([glb.subarray(0,15)],'bad.glb')]),/无效/);
  const paired=gltf();paired.buffers[0].uri='model.bin';assert.equal((await analyseModel([file(paired),new File([bytes],'model.bin')])).shapes.length,1);
});
test('OBJ and bulk place matching keep unresolved or duplicate names for review',()=>{
  const obj=analyseOBJ('o 大水法\nv 0 0 0\nv 10 0 0\nv 10 0 10\nv 0 0 10\nf -4 -3 -2 -1');assert.equal(obj.nodes[0].name,'大水法');assert.deepEqual(obj.nodes[0].point,[5,5]);
  assert.throws(()=>analyseOBJ('o a\nv 0 0 0\nf 8 1 2'),/索引/);
  const nodes=[{id:'a',name:'大水法',point:[5,5]},{id:'b',name:'入口东',point:[1,2]},{id:'c',name:'入口西',point:[9,2]}];assert.equal(matchNode('大水法',nodes).id,'a');assert.equal(matchNode('入口',nodes),null);
  const rows=parsePlaceList('大水法\n入口\n出口 | 20,30 | 我填写的资料',nodes);assert.deepEqual(rows.map(r=>r.matched),[true,false,true]);assert.equal(rows[2].content,'我填写的资料');
  const csv=parsePlaceList('name,node,x,z,content\n"展亭,东侧",,12,24,"介绍,内容"',nodes);assert.equal(csv[0].name,'展亭,东侧');assert.deepEqual(csv[0].point,[12,24]);assert.equal(csv[0].content,'介绍,内容');
  assert.throws(()=>parsePlaceList('地点 | 1,2 | '+'字'.repeat(10001)),/10000/);
});
test('same-name candidates need confirmation; public provider adapters retain source and timestamp',async()=>{
  const c={title:'图书馆',excerpt:'位于示例园区。'+excerpt,url:'https://example.org/library'};assert.ok(decideMatch('图书馆','示例园区',[c]).selected);assert.equal(decideMatch('图书馆','另一个城市',[c]).selected,null);assert.equal(decideMatch('图书馆','',[c,{...c,url:'https://example.org/second'}]).selected,null);assert.equal(decideMatch('图书馆','',[{...c,disambiguation:true}]).selected,null);
  let requested='';const wiki=await searchPublic({name:'图书馆',context:'示例园区',config:{provider:'wikipedia'},fetcher:async(url)=>{requested=url;return Response.json({query:{pages:[{title:c.title,extract:c.excerpt,fullurl:c.url,pageprops:{}}]}});}});assert.ok(requested.includes('generator=search'));assert.ok(wiki.selected);assert.ok(wiki.candidates[0].retrievedAt);
  let payload;const tavily=await searchPublic({name:'图书馆',context:'示例园区',config:{provider:'tavily',apiKey:'test-secret'},fetcher:async(url,options)=>{assert.equal(url,'https://api.tavily.com/search');payload=JSON.parse(options.body);return Response.json({results:[{title:c.title,content:c.excerpt,url:c.url}]});}});assert.equal(payload.api_key,'test-secret');assert.ok(tavily.selected);assert.ok(!JSON.stringify(tavily).includes('test-secret'));
  await assert.rejects(searchPublic({name:'图书馆',context:'',config:{provider:'tavily'}}),/未配置/);
});
test('research cancellation aborts pending requests and prevents draft writes',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'guide-cancel-')),store=await createStore(path.join(dir,'store.json'));let entered=0;
  const research=await createResearch({store,configFile:path.join(dir,'config.json'),fetcher:(url,{signal})=>new Promise((resolve,reject)=>{entered++;signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});})});
  try{
    const before=store.read().spaces[0].cards.length,j=research.start('demo-garden',{placeIds:['welcome','pavilion']});assert.equal(entered,2);
    assert.throws(()=>research.start('demo-garden',{placeIds:['welcome']}),/已有检索任务/);
    research.cancel('demo-garden',j.id);await research.close();const result=research.get('demo-garden',j.id);assert.equal(result.status,'cancelled');assert.ok(result.items.every(i=>i.status==='cancelled'));assert.equal(store.read().spaces[0].cards.length,before);
  }finally{await research.close();await fs.rm(dir,{recursive:true,force:true});}
});
test('research jobs isolate spaces, persist drafts, require source review, deduplicate and publish explicitly',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'guide-research-')),storeFile=path.join(dir,'data.json');let calls=0;
  const mock=async(url,options)=>{calls++;const term=new URL(url).searchParams.get('gsrsearch');if(term.includes('断网'))throw Error('network');if(term.includes('空地点'))return Response.json({query:{pages:[]}});if(term.includes('同名'))return Response.json({query:{pages:[1,2].map(i=>({title:'同名展亭'+i,extract:excerpt,fullurl:'https://example.org/pavilion'+i}))}});return Response.json({query:{pages:[{title:'图书馆',extract:'示例园区。'+excerpt,fullurl:'https://example.org/library'}]}});};
  const {server}=await createGuideServer({storeFile,researchFetch:mock});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const api=async(route,body,auth=true)=>{const r=await fetch(base+'/api/v1/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(auth?{'X-Guide-Admin':token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};};let token='';token=(await api('admin/session',null,false)).data.token;
  const root='spaces/research-test/admin/';
  const wait=async id=>{for(let i=0;i<100;i++){const j=(await api(root+'research/'+id)).data;if(j.status!=='running')return j;await new Promise(r=>setTimeout(r,10));}throw Error('job timeout');};
  try{
    const bundle={space:{id:'research-test',name:'测试空间',coordinateSystem:'local',center:[0,0],bounds:[[-100,-100],[100,100]],allowedOrigins:[],anchors:[],researchContext:'示例园区',model:{fileName:'test.glb',format:'glTF 2.0',nodeCount:1,shapes:[{points:[[0,0],[10,0],[10,10]],fill:'#aabbcc'}]}},places:['图书馆','同名展亭','断网','空地点'].map((name,i)=>({id:'p'+i,name,point:[i*10,0],radius:20})),cards:[],zones:[]};
    assert.equal((await api('admin/spaces',{bundle,createOnly:true})).status,200);
    assert.equal((await api(root+'research',{placeIds:['p0']},false)).status,403);
    const start=await api(root+'research',{placeIds:bundle.places.map(p=>p.id),context:'示例园区'});assert.equal(start.status,202);let job=await wait(start.data.id);assert.deepEqual(job.items.map(i=>i.status),['ready','review','failed','missing']);assert.equal((await api('spaces/demo-garden/admin/research/'+job.id)).status,404);
    let b=(await api(root+'data')).data;assert.equal(b.cards.length,1);assert.equal((await api('spaces/research-test/bundle',null,false)).data.cards.length,0);assert.equal(b.cards[0].sources[0].url,'https://example.org/library');assert.equal(b.cards[0].status,'draft');assert.ok(b.space.model);
    const chosen=job.items[1].candidates[0];job=(await api(root+'research/'+job.id+'/select',{placeId:'p1',candidateId:chosen.id})).data;assert.equal(job.items[1].status,'ready');assert.equal((await api(root+'research/'+job.id+'/select',{placeId:'p1',candidateId:chosen.id})).status,409);
    const before=calls,again=await api(root+'research',{placeIds:['p0']});assert.equal((await wait(again.data.id)).items[0].status,'duplicate');assert.equal(calls,before);
    b=(await api(root+'data')).data;const id=b.cards[0].id;await api(root+'cards',{...b.cards[0],title:'管理员改过的标题'});const again2=await api(root+'research',{placeIds:['p0']});await wait(again2.data.id);assert.equal((await api(root+'data')).data.cards.find(c=>c.id===id).title,'管理员改过的标题');
    assert.equal((await api(root+'publish',{ids:[id]})).status,200);assert.equal((await api('spaces/research-test/bundle',null,false)).data.cards.length,1);
    assert.equal((await api('admin/research-config',{provider:'tavily',language:'zh',apiKey:'super-secret'})).data.hasKey,true);const settings=(await api('admin/research-config')).data;assert.ok(!JSON.stringify(settings).includes('super-secret'));assert.equal((await fetch(base+'/data/data.json.research.json')).status,404);
    assert.equal((await api('admin/research-config',{provider:'wikipedia',language:'zh',clearKey:true})).data.hasKey,false);
    const missing=await api(root+'research',{placeIds:['p0','p0']});assert.equal(missing.status,400);
    const disk=JSON.parse(await fs.readFile(storeFile,'utf8'));assert.equal(disk.spaces.find(b=>b.space.id==='research-test').cards.length,2);
  }finally{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
