/* Playback-driven cue delivery. Seeking and pausing never consume wall-clock timers. */
(()=>{
 function create({video,checkpoints,onStart=()=>{},onCue=()=>{},onState=()=>{}}){
  const points=checkpoints.filter(p=>Number.isFinite(p.time)&&p.time>=0).slice().sort((a,b)=>a.time-b.time);
  let armed=false,finished=false,starting=false,destroyed=false,epoch=0,last=0,seeking=false;
  const fired=new Set(),listeners=[];
  const state=()=>({armed,finished,starting,playing:armed&&!video.paused&&!video.ended,ready:video.readyState>=1&&Number.isFinite(video.duration)});
  const emit=()=>{if(!destroyed)onState(state());};
  const listen=(type,fn)=>{video.addEventListener(type,fn);listeners.push([type,fn]);};
  const tick=()=>{
   const now=video.currentTime;
   if(!armed||starting||video.paused||video.seeking||seeking||destroyed){last=now;return;}
   if(now<last){last=now;return;}
   for(const point of points){
    if(point.time>last&&point.time<=now&&!fired.has(point.id)){
     fired.add(point.id);onCue(point);
    }
   }
   last=now;
  };
  listen('timeupdate',tick);
  listen('seeking',()=>{seeking=true;last=video.currentTime;});
  listen('seeked',()=>{seeking=false;last=video.currentTime;});
  listen('play',()=>{last=video.currentTime;emit();});
  listen('pause',emit);
  listen('loadedmetadata',emit);
  listen('ended',()=>{if(armed){armed=false;finished=true;}emit();});
  listen('error',()=>{armed=false;starting=false;epoch++;emit();});
  const visibility=()=>{if(globalThis.document?.hidden&&armed)video.pause();};
  globalThis.document?.addEventListener('visibilitychange',visibility);
  async function toggle(){
   if(destroyed||starting)return;
   if(armed&&!video.paused){video.pause();return;}
   const fresh=!armed||finished;
   if(!state().ready)throw Error('样片还在加载，请稍后重试');
   const token=++epoch;starting=true;emit();
   if(fresh)video.currentTime=0;
   try{
    await video.play();
    if(destroyed||token!==epoch)return;
    if(fresh){fired.clear();onStart();}
    armed=true;finished=false;starting=false;last=video.currentTime;emit();
   }catch(error){if(token===epoch){starting=false;emit();}throw error;}
  }
  function destroy(){
   if(destroyed)return;destroyed=true;epoch++;armed=false;
   for(const [type,fn] of listeners)video.removeEventListener(type,fn);
   globalThis.document?.removeEventListener('visibilitychange',visibility);
   video.pause();
  }
  emit();return {toggle,destroy,state};
 }
 // The short proxy is an authored accelerated view of the full film. Saved cue times
 // always refer to the original film. The deadline only bounds this visual sequence.
 function createQuick({video,duration,checkpoints,onStart=()=>{},onCue=()=>{},onState=()=>{},onTime=()=>{},clock=globalThis.performance,timers=globalThis}){
  const points=checkpoints.filter(p=>Number.isFinite(p.time)&&p.time>=0&&p.time<=duration).slice().sort((a,b)=>a.time-b.time);
  const fired=new Set(),listeners=[];
  let armed=false,finished=false,starting=false,destroyed=false,visible=false,epoch=0,position=0,elapsed=0,segment=0,timer=null;
  const ready=()=>video.readyState>=3&&Number.isFinite(video.duration)&&video.duration>0&&video.buffered.length>0&&video.buffered.end(video.buffered.length-1)>=video.duration-.1;
  const state=()=>({armed,finished,starting,visible,time:position,playing:armed&&!video.paused&&!video.ended,ready:ready()});
  const emit=()=>{if(!destroyed)onState(state());};
  const listen=(type,fn)=>{video.addEventListener(type,fn);listeners.push([type,fn]);};
  function stopTimer(){if(timer!==null){elapsed+=clock.now()-segment;timers.clearTimeout(timer);timer=null;}}
  function deliver(to){
   position=Math.max(0,Math.min(duration,to));onTime(position);
   for(const point of points){if(destroyed||!visible)return;if(point.time<=position&&!fired.has(point.id)){fired.add(point.id);onCue(point);}}
  }
  function finish(){
   if(destroyed||!armed)return;
   stopTimer();armed=false;finished=true;video.pause();
   if(video.currentTime<video.duration-.05)video.currentTime=Math.max(0,video.duration-.001);
   deliver(duration);emit();
  }
  const tick=()=>{if(!destroyed&&armed&&!starting&&!video.paused)deliver(video.currentTime/video.duration*duration);};
  listen('timeupdate',tick);listen('ended',finish);
  listen('pause',()=>{stopTimer();emit();});
  for(const event of ['loadedmetadata','canplaythrough','progress','loadeddata'])listen(event,emit);
  listen('error',()=>{stopTimer();epoch++;armed=false;starting=false;visible=false;emit();});
  const visibility=()=>{if(globalThis.document?.hidden&&armed)video.pause();};
  globalThis.document?.addEventListener('visibilitychange',visibility);
  async function toggle(){
   if(destroyed||starting)return;
   if(armed&&!video.paused){video.pause();return;}
   if(!ready())throw Error('样片还在加载，请稍后重试');
   const fresh=!armed,token=++epoch,began=clock.now();starting=true;emit();
   if(fresh){video.currentTime=0;elapsed=0;position=0;}
   try{
    await video.play();
    if(destroyed||token!==epoch)return;
    if(fresh){fired.clear();onStart();}
    armed=true;finished=false;starting=false;visible=true;
    elapsed+=clock.now()-began;segment=clock.now();
    timer=timers.setTimeout(finish,Math.max(0,4500-elapsed));
    emit();tick();
   }catch(error){if(token===epoch){starting=false;emit();}throw error;}
  }
  function leave(){
   stopTimer();epoch++;armed=false;starting=false;visible=false;video.pause();emit();return position;
  }
  function destroy(){
   if(destroyed)return;stopTimer();destroyed=true;epoch++;armed=false;
   for(const [type,fn] of listeners)video.removeEventListener(type,fn);
   globalThis.document?.removeEventListener('visibilitychange',visibility);video.pause();
  }
  emit();return {toggle,leave,destroy,state};
 }
 const api={create,createQuick};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.StudioReviewTimeline=api;
})();
