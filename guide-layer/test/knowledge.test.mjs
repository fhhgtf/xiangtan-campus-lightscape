import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createGuideServer} from '../server.mjs';
import {searchCards} from '../core.js';

test('knowledge is independent, persists, validates references and only projects published entries',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'guide-kb-')),file=path.join(dir,'guide.json');let service=await createGuideServer({storeFile:file}),server=service.server;
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let base='http://127.0.0.1:'+server.address().port,token='';
  const api=async(route,body,auth=true)=>{const r=await fetch(base+'/api/v1/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(auth?{'X-Guide-Admin':token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};};
  try{
    token=(await api('admin/session')).data.token;
    assert.equal((await api('admin/knowledge',null,false)).status,403);
    assert.equal((await api('admin/knowledge')).data.entries.length,0);
    const subject=(await api('admin/knowledge/subjects',{id:'library-profile',name:'地点正式名称',aliases:['别名甲'],notes:'内部备注不可公开',bindings:[{spaceId:'demo-garden',placeId:'welcome'}]})).data;
    assert.equal(subject.id,'library-profile');
    assert.equal((await api('admin/knowledge/subjects',{name:'重复绑定',bindings:subject.bindings})).status,409);
    assert.equal((await api('admin/knowledge/subjects',{name:'无效地点',bindings:[{spaceId:'demo-garden',placeId:'missing'}]})).status,400);
    const source=(await api('admin/knowledge/sources',{id:'source-manual',title:'用户原始资料',notes:'来源内部备注',kind:'book'})).data;
    const draft={id:'entry-manual',subjectId:subject.id,title:'待补充的条目',category:'建筑结构',sourceIds:[source.id],status:'draft',body:''};
    assert.equal((await api('admin/knowledge/entries',draft)).status,200);
    assert.equal((await api('knowledge?q=别名甲',null,false)).data.entries.length,0);
    assert.equal((await api('admin/knowledge/entries',{...draft,status:'published'})).status,400);
    assert.equal((await api('admin/knowledge/entries',{...draft,sourceIds:['missing']})).status,400);
    assert.equal((await api('admin/knowledge/entries',{...draft,status:'published',body:'用户自行录入的正文',verification:'referenced'})).status,200);
    const result=(await api('knowledge?spaceId=demo-garden&placeId=welcome&q=别名甲',null,false)).data;
    assert.equal(result.entries.length,1);assert.ok(!JSON.stringify(result).includes('内部备注'));
    assert.equal((await api('knowledge?spaceId=geo-walk&q=别名甲',null,false)).data.entries.length,0);
    const bundle=(await api('spaces/demo-garden/bundle',null,false)).data,kbCard=bundle.cards.find(c=>c.knowledgeEntryId===draft.id);assert.equal(kbCard.body,'用户自行录入的正文');assert.equal(searchCards(bundle.cards,{query:'别名甲'}).length,1);
    assert.equal((await api('admin/knowledge/remove',{kind:'sources',id:source.id})).status,409);
    assert.equal((await api('admin/knowledge/remove',{kind:'subjects',id:subject.id})).status,409);
    const backup=(await api('admin/knowledge')).data;
    assert.equal((await api('admin/knowledge/import',{...backup,entries:[{...draft,subjectId:'missing'}]})).status,400);
    assert.equal((await api('admin/knowledge')).data.entries.length,1);
    assert.equal((await api('admin/knowledge/subjects',{...subject,bindings:[]})).status,200);
    assert.equal((await api('spaces/demo-garden/bundle')).data.cards.filter(c=>c.knowledgeEntryId).length,0);
    assert.equal((await api('admin/knowledge')).data.entries.length,1);
    assert.equal((await api('admin/knowledge/import',backup)).status,200);
    await new Promise(r=>server.close(r));service=await createGuideServer({storeFile:file});server=service.server;await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;token=(await api('admin/session')).data.token;
    assert.equal((await api('admin/knowledge')).data.entries[0].body,'用户自行录入的正文');
    assert.equal((await fetch(base+'/data/guide.json.knowledge.json')).status,404);
    assert.equal((await fetch(base+'/knowledge')).status,200);
  }finally{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
