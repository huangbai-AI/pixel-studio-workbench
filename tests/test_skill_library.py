import sys,tempfile,unittest,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'runtime'))
from skill_library import Library,generated
class Skills(unittest.TestCase):
 def test_roundtrip_versions_and_isolation(self):
  with tempfile.TemporaryDirectory() as d:
   lib=Library(Path(d)/'skills');content=generated(json.dumps({'name':'interview-topics','description':'从采访整理选题','instructions':'读取本次采访原文，提炼不同观点。输出标题、核心观点与拍摄建议。不虚构原文信息。'},ensure_ascii=False))
   lib.save(content);self.assertEqual(lib.get('interview-topics')['content'],content)
   self.assertEqual(Library(Path(d)/'skills').list()[0]['name'],'interview-topics')
   lib.save(content+'\n补充：列出引用原话。');self.assertEqual(len(list((Path(d)/'skills/interview-topics/versions').glob('*.md'))),1)
   for name in ('../../other','/tmp/x','a/b',''):
    with self.assertRaises(ValueError):lib.get(name)
   self.assertFalse((Path(d)/'other').exists())
 def test_invalid_model_output(self):
  for value in ('bad','{}','[]',json.dumps({'name':'../x','description':'x','instructions':'y'*50})):
   with self.assertRaises(ValueError):generated(value)
 def test_symlink_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);(p/'lib').mkdir();(p/'outside').mkdir();(p/'lib/x').symlink_to(p/'outside')
   with self.assertRaises(ValueError):Library(p/'lib').save('---\nname: x\ndescription: Test\n---\n'+'Instructions '*5)
if __name__=='__main__':unittest.main()
