import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from feishu_sync import read_tables
class ReadTables(unittest.TestCase):
 def test_read_only(self):
  calls=[]
  def run(args):calls.append(args);return {'content':'<table><tr><td>口播</td><td>画面</td></tr><tr><td>你好</td><td>录屏</td></tr></table>'}
  result=read_tables({'url':'https://example.feishu.cn/docx/abc'},runner=run)
  self.assertEqual(result['tables'][0][1],['你好','录屏']);self.assertEqual(calls[0][1],'+fetch')
 def test_no_table(self):
  with self.assertRaisesRegex(ValueError,'没有读到表格'):read_tables({'url':'https://example.feishu.cn/docx/abc'},runner=lambda _: {'content':'<p>正文</p>'})
