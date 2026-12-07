const assert=require('node:assert/strict');
const {run,diagnose}=require('../source/maintenance-core.js');
const project=()=>({name:'测试项目',ai:{},feishu:{url:'https://example.feishu.cn/docx/abc'}});
const env=(p=project())=>({project:p,skills:['writer','debug'],storage:()=>({ok:true}),assets:async()=>[],get:async path=>path==='/api/health'?{ready:true,skills:{writer:true,debug:true}}:path==='/api/analytics'?{accounts:{},attempts:{}}:{status:'running',stage:'正在生成'}});
(async()=>{
 let steps=[];const e=env(),before=JSON.stringify(e.project),ok=await run(e,{onResult:(r,s)=>steps.push(s.completed)});
 assert.equal(ok.length,7);assert.deepEqual(steps,[1,2,3,4,5,6,7]);assert.equal(JSON.stringify(e.project),before);assert.equal(ok.find(r=>r.id==='feishu').status,'info');
 const offline=env();offline.get=async()=>{throw new TypeError('Failed to fetch')};const fail=await run(offline);assert.equal(fail[0].status,'error');assert.equal(fail.find(r=>r.id==='skills').status,'skip');assert.equal(fail.find(r=>r.id==='accounts').status,'skip');assert.equal(fail.find(r=>r.id==='storage').status,'ok');
 const stale=env();stale.project.ai['copy:脚本']={job:'missing',result:'保留草稿'};stale.get=async path=>{if(path.startsWith('/api/jobs/')){const e=Error('missing');e.status=404;throw e;}return env().get(path);};const staleResult=await run(stale);assert.equal(staleResult.find(r=>r.id==='tasks').status,'warn');assert.equal(stale.project.ai['copy:脚本'].result,'保留草稿');assert.equal(stale.project.ai['copy:脚本'].job,'missing');
 const old=env();old.project.feishu.message='上次同步超时';const oldResult=await run(old);assert.equal(oldResult.find(r=>r.id==='feishu').status,'warn');assert.match(diagnose('飞书失败',oldResult).text,/相关/);assert.equal(diagnose('视频颜色不好看',ok).items.length,7);
 const invalid=env();invalid.project.feishu.url='https://evil-feishu.cn/docx/a';assert.equal((await run(invalid)).find(r=>r.id==='feishu').status,'warn');
 const storageFail=env();storageFail.storage=()=>({ok:false,error:'quota'});assert.equal((await run(storageFail)).find(r=>r.id==='storage').status,'error');
 const controller=new AbortController();let count=0;await assert.rejects(run(env(),{signal:controller.signal,onResult:()=>{count++;controller.abort();}}),e=>e.name==='AbortError');assert.equal(count,1);
 const late=new AbortController();const delayed=env();delayed.get=async()=>{late.abort();return {ready:true}};let delivered=0;await assert.rejects(run(delayed,{signal:late.signal,onResult:()=>delivered++}),e=>e.name==='AbortError');assert.equal(delivered,0);
 console.log('Maintenance: success, offline, stale job, no mutation, historical sync error, invalid URL, storage failure, cancellation and late response passed');
})().catch(e=>{console.error(e);process.exit(1)});
