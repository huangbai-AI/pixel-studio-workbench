const skillPages={
 'copy:选题':['huangbai-script','生成 5 个选题','这期想讲什么？给谁看？可以附上选题库筛选结果或参考片说明。'],
 'copy:大纲':['huangbai-script','生成大纲','选中了什么方向？希望观众看完学会什么？'],
 'copy:脚本':['huangbai-script','生成脚本','描述视频主题、时长与必须讲到的内容。'],
 'cut:剪辑':['hyperframes','生成剪辑方案','粘贴脚本，描述节奏、画幅、现有原片和配音。'],
 'design:封面':['tp-codex-cover-and-copy','生成封面图片','描述视频主题、要出现的标题和喜欢的风格。'],
 'design:素材':['imagegen','整理素材与提示词','描述要配的画面，注明需要保留的人物、道具和尺寸。'],
 'ops:发布':['tp-codex-cover-and-copy','生成发布文案','描述视频内容、发布平台及需要保留的信息。'],
 'ops:数据分析':['Spreadsheets','分析导入数据','导入 CSV，说明平台、统计周期以及想比较的指标。'],
 'dev:需求':['systematic-debugging','整理需求','哪里不好用？你希望它怎样工作？'],
 'dev:开发':['systematic-debugging','生成修复建议','粘贴代码、报错或复现步骤，我会给出检查和修改建议。'],
 'dev:交付':['systematic-debugging','整理验收清单','描述已经做完的内容与测试结果，整理可交付项和待验证项。']
};
let bridgeOnline=false,bridgeCheck=null;const watching=new Set();
const draftAt=(pr,k)=>((pr.ai??={})[k]??={request:'',materials:'',result:'',job:null,history:[]});
const currentDraft=()=>draftAt(project(),pageKey());
const skillBox=document.createElement('section');skillBox.id='skillPanel';$('taskContent').before(skillBox);
const examples=document.createElement('details');examples.className='task-example';examples.innerHTML='<summary>任务清单与参考示例</summary>';$('taskContent').before(examples);examples.append($('taskContent'));

const projectBar=document.createElement('div');projectBar.className='project-tools';
for(const id of ['projectSelect','newProject','backup'])projectBar.append($(id));
const restore=document.createElement('button');restore.textContent='导入备份';restore.onclick=()=>{
 const f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=async()=>{try{const x=JSON.parse(await f.files[0].text());if(!x.projects||!x.projects[x.active])throw Error();for(const p of Object.values(x.projects))if(!p.name||!p.notes||!p.edits||!p.statuses||!p.extra||!Array.isArray(p.reviews)||!Array.isArray(p.incoming))throw Error();for(const [id,p] of Object.entries(x.projects))state.projects[id in state.projects?'import-'+Date.now()+'-'+id:id]=p;save();refreshProjects();toast('已导入，原项目保留');}catch{toast('备份格式不正确，未改动原项目');}};f.click();};projectBar.append(restore);$('desk').querySelector('.projectline').after(projectBar);
$('projectSelect').onchange=e=>{state.active=e.target.value;save();renderPage();};
$('newProject').onclick=()=>{const id='project-'+Date.now();state.projects[id]={name:'新项目',brief:'',notes:{},statuses:{},edits:{},extra:{},incoming:[],reviews:[],ai:{}};state.active=id;save();refreshProjects();renderPage();showProject();};
// Secondary tools stay available without competing with the drafting flow.
const utilities=document.createElement('details');utilities.className='workspace-utilities';
utilities.innerHTML='<summary>项目与工作记录</summary>';
$('desk').querySelector('.desk-content').append(utilities);
utilities.append($('desk').querySelector('.projectline'),projectBar,$('notesArea'),$('handoff'),$('desk').querySelector('.details-grid'));
$('newProject').textContent='新建项目';$('backup').textContent='导出项目';
$('copyPage').hidden=true;$('exportPage').hidden=true;$('insertTemplate').hidden=true;
const pageGuides={
 'copy:选题':['找到这一期值得拍的方向','挑选参考，描述本期想法，得到 5 个有来源的选题。'],
 'copy:大纲':['把选题整理成视频结构','补充时长与重点，得到分段大纲。'],
 'copy:脚本':['写出可以继续打磨的脚本','描述表达方式，得到口播与画面建议。'],
 'cut:剪辑':['把脚本变成剪辑方案','说明素材与节奏，得到镜头顺序和剪辑建议。'],
 'design:封面':['为这一期设计封面','得到标题、构图方案与生图提示词。'],
 'design:素材':['列出需要制作的画面','得到素材清单和对应的生图提示词。'],
 'ops:发布':['准备发布文案','说明平台和内容，得到标题、简介与发布检查项。'],
 'ops:数据分析':['从数据里找下一步方向','导入 CSV，比较表现并整理可验证的建议。'],
 'dev:需求':['把想法整理成明确需求','描述问题和预期，得到可执行的需求说明。'],
 'dev:开发':['定位问题，准备修改','附上报错与代码，得到排查步骤和修复建议。'],
 'dev:交付':['检查是否准备好交付','说明完成情况，得到验收清单与待验证项。']
};
async function bridge(path,body){const r=await fetch(STUDIO_BRIDGE.url+path,{method:body?'POST':'GET',headers:{'X-Studio-Token':STUDIO_BRIDGE.token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});const j=await r.json();if(!r.ok){const error=Error(j.error||'连接失败');error.status=r.status;throw error;}return j;}
async function checkBridge(){try{const h=await bridge('/api/health');bridgeOnline=h.ready;window.skillAvailability=h.skills;}catch{bridgeOnline=false;}if($('bridgeState'))$('bridgeState').textContent=bridgeOnline?'本机 AI 已连接':'未连接本机服务 · 请运行“启动工作台.command”';return bridgeOnline;}
function downloadText(name,text,type='text/plain;charset=utf-8'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function makeBrief(pr,k,d){const context=Object.entries(pr.ai||{}).filter(([key,v])=>key!==k&&v.result).map(([page,v])=>({page,draft:v.result.slice(0,18000)}));return {...(k==='design:封面'?{ratio:'3:4',ratios:['3:4','4:3','16:9'],count:3,useHuangbai:true,previousDesigns:d.coverPrompts||[],confirmImageCharge:true}:{}),page:k,request:d.request,project:{name:pr.name,brief:pr.brief},materials:buildMaterials(d),notes:pr.notes[k]||'',upstream:context};}
function renderSkillPanel(){
 const k=pageKey(),cfg=skillPages[k];examples.open=!cfg;examples.hidden=!!cfg;examples.querySelector('summary').textContent=k==='cut:审片'?'本地视频审片':state.active==='demo'?'查看示例任务清单':'项目任务清单';skillBox.hidden=!cfg;if(!cfg){skillBox.replaceChildren();return;}
 const d=currentDraft(),busy=!!d.job||!!d.submitting;
 if(k==='design:封面'){renderCoverPanel(d);return;}
 const guide=pageGuides[k];
 examples.hidden=!!cfg;utilities.open=false;
 skillBox.innerHTML=`<div class="draft-flow"><div class="request-column"><label class="field-label" for="aiRequest"><span class="step-dot">1</span> ${k==='copy:选题'?'选参考，描述想法':'描述你的需求'}</label>${k==='copy:选题'?'<div class="topic-source"><b>从选题库挑选参考</b><button id="browseTopics">选择参考资料</button><small id="topicSourceState"></small><div id="chosenTopics"></div></div>':''}<textarea id="aiRequest" rows="5" placeholder="${escapeHTML(cfg[2])}"></textarea><details class="ai-materials" ${k==='ops:数据分析'&&!d.materials?'open':''}><summary>${d.materials?'参考资料已添加 · 查看 / 修改':'补充资料（可选）'}</summary><textarea id="aiMaterials" aria-label="补充参考资料" rows="4" placeholder="粘贴选题、脚本、字幕或数据文本"></textarea><div class="ai-tools"><button id="importMaterial">导入文件</button><a href="https://cccircccle715.github.io/video-collect-team/" target="_blank" rel="noopener">选题库 ↗</a></div><small>支持 TXT / MD / CSV / JSON / SRT / VTT</small></details><div class="ai-actions"><button id="runSkill" class="solid" ${busy?'disabled':''}>${busy?'正在生成草稿…':cfg[1]+' →'}</button><button id="cancelSkill" class="text" ${busy?'':'hidden'}>取消生成</button></div><p id="aiStatus" role="status">${escapeHTML(d.error||(busy?'正在生成…': ''))}</p><details class="connection-details"><summary><span id="bridgeState">${bridgeOnline?'本机 AI 已连接':'正在检查连接…'}</span></summary><span class="skill-label">${escapeHTML(cfg[0])}</span><p>调用本机 Codex 生成文字草稿；生图、渲染和发布需在对应工具完成。</p><button id="copyBrief" class="text">复制需求给豆包</button></details></div><div class="result-column"><div class="result-heading"><label class="field-label" for="aiResult"><span class="step-dot">2</span> 修改与保存</label></div><div class="result-empty" ${d.result?'hidden':''}><span class="empty-paper">✎</span><h4>${busy?'正在整理你的草稿':'草稿会出现在这里'}</h4></div><div id="resultBox" ${d.result?'':'hidden'}><textarea id="aiResult" rows="12" aria-label="草稿内容"></textarea><div class="result-footer"><button id="exportDraft">导出草稿</button><details class="result-more"><summary>更多操作</summary><div class="ai-tools"><button id="copyDraft" class="text">复制草稿</button><button id="adoptDraft" class="text">存入工作笔记</button></div></details></div></div><details class="ai-history" ${d.history.length?'':'hidden'}><summary>历史版本（${d.history.length}）</summary><div id="draftHistory"></div></details></div></div>`;

 $('aiRequest').value=d.request;$('aiMaterials').value=d.materials;$('aiResult').value=d.result;
 $('aiRequest').oninput=e=>{d.request=e.target.value;save();};$('aiMaterials').oninput=e=>{d.materials=e.target.value;save();};$('aiResult').oninput=e=>{d.result=e.target.value;save();};
 $('importMaterial').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.txt,.md,.csv,.json,.srt,.vtt';input.onchange=async()=>{const f=input.files[0];if(!f)return;if(f.size>240000){toast('资料超过 240 KB，请先筛选需要的部分');return;}d.materials=(d.materials?d.materials+'\n\n':'')+'【'+f.name+'】\n'+await f.text();save();renderSkillPanel();};input.click();};
 if(k==='copy:选题'){ $('browseTopics').onclick=()=>window.openStudioLibrary();renderChosenTopics(d);}
 $('runSkill').onclick=runSkill;$('cancelSkill').onclick=()=>cancelGeneration(state.active,k);
 $('copyBrief').onclick=()=>copyText('请使用 '+cfg[0]+' 技能处理下列任务。只生成可修改草稿，未执行的操作不要声称已完成。\n'+JSON.stringify(makeBrief(project(),k,d),null,2));
 $('adoptDraft').onclick=()=>{project().notes[k]=d.result;save();$('workNotes').value=d.result;toast('已存入本页笔记，可交接给下一岗位');};
 $('exportDraft').onclick=()=>downloadText(project().name+'-'+tab+'.md',d.result);$('copyDraft').onclick=()=>copyText(d.result);
 d.history.slice().reverse().forEach(h=>{const p=document.createElement('pre');p.textContent=new Date(h.at).toLocaleString()+'\n'+h.text;$('draftHistory').append(p);});
 addNextStep(d,k);checkBridge();if(d.job)watchJob(state.active,k,d.job);
}
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('已复制');}catch{downloadText('任务.txt',text);toast('复制受限，已导出文本');}}
async function runSkill(){const pid=state.active,k=pageKey(),pr=project(),d=currentDraft();if(!d.request.trim()&&!(k==='ops:数据分析'&&d.analyticsSnapshot)){toast('先写下这一步的需求');$('aiRequest').focus();return;}if(k==='copy:选题'&&!buildMaterials(d).trim()){toast('先选择选题库参考，或在补充资料中填写依据');$('aiMaterials').closest('details').open=true;$('aiMaterials').focus();return;}if(d.job||d.submitting)return;d.submitting=true;d.cancelRequested=false;d.requestId=crypto.randomUUID().replaceAll('-','');d.generation={status:'connecting',started:Date.now(),stage:'正在连接 AI 服务'};save();window.renderGenerationProgress?.();const button=$('runSkill');button.disabled=true;button.textContent='正在连接…';try{const j=await bridge('/api/jobs',{...makeBrief(pr,k,d),requestId:d.requestId});d.job=j.status==='cancelled'?null:j.id;d.submitting=false;if(d.cancelRequested)Object.assign(j,await bridge('/api/jobs/'+j.id+'/cancel',{}));if(j.status==='cancelled'&&!j.local_active){d.job=null;d.generation={...d.generation,status:'cancelled',finished:Date.now()};d.error=j.error||'已取消，已有草稿保留。';save();if(state.active===pid&&pageKey()===k)renderSkillPanel();return;}d.generation={status:j.status||'queued',started:(j.created||Date.now()/1000)*1000,stage:j.stage||'任务已提交，等待生成'};d.error='';save();if(state.active===pid&&pageKey()===k)renderSkillPanel();watchJob(pid,k,j.id);}catch(e){d.submitting=false;if(d.cancelRequested){d.generation={...d.generation,status:'cancelled',finished:Date.now()};d.error='取消请求已发送；若服务未连接，请恢复连接后核对任务。';save();if(state.active===pid&&pageKey()===k)renderSkillPanel();return;}d.generation={...d.generation,status:'error',finished:Date.now(),stage:'生成未能启动'};d.error=e.message==='Failed to fetch'?'本机服务未连接。请运行“启动工作台.command”后重试。':e.message;save();if(state.active===pid&&pageKey()===k)renderSkillPanel();}}
async function watchJob(pid,k,id){if(watching.has(id))return;watching.add(id);try{while(state.projects[pid]&&draftAt(state.projects[pid],k).job===id){let j;try{j=await bridge('/api/jobs/'+id);}catch(e){if(e.status===404){const lost=draftAt(state.projects[pid],k);if(lost.job===id){lost.job=null;lost.generation={...lost.generation,status:'error',finished:Date.now(),stage:'任务已中断'};lost.error='生成任务已不存在。需求和已有草稿已保留，请重新生成。';save();if(state.active===pid&&pageKey()===k)renderSkillPanel();}break;}const waiting=draftAt(state.projects[pid],k);if(waiting.job!==id)break;waiting.generation={...waiting.generation,status:'reconnecting',stage:'连接中断，正在重新连接'};if(state.active===pid&&pageKey()===k)window.renderGenerationProgress?.();if(state.active===pid&&pageKey()===k&&$('aiStatus'))$('aiStatus').textContent='连接暂时中断，正在重新连接；需求和已有草稿已保存。';await new Promise(r=>setTimeout(r,5000));continue;}const d=draftAt(state.projects[pid],k);if(d.job!==id)break;d.generation={...d.generation,status:j.status==='cancelled'&&j.local_active?'cancelling':j.status,progress:Number.isFinite(j.progress)?j.progress:null,retryWaiting:!!j.retry_waiting,retryCount:j.retry_count||0,attempt:j.attempt||null,engine:j.engine||null,completedImages:j.images?.length||0,percent:d.generation?.percent||0,started:(j.created||Date.now()/1000)*1000,finished:j.finished?j.finished*1000:(['done','error','cancelled'].includes(j.status)?Date.now():null),stage:j.stage||({queued:'等待 AI 开始生成',running:k==='design:封面'?'正在整理封面方案':'AI 正在撰写草稿',done:'生成完成',error:'生成失败',cancelled:'已取消生成'}[j.status]||'正在处理')};if(state.active===pid&&pageKey()===k)window.renderGenerationProgress?.();if(['done','error','cancelled'].includes(j.status)&&!j.local_active){d.job=null;d.cancelRequested=false;d.cancelling=false;if(j.status==='done'){if(d.result)d.history.push({at:Date.now(),text:d.result});d.history=d.history.slice(-5);d.result=j.result;if(j.images){d.coverCount=3;d.coverPrompts=j.prompts||[];d.images=j.images.map((v,i)=>({job:id,index:i,type:v.type,ratio:v.ratio}));}d.error='';}else {if(j.images?.length)d.images=j.images.map((v,i)=>({job:id,index:i,type:v.type,ratio:v.ratio}));d.error=j.error||'已取消';}save();if(state.active===pid&&pageKey()===k)renderSkillPanel();break;}if(state.active===pid&&pageKey()===k&&$('aiStatus')&&j.stage)$('aiStatus').textContent=j.stage;await new Promise(r=>setTimeout(r,1800));}}finally{watching.delete(id);}}


function buildMaterials(d){return [(d.references||[]).length?'来自选题中台的用户选中参考（保留原帖与作者，只依据提供的信息，不虚构已看过视频）：\n'+JSON.stringify(d.references,null,2):'',d.materials||''].filter(Boolean).join('\n\n');}
function renderChosenTopics(d){const rows=d.references||[];$('topicSourceState').textContent=rows.length?'已选 '+rows.length+' 条 · 生成时自动附带原帖来源':d.materials?'已填写补充资料，也可从选题库挑选':'未选择 · 点上方按钮进入选题库';const box=$('chosenTopics');box.replaceChildren();rows.forEach((r,i)=>{const item=document.createElement('div');item.className='chosen-topic';const label=document.createElement('span');label.textContent=r.title;const remove=document.createElement('button');remove.className='text';remove.textContent='×';remove.setAttribute('aria-label','移除参考：'+r.title);remove.onclick=()=>{d.references.splice(i,1);save();renderChosenTopics(d);};item.append(label,remove);box.append(item);});}
function addNextStep(d,k){if(!d.result)return;const routes={'copy:选题':['copy','大纲','继续写大纲'],'copy:大纲':['copy','脚本','继续写脚本'],'copy:脚本':['cut','审片','交给剪辑师'],'design:封面':['ops','发布','准备发布文案']};const next=routes[k];if(!next)return;const button=document.createElement('button');button.className='next-step';button.textContent=next[2]+' →';button.onclick=()=>{role=roles.find(r=>r.id===next[0]);openRole(role.id);tab=next[1];renderTabs();renderPage();$('deskScroll').scrollTop=0;$('aiRequest')?.focus();toast('上一阶段草稿会作为参考，请补充本步要求');};$('resultBox').querySelector('.result-footer').prepend(button);}

const printedCovers=new Set();
function dPrintFresh(item){const key=item.job+':'+item.index;if(printedCovers.has(key))return false;printedCovers.add(key);return currentDraft().generation?.status==='done';}
let coverURLs=[];const coverReads=new Set();
let coverCableObserver;
const coverDemo={running:false,count:0,run:0};
window.StudioCoverDemo=coverDemo;
function renderCoverPanel(){
 const owner=project(),draft=currentDraft();let liveOp=null;
 coverCableObserver?.disconnect();coverReads.forEach(c=>c.abort());coverReads.clear();coverURLs.forEach(u=>URL.revokeObjectURL(u));coverURLs=[];
 coverDemo.run++;coverDemo.running=false;coverDemo.count=0;utilities.open=false;
 skillBox.innerHTML=`<section class="cover-demo" aria-label="封面打印"><div class="demo-printer-stage">
 <div class="demo-printer-machine">
  <img class="demo-printer-art" src="${ASSETS['cover-printer-pixel']}" alt="正面像素封面打印机">
  <div class="demo-printer-display" role="status">按星星出片</div>
  <button id="demoPrint" type="button" aria-label="生成三张封面" title="打印三张封面"></button>
  <div class="demo-print-light" aria-hidden="true"></div>
  <div class="demo-photo-feed" aria-hidden="true"></div>
  <img class="demo-printer-lip" src="${ASSETS['cover-printer-pixel']}" alt="" aria-hidden="true">
 </div>
 <div class="demo-photo-pile" aria-label="打印出的封面"></div>
 </div></section>`;
 const stage=skillBox.querySelector('.demo-printer-stage'),button=$('demoPrint'),pile=stage.querySelector('.demo-photo-pile'),feed=stage.querySelector('.demo-photo-feed'),display=stage.querySelector('.demo-printer-display');
 const makeDownloadable=(card,img,i)=>{card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label',img.alt+'，下载原图');card.title='点击下载封面原图';const download=()=>{const a=document.createElement('a');a.href=img.src;a.download='封面-'+(i+1)+'.png';a.click();};card.onclick=download;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();download();}};};
 const activeAnimations=new Set();
 const refresh=()=>window.StudioDeskSignal?.refresh();
 const valid=run=>run===coverDemo.run&&stage.isConnected&&$('desk').open&&role.id==='design';
 const stop=()=>{
  if(liveOp)void StudioLive.cancel(liveOp);
  coverDemo.run++;
  for(const animation of activeAnimations)animation.cancel();activeAnimations.clear();feed.replaceChildren();
  if(coverDemo.running){pile.replaceChildren();coverDemo.count=0;}
  coverDemo.running=false;stage.dataset.printing='false';stage.dataset.phase='idle';button.setAttribute('aria-label','生成三张封面');button.title='打印三张封面';display.textContent=coverDemo.count?'再印一组':'按星星出片';refresh();
 };
 const animate=async(el,frames,options)=>{
  const animation=el.animate(frames,options);activeAnimations.add(animation);
  try{await animation.finished;return true;}catch{return false;}finally{activeAnimations.delete(animation);animation.cancel();}
 };
 button.onclick=async()=>{
  if(coverDemo.running){stop();return;}
  const run=++coverDemo.run;coverDemo.running=true;coverDemo.count=0;pile.replaceChildren();stage.dataset.printing='true';button.setAttribute('aria-label','停止打印');button.title='停止打印';display.textContent='准备出片';refresh();
  try{
   liveOp={cancelled:false};
   draft.request=draft.request||draftAt(owner,'copy:选题').request||owner.workflow?.chosenTopic||'豆包工作台：我的自媒体团队';
   const result=await StudioLive.execute(makeBrief(owner,'design:封面',draft),liveOp,j=>{if(valid(run))display.textContent=j.stage||'正在生成封面';});
   if(!valid(run))return;
   draft.images=result.images.map((image,index)=>({job:result.id,index,type:image.type,ratio:image.ratio}));draft.result=result.result;save();liveOp=null;
   const photos=await Promise.all(draft.images.map(async(item,i)=>{const response=await fetch(STUDIO_BRIDGE.url+'/api/images/'+item.job+'/'+item.index,{headers:{'X-Studio-Token':STUDIO_BRIDGE.token}});if(!response.ok)throw Error('封面图片读取失败');const url=URL.createObjectURL(await response.blob());coverURLs.push(url);const img=new Image();img.src=url;img.alt=['3:4 竖版封面','4:3 横版封面','16:9 横版封面'][i];img.style.aspectRatio=['3 / 4','4 / 3','16 / 9'][i];img.style.objectFit='cover';await img.decode();return img;}));
   if(!valid(run))return;
   void window.StudioDoubao?.notify('cover-started');
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   stage.dataset.phase='feeding';display.textContent='三张一起出片';
   const cards=photos.map((img,i)=>{
    const card=document.createElement('figure');card.className='demo-photo';card.setAttribute('aria-label',img.alt);card.append(img);makeDownloadable(card,img,i);
    card.style.left=[10,33.333,56.666][i]+'%';card.style.zIndex=i+1;feed.append(card);return card;
   });
   const clearance=stage.clientHeight*.025;
   // Start all three sheets in the same frame; the slot clips every hidden portion.
   const fed=await Promise.all(cards.map(card=>{
    card.style.transform=`translateY(${clearance}px)`;
    return animate(card,[{transform:'translateY(-100%)'},{transform:`translateY(${clearance}px)`}],{duration:reduced?1:460,easing:'cubic-bezier(.18,.72,.25,1)',fill:'both'});
   }));
   if(fed.some(x=>!x)||!valid(run))return;
   stage.dataset.phase='settling';
   // Preserve each sheet's position at the mouth, then fan out together with one short rebound.
   const landed=await Promise.all(cards.map((card,i)=>{
    const from=card.getBoundingClientRect(),area=pile.getBoundingClientRect();
    const startX=(from.left-area.left)*pile.clientWidth/area.width,startY=(from.top-area.top)*pile.clientHeight/area.height;
    const angle=[-9,2,10][i];
    card.style.setProperty('--photo-x',[16,39,62][i]+'%');card.style.setProperty('--photo-y',[59,65,59][i]+'%');card.style.setProperty('--photo-angle',angle+'deg');
    card.style.removeProperty('left');card.style.removeProperty('transform');pile.append(card);
    const dx=startX-card.offsetLeft,dy=startY-card.offsetTop;
    return animate(card,[{transform:`translate(${dx}px,${dy}px) rotate(0deg)`},{offset:.72,transform:`translate(0,7px) rotate(${angle+2}deg)`},{offset:.9,transform:`translate(0,-2px) rotate(${angle-1}deg)`},{transform:`translate(0,0) rotate(${angle}deg)`}],{duration:reduced?1:440,easing:'cubic-bezier(.2,.75,.25,1)',fill:'both'});
   }));
   if(landed.some(x=>!x)||!valid(run))return;
   cards.forEach(card=>card.tabIndex=0);coverDemo.count=3;refresh();
   if(valid(run)){coverDemo.running=false;stage.dataset.printing='false';stage.dataset.phase='idle';display.textContent='再印一组';button.setAttribute('aria-label','生成三张封面');button.title='打印三张封面';refresh();}
  }catch(e){if(run===coverDemo.run){stop();display.textContent='生成未完成';toast(e.message);draft.error=e.message;save();}}
 };
 if(draft.images?.length){
  const renderId=coverDemo.run;
  Promise.all(draft.images.map(async(item,i)=>{
   const response=await fetch(STUDIO_BRIDGE.url+'/api/images/'+item.job+'/'+item.index,{headers:{'X-Studio-Token':STUDIO_BRIDGE.token}});
   if(!response.ok)throw Error('已保存封面无法读取，请确认本机数据仍在');
   const img=new Image(),url=URL.createObjectURL(await response.blob());coverURLs.push(url);img.src=url;img.alt=item.ratio+' 已保存封面';await img.decode();
   if(renderId!==coverDemo.run||coverDemo.running)return;
   const card=document.createElement('figure');card.className='demo-photo';card.tabIndex=0;card.style.setProperty('--photo-x',[16,39,62][i]+'%');card.style.setProperty('--photo-y',[59,65,59][i]+'%');card.style.setProperty('--photo-angle',[-9,2,10][i]+'deg');card.append(img);makeDownloadable(card,img,i);pile.append(card);
  })).then(()=>{if(renderId===coverDemo.run&&!coverDemo.running){coverDemo.count=draft.images.length;display.textContent='再印一组';refresh();}}).catch(e=>{if(renderId===coverDemo.run&&!coverDemo.running){display.textContent='图片读取失败';toast(e.message);}});
 }
 const observer=new MutationObserver(()=>{if(!$('desk').open||role.id!=='design'||!stage.isConnected){stop();observer.disconnect();}});observer.observe($('desk'),{attributes:true,attributeFilter:['open','data-role']});
 refresh();
}
function mountCoverCable(){
 const bench=skillBox.querySelector('.printer-workbench'),screen=bench.querySelector('.monitor-console'),printer=bench.querySelector('.printer-stage');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('device-cable');svg.setAttribute('aria-hidden','true');
 svg.innerHTML='<path class="cable-shadow"/><path class="cable-outline"/><path class="cable-jacket"/><path class="cable-highlight"/><path class="cable-pulse" pathLength="100"/><g class="cable-plugs"></g>';bench.prepend(svg);
 const draw=()=>{if(!bench.isConnected){coverCableObserver?.disconnect();return;}const raw=bench.getBoundingClientRect(),sx=bench.offsetWidth/raw.width,sy=bench.offsetHeight/raw.height;const local=el=>{const r=el.getBoundingClientRect();return {left:(r.left-raw.left)*sx,top:(r.top-raw.top)*sy,width:r.width*sx,height:r.height*sy};};const b={left:0,top:0,width:bench.offsetWidth,height:bench.offsetHeight},a=local(screen),p=local(printer);const x=a.left-b.left+a.width*.93,y=a.top-b.top+a.height*.80;const mobile=innerWidth<=750;const ex=p.left-b.left+p.width*(mobile?.96:.035),ey=p.top-b.top+p.height*.62;let path;
 if(mobile){const edge=b.width-3;path=`M ${x} ${y} C ${edge} ${y}, ${edge} ${y+30}, ${edge} ${y+55} L ${edge} ${ey-28} Q ${edge} ${ey}, ${ex} ${ey}`;}
 else {const bottom=Math.max(y,ey)+55;path=`M ${x} ${y} L ${x+18} ${y} C ${x+48} ${y}, ${x+16} ${bottom}, ${x+48} ${bottom} C ${ex-7} ${bottom}, ${ex-28} ${ey}, ${ex} ${ey}`;}
 svg.setAttribute('viewBox',`0 0 ${b.width} ${b.height}`);svg.querySelectorAll('path').forEach(n=>n.setAttribute('d',path));svg.querySelector('.cable-plugs').innerHTML=`<rect x="${x-4}" y="${y-6}" width="16" height="12" rx="2"/><path d="M ${x+3} ${y-4} v8 M ${x+7} ${y-4} v8"/><rect x="${ex-7}" y="${ey-7}" width="14" height="14" rx="2"/>`;};
 coverCableObserver=new ResizeObserver(draw);coverCableObserver.observe(bench);coverCableObserver.observe(screen);coverCableObserver.observe(printer);requestAnimationFrame(draw);
}
async function loadCoverImage(item,gallery){
 const card=document.createElement('figure');card.textContent='正在加载封面…';
 const n=Number(item.index)||0,seed=[...String(item.job)+n].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
 card.style.setProperty('--pile-x',([5,29,47][n%3]+seed%5-2)+'%');card.style.setProperty('--pile-y',(n%3*22+seed%13)+'px');card.style.setProperty('--pile-angle',((seed%13)-6)+'deg');card.style.setProperty('--print-delay',(n%3*.55)+'s');card.style.zIndex=String(n+1);card.tabIndex=0;card.setAttribute('aria-label','封面 '+(n+1)+'，可下载原图');gallery.append(card);const controller=new AbortController();coverReads.add(controller);const timer=setTimeout(()=>controller.abort(),20000);const cancel=document.createElement('button');cancel.textContent='取消加载';cancel.onclick=()=>controller.abort();card.append(cancel);
 try{
 const r=await fetch(STUDIO_BRIDGE.url+'/api/images/'+encodeURIComponent(item.job)+'/'+item.index,{headers:{'X-Studio-Token':STUDIO_BRIDGE.token},signal:controller.signal});
 if(!r.ok)throw Error('图片暂时无法读取，请检查本机服务。');
 const blob=await r.blob();if(!blob.type.startsWith('image/'))throw Error('返回内容不是图片');
 if(!gallery.isConnected)return;
 const url=URL.createObjectURL(blob);coverURLs.push(url);
 const img=document.createElement('img');img.src=url;img.alt=(item.ratio?item.ratio+' ':'')+'生成的封面';
 const download=document.createElement('a');download.href=url;download.download='封面-'+(item.ratio?item.ratio.replace(':','x')+'-':'')+item.index+'-'+item.job+'.'+(blob.type==='image/jpeg'?'jpg':blob.type==='image/webp'?'webp':'png');download.textContent='下载封面原图';download.className='cover-download';
 await img.decode();if(!gallery.isConnected)return;
 const stage=gallery.closest('.printer-output')?.querySelector('.printer-stage');if(stage){const a=stage.getBoundingClientRect(),b=gallery.getBoundingClientRect();card.style.setProperty('--eject-x',(a.left+a.width*.5-b.left-card.offsetLeft-card.offsetWidth*.5)+'px');card.style.setProperty('--eject-y',(a.top+a.height*.63-b.top-card.offsetTop)+'px');}
 if(pageKey()==='design:封面'&&dPrintFresh(item)){card.classList.add('fresh-print');card.addEventListener('animationend',()=>card.classList.remove('fresh-print'),{once:true});}
 card.replaceChildren(img,download);card.classList.add('printed-sheet');
 }catch(e){if(!gallery.isConnected)return;card.textContent=controller.signal.aborted?'已停止图片加载':e.message;const retry=document.createElement('button');retry.textContent='重新加载图片';retry.onclick=()=>{card.remove();loadCoverImage(item,gallery);};card.append(retry);}finally{clearTimeout(timer);coverReads.delete(controller);}
}

async function cancelGeneration(pid,k){
 const d=draftAt(state.projects[pid],k),id=d.job||d.requestId;if(!id||d.cancelling)return;
 d.cancelRequested=true;d.cancelling=true;window.renderGenerationProgress?.();
 try{const j=await bridge('/api/jobs/'+id+'/cancel',{});
  if(j.status==='done'){d.cancelRequested=false;toast('任务已完成，正在取回结果');if(d.job)watchJob(pid,k,id);return;}
  if(j.status==='cancelled'&&j.local_active){d.generation={...d.generation,status:'cancelling',stage:'正在结束本机操作，保留已提交任务编号'};if(d.job)watchJob(pid,k,id);return;}
  if(!d.submitting){d.job=null;d.generation={...d.generation,status:j.status,finished:Date.now()};d.error=j.error||'已取消，已有草稿保留。';}
 }catch(e){d.cancelRequested=false;toast('取消未确认：'+e.message);}
 finally{d.cancelling=false;save();if(state.active===pid&&pageKey()===k)renderSkillPanel();}
}
