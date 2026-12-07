import sys, unittest
from pathlib import Path
from xml.etree import ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from feishu_sync import sync,url,section,prose,body_signature
class Fake:
 def __init__(self):self.content='<p id="original">原有资料保持不变</p>';self.writes=0
 def __call__(self,args):
  if '+fetch' in args:return {'content':self.content,'revision_id':self.writes+1}
  assert args[args.index('--revision-id')+1]==str(self.writes+1)
  body=Path(args[args.index('--content')+1][1:]).read_text();root=ET.fromstring('<r>'+body+'</r>')
  for i,n in enumerate(root):n.set('id','block'+str(i))
  body=''.join(ET.tostring(n,encoding='unicode') for n in root)
  if 'block_replace' in args:self.content=self.content[:self.content.index('<p id="block0"')]+body
  else:self.content+=body
  self.writes+=1;return {}
class Tests(unittest.TestCase):
 def setUp(self):self.payload=dict(url='https://example.feishu.cn/docx/Abc123',projectId='test',name='测试',outline='# 开头\n原文 <不能丢>',script='| 编号 | 口播 | 画面 |\n| --- | --- | --- |\n| 01 | 大家好 | 办公室 |')
 def test_append_retry_update(self):
  f=Fake();sync(self.payload,f);self.assertEqual(f.writes,1);sync(self.payload,f);self.assertEqual(f.writes,1)
  self.payload['outline']='修改后的大纲';sync(self.payload,f);self.assertEqual(f.writes,2);self.assertIn('原有资料保持不变',f.content);self.assertIn('<table',f.content)
 def test_both_sections_are_tables(self):
  f=Fake();sync(self.payload,f);root=ET.fromstring('<r>'+f.content+'</r>')
  tables=list(root.iter('table'));self.assertEqual(len(tables),2)
  self.assertEqual(len(list(tables[0].iter('tr'))[0]),4)
  self.assertIn('原文 <不能丢>',''.join(tables[0].itertext()))
 def test_cell_boundaries_and_special_characters(self):
  xml=prose('| 编号 | 口播 | 画面 |\n| --- | --- | --- |\n| 01 | 左\\|右<br>第二行 & <文字> | |')
  root=ET.fromstring(xml);rows=list(root.iter('tr'));self.assertEqual(len(rows[1]),3)
  self.assertEqual([p.text for p in rows[1][1]],['左|右','第二行 & <文字>'])
  altered=ET.fromstring('<table><tbody><tr><td><p>ab</p></td><td><p>c</p></td></tr></tbody></table>')
  expected=ET.fromstring('<table><tbody><tr><td><p>a</p></td><td><p>bc</p></td></tr></tbody></table>')
  self.assertNotEqual(body_signature([altered]),body_signature([expected]))
 def test_reject(self):
  for s in ['https://evil.com/docx/abc','http://x.feishu.cn/wiki/abc','https://x.feishu.cn/docx/a/b','https://x.feishu.cn:443/docx/abc']:
   with self.assertRaises(ValueError):url(s)
 def test_moved_markers(self):
  with self.assertRaises(ValueError):section('<table><p id="1">start</p></table><p id="2">end</p>','start','end')
 def test_incomplete_readback(self):
  f=Fake()
  def run(args):
   result=f(args)
   if '+fetch' in args and f.writes:result['content']='<p>不完整</p>'
   return result
  with self.assertRaises(ValueError):sync(self.payload,run)
if __name__=='__main__':unittest.main()
