/* Primary writing journey; existing drafts and auxiliary tools remain intact. */
(()=>{
const base=renderSkillPanel, pending=new Set(), syncing=new Map();
window.StudioWriterFlow={isBusy:id=>pending.has(id)||syncing.has(id)};
const feishu=p=>(p.feishu??={url:'',message:''});
const originalBrief=makeBrief;
makeBrief=function(p,k,d){const b=originalBrief(p,k,d);if(k.startsWith('copy:')){const order=['copy:选题','copy:大纲','copy:脚本'];b.upstream=b.upstream.filter(v=>k==='copy:脚本'?v.page==='copy:大纲':k==='copy:大纲'&&!d.references?.length&&v.page==='copy:选题');b.project={name:p.name};b.notes='';b.workflow={};if(k==='copy:大纲')b.outputFormat='只输出 Markdown 表格：编号｜段落｜内容要点｜画面思路，每个段落一行。不要在表格外另写正文。';if(k==='copy:脚本')b.outputFormat='只输出 Markdown 表格：编号｜口播｜画面说明，每个镜头一行，口播完整，不要在表格外另写正文。';b.materials=[d.references?.length?'本次选中参考：'+JSON.stringify(d.references):'',d.materials||''].filter(Boolean).join('\n\n');}return b;};
function fold(parent,nodes,title){const d=document.createElement('details');d.className='writer-extra';if(title==='导出与历史版本'||title==='项目背景'||title==='补充选题方向')d.classList.add('retired-auxiliary');const s=document.createElement('summary');s.textContent=title;d.append(s);nodes.filter(Boolean).forEach(n=>d.append(n));parent.append(d);return d;}
renderSkillPanel=function(){
 base();if(role.id!=='copy')return;
 const p=project(),d=currentDraft(),k=pageKey(),topic=tab==='选题',script=tab==='脚本';
 skillBox.classList.add('writer-flow');
 const bar=document.createElement('div');bar.className='writer-primary';bar.innerHTML=`<button id="writerNext" class="solid">${topic?'继续写大纲 →':script?'一键整理同步到飞书':'继续生成脚本 →'}</button>`;skillBox.prepend(bar);
 const primary=$('writerNext');primary.disabled=!!d.job||!!d.submitting||pending.has(state.active)||syncing.has(state.active);if(d.job)primary.textContent='正在生成'+tab+'…';
 primary.onclick=script?sync:()=>advance(topic?'大纲':'脚本');
 if(!topic&&d.error&&!d.result&&d.request&&!d.job){primary.textContent='重试生成'+tab+' →';primary.onclick=runSkill;}
 skillBox.querySelector('.next-step')?.remove();
 const req=skillBox.querySelector('.request-column'),res=skillBox.querySelector('.result-column');
 const secondary=fold(req,[skillBox.querySelector('.ai-materials'),skillBox.querySelector('.connection-details')],'参考资料');
 if(topic){
  skillBox.querySelector('.topic-source b').textContent='本期选题';$('browseTopics').textContent='打开选题库';$('topicSourceState').hidden=true;
  skillBox.querySelector('.field-label').textContent='这期想法（选填）';$('aiRequest').placeholder='从选题库选好内容，就可以直接继续。也可以补充你的角度、受众或要求。';
  $('runSkill').classList.remove('solid');$('runSkill').textContent=d.job?'正在生成…':'先帮我想 5 个选题';
  $('runSkill').onclick=()=>{if(!buildMaterials(d).trim()){secondary.open=true;$('aiMaterials').closest('details').open=true;toast('先选择选题参考，或补充资料');$('aiMaterials').focus();return;}if(!d.request.trim()){d.request='根据我选中的资料，给出5个适合我的视频选题备选。';save();}runSkill();};
  if(!d.result&&!d.job)res.hidden=true;
 }else{
  const options=fold(skillBox,[req],'修改生成要求 / 重新生成');options.classList.add('writer-regenerate');
  $('runSkill').classList.remove('solid');if(!d.job)$('runSkill').textContent='重新生成'+tab;
  $('resultBox').hidden=false;skillBox.querySelector('.result-empty').hidden=true;
  $('aiResult').placeholder=d.job?'正在生成…':'等待生成草稿';
  const status=$('aiStatus');bar.after(status);const cancel=$('cancelSkill');if(d.job&&cancel)status.after(cancel);
  res.querySelector('.field-label').textContent=tab+'草稿';
 }
 const foot=skillBox.querySelector('.result-footer');if(foot)fold(res,[foot,skillBox.querySelector('.ai-history')],'导出与历史版本');
 const wf=$('workflowPanel');if(wf){if(script)wf.remove();else{const extras=fold(skillBox,[wf],topic?'项目背景':'补充选题方向');extras.classList.add('writer-workflow');}}
 if(!topic){
 const f=feishu(p),box=document.createElement('div');box.className='writer-delivery';box.innerHTML='<label for="feishuUrl">飞书交付文档</label><input id="feishuUrl" type="url" placeholder="粘贴飞书文档链接"><p id="feishuStatus" role="status"></p>';
 if(script)bar.after(box);else skillBox.append(box);
 $('feishuUrl').value=f.url;$('feishuUrl').disabled=syncing.has(state.active);$('feishuUrl').oninput=e=>{f.url=e.target.value;f.message='';save();};const resultInput=$('aiResult'),saveInput=resultInput.oninput;resultInput.oninput=e=>{saveInput(e);if(f.syncedAt){f.message='内容已修改，待重新同步';$('feishuStatus').textContent=f.message;save();}};$('feishuStatus').textContent=f.message||'';
 if(!script){const btn=document.createElement('button');btn.textContent='整理同步到飞书';btn.onclick=sync;btn.disabled=syncing.has(state.active);box.append(btn);}
 }
 if(!topic)StudioWriterTables.mount(d,script?'script':'outline');
 if(syncing.has(state.active)){primary.textContent='正在同步飞书…';const op=syncing.get(state.active),btn=document.createElement('button');btn.className='generation-cancel';btn.id='cancelFeishu';btn.textContent=op.cancelling?'正在取消…':'取消同步';btn.disabled=!!op.cancelling;btn.onclick=async()=>{op.cancelling=true;renderSkillPanel();try{await bridge('/api/feishu/'+op.id+'/cancel',{});}catch(e){toast('取消未确认：'+e.message);op.cancelling=false;renderSkillPanel();}};bar.append(btn);}
};
async function advance(next){
 const pid=state.active,p=project(),source=currentDraft();if(pending.has(pid)||source.job||source.submitting)return;
 const topic=tab==='选题',chosen=(source.references||[]).map(r=>r.title).join('；');
 if(topic&&!source.references?.length&&!source.request.trim()&&!chosen.trim()){toast('先从选题库选择内容，或写下这期想做什么');$('aiRequest').focus();return;}
 if(!topic&&!source.result.trim()){toast('先生成或填写大纲');$('aiResult').focus();return;}
 pending.add(pid);
 try{
 const target=draftAt(p,'copy:'+next);if(target.job||target.submitting){tab=next;renderTabs();renderPage();return;}
 target.request=topic?'请使用 huangbai-script，基于已选选题和本期想法直接写出一份视频大纲。以本次选中的参考标题和内容为准，旧的选题候选不代表本期主题。若提供多条参考，请整合成一期，不要再给选题列表。\n本期想法：'+source.request+'\n指定方向：'+chosen:'请使用 huangbai-script，把当前已经修改确认的大纲写成完整视频脚本。按编号｜口播｜画面说明组织，直接交付可修改的逐字稿。\n本期要求：'+draftAt(p,'copy:选题').request;
 target.references=structuredClone(source.references||[]);target.materials=source.materials||'';save();tab=next;renderTabs();renderPage();$('deskScroll').scrollTop=0;await runSkill();
 }finally{pending.delete(pid);if(state.active===pid)renderSkillPanel();}
}
async function sync(){
 const pid=state.active,p=project(),f=feishu(p);if(syncing.has(pid))return;
 const outline=draftAt(p,'copy:大纲').result,script=draftAt(p,'copy:脚本').result;
 if(!f.url.trim()){toast('先粘贴飞书文档链接');$('feishuUrl')?.focus();return;}
 if(!outline.trim()||!script.trim()){toast('大纲和脚本都完成后，再一起同步');return;}
 const outlineTable=StudioWriterTables.serialize(StudioWriterTables.parse(outline,'outline')),scriptTable=StudioWriterTables.serialize(StudioWriterTables.parse(script,'script'));
 const op={id:crypto.randomUUID().replaceAll('-','')};syncing.set(pid,op);f.message='正在整理并同步…';save();renderSkillPanel();
 try{const r=await fetch(STUDIO_BRIDGE.url+'/api/feishu/sync',{method:'POST',headers:{'X-Studio-Token':STUDIO_BRIDGE.token,'Content-Type':'application/json'},body:JSON.stringify({url:f.url,projectId:pid,name:p.name,outline:outlineTable,script:scriptTable,requestId:op.id}),signal:AbortSignal.timeout(300000)});const j=await r.json();if(!r.ok)throw Error(j.error||'同步失败');f.message='已同步大纲与脚本 · '+new Date().toLocaleTimeString();f.syncedAt=Date.now();}
 catch(e){f.message='未确认同步成功：'+(e.message==='Failed to fetch'?'请启动本机工作台服务后重试。':e.message);}
 finally{syncing.delete(pid);save();if(state.active===pid&&role.id==='copy')renderSkillPanel();}
}
})();
