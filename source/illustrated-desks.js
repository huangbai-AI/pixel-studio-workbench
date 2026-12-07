/* Approved individual artwork, layered over existing functional controls. */
(()=>{
 const desk=$('desk');
 for(const [key,url] of Object.entries(ASSETS))if(key.startsWith('v2-'))desk.style.setProperty('--art-'+key.slice(3),`url("${url}")`);
 const image=(key,cls)=>{const img=document.createElement('img');img.src=ASSETS['v2-'+key];img.className=cls;img.alt='';img.setAttribute('aria-hidden','true');return img;};
 function decorate(){
  desk.dataset.illustrated='true';
  if(role.id==='copy'){
   const flow=skillBox.querySelector('.draft-flow'),result=flow?.querySelector('.result-column');if(!result)return;
   flow.classList.add('illustrated-writer');result.hidden=false;
   let input=flow.querySelector(':scope > .request-column, :scope > .writer-input-tray');
   if(!input){input=document.createElement('div');input.className='writer-input-tray';const options=skillBox.querySelector('.writer-regenerate');if(options){options.open=true;input.append(options);}const delivery=skillBox.querySelector('.writer-delivery');if(delivery)input.append(delivery);flow.prepend(input);}
   let press=flow.querySelector('.writer-press');if(!press)press=image('copy-press','writer-press');flow.insertBefore(press,result);
   result.classList.add('writer-paper');
   if(!result.querySelector('.writer-paper-label')){const title=document.createElement('span');title.className='writer-paper-label';title.textContent=tab==='选题'?'灵感手稿':tab+'草稿';result.prepend(title);}
  }
  if(role.id==='cut'){
   const screen=desk.querySelector('.review-stage');if(screen&&!screen.querySelector('.review-device-art'))screen.prepend(image('cut-monitor','review-device-art'));
   const notes=desk.querySelectorAll('.review-note');notes.forEach((n,i)=>n.style.setProperty('--note-art',`var(--art-cut-note-${['yellow','orange','cyan'][i%3]})`));
  }
  if(role.id==='dev'){
   const terminal=$('devTerminal'),output=$('skillOutput')?.parentElement;if(!terminal||!output||terminal.querySelector('.skill-dock'))return;
   terminal.classList.add('illustrated-terminal');output.classList.add('skill-screen');output.prepend(image('dev-terminal','skill-device-art'));
   const dock=document.createElement('aside');dock.className='skill-dock';dock.setAttribute('aria-label','生成的 Skill');dock.append(image('dev-cartridge','skill-cartridge'),image('dev-dock','skill-dock-art'));const title=document.createElement('b');title.className='skill-cartridge-label';title.textContent='SKILL';dock.append(title);
   const save=$('skillSave');dock.append(save);terminal.querySelector('.skill-console-grid').append(dock);
  }
 }
 const original=renderSkillPanel;renderSkillPanel=function(){original();decorate();};
 const originalPage=renderPage;renderPage=function(){originalPage();decorate();};
 // Review comments and asynchronously fetched dashboards can repaint without renderPage.
 new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.review-note')||n.querySelector?.('.review-note')))))decorate();}).observe($('taskContent'),{childList:true,subtree:true});
 function animationState(){const busy=!!project().ai?.[pageKey()]?.job||!!project().ai?.[pageKey()]?.submitting;desk.dataset.artRunning=String(busy||!!window.StudioMaintenance?.summary()?.running&&role.id==='dev');desk.dataset.artPaused=String(document.hidden||!desk.open);const m=project().skillStudio;desk.dataset.skillReady=String(!!m?.draft&&!m?.job);}
 new MutationObserver(animationState).observe(desk,{attributes:true,attributeFilter:['open','data-role']});document.addEventListener('visibilitychange',animationState);setInterval(animationState,1200);
 decorate();animationState();
})();

HomeActors.mount({root:document.querySelector("#room .office-scenery"),assets:ASSETS,available:{cut:[0,2]}}).then(api=>window.homeActors=api).catch(e=>console.warn("首页动作加载失败",e.message));
