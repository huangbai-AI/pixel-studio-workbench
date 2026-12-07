"""Workbench-local instruction skills. Never installs or executes generated code."""
import json,re,time,threading
from pathlib import Path
LOCK=threading.RLock()
AUTHOR_RULES='''将用户的重复工作需求整理成一个可复用的指令型 Skill。只输出 JSON 对象：name（小写英文数字连字符，最多63字符）、description（中文说明适用任务和触发条件，单行）、instructions（Markdown 正文）。正文包含所需输入、具体处理步骤、输出格式与验收方式，必要时附一个输入输出示例。不要填充泛泛规则，不把本期内容写死成每次输入。工作台当前调用环境仅能处理用户给出的文本和资料，不能执行脚本、联网、修改外部账号或文件；涉及这些操作时明确所需接入与人工交接，不声称已执行，不引用不存在的脚本或资源。不扩展用户授权。'''
def validate(content):
 if not isinstance(content,str) or len(content)>80000:raise ValueError('Skill 内容为空或过长')
 match=re.fullmatch(r'---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n([\s\S]+)',content.strip())
 if not match:raise ValueError('保留 Skill 开头的 name 和 description，正文不能为空')
 name,description,body=match.groups()
 try:description=json.loads(description) if description.startswith('"') else description
 except ValueError:raise ValueError('description 格式不正确')
 if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',name) or len(name)>63:raise ValueError('Skill 名称只能使用小写英文、数字和连字符，最多63字符')
 if not isinstance(description,str) or not description.strip() or len(description)>1000 or '\n' in description:raise ValueError('请填写单行 Skill 描述')
 if len(body.strip())<20:raise ValueError('请补充 Skill 的输入、步骤与输出要求')
 return {'name':name,'description':description,'content':f'---\nname: {name}\ndescription: {json.dumps(description,ensure_ascii=False)}\n---\n'+body.strip()+'\n'}
def generated(answer):
 text=answer.strip()
 if text.startswith('```'):text=re.sub(r'^```(?:json)?\s*|\s*```$','',text)
 try:v=json.loads(text)
 except ValueError:raise ValueError('AI 返回的 Skill 格式不完整，请重新生成')
 if not isinstance(v,dict) or not all(isinstance(v.get(k),str) for k in ('name','description','instructions')):raise ValueError('AI 返回的 Skill 缺少必要字段')
 return validate('---\nname: '+v['name']+'\ndescription: '+json.dumps(v['description'],ensure_ascii=False)+'\n---\n'+v['instructions'])['content']
class Library:
 def __init__(self,root):self.root=Path(root)
 def list(self):
  with LOCK:
   rows=[]
   for f in sorted(self.root.glob('*/SKILL.md')):
    if f.is_symlink() or f.parent.is_symlink():continue
    try:rows.append({**validate(f.read_text()),'updated':f.stat().st_mtime})
    except (ValueError,OSError):continue
   return sorted(rows,key=lambda r:r['updated'],reverse=True)
 def get(self,name):
  if not isinstance(name,str) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',name) or len(name)>63:raise ValueError('无效 Skill 名称')
  f=self.root/name/'SKILL.md'
  if f.is_symlink() or f.parent.is_symlink() or not f.is_file():raise ValueError('Skill 不存在，请先保存')
  return validate(f.read_text())
 def save(self,content):
  v=validate(content)
  with LOCK:
   folder=self.root/v['name']
   if folder.is_symlink():raise ValueError('不能覆盖符号链接')
   folder.mkdir(parents=True,exist_ok=True)
   f=folder/'SKILL.md'
   if f.is_symlink():raise ValueError('不能覆盖符号链接')
   if f.exists() and f.read_text()!=v['content']:
    revisions=folder/'versions';revisions.mkdir(exist_ok=True)
    (revisions/(str(time.time_ns())+'.md')).write_text(f.read_text())
   temp=folder/'SKILL.tmp';temp.write_text(v['content']);temp.replace(f)
   return {**v,'updated':f.stat().st_mtime}
