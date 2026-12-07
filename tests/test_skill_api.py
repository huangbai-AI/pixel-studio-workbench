import sys,tempfile,threading,unittest,json,urllib.request,urllib.error
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'runtime'))
import server as s
from skill_library import Library
from doubao_link import Link
class API(unittest.TestCase):
 def test_authenticated_save_call_and_cancel(self):
  with tempfile.TemporaryDirectory() as d:
   s.DATA=Path(d);s.LIBRARY=Library(s.DATA/'custom-skills');s.JOBS={};s.CANCELLED_IDS=set();s.CODEX='test-codex'
   s.DOUBAO=Link(s.DATA)  # Test jobs must never enter the real user's notification queue.
   http=s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler);s.PORT=http.server_port;s.ORIGIN=f'http://127.0.0.1:{s.PORT}'
   thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
   opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
   def req(path,body=None,auth=True):
    headers={'Content-Type':'application/json'}
    if auth:headers['X-Studio-Token']=s.TOKEN
    r=urllib.request.Request(s.ORIGIN+path,data=json.dumps(body).encode() if body is not None else None,headers=headers)
    try:
     with opener.open(r,timeout=3) as response:return response.status,json.load(response)
    except urllib.error.HTTPError as e:return e.code,json.load(e)
   try:
    self.assertEqual(req('/api/skills',auth=False)[0],403)
    content='---\nname: smoke-skill\ndescription: 测试指定输入\n---\n按本次输入整理三条内容，不编造资料，也不执行外部操作。'
    self.assertEqual(req('/api/skills/save',{'content':content})[0],200)
    self.assertEqual(req('/api/skills')[1]['skills'][0]['name'],'smoke-skill')
    with patch.object(s,'worker') as worker:
     code,j=req('/api/jobs',{'page':'dev:创建技能','request':'write a skill','requestId':'a'*32})
     self.assertEqual(code,202)
     self.assertEqual(req('/api/jobs/'+j['id']+'/cancel',{})[1]['status'],'cancelled')
    self.assertEqual(req('/api/jobs/'+'b'*32+'/cancel',{})[0],200)
    code,j=req('/api/jobs',{'page':'dev:创建技能','request':'abc','requestId':'b'*32})
    self.assertEqual(j['status'],'cancelled')
   finally:http.shutdown();http.server_close()
if __name__=='__main__':unittest.main()
