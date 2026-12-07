// Decorative desktop portraits; data, task actions and saved drafts are untouched.
(()=>{
 const desk=document.getElementById('desk');
 const stage=document.createElement('div');stage.className='desk-character';stage.setAttribute('aria-hidden','true');
 const body=document.createElement('div');body.className='desk-character-body';stage.append(body);
 const layers=[0,1].map(()=>{const layer=document.createElement('div');layer.className='desk-character-frame';body.append(layer);return layer;});desk.querySelector('.desk-banner').append(stage);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),desktop=matchMedia('(min-width: 901px)');
 let role='',active=0,current=-1,elapsed=0,last=0,raf=0;
 function frame(next,instant=false){
  if(next===current)return;
  const old=layers[active];active=1-active;const incoming=layers[active];
  const duration=instant?'0ms':(next===1||current===1?'65ms':'320ms');
  layers.forEach(layer=>layer.style.transitionDuration=duration);
  incoming.style.backgroundPosition=`${next%2*100}% ${Math.floor(next/2)*100}%`;
  incoming.style.opacity='1';old.style.opacity='0';current=next;stage.dataset.pose=String(next);
 }
 function paint(){
  const t=elapsed/1000%24;
  let pose=t>=4&&t<6.5?2:t>=11&&t<14?3:0;
  if(pose===0&&[2.4,8.5,17.5,22].some(start=>t>=start&&t<start+.16))pose=1;
  frame(reduced.matches?0:pose,reduced.matches);
  body.style.transform=reduced.matches?'none':`translateY(${-1.6*(.5-.5*Math.cos(elapsed/1000*Math.PI*2/3.8))}px) scaleY(${role==='design'?1:1+.006*(.5-.5*Math.cos(elapsed/1000*Math.PI*2/3.8))})`;
 }
 function tick(now){if(last)elapsed+=Math.min(now-last,100);last=now;paint();raf=requestAnimationFrame(tick);}
 function sync(){
  cancelAnimationFrame(raf);last=0;
  const next=desk.dataset.role||'copy',asset=ASSETS['portrait-'+next];
  if(!asset){stage.hidden=true;return;}stage.hidden=false;
  if(next!==role){role=next;elapsed=0;current=-1;layers.forEach(layer=>{layer.style.opacity='0';layer.style.backgroundImage=`url("${asset}")`;});frame(0,true);stage.dataset.role=role;}
  paint();
  if(desk.open&&desktop.matches&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick);
 }
 new MutationObserver(sync).observe(desk,{attributes:true,attributeFilter:['open','data-role']});
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);desktop.addEventListener('change',sync);sync();
})();
