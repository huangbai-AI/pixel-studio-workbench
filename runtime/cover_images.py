"""Image submission and polling. A paid submission is never retried automatically."""
import json, subprocess, time, shutil, os, signal
from pathlib import Path
DREAMINA=shutil.which('dreamina') or str(Path.home()/'.local/bin/dreamina')
def find(value,key):
 if isinstance(value,dict):
  if key in value:return value[key]
  for v in value.values():
   found=find(v,key)
   if found is not None:return found
 if isinstance(value,list):
  for v in value:
   found=find(v,key)
   if found is not None:return found
 return None
def cli(args,cancelled=None):
 p=subprocess.Popen([DREAMINA]+args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
 deadline=time.monotonic()+100
 while True:
  if cancelled and cancelled():
   try:os.killpg(p.pid,signal.SIGTERM)
   except ProcessLookupError:pass
   try:p.communicate(timeout=2)
   except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.communicate()
   return {}
  try:
   out,err=p.communicate(timeout=.2);p.stdout=out;p.stderr=err;break
  except subprocess.TimeoutExpired:
   if time.monotonic()>deadline:
    os.killpg(p.pid,signal.SIGKILL);p.communicate();raise subprocess.TimeoutExpired(DREAMINA,100)
 if p.returncode:raise ValueError('即梦调用失败，请检查登录、积分和网络。'+p.stderr[-300:])
 try:return json.loads(p.stdout)
 except ValueError:raise ValueError('即梦返回格式无法识别，请先在即梦任务记录核对；不要重复提交。')
def generate(j,body,prompt,run,persist):
 raw=prompt.strip()
 if raw.startswith('```'):raw='\n'.join(raw.splitlines()[1:-1])
 try:prompts=json.loads(raw)
 except ValueError:raise ValueError('封面设计指令格式不正确，尚未提交生图，也未消耗即梦积分。')
 if not isinstance(prompts,list) or len(prompts)!=body['count'] or any(not isinstance(p,str) or not p.strip() for p in prompts):raise ValueError('封面设计数量不匹配，尚未提交即梦。')
 j.update(children=[],images=[],prompts=prompts);persist(j)
 for index,prompt in enumerate(prompts):
  if j.get('status')=='cancelled':return
  child={'id':str(index),'status':'running'}
  j['children'].append(child)
  j.update(stage=f'正在提交第 {index+1}/{len(prompts)} 张封面',submission_attempted=True);persist(j)
  args=['text2image']
  if body.get('useHuangbai'):
   identity=Path(__file__).parent/'cover-skill/assets/default/identity-master.png'
   if not identity.is_file():raise ValueError('技能自带人像缺失，未提交此张生图。')
   args=['image2image','--images',str(identity)]
   prompt='参考图仅用于保持黄白面部身份；自然真人比例，不固定姿势。'+prompt
  result=cli(args+['--prompt',prompt,'--ratio',body['ratio'],'--resolution_type','2k','--generate_num','1'])
  sid=find(result,'submit_id')
  if not sid:raise ValueError('未收到即梦任务编号，请先检查即梦任务记录，不要重复提交。')
  child['submit_id']=str(sid);j['submit_id']=str(sid);persist(j)
  def progress(_):
   j['stage']=f'第 {index+1}/{len(prompts)} 张：'+child.get('stage','处理中');persist(j)
  if j.get('status')=='cancelled':return
  collect(child,run/str(index),progress,lambda:j.get('status')=='cancelled')
  if j.get('status')=='cancelled':return
  j['images'].extend({**im,'name':str(index)+'/'+im['name']} for im in child['images']);persist(j)
 j.update(status='done',result='封面图片已生成',stage='封面已完成',finished=time.time());persist(j)
def resume(j,run,persist):
 for index,child in enumerate(j.get('children',[])):
  if child.get('submit_id') and child.get('status')!='done':collect(child,run/str(index),lambda _:persist(j),lambda:j.get('status')=='cancelled')
  if j.get('status')=='cancelled':return
 images=[]
 for index,child in enumerate(j.get('children',[])):
  images.extend({**im,'name':str(index)+'/'+im['name']} for im in child.get('images',[]))
 j.update(images=images)
 if not images:raise ValueError('尚无可下载的图片，请检查即梦任务记录。')
 j.update(status='done',result='已取回已提交的封面；未提交的图片不会自动补生成。',finished=time.time());persist(j)
def collect(j,run,persist,cancelled=lambda:False):
 media=run/'images';media.mkdir(exist_ok=True,parents=True)
 j.update(status='running',stage='即梦正在生成封面，可切换岗位等待');persist(j)
 # Query failures only retry read operations, never the paid submission.
 for _ in range(240):
  if cancelled():return
  try:result=cli(['query_result','--submit_id',j['submit_id'],'--download_dir',str(media)],cancelled=cancelled)
  except (ValueError,subprocess.TimeoutExpired):
   j['stage']='即梦任务已提交，正在重新查询结果';persist(j);pause(cancelled);continue
  if cancelled():return
  status=find(result,'gen_status')
  if status=='fail':raise ValueError('即梦生成失败：'+str(find(result,'fail_reason') or '请查看即梦任务记录'))
  if status=='success':
   images=[]
   for p in sorted(media.rglob('*')):
    if not p.is_file() or p.is_symlink():continue
    header=p.read_bytes()[:12]
    kind='image/png' if header.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if header.startswith(b'\xff\xd8\xff') else 'image/webp' if header[:4]==b'RIFF' and header[8:12]==b'WEBP' else None
    if kind:images.append({'name':str(p.relative_to(run)), 'type':kind})
   if not images:raise ValueError('即梦已出图但下载未完成，任务编号已保存，可恢复查询。')
   j.update(images=images,result='封面图片已生成',status='done',finished=time.time(),stage='封面已完成');persist(j);return
  pause(cancelled)
 raise ValueError('即梦任务仍未完成，任务编号已保存。请恢复查询，不要重复生成。')

def pause(cancelled):
 for _ in range(25):
  if cancelled():return
  time.sleep(.2)
