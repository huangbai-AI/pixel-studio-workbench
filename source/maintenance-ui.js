/* Skill creation and reuse inside the existing olive terminal. */
(()=>{
 const base=renderSkillPanel,watchers=new Set();
 const model=()=>project().skillStudio||(project().skillStudio={mode:'create',request:'',skillName:'',draft:'',result:'',job:null,status:'准备就绪',progress:0,events:[]});
 const visible=m=>$('devTerminal')&&role.id==='dev'&&model()===m;
 function event(m,text){if(m.events.at(-1)?.text===text)return;m.events.push({time:new Date().toLocaleTimeString('zh-CN',{hour12:false}),text});m.events=m.events.slice(-20);}
 function report(m,error){m.status=error.message||String(error);event(m,m.status);save();if(visible(m))paint(m);}
 async function watch(m){if(!m.job||watchers.has(m.job))return;const id=m.job;watchers.add(id);try{while(m.job===id){try{const j=await bridge('/api/jobs/'+id);m.progress=j.status==='done'?100:j.status==='queued'?5:25;m.status=j.stage||j.status;event(m,m.status);if(['done','error','cancelled'].includes(j.status)&&!j.local_active){m.job=null;m.cancelling=false;if(j.status==='done'){m.draft=j.result;m.status='Skill 已生成，检查后保存';}else m.status=j.error||'已取消';event(m,m.status);save();if(visible(m))paint(m);break;}save();if(visible(m))paint(m);}catch(e){if(e.status===404){m.job=null;m.cancelling=false;report(m,new Error('任务已不存在，已有内容保留'));break;}report(m,new Error('连接中断，正在重新连接'));}await new Promise(r=>setTimeout(r,1800));}}finally{watchers.delete(id);}}
 async function start(m){if(m.job||m.saving)return;if(!m.request.trim()){$('skillRequest').focus();return;}const id=crypto.randomUUID().replaceAll('-','');m.job=id;m.jobMode='create';m.progress=0;m.status='正在提交';m.events=[];event(m,'读取需求 · 准备编写 SKILL.md');save();paint(m);try{await bridge('/api/jobs',{page:'dev:创建技能',request:m.request,skillName:m.skillName,requestId:id});watch(m);}catch(e){if(m.cancelling){watch(m);return;}m.job=null;report(m,e);}}
 async function cancel(m){if(!m.job)return;m.cancelling=true;m.status='正在取消';save();paint(m);try{await bridge('/api/jobs/'+m.job+'/cancel',{});watch(m);}catch(e){m.cancelling=false;report(m,e);}}
 async function storeSkill(m){if(m.saving||m.job)return;m.saving=true;paint(m);try{const item=await bridge('/api/skills/save',{content:m.draft});m.skillName=item.name;m.draft=item.content;m.status='已保存 · '+item.name;event(m,m.status);}catch(e){m.status=e.message;event(m,m.status);}finally{m.saving=false;save();if(visible(m))paint(m);}}
 function paint(m){if(!visible(m))return;const busy=!!m.job;
  $('terminalProject').textContent=project().name;$('terminalService').textContent='SKILL AGENT';$('terminalClock').textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false});
  $('skillInputLabel').textContent='这项工作，你希望怎么做？';$('skillRequest').placeholder='例如：把采访记录整理成短视频选题，每次给我标题、核心观点和拍摄思路。';$('skillRequest').disabled=busy;
  $('skillStart').textContent=busy?'正在处理…':'生成 Skill →';$('skillStart').disabled=busy||m.saving;$('skillCancel').hidden=!busy;$('skillCancel').disabled=!!m.cancelling;
  $('skillStatus').textContent=m.status;$('skillProgressWrap').hidden=!busy&&m.progress===0;$('skillProgress').value=m.progress;$('skillPercent').textContent='阶段进度 '+m.progress+'%';
  $('skillSave').hidden=!m.draft;$('skillSave').disabled=busy||m.saving;$('skillSave').textContent=m.saving?'保存中…':'保存 Skill';
  $('skillOutputLabel').textContent='SKILL.md';$('skillOutput').placeholder='生成的 Skill 会显示在这里，可修改后保存。';$('skillOutput').readOnly=busy||m.saving;
  if(document.activeElement!==$('skillOutput'))$('skillOutput').value=m.draft;
  const log=$('skillEvents');log.textContent=m.events.map(e=>e.time+'  '+e.text).join('\n');log.scrollTop=log.scrollHeight;
  window.StudioDeskSignal?.refresh();
 }
 renderSkillPanel=function(){base();$('devTerminal')?.remove();if(role.id!=='dev')return;const m=model();m.mode='create';const shell=document.createElement('section');shell.id='devTerminal';shell.className='terminal-display skill-terminal';shell.innerHTML=`<header class="terminal-chrome"><span aria-hidden="true">● ● ●</span><b>STUDIO / SKILL CONSOLE</b><span>LOCAL SESSION</span></header><div class="terminal-summary"><div><small>WORKSPACE</small><strong id="terminalProject"></strong></div><div><small>AGENT</small><strong id="terminalService"></strong></div><div><small>OUTPUT</small><strong>SKILL.md</strong></div><div><small>SESSION</small><strong id="terminalClock"></strong></div></div><div class="skill-console-grid"><section><label id="skillInputLabel" for="skillRequest"></label><textarea id="skillRequest" maxlength="40000"></textarea><div class="skill-console-actions"><button id="skillStart" class="skill-primary"></button><button id="skillCancel" hidden>取消</button></div></section><section><div class="skill-console-output-head"><label id="skillOutputLabel" for="skillOutput"></label><button id="skillSave" hidden>保存 Skill</button></div><textarea id="skillOutput" maxlength="80000" placeholder="生成的 Skill 会显示在这里，可修改后保存。"></textarea></section></div><div class="skill-console-monitor"><p id="skillStatus" role="status"></p><div id="skillProgressWrap" hidden><progress id="skillProgress" max="100" value="0"></progress><span id="skillPercent"></span></div><pre id="skillEvents"></pre></div><footer class="terminal-statusbar"><span>❯ studio.skills <i></i></span><span>UTF-8 · LOCAL</span></footer>`;skillBox.before(shell);
  $('skillRequest').value=m.request;$('skillRequest').oninput=e=>{m.request=e.target.value;save();};$('skillOutput').oninput=e=>{if(m.mode==='create'){m.draft=e.target.value;save();}};
  $('skillStart').onclick=()=>start(m);$('skillCancel').onclick=()=>cancel(m);$('skillSave').onclick=()=>storeSkill(m);
  paint(m);watch(m);
 };
 window.StudioMaintenance={summary(){const m=model();return {running:!!m.job,status:m.status,percent:m.progress};},cancel(){cancel(model());}};
 setInterval(()=>{if(role.id==='dev'&&$('terminalClock'))$('terminalClock').textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false});},1000);
})();
