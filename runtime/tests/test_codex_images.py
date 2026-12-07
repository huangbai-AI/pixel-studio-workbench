import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import codex_images as c
class Images(unittest.TestCase):
 def test_images_and_reference(self):
  with tempfile.TemporaryDirectory() as d:
   run=Path(d);src=run/'generated.png';src.write_bytes(b'\x89PNG\r\n\x1a\n'+b'payload')
   j={'status':'running'}
   with patch.object(c,'native_image',return_value=src) as call:
    c.generate(j,{'count':1,'ratio':'3:4','useHuangbai':True},'["design"]',run,lambda j:None)
   self.assertEqual(j['status'],'done');self.assertEqual(j['engine'],'codex-image')
   self.assertTrue((run/j['images'][0]['name']).is_file());self.assertIn('3:4',call.call_args.args[1]);self.assertTrue(call.call_args.args[2].is_file())
 def test_cancel_and_no_external_fallback(self):
  with tempfile.TemporaryDirectory() as d:
   j={'status':'cancelled'}
   with patch.object(c,'native_image') as call:c.generate(j,{'count':1},'["a"]',Path(d),lambda j:None)
   call.assert_not_called()
 def test_rate_retry(self):
  with tempfile.TemporaryDirectory() as d:
   run=Path(d);src=run/'x.png';src.write_bytes(b'\x89PNG\r\n\x1a\n')
   j={'status':'running'}
   with patch.object(c,'native_image',side_effect=[ValueError('429'),src]) as call,patch.object(c,'wait_for_retry',return_value=True):
    c.generate(j,{'count':1,'ratio':'1:1'},'["a"]',run,lambda j:None)
   self.assertEqual(call.call_count,2);self.assertEqual(len(j['images']),1)
 def test_reject_arbitrary_file(self):
  with tempfile.TemporaryDirectory() as d:
   with patch.object(c,'native_image',return_value=Path('/etc/hosts')):
    with self.assertRaisesRegex(ValueError,'无效'):c.generate({'status':'running'},{'count':1,'ratio':'1:1'},'["a"]',Path(d),lambda j:None)
if __name__=='__main__':unittest.main()
