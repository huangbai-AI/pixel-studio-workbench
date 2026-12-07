/* Approved GIF artwork. Timing is stored in each GIF: 500 ms per frame. */
(() => {
 'use strict';
 const root=document.querySelector('#room .office-scenery');
 if(!root)return;
 const roles={copy:'writer',cut:'editor',design:'designer',ops:'operator',dev:'programmer'};
 const phases={copy:0,cut:100,design:700,ops:1300,dev:1900};
 // Square canvases include transparent margins. Align the visible feet to the existing desks.
 const boxes={copy:[75,76,250],cut:[398,62,252],design:[755,67,252],ops:[209,312,250],dev:[634,312,250]};
 const base={copy:[20,65],cut:[474,111],design:[819,114],ops:[272,360],dev:[692,358]};
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const desk=document.getElementById('desk');
 const actors=[];
 const blocked=()=>document.hidden||motion.matches||!!desk?.open;
 function sync(){
  const paused=blocked();root.dataset.homeActorsPaused=String(paused);
  for(const actor of actors){
   const next=paused?actor.still:actor.gif;
   if(actor.current!==next){actor.image.src=next;actor.current=next;}
  }
 }
 async function mount(id){
  const role=roles[id],gif=ASSETS[role+'-actions-staggered'],still=ASSETS[role+'-actions-still'];
  if(!gif||!still)throw new Error('Missing GIF or still image: '+role);
  const image=new Image(),fallback=new Image();
  image.src=gif;fallback.src=still;
  await Promise.all([image.decode(),fallback.decode()]);
  const old=root.querySelector(id==='copy'?'[data-layer="living-writer"]':`.seated-sprite[data-employee="${id}"]`);
  if(!old)return;
  let furniture;
  if(id==='copy'){
   furniture=new Image();furniture.src=ASSETS['refined-copy-desk'];await furniture.decode();
   furniture.className='home-actors-furniture';furniture.alt='';furniture.draggable=false;
   furniture.style.cssText=old.style.cssText;furniture.style.filter='none';furniture.style.height='auto';
  }
  const [bx,by]=base[id];let [x,y,size]=boxes[id];
  x+=parseFloat(old.style.left)*11-bx;y+=parseFloat(old.style.top)*5.5-by;
  const el=document.createElement('div');el.className='home-actor gif-actor';el.dataset.employee=id;
  el.setAttribute('aria-hidden','true');
  el.style.cssText=`left:${x/11}%;top:${y/5.5}%;width:${size/11}%;z-index:${['ops','dev'].includes(id)?131:31}`;
  image.className='home-actor-frame';image.alt='';image.draggable=false;el.append(image);
  actors.push({id,image,gif,still,current:gif});sync();
  if(furniture)root.append(furniture);
  root.append(el);old.style.display='none';
 }
 if(desk)new MutationObserver(sync).observe(desk,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);
 window.gifHomeActors={getState:()=>({paused:blocked(),actors:actors.map(a=>({id:a.id,src:a.current,actions:a.id==='cut'?2:4,phaseOffsetMs:phases[a.id],actionDurationMs:500}))})};
 Promise.allSettled(Object.keys(roles).map(mount)).then(results=>{
  results.forEach((result,i)=>{if(result.status==='rejected')console.warn('人物动图加载失败，保留原人物',Object.keys(roles)[i],result.reason);});
  sync();
 });
})();
