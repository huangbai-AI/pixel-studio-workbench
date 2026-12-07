/* Home Actors v1. No storage, network API, or business actions. */
(() => {
'use strict';
const roles=['copy','cut','design','ops','dev'];
const defaultBoxes={copy:[128,102,184,184],cut:[440,88,220,220],design:[808,107,190,190],ops:[268,347,196,196],dev:[683,345,196,196]};
window.HomeActors={async mount({root,assetBase='assets/home-actors/',assets={},intervalMs=500,available={copy:[0,1,2],cut:[0,1,2],design:[0,1,2],ops:[0,1,2],dev:[0,1,2]},desk=document.getElementById('desk'),boxes=defaultBoxes}={}){
 if(!root)throw new Error('HomeActors: scenery root required');
 if(root.homeActors)return root.homeActors;
 const selected=roles.filter(id=>available[id]?.length);const src=name=>assets[name]||assetBase+name+'.png';const frames={};let deskImage;
 if(selected.includes('copy')){deskImage=new Image();deskImage.src=src('home-actors-copy-desk');await deskImage.decode();}
 await Promise.all(selected.map(async id=>{if(!available[id].includes(0))throw new Error('Each actor needs frame 0');frames[id]={};await Promise.all(available[id].map(async n=>{const img=new Image();img.src=src(`home-actors-${id}-${n}`);img.alt='';img.draggable=false;await img.decode();frames[id][n]=img;}));}));
 const replaced=[];const actors=[];let disposed=false,paused=true,timer=0,elapsed=0,last=performance.now(),lastChange=-Infinity;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 for(const [i,id] of selected.entries()){
  const original=root.querySelector(id==='copy'?'[data-layer="living-writer"], [data-layer="workstation"]':`.seated-sprite[data-employee="${id}"]`);
  if(original){replaced.push([original,original.style.display]);original.style.display='none';}
  if(id==='copy'){
   const furniture=deskImage;furniture.className='home-actors-furniture';furniture.style.cssText=original?.style.cssText||'position:absolute;left:1.81818%;top:11.81818%;width:33.63636%;z-index:30';furniture.style.display='block';furniture.style.filter='none';furniture.dataset.homeActorsFurniture='';root.append(furniture);
  }
  const el=document.createElement('div');el.className='home-actor';el.dataset.employee=id;el.dataset.action='0';el.setAttribute('aria-hidden','true');
  let [x,y,w,h]=boxes[id];
  if(boxes===defaultBoxes&&original){const base={copy:[20,65],cut:[474,111],design:[819,114],ops:[272,360],dev:[692,358]}[id];if(original.style.left?.endsWith('%'))x+=parseFloat(original.style.left)*11-base[0];if(original.style.top?.endsWith('%'))y+=parseFloat(original.style.top)*5.5-base[1];}
  el.style.cssText=`left:${x/11}%;top:${y/5.5}%;width:${w/11}%;height:${h/5.5}%;z-index:${['ops','dev'].includes(id)?131:31}`;
  for(const [n,img] of Object.entries(frames[id])){img.className='home-actor-frame';img.hidden=+n!==0;el.append(img);}root.append(el);
  actors.push({id,el,frame:0,next:available[id].length>1?intervalMs+i*100:Infinity,turn:0});
 }
 function paint(a,n){a.frame=n;a.el.dataset.action=String(n);Object.entries(frames[a.id]).forEach(([i,img])=>img.hidden=+i!==n);root.dispatchEvent(new CustomEvent('homeactorschange',{detail:{role:a.id,frame:n,elapsed}}));}
 function blocked(){return document.hidden||motion.matches||!!desk?.open;}
 function tick(){if(disposed||paused)return;const now=performance.now();elapsed+=Math.min(now-last,500);last=now;
  for(const a of actors){if(elapsed>=a.next&&elapsed-lastChange>=80){const actions=available[a.id].filter(n=>n!==0);const n=a.frame===0&&actions.length?actions[a.turn++%actions.length]:0;paint(a,n);a.next=elapsed+intervalMs;lastChange=elapsed;break;}}
  timer=setTimeout(tick,50);
 }
 function sync(){const stop=blocked();if(stop===paused)return;paused=stop;clearTimeout(timer);if(!paused){last=performance.now();timer=setTimeout(tick,50);}root.dataset.homeActorsPaused=String(paused);}
 const observer=new MutationObserver(sync);if(desk)observer.observe(desk,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);
 const api={getState:()=>({paused,elapsed,actors:actors.map(({id,frame,next})=>({id,frame,next}))}),show:(id,n)=>{if(!Number.isInteger(n)||n<0||n>2)throw new RangeError('frame 0..2');const a=actors.find(a=>a.id===id);if(!a)throw new Error('unknown role');if(!available[id].includes(n))throw new Error('frame unavailable');paint(a,n);},dispose(){disposed=true;clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',sync);actors.forEach(a=>a.el.remove());root.querySelectorAll('[data-home-actors-furniture]').forEach(e=>e.remove());replaced.forEach(([el,display])=>el.style.display=display);delete root.homeActors;}};
 root.homeActors=api;root.dataset.homeActorsPaused='true';sync();return api;
}};
})();
