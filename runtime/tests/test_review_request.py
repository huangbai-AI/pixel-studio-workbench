import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from review_request import review_input,review_rules
class ReviewInput(unittest.TestCase):
 def test_only_account_materials(self):
  data={'page':'ops:数据分析','request':'review','materials':'{"views":0,"likes":null}','upstream':['private unrelated draft'],'workflow':{'reviews':['unrelated']},'project':{'brief':'unrelated'}}
  result=review_input(data)
  self.assertEqual(set(result),{'page','request','materials'});self.assertEqual(result['materials'],data['materials'])
 def test_rules_are_scoped(self):
  result=review_rules('large unrelated content\n### Missing Inputs, Errors and Overrides\n- Preserve zero.\n- Do not invent data.\n### Other\nCreate workbook')
  self.assertIn('Preserve zero',result);self.assertNotIn('Create workbook',result);self.assertNotIn('large unrelated',result)

class ReviewWorker(unittest.TestCase):
 def run_case(self,timeouts,cancel=False):
  import tempfile,subprocess
  from unittest.mock import patch
  import server as s
  calls=[];waits=[];j={'id':'review-timeout-test','status':'queued'}
  with tempfile.TemporaryDirectory() as tmp:
   def popen(cmd,**kwargs):
    i=len(calls);calls.append(cmd)
    class P:
     pid=999999;returncode=0
     def communicate(self,prompt,timeout):
      if i<timeouts:raise subprocess.TimeoutExpired('fake',timeout)
      Path(cmd[cmd.index('-o')+1]).write_text('review result')
     def wait(self,timeout):self.returncode=-15
    return P()
   def wait(job,*args):
    waits.append(job['retry_reason'])
    if cancel:job['status']='cancelled';return False
    return True
   with patch.object(s,'DATA',Path(tmp)),patch.object(s,'CODEX','fake'),patch.object(s,'skill_text',return_value='rules'),patch.object(s,'persist',lambda j:None),patch.object(s.subprocess,'Popen',side_effect=popen),patch.object(s.os,'killpg'),patch.object(s,'wait_for_retry',side_effect=wait):s.worker(j,{'page':'ops:数据分析','request':'review','materials':'real data'})
  return j,calls,waits
 def test_timeout_restarts_then_succeeds(self):
  j,c,w=self.run_case(1);self.assertEqual(j['status'],'done');self.assertEqual(len(c),2);self.assertEqual(j['result'],'review result');self.assertEqual(len(w),1)
 def test_repeated_timeout_stops(self):
  j,c,w=self.run_case(3);self.assertEqual(j['status'],'error');self.assertEqual(len(c),2);self.assertIn('超时',j['error'])
 def test_cancel_during_timeout_wait(self):
  j,c,w=self.run_case(1,True);self.assertEqual(j['status'],'cancelled');self.assertEqual(len(c),1)
