/* Parse only the visible, bounded account/summary sections. No cookie or hidden API access. */
function parseMetrics(input){
 const {platform,header,summary,url,observedAt}=input;
 const h=header.split(/\n/).map(x=>x.trim()).filter(Boolean),lines=summary.split(/\n/).map(x=>x.trim()).filter(Boolean);
 const number=s=>{const m=String(s||'').replaceAll(',','').match(/^([+-]?\d+(?:\.\d+)?)\s*(万|亿|%|秒)?$/);return m?Number(m[1])*(m[2]==='万'?10000:m[2]==='亿'?1e8:1):null;};
 const after=(xs,label)=>{const i=xs.indexOf(label);if(i<0)return null;for(let n=i+1;n<=Math.min(i+2,xs.length-1);n++){if(xs[n]===label)continue;return number(xs[n]);}return null;};
 const metrics={},put=(key,label,value,unit='次',change=null)=>{metrics[key]={label,value,unit,change};};
 const delta=label=>{const i=lines.indexOf(label);if(i<0)return null;const j=lines.findIndex((s,n)=>n>i&&n<i+6&&/^(环比|较前)/.test(s));if(j<0)return null;return lines[j]==='环比'?'环比'+(lines[j+1]||'—'):lines[j];};
 let accountId,name;
 if(platform==='douyin'){
  const idIndex=h.findIndex(x=>/^抖音号[:：]/.test(x));if(idIndex<0)return {platform,status:'login_required',message:'请在Ego登录抖音创作者中心'};
  accountId=h[idIndex].replace(/^抖音号[:：]\s*/,'');name=h[idIndex-1];
  if(!accountId||!name)throw Error('抖音账号标识未识别，未保存数据');
  if(!summary.includes('账号总览'))throw Error('抖音账号总览尚未加载');
  const zone=summary.slice(summary.indexOf('账号总览'));lines.splice(0,lines.length,...zone.split(/\n/).map(x=>x.trim()).filter(Boolean));
  for(const [key,label] of [['views','播放量'],['profileViews','主页访问量'],['likes','作品点赞'],['shares','作品分享'],['comments','作品评论'],['netFollowers','净增粉丝']])put(key,label,after(lines,label),key==='netFollowers'?'人':'次',delta(label));
  // The platform currently labels this as an index; do not mislabel it as a follower count.
  put('followerIndex','粉丝指数',after(h,'粉丝指数'),'');put('totalLikes','累计获赞',after(h,'获赞'));
 }else if(platform==='xiaohongshu'){
  const idIndex=h.findIndex(x=>/^小红书账号[:：]/.test(x));if(idIndex<0)return {platform,status:'login_required',message:'请在Ego登录小红书创作服务平台'};
  accountId=h[idIndex].replace(/^小红书账号[:：]\s*/,'');const pos=h.indexOf('创作服务平台');name=pos>=0?h[pos+1]:null;
  if(!accountId||!name)throw Error('小红书账号标识未识别，未保存数据');
  for(const [key,label,unit] of [['impressions','曝光数','次'],['views','观看数','次'],['likes','点赞数','次'],['comments','评论数','次'],['saves','收藏数','次'],['shares','分享数','次'],['netFollowers','净涨粉','人'],['profileViews','主页访客','次'],['ctr','封面点击率','%'],['completion','视频完播率','%']])put(key,label,after(lines,label),unit,delta(label));
  const fans=h.indexOf('粉丝数');put('followers','粉丝数',fans>=0?number(h[fans-1]):null,'人');
 }else throw Error('不支持的平台');
 const period=(summary.match(/统计周期[^\n]*/)||[])[0]?.replace(/（.*$/,'').trim();
 if(!period||metrics.views?.value==null)throw Error('统计周期或观看数据尚未加载；原数据保留');
 if(Object.values(metrics).some(m=>m.value!=null&&!Number.isFinite(m.value)))throw Error('指标格式无效');
 const dateParts=[...period.matchAll(/(?:(\d{4})[.\/-])?(\d{1,2})[.\/-](\d{1,2})/g)];let windowDays=null;if(dateParts.length===2){const year=new Date(observedAt||Date.now()).getFullYear();const a=dateParts[0],b=dateParts[1];let ya=+(a[1]||year),yb=+(b[1]||year);if(!a[1]&&(+a[2]>+b[2]))ya--;windowDays=Math.round((Date.UTC(yb,+b[2]-1,+b[3])-Date.UTC(ya,+a[2]-1,+a[3]))/86400000)+1;if(windowDays<1||windowDays>366)windowDays=null;}
 return {platform,status:'ready',accountId,name,period,windowDays,window:windowDays?windowDays+'日统计':'后台统计周期',metrics,sourceUrl:url,observedAt,sourceUpdatedAt:(summary.match(/数据最后更新时间\s*\n([^\n]+)/)||[])[1]||null};
}
if(typeof module!=='undefined')module.exports={parseMetrics};
