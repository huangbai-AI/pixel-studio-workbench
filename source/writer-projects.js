/* Project shelf uses the original project IDs and storage, so every desk keeps its drafts. */
(()=>{
let home=false;
const E=escapeHTML,content=$('desk').querySelector('.desk-content');
const shelf=document.createElement('section');shelf.id='writerProjects';shelf.hidden=true;content.before(shelf);
const modal=document.createElement('dialog');modal.id='writerProjectDialog';modal.setAttribute('aria-labelledby','writerProjectDialogTitle');document.body.append(modal);
const stages=['选题','大纲','脚本'];
const fresh=name=>({name,brief:'',notes:{},statuses:{},edits:{},extra:{},incoming:[],reviews:[],ai:{},createdAt:Date.now(),updatedAt:Date.now()});
const busy=p=>Object.values(p.ai||{}).some(d=>d.job||d.submitting)||window.StudioWriterFlow?.isBusy(Object.keys(state.projects).find(id=>state.projects[id]===p));
function stage(p){for(const t of stages.slice().reverse()){const d=p.ai?.['copy:'+t];if(d?.job||d?.submitting)return t+'生成中';if(d?.result?.trim())return t+'已有草稿';}return p.ai?.['copy:选题']?.references?.length?'已选参考':'待选题';}
function nextTab(p){if(p.ai?.['copy:脚本']?.result)return '脚本';if(p.ai?.['copy:大纲']?.result)return '大纲';return '选题';}
const fingerprint=p=>JSON.stringify({...p,updatedAt:undefined});
let fingerprints=new Map(Object.entries(state.projects).map(([id,p])=>[id,fingerprint(p)]));
const originalSave=save;
save=function(){for(const [id,p]of Object.entries(state.projects)){const f=fingerprint(p);if(fingerprints.get(id)!==f)p.updatedAt=Date.now();fingerprints.set(id,f);}originalSave();};
function paint(){
 const copy=role.id==='copy';$('desk').dataset.writerHome=String(copy&&home);shelf.hidden=!copy||!home;
 if(!copy)return;
 if(!home)return;
 const rows=Object.entries(state.projects).sort((a,b)=>(b[1].updatedAt||0)-(a[1].updatedAt||0));
 shelf.innerHTML=`<div class="project-shelf-heading"><div><h3>我的项目</h3></div><button id="writerNewProject" class="solid">＋ 新建项目</button></div><div class="project-folder-grid">${rows.map(([id,p],i)=>`<article class="project-folder"><div class="folder-tab" aria-hidden="true">${String(i+1).padStart(2,'0')}</div><div class="folder-paper"><span class="folder-stage">${E(stage(p))}</span><details class="folder-menu"><summary aria-label="管理项目：${E(p.name)}">•••</summary><div><button data-rename="${E(id)}">重命名</button><button data-delete="${E(id)}">删除项目</button></div></details><button class="folder-open" data-open="${E(id)}" aria-label="打开项目：${E(p.name)}"><h4>${E(p.name)}</h4><div class="folder-stages">${stages.map(t=>`<span class="${p.ai?.['copy:'+t]?.result?'has-draft':''}">${t}</span>`).join('')}</div><span class="folder-bottom"><time>${p.updatedAt?new Date(p.updatedAt).toLocaleDateString('zh-CN')+' 更新':'已有项目'}</time><b>打开项目 ↗</b></span></button></div></article>`).join('')}</div>`;
 $('writerNewProject').onclick=()=>edit();shelf.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>enter(b.dataset.open));shelf.querySelectorAll('[data-rename]').forEach(b=>b.onclick=()=>edit(b.dataset.rename));shelf.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>remove(b.dataset.delete));
}
function enter(id,first=false){if(!state.projects[id])return;state.active=id;home=false;save();refreshProjects();tab=first?'选题':nextTab(project());renderTabs();renderPage();paint();$('deskScroll').scrollTop=0;}
function edit(id){const p=state.projects[id];modal.innerHTML=`<form id="writerProjectForm"><h3 id="writerProjectDialogTitle">${p?'重命名项目':'新建创作项目'}</h3><label for="writerProjectName">项目名称</label><input id="writerProjectName" maxlength="80" required placeholder="例如：我的下一期视频"><div class="project-dialog-actions"><button type="button" data-cancel>取消</button><button class="solid" type="submit">${p?'保存名称':'创建并开始选题'}</button></div></form>`;$('writerProjectName').value=p?.name||'';modal.querySelector('[data-cancel]').onclick=()=>modal.close();$('writerProjectForm').onsubmit=e=>{e.preventDefault();const name=$('writerProjectName').value.trim();if(!name){$('writerProjectName').focus();return;}if(p){p.name=name;save();refreshProjects();modal.close();paint();}else{const key='project-'+crypto.randomUUID();state.projects[key]=fresh(name);modal.close();enter(key,true);}};modal.showModal();$('writerProjectName').focus();}
function remove(id){const p=state.projects[id];if(!p)return;if(busy(p)){toast('项目仍有任务在运行，请先完成或取消任务');return;}modal.innerHTML=`<h3 id="writerProjectDialogTitle">删除这个项目？</h3><p>「${E(p.name)}」将从项目首页移除，包含它的选题、大纲和脚本。</p><div class="project-dialog-actions"><button data-cancel>取消</button><button id="writerConfirmDelete" class="solid">删除项目</button></div>`;modal.querySelector('[data-cancel]').onclick=()=>modal.close();$('writerConfirmDelete').onclick=()=>{if(busy(p)){toast('项目仍有任务在运行');return;}(state.archivedProjects??={})[id]={...p,deletedAt:Date.now()};delete state.projects[id];if(!Object.keys(state.projects).length){const key='project-'+crypto.randomUUID();state.projects[key]=fresh('我的下一期视频');}if(!state.projects[state.active])state.active=Object.keys(state.projects)[0];save();refreshProjects();modal.close();paint();toast('项目已删除');};modal.showModal();}
const originalOpen=openRole;openRole=function(id){home=false;originalOpen(id);paint();};
const originalRender=renderPage;renderPage=function(){originalRender();paint();};
const originalSkill=renderSkillPanel;renderSkillPanel=function(){originalSkill();if(role.id==='copy'&&home)paint();};
window.StudioWriterProjects={stage,openCurrent(){home=false;paint();}};
})();

/* Role opening motion. The original modal and focus lifecycle stay intact. */
(()=>{
 const original=openRole,desk=$('desk'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),nativeClose=desk.close.bind(desk);let entrance,closing=false,returnValue;
 function stop(){if(entrance)entrance.onfinish=null;entrance?.cancel();entrance=null;closing=false;delete desk.dataset.closing;}
 function complete(){const value=returnValue;stop();nativeClose(value);}
 desk.close=function(value){if(!desk.open||closing)return;returnValue=value;if(reduced.matches||!entrance){complete();return;}closing=true;desk.dataset.closing='true';entrance.onfinish=complete;if(entrance.playState==='finished')entrance.currentTime=640;entrance.reverse();};
 desk.addEventListener('cancel',e=>{e.preventDefault();desk.close();});
 reduced.addEventListener('change',e=>{if(e.matches){if(closing)complete();else stop();}});
 openRole=function(id){const opening=!desk.open;stop();const source=document.querySelector('.station[data-role="'+id+'"]')?.getBoundingClientRect();original(id);if(!opening||reduced.matches||!source)return;
 const rect=desk.getBoundingClientRect(),dx=source.left+source.width*.5-(rect.left+rect.width*.5),dy=source.top+source.height*.55-(rect.top+rect.height*.5);
 const fromBelow=dy>=0;
 const narrow=fromBelow?'polygon(0% 0%,100% 0%,96% 25%,83% 50%,64% 75%,54% 100%,46% 100%,36% 75%,17% 50%,4% 25%)':'polygon(46% 0%,54% 0%,64% 25%,83% 50%,96% 75%,100% 100%,0% 100%,4% 75%,17% 50%,36% 25%)';
 const wide='polygon(0% 0%,100% 0%,100% 25%,100% 50%,100% 75%,100% 100%,0% 100%,0% 75%,0% 50%,0% 25%)';
 entrance=desk.animate([
 {offset:0,opacity:0,transform:`translate(${dx}px,${dy}px) scale(.06,.10)`,clipPath:narrow},
 {offset:.18,opacity:.9,transform:`translate(${dx*.72}px,${dy*.72}px) scale(.25,.42)`,clipPath:narrow},
 {offset:.56,opacity:1,transform:`translate(${dx*.16}px,${dy*.16}px) scale(.82,.94)`,clipPath:wide},
 {offset:.83,opacity:1,transform:'translate(0,0) scale(1.008,1.006)',clipPath:wide},
 {offset:1,opacity:1,transform:'translate(0,0) scale(1)',clipPath:wide}
 ],{duration:640,easing:'cubic-bezier(.22,.7,.25,1)'});
 };
})();

/* Arrange auxiliary records after the primary task without altering handlers or drafts. */
(()=>{
 const base=renderSkillPanel;
 renderSkillPanel=function(){
  // Unwrap retained records before the established render chain rebuilds them.
  const old=$('taskAuxiliary');if(old){const panel=old.querySelector('#workflowPanel');if(panel)old.before(panel);old.remove();}
  base();
  const title={'ops:发布':'发布排期','design:素材':'素材与口播对应'}[pageKey()],panel=$('workflowPanel');
  if(title&&panel){const details=document.createElement('details');details.id='taskAuxiliary';details.className='task-auxiliary';const summary=document.createElement('summary');summary.textContent=title;details.append(summary,panel);skillBox.after(details);}
 };
})();

/* Illustrated writing desk; moves existing controls without replacing their handlers. */
(()=>{
 const base=renderSkillPanel;
 renderSkillPanel=function(){base();if(role.id!=='copy')return;const flow=skillBox.querySelector('.draft-flow'),res=flow?.querySelector('.result-column');if(!res)return;
 const roller=document.createElement('img');roller.className='writer-roller-art';roller.src=ASSETS['writer-roller'];roller.alt='';roller.setAttribute('aria-hidden','true');res.prepend(roller);res.hidden=false;
 if(tab!=='选题'){const tray=document.createElement('div');tray.className='writer-input-tray';const options=skillBox.querySelector('.writer-regenerate');if(options){options.open=true;tray.append(options);}const delivery=skillBox.querySelector('.writer-delivery');if(delivery)tray.append(delivery);flow.prepend(tray);}
 flow.classList.add('illustrated-writer');
 };
})();
