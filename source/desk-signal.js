/* Current-page telemetry only. No fabricated logs or simulated progress. */
(()=>{
 window.StudioDeskSignal?.dispose();
 const desk=$('desk');desk.querySelector('.desk-signal')?.remove();
 const panel=document.createElement('div');panel.className='desk-signal live-signal';panel.setAttribute('role','group');panel.setAttribute('aria-label','当前页面实时信息');
 panel.innerHTML='<div class="signal-label"><span class="signal-led"></span><b></b><span class="signal-grille"></span></div><div class="signal-glass"><div class="signal-feed"></div><div class="signal-scope" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div><span class="signal-screw left"></span><span class="signal-screw right"></span>';
 desk.querySelector('.desk-banner').append(panel);
 const text=selector=>desk.querySelector(selector)?.textContent?.trim()||'';
 const clock=t=>{t=Math.max(0,Math.floor(t||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};
 function snapshot(){const key=pageKey(),p=project(),d=p.ai?.[key]||{},g=d.generation||{};let mode='IDLE',lines=[];
  if(key==='design:封面'&&window.StudioCoverDemo){const m=window.StudioCoverDemo;return {mode:m.running?'PRINT':'READY',heading:'设计师 / 封面演示',lines:[m.running?'打印机正在出片':'本地封面 · 点击机身按键',`已出片 · ${m.count} / 3 张`]};}
  if(role.id==='dev'){const m=window.StudioMaintenance?.summary();return {mode:m?.running?'RUN':'READY',heading:'程序员 / Skill Agent',lines:[m?.status||'等待创建 Skill',m?.running?`阶段进度 · ${m.percent}%`:`工作区 · ${p.name}`]};}
  if(role.id==='copy'&&desk.dataset.writerHome==='true')return {mode:'READY',heading:'文案 / 项目首页',lines:[`创作项目 · ${Object.keys(state.projects).length} 个`,'选题 → 大纲 → 脚本']};
  if(key==='cut:审片'){const v=$('reviewVideo'),loaded=v?.readyState>=1&&Number.isFinite(v.duration);const source=p.workflow?.selectedReview;const comments=(p.reviews||[]).filter(r=>source?r.sourceId===source:!r.sourceId);const quick=v?.dataset.quickVisible==='true',playing=quick?v.dataset.quickPlaying==='true':!v?.paused,time=quick?+v.dataset.quickTime:v?.currentTime;mode=loaded&&playing?'PLAY':'READY';lines=[loaded?`${playing?'播放':'暂停'} ${clock(time)} / ${clock(v.duration)}`:'等待载入样片',`批注 ${comments.length} 条 · 待修改 ${comments.filter(r=>!r.done).length} 条`];}
  else if(key==='cut:剪辑'){const busy=$('matchPrepare')?.disabled;mode=busy?'READ':p.materialMatch?.prepared?'READY':'IDLE';lines=[busy?'正在读取飞书表格':p.materialMatch?.prepared?text('#matchSummary'):'等待粘贴飞书表格',text('#matchError')|| (p.materialMatch?.prepared?`当前表格 ${p.materialMatch.rows.length} 行`:'录屏 / 视频 / 图片')];}
  else if(key==='ops:数据分析'&&$('cancelAccounts')){mode='SYNC';lines=[text('.analytics-progress [role=status]')||'正在读取账号数据',`同步步骤 ${desk.querySelector('.analytics-progress progress')?.value||0}%`];}
  else if($('feishuUrl')?.disabled){mode='SYNC';lines=['正在整理同步到飞书',text('#feishuStatus')||'等待飞书返回结果'];}
  else if(d.job||d.submitting||['connecting','queued','running','reconnecting','cancelling'].includes(g.status)){mode=g.retryWaiting?'WAIT':'RUN';const skill=skillPages[key]?.[0]||'Codex';lines=[g.stage||'等待 AI 返回结果',`Skill · ${skill}`];if(d.cancelling||d.cancelRequested){mode='STOP';lines[0]='正在取消任务';}}
  else if(['error','cancelled'].includes(g.status)){mode=g.status==='error'?'ERROR':'STOP';lines=[g.status==='error'?'任务失败':'任务已取消',d.error||g.stage||'已有结果保留'];}
  else if(key==='ops:数据分析'&&text('.analytics-account')){mode='READY';lines=[text('.analytics-account b'),text('.analytics-caption')||'账号数据已载入'];}
  else {mode=g.status==='done'?'DONE':'READY';lines=[key==='design:封面'?`封面 · 已生成 ${d.images?.length||0} 张`:`Skill · ${skillPages[key]?.[0]||'本地工具'}`,d.result?`草稿 ${[...d.result].length} 字符`:d.request?.trim()?'需求已填写，等待生成':'等待填写需求'];if(text('#feishuStatus'))lines[1]=text('#feishuStatus');}
  if(['RUN','WAIT'].includes(mode)){
   if(g.started)lines.push(`运行时长 · ${clock((Date.now()-g.started)/1000)}`);
   if(Number.isFinite(g.progress))lines.push(`任务进度 · ${g.progress}%`);
   else if(Number.isFinite(g.percent))lines.push(`预估进度 · ${g.percent}%`);
   if(g.attempt)lines.push(`调用轮次 · 第 ${g.attempt} 次`);
   lines.push(`限流重试 · ${g.retryCount||0} 次`);
   if(key==='design:封面')lines.push(`封面完成 · ${g.completedImages||0} / ${d.coverCount||3} 张`);
   lines.push(`需求长度 · ${[...(d.request||'')].length} 字符`);
   if(d.job)lines.push(`任务编号 · ${d.job.slice(0,8)}`);
  }else if(mode==='PLAY'){
   const v=$('reviewVideo');lines.push(`画面尺寸 · ${v.videoWidth} × ${v.videoHeight}`,`播放速度 · ${v.dataset.quickVisible==='true'?(window.StudioReviewPlan.duration/$('reviewFastVideo').duration).toFixed(1):v.playbackRate} 倍`);
  }else if(mode==='READ')lines.push(`输入长度 · ${[...($('matchSource')?.value||'')].length} 字符`,'读取方式 · 飞书表格');
  else if(mode==='SYNC'){
   if(key==='ops:数据分析'){const account=text('.analytics-account b');if(account)lines.push(`当前账号 · ${account}`);lines.push('操作 · 更新账号数据');}
   else lines.push(`大纲 · ${[...(p.ai?.['copy:大纲']?.result||'')].length} 字符`,`脚本 · ${[...(p.ai?.['copy:脚本']?.result||'')].length} 字符`);
  }
  return {mode,heading:(role?.name||'工作台')+' / '+(key==='cut:剪辑'?'素材匹配':tab),lines};
 }
 let previous='',layout='';function paint(){if(!desk.open||document.hidden)return;const value=snapshot(),signature=JSON.stringify(value);if(signature===previous)return;previous=signature;const scrolling=value.lines.length>2&&['RUN','WAIT','READ','SYNC','PLAY'].includes(value.mode);panel.dataset.mode=value.mode;panel.dataset.scrolling=String(scrolling);panel.querySelector('b').textContent=value.heading;panel.querySelector('.signal-grille').textContent=value.mode;panel.title=value.lines.join('\n');const feed=panel.querySelector('.signal-feed'),key=value.heading+':'+value.lines.length+':'+scrolling;
 if(layout!==key){layout=key;feed.replaceChildren();for(let copy=0;copy<(scrolling?2:1);copy++){const group=document.createElement('div');group.className='signal-live-group';if(copy)group.setAttribute('aria-hidden','true');value.lines.forEach((line,index)=>{const row=document.createElement('div');row.className='signal-row';const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');const label=document.createElement('em');row.append(number,label);group.append(row);});feed.append(group);}feed.style.setProperty('--flow-distance',value.lines.length*21+'px');feed.style.setProperty('--flow-duration',value.lines.length*3+'s');}
 feed.querySelectorAll('.signal-live-group').forEach(group=>[...group.children].forEach((row,i)=>{if(row.lastChild.textContent!==value.lines[i])row.lastChild.textContent=value.lines[i];}));
 }
 const observer=new MutationObserver(paint);observer.observe(desk,{attributes:true,attributeFilter:['open','data-role','data-page']});
 const interval=setInterval(paint,500);document.addEventListener('visibilitychange',paint);window.StudioDeskSignal={snapshot,refresh:paint,dispose(){clearInterval(interval);observer.disconnect();document.removeEventListener('visibilitychange',paint);panel.remove();}};paint();
})();

