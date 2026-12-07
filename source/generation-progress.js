/* Shared determinate progress and cancellation. */
(()=>{
for(const p of Object.values(state.projects))for(const d of Object.values(p.ai||{})){d.cancelling=false;d.cancelRequested=false;}
for(const p of Object.values(state.projects))for(const d of Object.values(p.ai||{}))if(d.submitting){d.submitting=false;if(!d.job){d.generation={...d.generation,status:'error',finished:Date.now(),stage:'提交被中断，请重试'};d.error='提交被中断，请重试';}}
const base=renderSkillPanel;
renderSkillPanel=function(){base();window.renderGenerationProgress();};
window.renderGenerationProgress=function(){
 $('generationProgress')?.remove();if(pageKey()==='design:封面'||!skillPages[pageKey()])return;
 const d=currentDraft(),g=d.generation||(d.job?{status:'running',stage:'正在恢复任务进度'}:null);
 const printer=skillBox.querySelector('.printer-stage');if(printer){const active=!!g&&['connecting','queued','running'].includes(g.status)&&!g.retryWaiting&&!d.cancelling&&!d.cancelRequested;printer.dataset.mode=active?'running':'idle';const label=printer.querySelector('.printer-lcd b');if(label)label.textContent=active?'印制中':g?.status==='done'?'已出纸':['error','cancelled','cancelling','reconnecting'].includes(g?.status)?'已暂停':'待机';}if(!g)return;
 const running=['connecting','queued','running','reconnecting','cancelling'].includes(g.status),done=g.status==='done',error=['error','cancelled'].includes(g.status);
 const box=document.createElement('section');box.id='generationProgress';box.className='generation-progress '+(running?'is-running':done?'is-done':'is-stopped');box.setAttribute('aria-label','生成进度');
 const title=done?'生成完成':error?(g.status==='cancelled'?'已取消生成':'生成失败'):g.stage||'正在生成';
 box.innerHTML=`<div class="generation-progress-label"><span role="status">${escapeHTML(title)}</span><span class="generation-elapsed"></span></div><div class="generation-track" role="progressbar" aria-label="${escapeHTML(title)}" ${done?'aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"':''}><i></i></div>`;
 const anchor=(pageKey()==='ops:数据分析'&&document.querySelector('#analyticsBoard .analytics-top'))||skillBox.querySelector('.writer-primary')||skillBox.querySelector('.task-intro');if(anchor)anchor.after(box);else skillBox.prepend(box);
 $('cancelSkill')?.remove();
 if(running){const cancel=document.createElement('button');cancel.className='generation-cancel';cancel.id='cancelGeneration';cancel.textContent=d.cancelling||d.cancelRequested?'正在取消…':'取消';cancel.disabled=!!d.cancelling||!!d.cancelRequested;const pid=state.active,k=pageKey();cancel.onclick=()=>cancelGeneration(pid,k);box.querySelector('.generation-progress-label').append(cancel);}
 updateClock();
};
function updateClock(){
 const box=$('generationProgress');if(!box)return;
 const d=currentDraft(),g=d.generation;if(!g)return;
 const seconds=Math.max(0,Math.floor(((g.finished||Date.now())-(g.started||Date.now()))/1000));
 const stopped=g.retryWaiting||['error','cancelled','reconnecting','cancelling'].includes(g.status),done=g.status==='done';
 const actual=Number.isFinite(g.progress);let value=g.percent||0;
 if(done)value=100;
 else if(!stopped){
  const duration=pageKey()==='design:封面'?240:90;
  const estimate=g.status==='connecting'?Math.min(5,seconds):g.status==='queued'?Math.min(9,5+seconds/3):10+85*(1-Math.exp(-seconds/duration));
  value=Math.max(value,Math.min(95,actual?g.progress:estimate));
 }
 g.percent=Math.floor(value);
 const track=box.querySelector('.generation-track');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(g.percent));
 const label=done?'100%':(actual?'':'预估 ')+g.percent+'%';track.setAttribute('aria-valuetext',label);track.querySelector('i').style.width=g.percent+'%';
 box.querySelector('.generation-elapsed').textContent=label+' · '+(g.finished?'用时 ':'已等待 ')+(seconds<60?seconds+' 秒':Math.floor(seconds/60)+' 分 '+seconds%60+' 秒');
}
setInterval(()=>{if($('desk').open)updateClock();},1000);
})();
