/* Replaced by the local service with a self-contained parser. */
__PARSER__
const spaceName=__SPACE_NAME__;
const entry=(await listTaskSpaces()).find(s=>s.name===spaceName);
const task=!entry?await taskSpace(spaceName):entry.ownership==='user'?await claimTaskSpace(entry.id):entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(entry.id):await taskSpace(entry.id);
let managed=await task.pages();if(!managed.length)for(const tab of await task.tabs())managed.push(await task.adopt(tab.page));
const results=[],keep=managed.map(p=>p.label);
for(const platform of ['douyin','xiaohongshu']){
 const url=platform==='douyin'?'https://creator.douyin.com/creator-micro/home':'https://creator.xiaohongshu.com/new/home';
 console.log('STUDIO_STAGE='+JSON.stringify({percent:platform==='douyin'?15:55,message:'正在读取'+(platform==='douyin'?'抖音':'小红书')+'后台'}));
 let page;
 try{
  page=managed.find(p=>p._studioPlatform===platform);
  // Reuse known platform tabs based on their current URL, never an account-specific tab id.
  if(!page)for(const p of managed){if((await p.url()).includes(new URL(url).hostname)){page=p;break;}}
  if(!page){page=managed.find(p=>p._studioUnused!==false&&(p._studioUrl||'')==='about:blank');if(!page){const blank=managed.find(p=>p.label==='p1'&&managed.length===1);if(blank&&(await blank.url())==='about:blank')page=blank;}page??=await task.newPage();managed.push(page);}
  page._studioUnused=false;page._studioPlatform=platform;
  await page.goto(url);keep.push(page.label);
  try{await page.waitForFunction(platform=>{const t=document.body.innerText;return platform==='douyin'?t.includes('净增粉丝')&&/抖音号[:：][ \t]*[A-Za-z0-9_.-]+/.test(t):t.includes('主页访客')&&/小红书账号[:：][ \t]*[A-Za-z0-9_.-]+/.test(t)&&/观看数\s*\n[\d,.]+/.test(t);},platform,{timeout:30000});}catch(e){const login=await page.evaluate(()=>/扫码登录|短信登录|验证码登录/.test(document.body.innerText));if(!login)throw e;}
  const data=await page.evaluate(platform=>{const t=document.body.innerText;const start=t.indexOf('统计周期');const end=platform==='douyin'?t.indexOf('互动管理',start):t.indexOf('最新笔记',start);return {platform,header:t.slice(0,platform==='douyin'?t.indexOf('智能创作',t.indexOf('抖音号')):t.indexOf('新的创作')),summary:start>=0?t.slice(start,end>start?end:start+6000):'',url:location.href,observedAt:new Date().toISOString()};},platform);
  const parsed=parseMetrics(data);results.push(parsed);
 }catch(e){results.push({platform,status:'error',message:String(e.message||e).slice(0,200)});}
}
console.log('STUDIO_METRICS_RESULT='+JSON.stringify({results}));
if(results.some(r=>r.status==='login_required'))await task.handOff();else await task.finish({keep:[...new Set(keep)]});
