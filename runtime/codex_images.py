"""Codex native Image adapter. No external image provider or API key fallback."""
import json, os, queue, shutil, signal, subprocess, threading, time
from pathlib import Path
from rate_retry import is_rate_limit, retry_delay, wait_for_retry

def image_type(path):
 with path.open('rb') as f:header=f.read(12)
 return 'image/png' if header.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if header.startswith(b'\xff\xd8\xff') else 'image/webp' if header[:4]==b'RIFF' and header[8:12]==b'WEBP' else None

def native_image(codex, prompt, reference, run, cancelled):
 """Use the installed app-server's typed imageGeneration/savedPath events."""
 cmd=[codex,'--disable','plugins','--disable','apps','--disable','shell_tool','--enable','image_generation','app-server','--stdio']
 events=queue.Queue();log=(run/'image-runtime.log').open('a')
 p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=log,text=True,start_new_session=True)
 def read():
  try:
   for line in p.stdout:
    try:events.put(json.loads(line))
    except ValueError:pass
  finally:events.put(None)
 threading.Thread(target=read,daemon=True).start()
 def send(value):p.stdin.write(json.dumps(value,ensure_ascii=False)+'\n');p.stdin.flush()
 def request(i,method,params):send({'id':i,'method':method,'params':params})
 saved=None;failure=None;deadline=time.monotonic()+1200
 try:
  request(1,'initialize',{'clientInfo':{'name':'pixel_studio','version':'1.0.0'},'capabilities':{'experimentalApi':True}})
  while time.monotonic()<deadline:
   if cancelled():return None
   try:e=events.get(timeout=.2)
   except queue.Empty:continue
   if e is None:raise ValueError('Codex Image 连接已结束，未收到图片。')
   if 'error' in e:raise ValueError('Codex Image：'+json.dumps(e['error'],ensure_ascii=False))
   if e.get('id')==1:
    send({'method':'initialized','params':{}})
    request(2,'thread/start',{'cwd':str(run.resolve()),'ephemeral':True,'approvalPolicy':'never','sandbox':'read-only','config':{'project_doc_max_bytes':0},'baseInstructions':'你是封面图片执行器。只使用内置 image_gen 生图工具，严格按用户提供的封面方案生成一张图片。不得调用即梦、外部插件、API或命令。不得只回复提示词。不要重试工具失败，交由调用方处理。'})
   elif e.get('id')==2:
    inputs=[{'type':'text','text':prompt,'text_elements':[]}]
    if reference:inputs.append({'type':'localImage','path':str(reference.resolve())})
    request(3,'turn/start',{'threadId':e['result']['thread']['id'],'input':inputs})
   elif e.get('method')=='item/completed':
    item=e.get('params',{}).get('item',{})
    if item.get('type')=='imageGeneration':
     if item.get('savedPath'):saved=Path(item['savedPath'])
     if item.get('failure'):failure=json.dumps(item['failure'],ensure_ascii=False)
   elif e.get('method')=='turn/completed':
    turn=e.get('params',{}).get('turn',{})
    if saved:return saved
    failure=failure or json.dumps(turn.get('error') or {},ensure_ascii=False)
    if 'usageLimitExceeded' in failure:failure='rate limit: '+failure
    raise ValueError('Codex Image 未返回图片：'+failure)
   elif 'id' in e and 'method' in e:
    send({'id':e['id'],'error':{'code':-32601,'message':'Interactive tools are disabled for this image task'}})
  raise ValueError('Codex Image 等待超时，未自动重复提交。')
 finally:
  if p.poll() is None:
   try:os.killpg(p.pid,signal.SIGTERM)
   except ProcessLookupError:pass
   try:p.wait(timeout=3)
   except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait()
  for stream in (p.stdin,p.stdout):
   if stream:stream.close()
  log.close()

def generate(j,body,prompt,run,persist):
 raw=prompt.strip()
 if raw.startswith('```'):raw='\n'.join(raw.splitlines()[1:-1])
 try:prompts=json.loads(raw)
 except ValueError:raise ValueError('封面设计指令格式不正确，尚未提交生图。')
 if not isinstance(prompts,list) or len(prompts)!=body['count'] or any(not isinstance(p,str) or not p.strip() for p in prompts):raise ValueError('封面设计数量不匹配，尚未提交生图。')
 codex=shutil.which('codex')
 cached=Path(__file__).parent/'data/codex-path'
 if not codex and cached.is_file():codex=cached.read_text().strip()
 if not codex or not Path(codex).is_file():raise ValueError('未找到 Codex，请先安装并登录。')
 reference=None
 if body.get('useHuangbai'):
  reference=Path(__file__).parent/'cover-skill/assets/default/identity-master.png'
  if not reference.is_file():raise ValueError('技能自带人像缺失，尚未提交生图。')
 j.update(engine='codex-image',children=[],images=[],prompts=prompts);persist(j)
 for index,design in enumerate(prompts):
  if j.get('status')=='cancelled':return
  ratio=(body.get('ratios') or [body.get('ratio','3:4')]*len(prompts))[index]
  child={'id':str(index),'status':'running','ratio':ratio};j['children'].append(child);attempt=0
  taskrun=run/str(index);taskrun.mkdir(parents=True,exist_ok=True)
  instruction=f'使用内置 Image 工具生成且仅生成一张完成的封面图片。目标画幅 {ratio}，实际输出须符合这一宽高比例，每次只生成当前指定画幅。按该画幅构图，不要输出网页或方案。\n'+design
  if reference:instruction+='\n附图仅作为黄白的脸部身份参考，保持本人五官，自然真人比例，姿势和构图以方案为准。'
  while True:
   if j.get('status')=='cancelled':return
   j.update(stage=f'正在生成第 {index+1}/{len(prompts)} 张封面 · {ratio}',retry_waiting=False,retry_at=None);persist(j)
   try:
    source=native_image(codex,instruction,reference,taskrun,lambda:j.get('status')=='cancelled')
    if j.get('status')=='cancelled':return
    if source is None:raise ValueError('Codex Image 未返回图片。')
    source=source.resolve()
    roots=[Path(os.environ.get('CODEX_HOME',str(Path.home()/'.codex'))).resolve()/'generated_images',run.resolve()]
    if not any(source.is_relative_to(root) for root in roots) or not source.is_file():raise ValueError('Codex Image 返回了无效的图片路径。')
    kind=image_type(source)
    if not kind:raise ValueError('Codex Image 返回的文件不是支持的图片格式。')
    target=taskrun/('cover.'+{'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[kind]);shutil.copyfile(source,target)
    item={'name':str(target.relative_to(run)),'type':kind,'ratio':ratio};child.update(status='done',images=[item]);j['images'].append(item);persist(j);break
   except Exception as ex:
    if j.get('status')=='cancelled':return
    if not is_rate_limit(str(ex)):raise
    attempt+=1;j['retry_count']=attempt
    if not wait_for_retry(j,persist,retry_delay(attempt,str(ex)),threading.RLock()):return
 j.update(status='done',result='封面图片已生成',stage='封面已完成',progress=100,finished=time.time(),retry_waiting=False);persist(j)
