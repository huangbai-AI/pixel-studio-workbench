/* Read-only diagnostics. Dependency injection keeps checks testable without local services. */
(function(root){
 const titles={service:'本机服务',skills:'Skill 文件',storage:'草稿保存',tasks:'生成任务',feishu:'飞书交付',assets:'页面素材',accounts:'账号数据'};
 const action=(page,label)=>({page,label});
 const skillNames={writer:'文案 · huangbai-script',cover:'封面与发布 · tp-codex-cover-and-copy',image:'图片 · imagegen',edit:'剪辑 · HyperFrames',sheet:'数据分析 · Spreadsheets',debug:'排查 · systematic-debugging'};
 const errorText=e=>e?.status===403?'连接凭证不匹配，请从桌面启动快捷方式重新打开工作台。':e?.name==='TimeoutError'?'本机服务响应超时，请确认桌面启动窗口仍在运行。':e?.message==='Failed to fetch'?'无法连接本机服务，请先运行桌面的“启动像素工作室”。':String(e?.message||'未取得检查结果');
 function explain(result){return result.status==='error'?'异常':result.status==='warn'?'需处理':result.status==='skip'?'未检查':result.status==='info'?'提示':'通过';}
 function diagnose(question,results){
  const q=question.trim();let focus=[];
  if(/飞书|同步|文档/.test(q))focus.push('feishu');
  if(/数据|抖音|小红书|账号|复盘/.test(q))focus.push('accounts');
  if(/生成|超时|限流|不动|脚本|大纲|卡住|取消/.test(q))focus.push('tasks','skills','service');
  if(/保存|丢|草稿/.test(q))focus.push('storage');
  if(/图片|素材|画面|加载|封面/.test(q))focus.push('assets','tasks');
  if(/连接|服务|启动|网络/.test(q))focus.push('service');
  const matches=results.filter(r=>!focus.length||focus.includes(r.id)||r.id==='service'&&['error','warn'].includes(r.status));
  const feishu=matches.find(r=>r.id==='feishu');
  if(focus.includes('feishu')&&feishu?.message==='尚未设置飞书交付文档。')return {text:'当前项目还没有飞书交付链接。请打开脚本页，填写文档链接后再同步。',items:[feishu]};
  const faults=matches.filter(r=>['error','warn'].includes(r.status));
  if(!q)return {text:results.some(r=>r.status==='skip')?'检查完成，部分项目尚未取得结果。':faults.length?`检查完成，发现 ${faults.length} 项需要处理。`:'检查完成，已检查项目未发现阻塞问题。',items:faults};
  return {text:faults.length?'找到与描述相关的检查项，请按下方证据处理。':focus.length?'当前可检查的项目没有给出明确故障原因；下方保留相关结果，方便继续核对。':'这段描述暂未匹配具体检查类别，已完成通用检查。可以补充出错的岗位、操作和报错文字。',items:matches};
 }
 async function run(env,{signal,onResult=()=>{},onStep=()=>{}}={}){
  const results=[];let health=null,serviceOK=false;const p=env.project;
  const checkAbort=()=>{if(signal?.aborted)throw new DOMException('检查已取消','AbortError');};
  const steps=[
   ['service',async()=>{health=await env.get('/api/health',signal);serviceOK=true;return {status:health.ready?'ok':'error',message:health.ready?'本机服务已响应，Codex 命令可用。':'本机服务已响应，但未找到可用的 Codex 命令。',evidence:['此项检查服务连接与命令可用性，不调用生成任务。'],actions:[]};}],
   ['skills',async()=>{if(!serviceOK)return {status:'skip',message:'服务未连接，暂时无法检查 Skill 文件。'};const required=[...new Set(env.skills)],missing=required.filter(k=>health.skills?.[k]!==true);return {status:missing.length?'warn':'ok',message:missing.length?`${missing.length} 个 Skill 文件不可用。`:`${required.length} 个所需 Skill 文件均可读取。`,evidence:(missing.length?missing:required).map(k=>skillNames[k]||k)};}],
   ['storage',async()=>{const storage=env.storage();return {status:storage.ok?'ok':'error',message:storage.ok?'当前浏览器可以写入并读回数据。':'当前浏览器无法保存新内容。',evidence:storage.ok?[`当前项目保留 ${Object.values(p.ai||{}).filter(d=>d.result).length} 份生成草稿。`]:[storage.error||'浏览器存储不可用；请勿清除现有数据。']};}],
   ['tasks',async()=>{
    const entries=Object.entries(p.ai||{}),active=entries.filter(([,d])=>d.job),issues=[],actions=[],notes=[];let incomplete=false;
    for(const [page,d]of entries){if(d.error&&!d.job){issues.push(`${page} · 已保存的上次错误：${d.error}`);if(!page.startsWith('dev:'))actions.push(action(page,'前往处理'));}}
    for(const [page,d]of active.slice(0,12)){checkAbort();if(!serviceOK){notes.push(page+' · 服务未连接，任务状态未核对');incomplete=true;continue;}try{const job=await env.get('/api/jobs/'+encodeURIComponent(d.job),signal);if(['error','cancelled'].includes(job.status))issues.push(`${page} · ${job.error||job.status}`);else notes.push(`${page} · ${job.stage||job.status||'状态未返回'}`);if(!page.startsWith('dev:'))actions.push(action(page,'查看任务'));}catch(e){checkAbort();if(e.status===404)issues.push(`${page} · 任务编号在服务中不存在，请回到原页恢复状态。`);else {notes.push(`${page} · ${errorText(e)}`);incomplete=true;}if(!page.startsWith('dev:'))actions.push(action(page,'查看任务'));}}
    if(active.length>12){incomplete=true;notes.push(`还有 ${active.length-12} 个任务未检查。`);}
    const pending=entries.filter(([,d])=>d.submitting&&!d.job);if(pending.length){incomplete=true;notes.push(`${pending.length} 个请求仍在提交，尚未取得任务编号。`);}
    return {status:issues.length?'warn':incomplete?'skip':active.length?'info':'ok',message:issues.length?`${issues.length} 条任务异常或历史错误需要核对。`:incomplete?'部分任务状态未核对完成。':active.length?`${active.length} 个任务已查询状态。`:'当前项目没有正在生成的任务。',evidence:[...issues,...notes],actions};
   }],
   ['feishu',async()=>{
    const f=p.feishu||{},actions=[action('copy:脚本','打开飞书交付')];if(!f.url?.trim())return {status:'info',message:'尚未设置飞书交付文档。',actions};
    let valid=false;try{const u=new URL(f.url);valid=u.protocol==='https:'&&/(^|\.)(feishu\.cn|larksuite\.com)$/.test(u.hostname)&&/^\/(docx|wiki)\//.test(u.pathname);}catch{}
    if(!valid)return {status:'warn',message:'文档链接格式不符合飞书文档或知识库链接，请检查。',actions};
    const error=/失败|错误|超时|限流|未连接|权限|取消|异常/.test(f.message||'');return {status:error?'warn':'info',message:error?'上次飞书同步记录中有需要处理的信息。':'交付链接格式有效，尚未验证实时权限。',evidence:[...(f.message?['已保存的同步记录：'+f.message]:[]),`大纲 ${p.ai?.['copy:大纲']?.result?.length||0} 字符 · 脚本 ${p.ai?.['copy:脚本']?.result?.length||0} 字符`,'检查不会写入飞书；可回到脚本页核对链接并同步。'],actions};
   }],
   ['assets',async()=>{const missing=await env.assets(signal);return {status:missing.length?'warn':'ok',message:missing.length?`${missing.length} 项界面素材无法加载。`:'五个岗位的界面头像可以加载。',evidence:missing,actions:missing.length?[action('cut:剪辑','查看素材匹配')]:[]};}],
   ['accounts',async()=>{if(!serviceOK)return {status:'skip',message:'服务未连接，无法读取账号同步记录。'};const data=await env.get('/api/analytics',signal),accounts=Object.values(data.accounts||{}),bad=Object.entries(data.attempts||{}).filter(([,x])=>x.status&&x.status!=='ready');return {status:bad.length?'warn':'info',message:bad.length?'上次账号更新有未完成项。':accounts.length?`已保存 ${accounts.length} 个账号的数据。`:'尚未读取账号后台数据。',evidence:[...bad.map(([k,x])=>`${k==='douyin'?'抖音':k==='xiaohongshu'?'小红书':k} · 上次更新：${x.message||x.status}`),'记录不代表当前登录状态；到数据页更新可重新核对。'],actions:[action('ops:数据分析','打开账号数据')]};}]
  ];
  for(const [id,fn]of steps){checkAbort();onStep({id,title:titles[id],completed:results.length,total:steps.length});let value;
   try{value=await fn();}catch(e){checkAbort();value={status:id==='service'?'error':'skip',message:errorText(e),actions:[]};}
   checkAbort();const result={id,title:titles[id],evidence:[],actions:[],...value};results.push(result);onResult(result,{completed:results.length,total:steps.length});
  }
  return results;
 }
 const api={run,diagnose,explain};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.StudioMaintenanceCore=api;
})(globalThis);
