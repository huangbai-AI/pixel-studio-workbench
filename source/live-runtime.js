/* Actual local jobs. A completed animation never substitutes for a completed job. */
window.StudioLive = (() => {
 const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
 async function execute(body, op, update=()=>{}) {
  op.id=crypto.randomUUID().replaceAll('-','');
  if(op.cancelled)throw Error('已取消');
  let job=await bridge('/api/jobs',{...body,requestId:op.id});
  while(true){
   if(op.cancelled){await bridge('/api/jobs/'+op.id+'/cancel',{});throw Error('已取消');}
   update(job);
   if(['done','error','cancelled'].includes(job.status)&&!job.local_active){
    if(job.status!=='done')throw Error(job.error||'已取消');
    return job;
   }
   await sleep(1500);
   job=await bridge('/api/jobs/'+op.id);
  }
 }
 async function cancel(op){
  op.cancelled=true;
  if(op.id)try{await bridge('/api/jobs/'+op.id+'/cancel',{});}catch(e){toast('取消尚未确认：'+e.message);}
 }
 async function sampleVideo(source,op,update){
  const video=document.createElement('video');video.muted=true;video.preload='auto';video.src=source;
  const event=(name,action)=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>end(Error('读取视频画面超时')),15000);
   const ok=()=>end(),fail=()=>end(Error('视频画面读取失败'));
   function end(err){clearTimeout(timer);video.removeEventListener(name,ok);video.removeEventListener('error',fail);err?reject(err):resolve();}
   video.addEventListener(name,ok,{once:true});video.addEventListener('error',fail,{once:true});action?.();
  });
  try{
   if(video.readyState<2)await event('loadeddata',()=>video.load());
   const duration=video.duration;
   if(!Number.isFinite(duration)||duration<=0)throw Error('原片时长不可用');
   const canvas=document.createElement('canvas'),scale=Math.min(1,768/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
   const ctx=canvas.getContext('2d'),frames=[],count=Math.min(36,Math.max(2,Math.ceil(duration/5)));
   for(let i=0;i<count;i++){
    if(op.cancelled)throw Error('已取消');
    const t=+(i*(duration-.05)/(count-1)).toFixed(3);
    if(Math.abs(video.currentTime-t)>.0001)await event('seeked',()=>video.currentTime=t);
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    frames.push({time:t,image:canvas.toDataURL('image/jpeg',.68)});update(i+1,count);
   }
   return {duration,frames};
  }finally{video.pause();video.removeAttribute('src');video.load();}
 }
 return {execute,cancel,sampleVideo};
})();
