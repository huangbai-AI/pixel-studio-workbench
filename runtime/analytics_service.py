"""Machine-local, read-only creator dashboard synchronization through Ego."""
from pathlib import Path
import json,os,shutil,subprocess,threading,time,uuid,queue,signal
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'data'
LOCK=threading.RLock();JOBS={}
NOTIFY=lambda job:None
def notify(job):
 try:NOTIFY({k:job[k] for k in ('id','status','created') if k in job}|{'page':'accounts'})
 except Exception:pass
def load():
 try:return json.loads((DATA/'analytics.json').read_text())
 except (FileNotFoundError,ValueError):return {'machineId':uuid.uuid4().hex,'accounts':{},'active':{},'attempts':{}}
def write(data):
 DATA.mkdir(parents=True,exist_ok=True);p=DATA/'analytics.tmp';p.write_text(json.dumps(data,ensure_ascii=False));p.chmod(0o600);p.replace(DATA/'analytics.json')
def snapshot():
 with LOCK:
  d=load()
  if not (DATA/'analytics.json').exists():write(d)
  return d
def merge(data,results):
 for item in results:
  platform=item.get('platform')
  if platform not in ('douyin','xiaohongshu'):continue
  data['attempts'][platform]={'status':item['status'],'message':item.get('message',''),'at':time.time()}
  if item['status']!='ready':continue
  if not item.get('accountId') or not item.get('period') or not isinstance(item.get('metrics'),dict):raise ValueError('后台数据结构异常')
  key=platform+':'+item['accountId'];account=data['accounts'].setdefault(key,{'history':[]})
  history=account['history'];previous=account.get('latest')
  if not previous or any(previous.get(k)!=item.get(k) for k in ('period','metrics','windowDays')):history.append(item)
  account.update(latest=item,history=history[-60:]);data['active'][platform]=key
 return data
def status(id):
 with LOCK:
  j=JOBS.get(id)
  return {k:v for k,v in j.items() if k not in ('process','event')} if j else None
def stop_process(p):
 if p.poll() is not None:return
 try:
  if os.name=='nt':p.terminate()
  else:os.killpg(p.pid,signal.SIGTERM)
  p.wait(timeout=2)
 except subprocess.TimeoutExpired:
  if os.name=='nt':p.kill()
  else:os.killpg(p.pid,signal.SIGKILL)
 except ProcessLookupError:pass
def cancel(id):
 with LOCK:
  j=JOBS.get(id)
  if j and j['status'] in ('queued','running'):
   j['event'].set();j.update(status='cancelled',stage='已取消，保留上次数据',finished=time.time())
   notify(j)
 return status(id)
def start():
 with LOCK:
  for id,j in JOBS.items():
   if j['status'] in ('queued','running'):return status(id)
  id=uuid.uuid4().hex;j={'id':id,'status':'queued','progress':0,'stage':'准备连接本机 Ego','created':time.time(),'event':threading.Event()};JOBS[id]=j
  notify(j)
  threading.Thread(target=worker,args=(j,),daemon=True).start();return status(id)
def worker(j):
 p=None
 try:
  executable=shutil.which('ego-browser')
  if not executable:
   for candidate in (Path.home()/'.local/bin/ego-browser',Path.home()/'AppData/Roaming/npm/ego-browser.cmd'):
    if candidate.is_file():executable=str(candidate);break
  if not executable:raise ValueError('这台电脑尚未安装 Ego 连接工具，请先安装 Ego 及 ego-browser CLI，再点击更新。')
  parser=(ROOT/'analytics/parser.cjs').read_text();script=(ROOT/'analytics/read-ego.mjs').read_text().replace('__PARSER__',parser).replace('__SPACE_NAME__',json.dumps(os.environ.get('STUDIO_EGO_SPACE','像素工作室 · 账号数据连接'),ensure_ascii=False))
  with LOCK:
   if j['event'].is_set():return
   j.update(status='running',progress=5,stage='正在连接本机 Ego')
   p=subprocess.Popen([executable,'nodejs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,start_new_session=os.name!='nt',creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name=='nt' else 0);j['process']=p
  p.stdin.write(script);p.stdin.close();lines=queue.Queue()
  def read():
   for line in p.stdout:lines.put(line)
  reader=threading.Thread(target=read,daemon=True);reader.start();result=None;end=time.monotonic()+150;tail=[]
  while p.poll() is None or reader.is_alive() or not lines.empty():
   if j['event'].is_set():stop_process(p);return
   if time.monotonic()>end:stop_process(p);raise ValueError('读取后台超时，旧数据保留。请检查 Ego 中的登录状态和网络后重试。')
   try:line=lines.get(timeout=.2)
   except queue.Empty:continue
   tail.append(line);tail=tail[-10:]
   if line.startswith('STUDIO_STAGE='):
    stage=json.loads(line.split('=',1)[1]);j.update(progress=stage['percent'],stage=stage['message'])
   if line.startswith('STUDIO_METRICS_RESULT='):result=json.loads(line.split('=',1)[1])
  if p.returncode or result is None:raise ValueError('Ego 未完成数据读取。请检查浏览器是否可用、是否正在由你操作，稍后重试。')
  with LOCK:
   if j['event'].is_set():return
   d=merge(snapshot(),result['results']);write(d)
   good=sum(r['status']=='ready' for r in result['results'])
   j.update(status='done' if good else 'attention',progress=100,stage='已更新两个平台' if good==2 else '已更新可读取的平台，请检查其余账号',results=result['results'],finished=time.time())
 except Exception as e:
  with LOCK:
   if not j['event'].is_set():j.update(status='error',error=str(e),stage='更新未完成，旧数据保留',finished=time.time())
 finally:
  notify(j)
  if p and p.poll() is None:stop_process(p)
  if p and p.stdout:p.stdout.close()
  j.pop('process',None)
