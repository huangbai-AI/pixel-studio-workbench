/* Additive adapter: load AFTER library-ui and writer-projects. No credential access. */
(()=>{
 if(window.StudioTopicBoard)return;
 const panel=document.getElementById('sourcePicker'),room=document.getElementById('room');
 if(!panel||!room||!window.openStudioLibrary)return;
 const originalOpen=window.openStudioLibrary;
 let session=null,flightId=0;
 const entry=document.createElement('button');entry.id='topicBoardEntry';entry.type='button';entry.setAttribute('aria-label','打开选题板');entry.title='选题板';entry.innerHTML='<span>选题板</span>';room.append(entry);
 const paperURL=typeof ASSETS!=='undefined'&&ASSETS['topic-board-paper'];
 const boardURL=typeof ASSETS!=='undefined'&&ASSETS['topic-board-cork-frame'];
 if(paperURL)panel.style.setProperty('--topic-paper',`url("${paperURL}")`);
 if(boardURL)panel.style.setProperty('--topic-board-background',`url("${boardURL}")`);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),nativeClose=panel.close.bind(panel);
 let entrance=null,closing=false,returnValue;
 function stopMotion(){if(entrance)entrance.onfinish=null;entrance?.cancel();entrance=null;closing=false;delete panel.dataset.closing;}
 function completeClose(){const value=returnValue;stopMotion();nativeClose(value);}
 panel.close=function(value){
  if(!panel.open||closing)return;
  returnValue=value;
  if(reduced.matches||!entrance){completeClose();return;}
  closing=true;panel.dataset.closing='true';entrance.onfinish=completeClose;
  if(entrance.playState==='finished')entrance.currentTime=640;
  entrance.reverse();
 };
 panel.addEventListener('cancel',e=>{e.preventDefault();panel.close();});
 reduced.addEventListener('change',e=>{if(e.matches){if(closing)completeClose();else stopMotion();}});
 function openMotion(source){
  stopMotion();if(reduced.matches||!source)return;
  const rect=panel.getBoundingClientRect(),dx=source.left+source.width*.5-(rect.left+rect.width*.5),dy=source.top+source.height*.55-(rect.top+rect.height*.5);
  // Reuse the established desk entrance path, timing and reverse-to-close behavior.
  const narrow=dy>=0?'polygon(0% 0%,100% 0%,96% 25%,83% 50%,64% 75%,54% 100%,46% 100%,36% 75%,17% 50%,4% 25%)':'polygon(46% 0%,54% 0%,64% 25%,83% 50%,96% 75%,100% 100%,0% 100%,4% 75%,17% 50%,36% 25%)';
  const wide='polygon(0% 0%,100% 0%,100% 25%,100% 50%,100% 75%,100% 100%,0% 100%,0% 75%,0% 50%,0% 25%)';
  entrance=panel.animate([
   {offset:0,opacity:0,transform:`translate(${dx}px,${dy}px) scale(.06,.10)`,clipPath:narrow},
   {offset:.18,opacity:.9,transform:`translate(${dx*.72}px,${dy*.72}px) scale(.25,.42)`,clipPath:narrow},
   {offset:.56,opacity:1,transform:`translate(${dx*.16}px,${dy*.16}px) scale(.82,.94)`,clipPath:wide},
   {offset:.83,opacity:1,transform:'translate(0,0) scale(1.008,1.006)',clipPath:wide},
   {offset:1,opacity:1,transform:'translate(0,0) scale(1)',clipPath:wide}
  ],{duration:640,easing:'cubic-bezier(.22,.7,.25,1)'});
 }
 function finishFlight(){flightId++;document.querySelectorAll('.topic-board-flight').forEach(n=>{n.getAnimations().forEach(a=>a.cancel());n.remove();});}
 async function fly(cards,target){
  finishFlight();const id=flightId;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const dest=target.getBoundingClientRect();
  await Promise.all(cards.slice(0,3).map(async({rect,title},i)=>{
   const paper=document.createElement('div');paper.className='topic-board-flight';paper.setAttribute('aria-hidden','true');paper.textContent=title;
   if(paperURL)paper.style.setProperty('--topic-paper',`url("${paperURL}")`);
   const width=Math.min(rect.width,260),height=Math.min(rect.height,180);
   paper.style.cssText+=`;left:${rect.left}px;top:${rect.top}px;width:${width}px;height:${height}px`;
   (document.getElementById('desk').open?document.getElementById('desk'):document.body).append(paper);
   const dx=dest.left+dest.width*.55-rect.left-width/2,dy=dest.top+dest.height*.5-rect.top-height/2;
   const anim=paper.animate([{transform:'translate(0,0) rotate(-2deg) scale(1)',opacity:1},{transform:`translate(${dx*.4}px,${dy*.3-90}px) rotate(${i%2?-12:11}deg) scale(.85)`,offset:.38},{transform:`translate(${dx}px,${dy-8}px) rotate(-3deg) scale(.25)`,offset:.86,opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(0) scale(.23)`,opacity:0}],{duration:760,delay:i*65,easing:'cubic-bezier(.25,.7,.3,1)',fill:'forwards'});
   try{await anim.finished;}catch{}finally{paper.remove();}
  }));return id===flightId;
 }
 function enterWriter(pid){if(state.active!==pid||!state.projects[pid])return;openRole('copy');window.StudioWriterProjects?.openCurrent();tab='选题';renderTabs();renderPage();document.getElementById('browseTopics')?.focus();window.StudioWriterBook?.openFromBoard();}
 function decorate(){
  panel.classList.add('topic-board-picker');panel.querySelector('.eyebrow')?.remove();document.getElementById('pickerTitle').textContent='选题板';
  const close=document.getElementById('pickerClose');close.textContent='关闭';close.setAttribute('aria-label','关闭选题板');
  const apply=document.getElementById('applyPicked'),baseApply=apply.onclick;
  apply.textContent='带到文案工位';
  apply.onclick=async e=>{
   const s=session;if(!s||closing)return;
   const before=state.projects[s.pid]?.ai?.[s.key]?.references;
   const cards=[...panel.querySelectorAll('.reference-card.is-picked')].map(n=>({rect:n.getBoundingClientRect(),title:n.querySelector('strong')?.textContent||'选题参考'}));
   baseApply.call(apply,e);
   const after=state.projects[s.pid]?.ai?.[s.key]?.references;
   // Commit through the native picker, then wait for its return animation before flying notes.
   if(!after?.length||after===before)return;
   s.committed=true;
   if(panel.open)await new Promise(resolve=>panel.addEventListener('close',resolve,{once:true}));
   if(session!==s)return;
   if(!cards.length)cards.push({rect:entry.getBoundingClientRect(),title:StudioTopicTitle(after[0])});
   const destination=s.wall?room.querySelector('.station[data-role="copy"]'):document.getElementById('browseTopics');
   await fly(cards,destination||entry);
   if(s.wall&&!panel.open&&!document.getElementById('desk').open)enterWriter(s.pid);else if(!s.wall)window.StudioWriterBook?.settle();
   window.StudioWriterDemo?.fromTopics(s.pid);
  };
 }
 window.openStudioLibrary=function(){
  if(panel.open)return;
  const source=document.getElementById('browseTopics')?.getBoundingClientRect()||entry.getBoundingClientRect();
  session={pid:state.active,key:pageKey(),wall:false};originalOpen();decorate();openMotion(source);
 };
 entry.onclick=()=>{
  if(panel.open)return;
  const source=entry.getBoundingClientRect();
  finishFlight();const previous={role,tab};role=roles.find(r=>r.id==='copy');tab='选题';
  session={pid:state.active,key:'copy:选题',wall:true,previous};originalOpen();decorate();openMotion(source);
 };
 panel.addEventListener('close',()=>{stopMotion();const s=session;if(s?.wall&&!s.committed){role=s.previous.role;tab=s.previous.tab;entry.focus();}});
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',finishFlight);
 window.StudioTopicBoard={open:()=>entry.click(),cancelAnimation:finishFlight};
})();
