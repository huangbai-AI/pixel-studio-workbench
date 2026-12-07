/* An open book around existing writer controls. Drafts, handlers and AI requests stay native. */
(()=>{
 const desk=$('desk'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 desk.style.setProperty('--writer-book-art',`url("${ASSETS['writer-open-book']}")`);
 desk.style.setProperty('--writer-note-art',`url("${ASSETS['topic-board-paper']}")`);
 const safeURL=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:'';}catch{return '';}};
 function title(card,r){
  const label=card.querySelector(':scope > span'),text=window.StudioTopicTitle(r),url=safeURL(r.url);
  label.replaceChildren();
  if(url){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=text;link.setAttribute('aria-label',text+'（打开原帖）');label.append(link);}else label.textContent=text;
  const remove=card.querySelector(':scope > button');if(remove){remove.title='移除选题';remove.setAttribute('aria-label','移除选题：'+text);}
 }
 function decorateNotes(d){
  const box=$('chosenTopics');if(!box)return;
  [...box.querySelectorAll('.chosen-topic')].forEach((card,i)=>{card.style.setProperty('--note-angle',[-1.6,1.2,-.7,1.6][i%4]+'deg');title(card,d.references[i]);});
 }
 const originalChosen=renderChosenTopics;
 renderChosenTopics=function(d){originalChosen(d);if(role.id==='copy')decorateNotes(d);};
 function mount(){
  if(role.id!=='copy'||skillBox.querySelector('.writer-book-spread'))return;
  const flow=skillBox.querySelector('.draft-flow');if(!flow)return;
  const req=skillBox.querySelector('.request-column'),res=skillBox.querySelector('.result-column');
  if(!req||!res)return;
  const spread=document.createElement('div');spread.className='writer-book-spread';
  const left=document.createElement('section');left.className='book-page book-page-left';left.setAttribute('aria-label','参考选题书页');
  const right=document.createElement('section');right.className='book-page book-page-right';right.setAttribute('aria-label','文案创作书页');spread.append(left,right);
  const source=req.querySelector('.topic-source');
  if(source){source.querySelector('b').textContent='参考选题';$('browseTopics').textContent='＋ 从选题板添加';left.append(source);decorateNotes(currentDraft());}
  else{
   const heading=document.createElement('h3');heading.textContent='参考选题';left.append(heading);
   const d=currentDraft(),source=(d.references?.length||d.referencesEdited)?d:project().ai?.['copy:选题'],refs=source?.references||[];
   for(const [i,r]of refs.entries()){const card=document.createElement('article');card.className='chosen-topic';card.style.setProperty('--note-angle',[-1.6,1.2,-.7][i%3]+'deg');const label=document.createElement('span'),remove=document.createElement('button');remove.type='button';remove.className='text';remove.textContent='×';remove.onclick=()=>{source.referencesEdited=true;refs.splice(i,1);save();renderSkillPanel();};card.append(label,remove);title(card,r);left.append(card);}
  }
  res.querySelector('.writer-roller-art')?.remove();
  if(tab==='选题'){
   right.append(req);res.hidden=!currentDraft().result&&!currentDraft().job;right.append(res);
  }else{
   const options=skillBox.querySelector('.writer-regenerate');if(options){options.open=false;left.append(options);}right.append(res);
  }
  const primary=skillBox.querySelector('.writer-primary'),progress=$('generationProgress'),delivery=skillBox.querySelector('.writer-delivery');
  if(delivery)right.append(delivery);if(primary)right.append(primary);if(progress)right.append(progress);
  const status=$('aiStatus');if(status&&!spread.contains(status))right.append(status);
  flow.remove();skillBox.append(spread);
  if(tab==='选题'){$('aiRequest').placeholder='写下这期想做什么…';req.querySelector('.field-label').textContent='这期想法';}
 }
 const base=renderSkillPanel;renderSkillPanel=function(){base();mount();};
 function settle(){
  if(reduced.matches||!desk.open||role.id!=='copy')return;
  const notes=[...desk.querySelectorAll('.book-page-left .chosen-topic')];
  notes.slice(0,6).forEach((note,i)=>note.animate([{opacity:0,transform:'translate(35px,-55px) rotate(-9deg) scale(.88)'},{offset:.75,opacity:1,transform:'translate(-2px,3px) rotate(1deg) scale(1.01)'},{opacity:1,transform:`rotate(${note.style.getPropertyValue('--note-angle')||'0deg'})`}],{duration:420,delay:i*55,easing:'cubic-bezier(.2,.75,.25,1)'}));
 }
 window.StudioWriterBook={settle,async openFromBoard(){
  if(reduced.matches){settle();return;}
  await Promise.all(desk.getAnimations().map(a=>a.finished.catch(()=>{})));if(desk.open&&role.id==='copy')settle();
 }};
 mount();
})();
