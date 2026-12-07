import unittest,sys,copy,tempfile
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import analytics_service as a
class Analytics(unittest.TestCase):
 def item(self,account='a',value=0):return dict(platform='douyin',status='ready',accountId=account,name=account,period='近7日',metrics={'views':{'value':value}},observedAt='2026-11-23T00:00:00Z')
 def data(self):return {'accounts':{},'active':{},'attempts':{},'machineId':'test'}
 def test_account_isolation_and_deduplication(self):
  d=self.data();a.merge(d,[self.item()]);a.merge(d,[self.item()]);self.assertEqual(len(d['accounts']['douyin:a']['history']),1)
  a.merge(d,[self.item('b',5)]);self.assertEqual(d['active']['douyin'],'douyin:b');self.assertEqual(d['accounts']['douyin:a']['latest']['metrics']['views']['value'],0)
 def test_failure_keeps_last_success(self):
  d=self.data();a.merge(d,[self.item()]);a.merge(d,[{'platform':'douyin','status':'login_required','message':'login'}]);self.assertEqual(d['active']['douyin'],'douyin:a');self.assertEqual(d['attempts']['douyin']['status'],'login_required')
 def test_local_store(self):
  with tempfile.TemporaryDirectory() as tmp,patch.object(a,'DATA',Path(tmp)):
   d=a.snapshot();self.assertEqual(d['machineId'],a.snapshot()['machineId']);a.write(a.merge(d,[self.item()]));self.assertEqual(a.snapshot()['active']['douyin'],'douyin:a')
if __name__=='__main__':unittest.main()
