/* Account snapshots only. Missing values stay missing; periods never mix. */
window.StudioAnalyticsHistory = {
 points(account) {
  const latest=account?.latest;if(!latest)return [];
  const value=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
  const rows=[...(account.history||[]),latest].filter(r=>r.platform===latest.platform&&r.accountId===latest.accountId&&r.period===latest.period&&r.windowDays===latest.windowDays);
  const byTime=new Map();
  for(const r of rows){const time=typeof r.observedAt==='number'?r.observedAt*(r.observedAt<1e12?1000:1):Date.parse(r.observedAt);if(!Number.isFinite(time))continue;
   const parts=['likes','comments','saves','shares'].map(k=>value(r.metrics?.[k]?.value));
   byTime.set(time,{time,reads:value(r.metrics?.views?.value),interactions:parts.every(v=>v!==null)?parts.reduce((a,b)=>a+b,0):null});
  }
  return [...byTime.values()].sort((a,b)=>a.time-b.time).slice(-24);
 }
};
