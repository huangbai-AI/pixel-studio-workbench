/* Additional home actors. The approved editor and its animation stay untouched. */
(() => {
'use strict';
const root=document.querySelector('#room .office-scenery');if(!root)return;
const roles=['copy','design','ops','dev'];
const boxes={copy:[120,101,180,210],design:[800,105,195,212],ops:[259,342,203,213],dev:[675,340,205,215]};
const base={copy:[20,65],design:[819,114],ops:[272,360],dev:[692,358]};
const motion=matchMedia('(prefers-reduced-motion: reduce)'),desk=document.querySelector('#desk');
const actors=[];let timer=0,elapsed=0,last=performance.now(),paused=true;
const src=name=>ASSETS[name];
async function mount(id,index){
 const image=new Image();image.src=src('refined-'+id+'-sheet');await image.decode();
 let furniture;
 if(id==='copy'){furniture=new Image();furniture.src=src('refined-copy-desk');await furniture.decode();}
 const old=root.querySelector(id==='copy'?'[data-layer="living-writer"]':`.seated-sprite[data-employee="${id}"]`);if(!old)return;
 const [bx,by]=base[id];let [x,y,w,h]=boxes[id];x+=parseFloat(old.style.left)*11-bx;y+=parseFloat(old.style.top)*5.5-by;
 if(furniture){furniture.className='refined-writer-desk';furniture.style.cssText=old.style.cssText;furniture.style.display='block';furniture.style.filter='none';furniture.style.height='auto';furniture.dataset.refinedFurniture='copy';root.append(furniture);}
 const el=document.createElement('div');el.className='home-actor refined-actor';el.dataset.employee=id;el.setAttribute('aria-hidden','true');el.style.cssText=`left:${x/11}%;top:${y/5.5}%;width:${w/11}%;height:${h/5.5}%;z-index:${['ops','dev'].includes(id)?131:31};--breath-delay:-${index*1.13}s`;
 const art=document.createElement('div');art.className='refined-actor-art';art.style.backgroundImage=`url("${image.src}")`;el.append(art);root.append(el);old.style.display='none';
 actors.push({id,el,art,work:false,blink:false,nextWork:1400+index*1100,nextBlink:2200+index*670,blinkUntil:0,turn:0});paint(actors[actors.length-1]);sync();
}
function paint(a){const n=(a.work?2:0)+(a.blink?1:0);a.el.dataset.action=String(n);a.art.style.backgroundPosition=`${n%2*100}% ${Math.floor(n/2)*100}%`;}
function tick(){if(paused)return;const now=performance.now();elapsed+=Math.min(now-last,100);last=now;
 for(const a of actors){if(a.blink&&elapsed>=a.blinkUntil){a.blink=false;a.nextBlink=elapsed+3300+(a.turn%3)*470;}if(!a.blink&&elapsed>=a.nextBlink){a.blink=true;a.blinkUntil=elapsed+140;}if(elapsed>=a.nextWork){a.work=!a.work;a.turn++;a.nextWork=elapsed+(a.work?850:2400)+(a.turn%3)*210;}paint(a);}timer=setTimeout(tick,40);
}
function sync(){const stop=document.hidden||motion.matches||!!desk?.open;root.dataset.refinedPaused=String(stop);for(const a of actors)a.el.style.animationPlayState=stop?'paused':'running';if(stop===paused)return;paused=stop;clearTimeout(timer);if(stop){for(const a of actors){a.blink=false;if(motion.matches)a.work=false;paint(a);}}else{last=performance.now();tick();}}
new MutationObserver(sync).observe(desk,{attributes:true,attributeFilter:['open']});document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);
window.refinedHomeActors={getState:()=>({paused,elapsed,actors:actors.map(a=>({id:a.id,frame:Number(a.el.dataset.action)}))})};
Promise.allSettled(roles.map(mount)).then(results=>{results.forEach((r,i)=>{if(r.status==='rejected')console.warn('人物素材加载失败，保留原人物',roles[i],r.reason);});sync();});
})();
