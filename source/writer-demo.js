/* Keep the book interaction, but populate it only from completed Skill jobs. */
(()=>{
 const desk=$('desk'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),codec=StudioWriterTables;
 let run=null,pendingInput=null,sequence=0;
 const content=topic=>({skill:'huangbai-script'});
 const visible=r=>run===r&&state.active===r.pid&&role.id==='copy'&&desk.open&&!desk.dataset.closing&&tab===r.stage;
 const topicFor=d=>d.request.trim()||(d.references||[]).map(r=>StudioTopicTitle(r)).join('；');
 function clearPending(){if(pendingInput)clearTimeout(pendingInput.timer);pendingInput=null;}
 function archive(d){if(d.result?.trim()){d.history??=[];d.history.push({at:Date.now(),text:d.result});d.history=d.history.slice(-5);}}
 function persist(r){const d=r.draft;if(d?.writerDemo)d.result=codec.serialize(d.writerDemo.model);save();}
 function cancel(redraw=true){
  clearPending();const r=run;if(!r)return;
  run=null;if(r.operation)void StudioLive.cancel(r.operation);cancelAnimationFrame(r.frame);clearTimeout(r.timer);r.motion?.cancel();r.resolve?.(false);
  if(r.draft?.writerDemo){r.draft.writerDemo.status='stopped';persist(r);}
  delete desk.dataset.writerPlaying;
  if(redraw&&role.id==='copy')renderSkillPanel();
 }
 const pause=(r,ms)=>new Promise(resolve=>{r.resolve=resolve;r.timer=setTimeout(()=>{r.resolve=null;resolve(visible(r));},reduced.matches?0:ms);});
 function resize(el){el.style.height='0px';el.style.height=el.scrollHeight+'px';}
 function follow(el){const page=el.closest('.book-page-right');if(!page||page.dataset.follow==='false')return;const bottom=el.getBoundingClientRect().bottom-page.getBoundingClientRect().bottom+28;if(bottom>0)page.scrollTop+=Math.min(bottom,14);}
 function rowCard(model,index,kind,busy){
  const row=model.rows[index],card=document.createElement('article');card.className='writer-demo-row';card.dataset.row=index;
  const top=document.createElement('div');top.className='writer-demo-row-head';
  const number=document.createElement('span');number.textContent=row[0];top.append(number);card.append(top);
  for(let col=1;col<model.headers.length;col++){
   const area=document.createElement('textarea');area.value=row[col];area.rows=1;area.readOnly=busy;area.dataset.cell=col;area.setAttribute('aria-label',`第 ${index+1} 段 · ${model.headers[col]}`);
   area.className=kind==='outline'&&col===1?'writer-demo-heading':col===model.headers.length-1?'writer-demo-visual':'writer-demo-copy';
   if(kind==='outline'&&col===1)top.append(area);else{const label=document.createElement('label');if(col===model.headers.length-1){const hint=document.createElement('span');hint.textContent='画面';label.append(hint);}label.append(area);card.append(label);}
   area.oninput=()=>{row[col]=area.value;resize(area);const d=currentDraft();d.result=codec.serialize(model);$('aiResult').value=d.result;$('aiResult').dispatchEvent(new Event('input',{bubbles:true}));};
  }
  if(kind==='script'){const title=document.createElement('b');title.textContent='镜头 '+row[0];top.append(title);}
  requestAnimationFrame(()=>card.querySelectorAll('textarea').forEach(resize));return card;
 }
 function mountCards(d,busy){
  const demo=d.writerDemo;if(!demo||d.job||d.submitting||d.result!==codec.serialize(demo.model))return;
  const old=skillBox.querySelector('.writer-table-editor');if(!old)return;
  const wrap=document.createElement('div');wrap.className='writer-demo-pages';wrap.setAttribute('aria-label',demo.kind==='outline'?'大纲内容':'脚本内容');wrap.setAttribute('aria-busy',String(busy));old.replaceWith(wrap);
  demo.model.rows.forEach((_,i)=>wrap.append(rowCard(demo.model,i,demo.kind,busy)));
 }
 function updateCell(r,index,col,value){
  const m=r.draft.writerDemo.model;m.rows[index][col]=value;
  const el=skillBox.querySelector(`.writer-demo-row[data-row="${index}"] [data-cell="${col}"]`);
  if(el){el.value=value;resize(el);follow(el);}
 }
 function type(r,index,col,text){
  if(reduced.matches){updateCell(r,index,col,text);return Promise.resolve(visible(r));}
  return new Promise(resolve=>{
   const chars=Array.from(text);let elapsed=0,last=performance.now(),shown=0;r.resolve=resolve;
   const tick=now=>{
    if(!visible(r)){r.resolve=null;resolve(false);return;}
    elapsed+=Math.min(now-last,48);last=now;const next=Math.min(chars.length,Math.floor(elapsed/9));
    if(next!==shown){shown=next;updateCell(r,index,col,chars.slice(0,next).join(''));}
    if(shown===chars.length){r.resolve=null;resolve(true);}else r.frame=requestAnimationFrame(tick);
   };r.frame=requestAnimationFrame(tick);
  });
 }
 async function stage(r,kind){
  r.stage=kind==='outline'?'大纲':'脚本';const d=draftAt(state.projects[r.pid],'copy:'+r.stage);r.draft=d;
  d.request=r.topic;d.references=structuredClone(r.references);d.materials=r.materials;d.error='';
  tab=r.stage;renderTabs();renderPage();
  r.operation={cancelled:false};
  const result=await StudioLive.execute(makeBrief(state.projects[r.pid],'copy:'+r.stage,d),r.operation,j=>{
   if(!visible(r))return;
   const button=$('writerNext');if(button){button.disabled=false;button.textContent=(j.stage||'正在生成')+' · 停止';button.onclick=()=>cancel();}
  });
  if(!visible(r))return false;
  r.operation=null;
  r.content[kind]=codec.parse(result.result,kind);
  const model={headers:r.content[kind].headers,rows:[]};archive(d);
  d.writerDemo={kind,topic:r.topic,model,status:'writing',skill:r.content.skill,source:'skill',jobId:result.id};d.result=codec.serialize(model);d.error='';delete d.generation;
  d.references=structuredClone(r.references);d.request=r.topic;
  tab=r.stage;renderTabs();renderPage();desk.dataset.writerPlaying='true';
  const page=skillBox.querySelector('.book-page-right');page.scrollTop=0;page.dataset.follow='true';
  if(!reduced.matches)page.animate([{opacity:.1,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'ease-out'});
  save();
  for(const [index,row] of r.content[kind].rows.entries()){
   if(!visible(r))return false;
   model.rows.push(row.map((v,i)=>i?'':v));const card=rowCard(model,index,kind,true);skillBox.querySelector('.writer-demo-pages').append(card);card.dataset.writing='true';
   for(let col=1;col<row.length;col++)if(!await type(r,index,col,row[col]))return false;
   delete card.dataset.writing;persist(r);if(!await pause(r,120))return false;
  }
  d.writerDemo.status='complete';persist(r);return true;
 }
 async function start(){
  clearPending();if(role.id!=='copy'||!desk.open)return;
  const p=project(),source=draftAt(p,'copy:选题'),topic=topicFor(source).slice(0,200);
  if(!topic){toast('先写下选题，或从选题板带入一条');$('aiRequest')?.focus();return;}
  if(Object.entries(p.ai||{}).some(([k,d])=>k.startsWith('copy:')&&(d.job||d.submitting))||StudioWriterFlow.isBusy(state.active)){toast('请先完成或取消当前写作任务');return;}
  cancel(false);
  const backups=(p.workflow??={}).writerDemoBackups??=[];
  if(['copy:大纲','copy:脚本'].some(k=>p.ai?.[k]?.result)){
   backups.push({at:Date.now(),outline:structuredClone(p.ai?.['copy:大纲']||null),script:structuredClone(p.ai?.['copy:脚本']||null)});
   p.workflow.writerDemoBackups=backups.slice(-5);
  }
  const r={pid:state.active,id:++sequence,topic,references:structuredClone(source.references||[]),content:content(topic),materials:source.materials||'',stage:'大纲'};run=r;
  p.workflow.chosenTopic=topic;
  void window.StudioDoubao?.notify('writer-started');
  try{
   if(!await stage(r,'outline')){if(run===r)cancel();return;}
   if(!await pause(r,850)){if(run===r)cancel();return;}
   if(!await stage(r,'script')){if(run===r)cancel();return;}
   if(run!==r)return;run=null;delete desk.dataset.writerPlaying;save();
   const page=skillBox.querySelector('.book-page-right'),top=page.scrollTop;renderSkillPanel();const rendered=skillBox.querySelector('.book-page-right');requestAnimationFrame(()=>{if(rendered.isConnected)rendered.scrollTop=top;});
  }catch(e){if(run===r)cancel();if(r.draft){r.draft.error=e.message;save();renderSkillPanel();}toast(e.message||'生成停止，已有草稿保留');}
 }
 function schedule(){
  clearPending();const pid=state.active,input=$('aiRequest');if(!input?.value.trim())return;
  pendingInput={pid,timer:setTimeout(()=>{pendingInput=null;if(state.active===pid&&role.id==='copy'&&tab==='选题'&&desk.open&&!$('sourcePicker')?.open)start();},1400)};
 }
 const base=renderSkillPanel;renderSkillPanel=function(){
  if(run&&!visible(run))cancel(false);clearPending();base();if(role.id!=='copy')return;
  const d=currentDraft(),busy=!!run&&visible(run),right=skillBox.querySelector('.book-page-right');if(!right)return;
  if(d.job||d.submitting)return;
  const left=skillBox.querySelector('.book-page-left');
  if(d.writerDemo&&!left.querySelector('.chosen-topic')){
   const title=left.querySelector('h3');if(title)title.textContent='本期选题';
   const note=document.createElement('article');note.className='chosen-topic';const label=document.createElement('span');label.textContent=d.writerDemo.topic;note.append(label);if(title)title.after(note);else left.prepend(note);
  }
  if(busy){const stop=document.createElement('button');stop.textContent='停止';stop.className='writer-demo-stop';stop.onclick=()=>cancel();skillBox.querySelector('.result-heading').append(stop);}
  mountCards(d,busy);
  const next=$('writerNext');if(busy){next.disabled=false;next.textContent='停止';next.onclick=()=>cancel();}
  else if(tab!=='脚本'){next.disabled=false;next.textContent=tab==='选题'?'写出大纲和脚本 →':'再写一版 →';next.onclick=start;}
  if(busy){skillBox.querySelectorAll('.writer-regenerate,.writer-delivery,.generation-progress').forEach(el=>el.hidden=true);$('runSkill').disabled=true;}
  if(tab==='选题'){
   const input=$('aiRequest');let composing=false;input.placeholder='粘贴选题，自动写出大纲和脚本…';
   input.addEventListener('compositionstart',()=>{composing=true;clearPending();});input.addEventListener('compositionend',()=>{composing=false;schedule();});
   input.addEventListener('input',()=>{if(!composing)schedule();});
  }
  right.addEventListener('wheel',e=>{if(e.deltaY<0)right.dataset.follow='false';else if(right.scrollHeight-right.scrollTop-right.clientHeight<50)right.dataset.follow='true';},{passive:true});
 };
 desk.addEventListener('close',()=>cancel(false));
 desk.addEventListener('cancel',()=>cancel(false));
 $('closeDesk').addEventListener('click',()=>cancel(false),{capture:true});
 $('tabs').addEventListener('click',()=>cancel(false),{capture:true});
 $('tabs').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))cancel(false);},{capture:true});
 window.StudioWriterDemo={start,cancel,get running(){return !!run;},async fromTopics(pid){
  await Promise.all(desk.getAnimations().map(a=>a.finished.catch(()=>{})));
  if(state.active===pid&&role.id==='copy'&&desk.open&&tab==='选题')start();
 }};
})();
