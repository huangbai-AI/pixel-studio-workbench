import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cover_contract import normalize_cover,COVER_RATIOS
import codex_images as images
class CoverFormats(unittest.TestCase):
 def test_fixed_settings_override_legacy(self):
  body=normalize_cover({'count':5,'ratio':'1:1','useHuangbai':False,'request':'保留需求'})
  self.assertEqual(body['count'],3);self.assertEqual(body['ratios'],['3:4','4:3','16:9']);self.assertTrue(body['useHuangbai']);self.assertEqual(body['request'],'保留需求')
 def test_one_reference_image_per_format(self):
  with tempfile.TemporaryDirectory() as folder:
   run=Path(folder);source=run/'source.png';source.write_bytes(b'\x89PNG\r\n\x1a\nfixture')
   job={'status':'running'};body=normalize_cover({})
   with patch.object(images,'native_image',return_value=source) as generate,patch.object(images.shutil,'which',return_value=sys.executable):
    images.generate(job,body,json.dumps(['vertical','landscape','wide']),run,lambda j:None)
   self.assertEqual(generate.call_count,3)
   for call,ratio in zip(generate.call_args_list,COVER_RATIOS):
    self.assertIn('目标画幅 '+ratio,call.args[1]);self.assertEqual(call.args[2].name,'identity-master.png');self.assertTrue(call.args[2].is_file())
   self.assertEqual([image['ratio'] for image in job['images']],COVER_RATIOS)
   self.assertEqual(job['status'],'done')
if __name__=='__main__':unittest.main()
