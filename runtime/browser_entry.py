"""Inject only this machine's bridge config when serving its local page."""
import json,re

def local_page(html,config):
    script='const STUDIO_BRIDGE='+json.dumps(config)+';'
    result,count=re.subn(r'const STUDIO_BRIDGE=\{[^;]*\};',lambda _:script,html,count=1)
    if count!=1:raise ValueError('工作台网页缺少连接配置，请重新构建')
    return result
