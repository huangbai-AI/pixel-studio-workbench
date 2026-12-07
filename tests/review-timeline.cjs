const assert=require('node:assert/strict');
const {create}=require('../source/review-timeline.js');
class Video extends EventTarget{
 constructor(){super();this.currentTime=0;this.duration=16;this.readyState=1;this.paused=true;this.ended=false;this.seeking=false;}
 play(){this.paused=false;this.ended=false;this.dispatchEvent(new Event('play'));return Promise.resolve();}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
 at(time){this.currentTime=time;this.dispatchEvent(new Event('timeupdate'));}
 seek(time){this.seeking=true;this.currentTime=time;this.dispatchEvent(new Event('seeking'));this.seeking=false;this.dispatchEvent(new Event('seeked'));}
}
async function main(){
 const video=new Video(),seen=[],states=[];let starts=0;
 const make=()=>create({video,checkpoints:[{id:'a',time:3},{id:'b',time:7},{id:'c',time:12}],onStart:()=>starts++,onCue:p=>seen.push(p.id),onState:s=>states.push(s)});
 const player=make();
 await video.play();video.at(4);assert.deepEqual(seen,[],'Native playback does not start an authored review');
 await player.toggle();assert.equal(starts,1);assert.equal(video.currentTime,0);
 video.at(2);assert.deepEqual(seen,[]);video.at(3.1);video.at(3.3);assert.deepEqual(seen,['a']);
 await player.toggle();video.at(7.1);assert.deepEqual(seen,['a'],'Paused media does not add notes');
 video.seek(4);await player.toggle();video.at(7.2);assert.deepEqual(seen,['a','b']);assert.equal(starts,1,'Resume does not reset saved notes');
 video.seek(1);video.at(3.5);assert.deepEqual(seen,['a','b'],'Rewinding does not duplicate cues');
 video.seek(13);video.at(13.1);assert.deepEqual(seen,['a','b'],'Seeking forward does not flood skipped cues');
 video.ended=true;video.paused=true;video.dispatchEvent(new Event('ended'));assert.equal(player.state().finished,true);
 await player.toggle();assert.equal(starts,2);video.at(3.2);assert.deepEqual(seen,['a','b','a'],'A deliberate replay starts a new cue pass');
 player.destroy();video.paused=false;video.at(12.5);assert.deepEqual(seen,['a','b','a'],'Closed pages stop cue delivery');
 const failed=new Video();let cleared=false;failed.play=()=>Promise.reject(Error('blocked'));
 const reject=create({video:failed,checkpoints:[],onStart:()=>cleared=true});
 await assert.rejects(reject.toggle());assert.equal(cleared,false,'Playback failure preserves existing comments');reject.destroy();
 const pending=new Video();let resolve,lateStart=false;pending.play=()=>new Promise(r=>resolve=r);
 const stale=create({video:pending,checkpoints:[],onStart:()=>lateStart=true});const waiting=stale.toggle();stale.destroy();resolve();await waiting;assert.equal(lateStart,false,'A late playback promise cannot write after close');
 console.log('PASS playback timing, pause/resume, seeks, replay, teardown, rejection and stale promise');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
