"""Scoped, retry-safe Feishu delivery through the user's installed CLI."""
import hashlib, html, json, re, subprocess, tempfile, threading, time, os, signal, shutil
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from pathlib import Path
CLI=Path(shutil.which('lark-cli') or Path.home()/'Documents/tools/lark-cli/lark-cli')
SYNC_LOCK=threading.Lock()
class Cancelled(ValueError):pass
class Operation:
 def __init__(self):self.event=threading.Event();self.writing=False
 def check(self):
  if self.event.is_set():raise Cancelled('已取消同步。'+('内容可能已写入；再次同步会先读取文档核对。' if self.writing else '尚未写入飞书，草稿已保留。'))

def cli(args,operation=None):
 try:
  if operation:operation.check()
  p=subprocess.Popen([str(CLI),*args,'--as','user'],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
  deadline=time.monotonic()+90
  while True:
   try:
    if operation:operation.check()
    if time.monotonic()>deadline:raise subprocess.TimeoutExpired(str(CLI),90)
    out,err=p.communicate(timeout=.2);break
   except subprocess.TimeoutExpired:
    if time.monotonic()<deadline:continue
    os.killpg(p.pid,signal.SIGKILL);p.communicate();raise
   except Cancelled:
    try:os.killpg(p.pid,signal.SIGTERM)
    except ProcessLookupError:pass
    try:p.communicate(timeout=2)
    except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.communicate()
    raise
  p.stdout=out;p.stderr=err
 except subprocess.TimeoutExpired as e:
  raise ValueError('飞书操作超过90秒，尚未确认结果；重试会先读取文档，避免重复写入。') from e
 except OSError as e:
  raise ValueError('本机飞书工具无法启动，请重新启动工作台服务。') from e
 try:data=json.loads(p.stdout or p.stderr)
 except ValueError as e:
  diagnostic=Path(__file__).parent/'data/feishu-cli-error.log';diagnostic.write_text(p.stderr);diagnostic.chmod(0o600)
  raise ValueError('飞书工具未返回有效结果（退出码 '+str(p.returncode)+'），请重新启动工作台服务。') from e
 if p.returncode or data.get('ok') is False:
  error=str(data.get('error',''))
  if any(x in error.lower() for x in ('permission','forbidden','999916','403')):
   raise ValueError('当前飞书账号没有目标文档的编辑权限。')
  raise ValueError('飞书操作失败，请检查账号登录和目标文档权限。')
 doc=data.get('data',{}).get('document')
 if not isinstance(doc,dict):raise ValueError('飞书返回格式异常，未确认同步结果。')
 return doc

def url(value):
 u=urlsplit(value.strip())
 if u.scheme!='https' or not u.hostname or not any(u.hostname.endswith('.'+d) for d in ('feishu.cn','larkoffice.com')) or not re.fullmatch(r'/(docx|wiki)/[A-Za-z0-9]+/?',u.path) or u.username or u.port:
  raise ValueError('请填写有效的飞书云文档或知识库文档链接')
 return 'https://'+u.hostname+u.path.rstrip('/')
def text(node):return ''.join(node.itertext()).strip()
def section(content,start,end):
 try:root=ET.fromstring('<root>'+content+'</root>')
 except ET.ParseError as e:raise ValueError('文档结构暂时无法解析，尚未写入。') from e
 all_nodes=list(root.iter());a=[n for n in all_nodes if n.tag=='p' and text(n)==start];b=[n for n in all_nodes if n.tag=='p' and text(n)==end]
 if not a and not b:return None,root
 children=list(root)
 if len(a)!=1 or len(b)!=1 or a[0] not in children or b[0] not in children or children.index(a[0])>=children.index(b[0]):raise ValueError('工作台章节标记被移动或重复，请恢复标记后再同步。')
 if not a[0].get('id') or not b[0].get('id'):raise ValueError('文档未返回章节编号，尚未写入。')
 return (a[0],b[0]),root

def table_cells(line):
 value=line.strip()
 if value.startswith('|'):value=value[1:]
 if value.endswith('|') and not value.endswith('\\|'):value=value[:-1]
 cells=[];cell='';i=0
 while i<len(value):
  if value[i]=='\\' and i+1<len(value) and value[i+1] in '|\\':
   i+=1;cell+=value[i]
  elif value[i]=='|':cells.append(cell.strip());cell=''
  else:cell+=value[i]
  i+=1
 cells.append(cell.strip())
 return [re.sub(r'<br\s*/?\s*>','\n',c,flags=re.I) for c in cells]

def prose(value,kind='script'):
 lines=value.splitlines();headers=None;blocks=[];pending=[];i=0
 def flush():
  if pending:blocks.append(('text','\n'.join(pending)));pending.clear()
 while i<len(lines):
  row=table_cells(lines[i]);separator=table_cells(lines[i+1]) if i+1<len(lines) else []
  if len(row)>1 and len(separator)==len(row) and all(re.fullmatch(r':?-{3,}:?',c) for c in separator):
   flush()
   if headers is None:headers=row
   elif headers!=row:blocks.append(('cells',row))
   i+=2
   while i<len(lines) and '|' in lines[i] and lines[i].strip():
    blocks.append(('cells',table_cells(lines[i])));i+=1
   continue
  if lines[i].strip():pending.append(lines[i])
  else:flush()
  i+=1
 flush()
 headers=headers or (['编号','段落','内容要点','画面思路'] if kind=='outline' else ['编号','口播','画面说明'])
 width=max([len(headers)]+[len(row) for typ,row in blocks if typ=='cells'])
 if width>20:raise ValueError('表格超过20列，请精简列数后同步')
 while len(headers)<width:headers.append('补充 '+str(len(headers)))
 idx=headers.index('内容要点') if kind=='outline' and '内容要点' in headers else 1
 rows=[headers]
 for typ,row in blocks:
  if typ=='text':row=[row if j==idx else '' for j in range(width)]
  rows.append(row+['']*(width-len(row)))
 def cell_xml(value):
  return '<td>'+''.join('<p>'+html.escape(line)+'</p>' for line in value.split('\n'))+'</td>'
 return '<table><tbody>'+''.join('<tr>'+''.join(cell_xml(c) for c in row)+'</tr>' for row in rows)+'</tbody></table>'

def body_signature(nodes):
 # Verify cells and row boundaries, not only concatenated text.
 return [('table',[[text(c) for c in row if c.tag in ('td','th')] for row in n.iter('tr')]) if n.tag=='table' else ('text',text(n)) for n in nodes]

def sync(payload,runner=cli,operation=None):
 if operation:
  raw_runner=runner
  def runner(args):
   operation.check()
   if "+update" in args:operation.writing=True
   return raw_runner(args,operation=operation)
 values={k:payload.get(k,'') for k in ('url','projectId','name','outline','script')}
 if any(not isinstance(v,str) for v in values.values()) or not all(values[k].strip() for k in values):raise ValueError('请补齐项目、文档链接、大纲和脚本')
 if sum(map(len,values.values()))>120000:raise ValueError('内容过长，请分期整理后再同步')
 target=url(values['url']);key=hashlib.sha256(values['projectId'].encode()).hexdigest()[:20]
 start='工作台同步 · '+key+' · 开始';end='工作台同步 · '+key+' · 结束'
 body='<h1>'+html.escape(values['name'])+'</h1><h2>视频大纲</h2>'+prose(values['outline'],'outline')+'<h2>视频脚本</h2>'+prose(values['script'])
 digest='内容版本 · '+hashlib.sha256(body.encode()).hexdigest()
 content='<p>'+start+'</p>'+body+'<p>'+digest+'</p><p>'+end+'</p>'
 with SYNC_LOCK:
  doc=runner(['docs','+fetch','--doc',target,'--detail','with-ids'])
  found,root=section(doc['content'],start,end)
  nodes=list(root)
  if found:
   current=nodes[nodes.index(found[0])+1:nodes.index(found[1])]
   # Compare the full displayed body as well as the digest: manual edits must not masquerade as a no-op.
   expected=ET.fromstring('<root>'+body+'<p>'+digest+'</p></root>')
   if body_signature(current)==body_signature(expected):return {'ok':True,'unchanged':True,'url':target}
  args=['docs','+update','--doc',target,'--command','block_replace' if found else 'append','--doc-format','xml','--revision-id',str(doc['revision_id'])]
  if found:args+=['--start-block-id',found[0].get('id'),'--end-block-id',found[1].get('id')]
  with tempfile.TemporaryDirectory(prefix='studio-feishu-',dir='/tmp') as tmp:
   path=Path(tmp)/'content.xml';path.write_text(content);runner(args+['--content','@'+str(path)])
  after=runner(['docs','+fetch','--doc',target,'--detail','with-ids'])
  bounds,root=section(after['content'],start,end)
  if not bounds:raise ValueError('已提交，但未能确认同步章节；请重试检查。')
  nodes=list(root);actual=nodes[nodes.index(bounds[0])+1:nodes.index(bounds[1])]
  expected=ET.fromstring('<root>'+body+'<p>'+digest+'</p></root>')
  if body_signature(actual)!=body_signature(expected):raise ValueError('已提交，但回读内容不一致，请检查文档后重试。')
 return {'ok':True,'url':target}

def read_tables(payload,runner=cli,operation=None):
 target=url(payload.get('url',''))
 doc=runner(['docs','+fetch','--doc',target,'--detail','with-ids'],operation=operation) if operation else runner(['docs','+fetch','--doc',target,'--detail','with-ids'])
 try:root=ET.fromstring('<root>'+doc['content']+'</root>')
 except (ET.ParseError,KeyError):raise ValueError('无法解析文档，请直接复制飞书表格内容到输入框。')
 tables=[]
 for table in root.iter('table'):
  rows=[[text(cell) for cell in row if cell.tag in ('td','th')] for row in table.iter('tr')]
  if rows:tables.append(rows)
 if not tables:raise ValueError('此文档没有读到表格，请直接复制表格单元格到输入框。')
 return {'tables':tables,'url':target}
