#!/usr/bin/env python3
"""Portable launcher: rebuild local credentials, start the local bridge, then open the app."""
from pathlib import Path
import subprocess,sys,urllib.request,webbrowser,time,json,os
root=Path(__file__).resolve().parent
subprocess.run([sys.executable,str(root/'source/build.py')],cwd=root,check=True)
# build.py creates a machine-local token. Read it without depending on a previously copied bridge.json.
url='http://127.0.0.1:'+os.environ.get('STUDIO_PORT','8795')
token=(root/'runtime/data/bridge-token').read_text().strip()
doubao='--doubao' in sys.argv
def open_workbench():
 if doubao:
  print('豆包入口：'+url,flush=True)
  print('在豆包内打开“豆包打开工作台.html”，或打开上面的本机地址。',flush=True)
 else:webbrowser.open(url)
request=urllib.request.Request(url+'/api/health',headers={'X-Studio-Token':token})
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
try:
 opener.open(request,timeout=2).close();open_workbench();sys.exit(0)
except Exception:pass
log=(root/'runtime/server.log').open('ab')
p=subprocess.Popen([sys.executable,str(root/'runtime/server.py')],cwd=root,stdin=subprocess.DEVNULL,stdout=log,stderr=log,start_new_session=True)
try:
 for _ in range(50):
  if p.poll() is not None:raise RuntimeError('本机服务未启动。请检查8795端口是否被其他工作台占用。')
  try:opener.open(request,timeout=1).close();break
  except Exception:time.sleep(.2)
 else:raise RuntimeError('启动超时，请检查Python和本机端口。')
 open_workbench()
 print('工作台已启动；服务在后台运行。账号同步需要本机安装 Ego 与 ego-browser CLI。')
except Exception:
 if p.poll() is None:p.terminate()
 raise
finally:log.close()
