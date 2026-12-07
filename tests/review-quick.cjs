const assert=require('node:assert/strict');
const {createQuick}=require('../source/review-timeline.js');
class Video extends EventTarget{
 constructor(){super();this.currentTime=0;this.duration=4.2;this.readyState=4;this.buffered={length:1,end:()=>4.2};this.paused=true;this.ended=false;}
 play(){this.paused=false;this.ended=false;return Promise.resolve();}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
 at(time){this.currentTime=time;this.dispatchEvent(new Event('timeupdate'));}
 end(){this.paused=true;this.ended=true;this.dispatchEvent(new Event('ended'));}
}
function setup(){
 const video=new Video(),seen=[];let now=0,timer=null,starts=0;
 const player=createQuick({video,duration:161,checkpoints:[{id:'a',time:20},{id:'b',time:80},{id:'c',time:150}],onStart:()=>starts++,onCue:p=>seen.push(p.id),clock:{now:()=>now},timers:{setTimeout(fn,delay){timer={fn,at:now+delay};return 1},clearTimeout(){timer=null}}});
 return {video,player,seen,get starts(){return starts},advance(ms){now+=ms;if(timer&&now>=timer.at){const t=timer;timer=null;t.fn();}},get timer(){return timer}};
}
(async()=>{
 const s=setup();await s.player.toggle();assert.equal(s.starts,1);s.video.at(.6);assert.deepEqual(s.seen,['a']);assert(Math.abs(s.player.state().time-23)<.01);
 s.video.at(2.2);s.video.at(2.3);assert.deepEqual(s.seen,['a','b']);
 s.advance(2500);await s.player.toggle();s.advance(5000);assert.deepEqual(s.seen,['a','b'],'Manual pause stops the sequence');assert.equal(s.timer,null);
 await s.player.toggle();assert.equal(s.starts,1);s.video.at(4.1);s.video.end();assert.deepEqual(s.seen,['a','b','c']);assert(s.player.state().finished);assert.equal(s.player.state().time,161);
 assert.equal(s.player.leave(),161);assert.equal(s.player.state().visible,false);assert(s.player.state().finished);s.player.destroy();
 const cap=setup();await cap.player.toggle();cap.video.at(.1);cap.advance(4500);assert.deepEqual(cap.seen,['a','b','c'],'Buffered preview stall still finishes within 4.5 seconds');assert(cap.player.state().finished);cap.player.destroy();
 const manual=setup();await manual.player.toggle();manual.video.at(2.2);manual.player.leave();manual.advance(5000);manual.video.at(4.1);assert.deepEqual(manual.seen,['a','b'],'Manual seek cancels pending automatic notes');manual.player.destroy();
 const replay=setup();await replay.player.toggle();replay.video.end();await replay.player.toggle();assert.equal(replay.starts,2);replay.video.at(.6);assert.deepEqual(replay.seen,['a','b','c','a']);replay.player.destroy();replay.video.at(4.1);assert.equal(replay.timer,null);
 const failure=setup();failure.video.play=()=>Promise.reject(Error('blocked'));await assert.rejects(failure.player.toggle());assert.equal(failure.starts,0);assert.equal(failure.timer,null);failure.player.destroy();
 const late=setup();let resolve;late.video.play=()=>new Promise(r=>resolve=r);const pending=late.player.toggle();late.player.destroy();resolve();await pending;assert.equal(late.starts,0);assert.equal(late.timer,null);
 const loading=setup();loading.video.buffered={length:1,end:()=>1};assert.equal(loading.player.state().ready,false);await assert.rejects(loading.player.toggle());loading.player.destroy();
 console.log('PASS quick mapping, 4.5s cap, pause/resume, manual seek, replay, close, failure, stale play and preload gate');
})().catch(e=>{console.error(e);process.exitCode=1;});
