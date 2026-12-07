// Scene coordinates use a 1100 × 550 logical canvas. Each sprite is independently animatable.
const OFFICE_LAYERS={
 size:[1100,550],atlasSize:[1774,887],
 seated:{
 copy:{crop:[250,10,255,440],box:[170,94,107.1,184.8]},
 cut:{crop:[725,15,285,435],box:[474,111,119.7,182.7]},
 design:{crop:[1245,15,275,435],box:[819,114,115.5,182.7]},
 ops:{crop:[465,450,295,430],box:[272,360,123.9,180.6]},
 dev:{crop:[1000,448,300,432],box:[692,358,126,181.44]}
 },
 desks:{
 copy:{crop:[15,45,530,430],box:[84,75,238.5,193.5]},
 cut:{crop:[555,45,625,430],box:[405,74,287.5,197.8]},
 design:{crop:[1195,75,555,400],box:[776,91,249.75,180]},
 ops:{crop:[135,480,680,395],box:[170,333,302.6,175.775]},
 dev:{crop:[900,475,710,400],box:[620,330,315.95,178]}
 }
};
function mountOfficeLayers(){
 $('terrain').src=ASSETS.background;
 const root=document.createElement('div');root.className='office-scenery';root.setAttribute('aria-hidden','true');
 function sprite(type,id,record,z,clip){
  const [sx,sy,sw,sh]=record.crop,[x,y,w,h]=record.box;
  const wrap=document.createElement('div');wrap.className='scene-sprite '+type+'-sprite';wrap.dataset.employee=id;wrap.dataset.layer=type;
  wrap.style.cssText=`left:${x/11}%;top:${y/5.5}%;width:${w/11}%;height:${h/5.5}%;z-index:${z};`;
  if(clip)wrap.style.clipPath=clip;
  const img=document.createElement('img');img.src=ASSETS[type+'-atlas'];img.alt='';img.draggable=false;
  img.style.cssText=`width:${1774/sw*100}%;height:${887/sh*100}%;left:${-sx/sw*100}%;top:${-sy/sh*100}%;`;
  wrap.append(img);root.append(wrap);
 }
 const writer=document.createElement('img');writer.src=ASSETS['writer-workstation'];writer.alt='';writer.draggable=false;writer.dataset.employee='copy';writer.dataset.layer='workstation';writer.style.cssText='position:absolute;left:1.81818%;top:11.81818%;width:33.63636%;height:auto;z-index:30;pointer-events:none';root.append(writer);
 for(const id of ['cut','design','ops','dev']){
  const row=id==='ops'||id==='dev'?100:0;
  if(OFFICE_LAYERS.desks[id])sprite('desks',id,OFFICE_LAYERS.desks[id],row+10);
  sprite('seated',id,OFFICE_LAYERS.seated[id],row+30);
 }
 mountOfficeCat(root);
 mountOfficeLife(root);
 $('room').append(root);
}

// Four generated poses share a baseline; movement stays in the central aisle.
function mountOfficeCat(root){
 const cat=document.createElement('div');cat.className='office-cat';cat.setAttribute('aria-hidden','true');
 const sprite=document.createElement('div');sprite.className='office-cat-frames';sprite.style.backgroundImage=`url("${ASSETS['office-cat-walk']}")`;cat.append(sprite);root.append(cat);
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let raf=0,elapsed=0,last=0;
 const itinerary=[['walk',12,30,68],['sit',4,68,68],['groom',5,68,68],['walk',12,68,30],['stretch',3,30,30],['walk',12,30,53],['sleep',9,53,53],['sit',2,53,53],['stretch',3,53,53],['walk',9,53,30]];
 const cycle=itinerary.reduce((sum,item)=>sum+item[1],0);
 let currentSheet='';
 function paint(){
  let t=(elapsed/1000)%cycle,segment=itinerary[0];
  for(const item of itinerary){segment=item;if(t<item[1])break;t-=item[1];}
  let [action,duration,start,end]=segment;
  if(motion.matches){action='sit';t=0;start=45;end=45;}
  const walking=action==='walk';
  cat.dataset.action=action;
  cat.style.left=(start+(end-start)*t/duration)+'%';
  sprite.style.transform=`scaleX(${end<start?-1:1})`;
  const sheet=walking?'office-cat-walk':'office-cat-actions';
  if(currentSheet!==sheet){sprite.style.backgroundImage=`url("${ASSETS[sheet]}")`;currentSheet=sheet;}
  sprite.classList.toggle('is-resting',!walking);
  if(walking){sprite.style.backgroundPosition=`${(Math.floor(t/.15)%4)*100/3}% 54.487179%`;}
  else{
   const frame=action==='groom'?(Math.floor(t/.55)%2?3:2):action==='stretch'?4:action==='sleep'?5:((t%2.8)>2.6?1:0);
   sprite.style.backgroundPosition=`${(frame%3)*50}% ${Math.floor(frame/3)*100}%`;
  }
 }
 function tick(now){
  if(last)elapsed+=Math.min(now-last,100);last=now;paint();raf=requestAnimationFrame(tick);
 }
 function sync(){
  cancelAnimationFrame(raf);last=0;
  if(!motion.matches&&!document.hidden)raf=requestAnimationFrame(tick);
  else paint();
 }
 document.addEventListener('visibilitychange',sync);
 motion.addEventListener('change',sync);
 paint();sync();
}

// Eyelids and a soft local displacement add life without moving furniture.
function mountOfficeLife(root){
 const ns='http://www.w3.org/2000/svg';
 const definitions=document.createElementNS(ns,'svg');definitions.setAttribute('width','0');definitions.setAttribute('height','0');definitions.style.position='absolute';
 const defs=document.createElementNS(ns,'defs');definitions.append(defs);root.append(definitions);
 const writer=root.querySelector('[data-layer="workstation"]');
 const holder=document.createElement('div');holder.style.cssText=writer.style.cssText;holder.style.aspectRatio='1536 / 1024';holder.dataset.employee='copy';holder.dataset.layer='living-writer';
 writer.before(holder);holder.append(writer);writer.style.cssText='display:block;width:100%;height:auto;pointer-events:none';
 const records={
  copy:{eye:[50.31,32.1,1.38,4.05],skin:'#fdc99a',focus:[.47,.35,.105,.16]},
  cut:{eye:[52.1,21.6,4.6,5.7],skin:'#fccfaa',focus:[.52,.24,.29,.23]},
  design:{eye:[60.2,21.6,5.5,5.9],skin:'#facda8',focus:[.54,.25,.30,.23]},
  ops:{eye:[56.0,19.4,5.1,6.0],skin:'#fad8bb',focus:[.53,.25,.30,.23]},
  dev:{eye:[55.9,21.3,3.0,4.5],skin:'#fbceaa',focus:[.53,.25,.28,.23]}
 };
 const actors=[];
 for(const [index,[id,record]] of Object.entries(records).entries()){
  const actor=id==='copy'?holder:root.querySelector(`.seated-sprite[data-employee="${id}"]`);
  if(!actor)continue;
  const filter=document.createElementNS(ns,'filter');filter.id='office-breath-'+id;filter.setAttribute('x','-3%');filter.setAttribute('y','-3%');filter.setAttribute('width','106%');filter.setAttribute('height','106%');filter.setAttribute('color-interpolation-filters','sRGB');
  const [cx,cy,rx,ry]=record.focus;
  const map=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><radialGradient id="g"><stop stop-color="rgb(128,255,128)"/><stop offset="1" stop-color="rgb(128,128,128)"/></radialGradient></defs><path fill="rgb(128,128,128)" d="M0 0H400V400H0Z"/><ellipse cx="${cx*400}" cy="${cy*400}" rx="${rx*400}" ry="${ry*400}" fill="url(#g)"/></svg>`;
  const mapImage=document.createElementNS(ns,'feImage');mapImage.setAttribute('href','data:image/svg+xml,'+encodeURIComponent(map));mapImage.setAttribute('result','breathMap');mapImage.setAttribute('preserveAspectRatio','none');mapImage.setAttribute('x','0');mapImage.setAttribute('y','0');mapImage.setAttribute('width','100%');mapImage.setAttribute('height','100%');
  const displacement=document.createElementNS(ns,'feDisplacementMap');displacement.setAttribute('in','SourceGraphic');displacement.setAttribute('in2','breathMap');displacement.setAttribute('xChannelSelector','R');displacement.setAttribute('yChannelSelector','G');displacement.setAttribute('scale','0');filter.append(mapImage,displacement);defs.append(filter);actor.style.filter=`url(#${filter.id})`;
  const lid=document.createElementNS(ns,'svg');lid.classList.add('office-eyelid');lid.setAttribute('viewBox','0 0 20 30');lid.setAttribute('preserveAspectRatio','none');const [x,y,w,h]=record.eye;lid.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%;opacity:0`;
  const skin=document.createElementNS(ns,'path');skin.setAttribute('d','M10 0C18 0 20 7 20 15S17 30 10 30 0 24 0 15 2 0 10 0');skin.setAttribute('fill',record.skin);
  const lash=document.createElementNS(ns,'path');lash.setAttribute('d','M3 15Q10 21 17 14');lash.setAttribute('fill','none');lash.setAttribute('stroke','#654333');lash.setAttribute('stroke-width','2.1');lash.setAttribute('stroke-linecap','round');lid.append(skin,lash);actor.append(lid);
  actors.push({lid,displacement,period:4.1+index*.63,phase:index*.97,breath:3.4+index*.31});
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let raf=0,elapsed=0,last=0;
 function paint(){for(const a of actors){const t=elapsed/1000;const blink=(t+a.phase)%a.period;a.lid.style.opacity=!reduced.matches&&blink>.08&&blink<.24?'1':'0';a.displacement.setAttribute('scale',reduced.matches?'0':String(-1.4*(.5-.5*Math.cos((t+a.phase)*Math.PI*2/a.breath))));}}
 function tick(now){if(last)elapsed+=Math.min(now-last,100);last=now;paint();raf=requestAnimationFrame(tick);}
 function sync(){cancelAnimationFrame(raf);last=0;paint();if(!reduced.matches&&!document.hidden)raf=requestAnimationFrame(tick);}
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);sync();
}
