import sys,unittest,tempfile,threading,time,json
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import feishu_sync as f,cover_images as c
class CancellationTests(unittest.TestCase):
 def test_cancel_before_sync_never_writes(self):
  op=f.Operation();op.event.set();calls=[]
  payload=dict(url='https://x.feishu.cn/docx/abc',projectId='p',name='n',outline='o',script='s')
  with self.assertRaises(f.Cancelled):f.sync(payload,lambda args,**kw:calls.append(args),op)
  self.assertEqual(calls,[])
 def test_kill_running_cli(self):
  with tempfile.TemporaryDirectory() as tmp:
   script=Path(tmp)/'slow';script.write_text('#!/bin/sh\nsleep 30\n');script.chmod(0o700)
   op=f.Operation();timer=threading.Timer(.15,op.event.set);timer.start();start=time.monotonic()
   with patch.object(f,'CLI',script),self.assertRaises(f.Cancelled):f.cli([],op)
   timer.join();self.assertLess(time.monotonic()-start,3)
 def test_no_second_paid_submission(self):
  j={'status':'running'};calls=[]
  def cli(args):calls.append(args);j['status']='cancelled';return {'submit_id':'already-submitted'}
  with tempfile.TemporaryDirectory() as tmp,patch.object(c,'cli',cli):c.generate(j,{'count':3,'ratio':'3:4'},json.dumps(['a','b','c']),Path(tmp),lambda j:None)
  self.assertEqual(len(calls),1);self.assertEqual(j['status'],'cancelled');self.assertEqual(j['submit_id'],'already-submitted')
 def test_poll_does_not_overwrite_cancel(self):
  j={'status':'cancelled'};calls=[]
  with tempfile.TemporaryDirectory() as tmp,patch.object(c,'cli',lambda args:calls.append(args)):
   c.collect({'submit_id':'s'},Path(tmp),lambda j:None,lambda:j['status']=='cancelled')
  self.assertEqual(calls,[])
if __name__=='__main__':unittest.main()
