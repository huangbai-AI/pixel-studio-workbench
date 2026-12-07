import sys,unittest,tempfile,threading
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s
from rate_retry import is_rate_limit,retry_delay,wait_for_retry

class RetryTests(unittest.TestCase):
 def test_detection_and_backoff(self):
  self.assertTrue(is_rate_limit('HTTP 429 Too Many Requests'))
  self.assertTrue(is_rate_limit('{"code":"rate_limit_exceeded"}'))
  self.assertFalse(is_rate_limit('429 insufficient_quota'))
  self.assertFalse(is_rate_limit('401 invalid_api_key'))
  self.assertFalse(is_rate_limit('connection timed out'))
  self.assertEqual([retry_delay(i) for i in range(1,8)],[30,60,120,240,300,300,300])
  self.assertEqual(retry_delay(1,'Retry-After: 600'),600)
 def test_cancel_during_wait(self):
  j={'status':'running','retry_count':1};ticks=[0];seen=[]
  def sleep(seconds):ticks[0]+=seconds;j['status']='cancelled'
  result=wait_for_retry(j,lambda v:seen.append(v['stage']),30,threading.RLock(),clock=lambda:ticks[0],sleep=sleep)
  self.assertFalse(result);self.assertEqual(j['status'],'cancelled');self.assertEqual(len(seen),1)
 def run_worker(self,diagnostics,page='copy:脚本',cancel=False):
  calls=[];waits=[];paid=[]
  with tempfile.TemporaryDirectory() as tmp:
   job={'id':'retry-test','status':'queued'}
   def popen(cmd,**kwargs):
    calls.append(cmd);idx=len(calls)-1;status=diagnostics[min(idx,len(diagnostics)-1)]
    kwargs['stdout'].write(status or 'success');kwargs['stdout'].flush()
    class P:
     returncode=1 if status else 0
     def communicate(self,prompt,timeout):
      Path(cmd[cmd.index('-o')+1]).write_text('partial' if status else 'final result')
    return P()
   def wait(j,persist,delay,lock):
    waits.append(delay)
    if cancel:j['status']='cancelled';return False
    return True
   def generate(j,*args):paid.append(1);j['status']='done'
   with patch.object(s,'DATA',Path(tmp)),patch.object(s,'CODEX','fake'),patch.object(s,'skill_text',return_value='rules'),patch.object(s,'persist',lambda j:None),patch.object(s.subprocess,'Popen',side_effect=popen),patch.object(s,'wait_for_retry',side_effect=wait),patch.object(s,'generate',side_effect=generate):
    s.worker(job,{'page':page,'request':'test'})
   return job,calls,waits,paid
 def test_retry_until_success(self):
  job,calls,waits,_=self.run_worker(['429 Too Many Requests','rate_limit_exceeded',''])
  self.assertEqual(job['status'],'done');self.assertEqual(job['result'],'final result');self.assertEqual(len(calls),3);self.assertEqual(waits,[30,60]);self.assertFalse(job['local_active'])
 def test_cancel_stops_new_attempt(self):
  job,calls,_,_=self.run_worker(['429'],cancel=True)
  self.assertEqual(job['status'],'cancelled');self.assertEqual(len(calls),1)
 def test_other_errors_stop(self):
  job,calls,waits,_=self.run_worker(['401 invalid_api_key'])
  self.assertEqual(job['status'],'error');self.assertEqual(len(calls),1);self.assertFalse(waits)
 def test_cover_submitted_only_once_after_text_success(self):
  job,calls,_,paid=self.run_worker(['429',''],page='design:封面')
  self.assertEqual(len(calls),2);self.assertEqual(paid,[1]);self.assertEqual(job['status'],'done')
if __name__=='__main__':unittest.main()
