import sys,unittest,threading,tempfile,json,subprocess,urllib.request,uuid
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s
class ApiTests(unittest.TestCase):
 def test_cancel_real_process_and_pre_submission(self):
  with tempfile.TemporaryDirectory() as tmp,patch.object(s,'DATA',Path(tmp)),patch.object(s,'JOBS',{}),patch.object(s,'PROCS',{}),patch.object(s,'CANCELLED_IDS',set()):
   http=s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler);thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
   def post(path,body):
    req=urllib.request.Request('http://127.0.0.1:'+str(http.server_port)+path,data=json.dumps(body).encode(),headers={'X-Studio-Token':s.TOKEN,'Content-Type':'application/json','Origin':'null','Host':'127.0.0.1:'+str(s.PORT)})
    return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=3))
   process=None
   try:
    id=uuid.uuid4().hex;process=subprocess.Popen([sys.executable,'-c','import time;time.sleep(60)'],start_new_session=True);s.JOBS[id]={'id':id,'status':'running'};s.PROCS[id]=process
    self.assertEqual(post('/api/jobs/'+id+'/cancel',{})['status'],'cancelled');process.wait(timeout=3);self.assertNotEqual(process.returncode,0)
    id=uuid.uuid4().hex;post('/api/jobs/'+id+'/cancel',{})
    with patch.object(s,'worker') as worker:
     result=post('/api/jobs',{'page':'dev:需求','request':'test','requestId':id});self.assertEqual(result['status'],'cancelled');worker.assert_not_called()
    id=uuid.uuid4().hex;s.JOBS[id]={'id':id,'status':'done','result':'completed'}
    self.assertEqual(post('/api/jobs/'+id+'/cancel',{})['status'],'done')
   finally:
    if process and process.poll() is None:process.kill();process.wait()
    http.shutdown();http.server_close()
if __name__=='__main__':unittest.main()
