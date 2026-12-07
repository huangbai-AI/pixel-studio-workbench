from pathlib import Path
import base64,json,mimetypes,sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"runtime"))
if '--public' in sys.argv:
 def config():return {'url':'http://127.0.0.1:8795','token':''}
else:
 from server import config

b=Path(__file__).resolve().parent;r=b.parent
files={p.stem:str(p.relative_to(r/'assets')) for p in (r/'assets').rglob('*') if p.suffix.lower() in {'.png','.gif','.mp4'}}
files['writer-dialog']='writer-dialog-v2.png'
vendor='window.StudioLibraryCore=(()=>{\n'+''.join(__import__('re').sub(r'^import .*?;\n','', (b/'vendor'/f'{name}.js').read_text(), flags=__import__('re').M).replace('export ','')+'\n' for name in ['topic','team-client','weekly','favorites'])+'return {TeamClient,memberOrder,weekStart,weekDates,weekLabel,topicMonth,monthList,matchesPeriod,favoriteRows};})();\n'
s=(b/'index.html').read_text().replace('__CSS__',(b/'app.css').read_text()+'\n'+(b/'desk-materials.css').read_text()+'\n'+(b/'topic-board.css').read_text()+'\n'+(b/'home-actors-gif.css').read_text()).replace('__JS__','const STUDIO_BRIDGE='+json.dumps(config())+';\n'+(b/'scene-layers.js').read_text()+'\n'+(b/'app.js').read_text()+'\n'+(b/'skill-ui.js').read_text()+'\n'+vendor+(b/'topic-demo-data.js').read_text()+'\n'+(b/'library-ui.js').read_text()+'\n'+(b/'review-notes-data.js').read_text()+'\n'+(b/'review-timeline.js').read_text()+'\n'+(b/'workflow-ui.js').read_text()+'\n'+(b/'writer-tables.js').read_text()+'\n'+(b/'writer-flow.js').read_text()+'\n'+(b/'generation-progress.js').read_text()+'\n'+(b/'analytics-history.js').read_text()+'\n'+(b/'analytics-ui.js').read_text()+'\n'+(b/'desk-portraits.js').read_text()+'\n'+(b/'desk-signal.js').read_text()+'\n'+(b/'editor-shell.js').read_text()+'\n'+(b/'maintenance-core.js').read_text()+'\n'+(b/'maintenance-ui.js').read_text()+'\n'+(b/'writer-projects.js').read_text()+'\n'+(b/'topic-board.js').read_text()+'\n'+(b/'writer-book.js').read_text()+'\n'+(b/'live-runtime.js').read_text()+'\n'+(b/'writer-demo-content.js').read_text()+'\n'+(b/'writer-demo.js').read_text()+'\n'+(b/'home-actors-gif.js').read_text()+'\n'+(b/'doubao-ui.js').read_text())
# Small bundled sample remains embedded; large review films stream from sibling assets.
def large_video(v):return Path(v).suffix.lower()=='.mp4' and (r/'assets'/v).stat().st_size>1024*1024
preview_assets={k:('data:video/mp4;base64,'+base64.b64encode((r/'assets'/v).read_bytes()).decode() if Path(v).suffix.lower()=='.mp4' and not large_video(v) else 'assets/'+v) for k,v in files.items()}
(r/'index.html').write_text(s.replace('__HAND_FONT__','assets/fonts/Xiaolai-Regular.woff2').replace('__ASSETS__',json.dumps(preview_assets)))
if '--standalone' in sys.argv:
 assets={k:('assets/'+v if large_video(v) else 'data:'+mimetypes.guess_type(v)[0]+';base64,'+base64.b64encode((r/'assets'/v).read_bytes()).decode()) for k,v in files.items()}
 (r/'preview.html').write_text(s.replace('__HAND_FONT__','data:font/woff2;base64,'+base64.b64encode((r/'assets/fonts/Xiaolai-Regular.woff2').read_bytes()).decode()).replace('__ASSETS__',json.dumps(assets)))
