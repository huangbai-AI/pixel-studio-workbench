"""Durable, opt-in notifications to a bound local Doubao conversation.

Only fixed task labels and authored action notices leave this service. A failed or ambiguous UI send is
never automatically repeated. No credentials, prompts or generated text enter
this queue. Native delivery is separate from the task worker.
"""
import json
import math
import uuid
import subprocess
import threading
import time
from pathlib import Path

LABELS = {
    'copy:选题': '筛选选题', 'copy:大纲': '生成大纲', 'copy:脚本': '生成脚本',
    'cut:剪辑': '整理剪辑方案', 'design:封面': '生成封面', 'design:素材': '整理素材方案',
    'ops:发布': '准备发布文案', 'ops:数据分析': '复盘账号数据',
    'dev:创建技能': '创建 Skill', 'accounts': '更新账号数据',
    'feishu-sync': '同步飞书', 'feishu-read': '读取素材表格',
}
PHASES = {'queued': '已开始', 'done': '已完成', 'cancelled': '已取消',
          'error': '未完成，请查看右侧工作台', 'attention': '需要检查账号状态'}
FOLLOW_UP = {
    'queued': '请直接使用可用工具查看右侧工作台，跟进这项任务；无需回复节点确认，不要重复启动正在运行的生成。',
    'done': '请使用可用工具查看右侧结果，检查是否符合需求并给出下一步建议，无需回复节点确认。',
    'cancelled': '请停止跟进这项任务，不要重新启动，无需回复节点确认。',
    'error': '请使用可用工具检查右侧的错误状态，分析原因并给出处理建议，无需回复节点确认。',
    'attention': '请使用可用工具查看右侧账号状态，指出需要处理的问题，无需回复节点确认。',
}
ACTION_NOTICES = {
    'review-started': '【工作台通知】我已在右侧剪辑师工作台开始审片《开头 A｜最后一版》。'
                      '视频将快速播放，6 条预先整理的修改意见会依次显示。'
                      '请根据这条操作信息，给我一个简短的人工复查顺序；不要重复启动审片，'
                      '也不要把页面预置意见当作你已完成的视频分析。',
}

ACTION_NOTICES.update({
    'writer-started': '【工作台通知】我已在右侧文案工作台启动大纲与脚本演示，页面正在填入本地预设内容。请简短确认已收到操作消息，不要把预设内容描述成你刚生成的结果，也不要重复操作。',
    'cover-started': '【工作台通知】我已在右侧设计师工作台点击打印封面，页面将展示三张已有的本地封面。请简短确认已收到操作消息，不要声称刚完成了 AI 生图，也不要重复操作。',
})
ACTION_NOTICES.update({'writer-started':'工作台已开始调用写稿技能生成大纲和脚本。结果以任务完成状态为准。','cover-started':'工作台已完成封面生成，正在显示实际图片。','review-started':'工作台正在显示基于采样画面生成的审片意见；未检查音频及未采样区间。'})
for role, label in {'copy':'文案', 'cut':'剪辑师', 'design':'设计师', 'ops':'运营', 'dev':'程序员'}.items():
    ACTION_NOTICES['open:' + role] = '【工作台通知】我已打开右侧' + label + '工作台。请简短确认已收到此操作消息，等待我下一步操作，不要自动执行任务。'


def atomic(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(value, ensure_ascii=False), encoding='utf-8')
    temp.chmod(0o600)
    temp.replace(path)


def host_directory():
    return Path.home() / 'Library/Application Support/Pixel Studio/Doubao Notifications'


class Link:
    def __init__(self, directory, sender=None, clock=time.time, config_directory=None):
        self.directory = Path(directory)
        self.host = Path(config_directory) if config_directory else self.directory
        self.file = self.directory / 'doubao-events.json'
        self.config_file = self.host / 'doubao-link.json'
        self.lock = threading.RLock()
        self.clock = clock
        self.sender = sender or self.native_send
        self.stop = threading.Event()
        self.thread = None
        self.note = ''
        self.next_send = 0
        try:
            self.events = json.loads(self.file.read_text())
        except (OSError, ValueError):
            self.events = {}
        # The process may have died after pressing Send. Do not replay it.
        for event in self.events.values():
            if event['delivery'] == 'sending':
                event.update(delivery='uncertain', reason='服务中断，发送结果待核对')

    def config(self):
        try:
            return json.loads(self.config_file.read_text())
        except (OSError, ValueError):
            return {}

    def record(self, job):
        """Nonblocking observer: notification failures must not fail AI work."""
        try:
            config = self.config()
            phase = job.get('status')
            page = job.get('page')
            if not config.get('enabled') or phase not in PHASES or page not in LABELS:
                return
            if job.get('created', 0) < config.get('enabled_at', float('inf')):
                return
            key = str(job['id']) + ':' + phase
            with self.lock:
                if key in self.events:
                    return
                text = '【工作台通知】' + LABELS[page] + PHASES[phase] + '。'
                text += FOLLOW_UP[phase]
                self.events[key] = {'id': key, 'job': str(job['id']), 'phase': phase,
                                    'text': text, 'created': self.clock(),
                                    'binding': config.get('binding'),
                                    # Tool follow-up is one request per task. Sending another
                                    # turn mid-tool interrupts Doubao and pauses its queue.
                                    'delivery': 'pending' if phase == 'queued' else 'local'}
                if phase != 'queued':
                    start = self.events.get(str(job['id']) + ':queued')
                    if start and start['delivery'] == 'pending':
                        # No late "started" message after a task already finished/cancelled.
                        start['delivery'] = 'expired'
                atomic(self.file, self.events)
        except Exception:
            self.note = '通知记录失败；任务继续执行'

    def record_action(self, action, request_id):
        """A confirmed local action, independent of AI jobs and their lifetimes."""
        if not isinstance(action, str) or action not in ACTION_NOTICES:
            raise ValueError('不支持的工作台操作')
        if not isinstance(request_id, str) or len(request_id) != 32 or any(c not in '0123456789abcdef' for c in request_id):
            raise ValueError('无效操作编号')
        # The editor notifies only when review playback starts, not on navigation.
        # Keep accepting older pages' navigation requests without queuing them.
        if action == 'open:cut':
            return {'delivery': 'ignored'}
        with self.lock:
            config = self.config()
            if not config.get('enabled'):
                return {'delivery': 'disabled'}
            key = 'action:' + request_id
            if key not in self.events:
                now = self.clock()
                # Multiple quick replays while the input is busy need only the latest notice.
                for event in self.events.values():
                    if (event.get('action') == action or str(event.get('action', '')).startswith('open:')) and event['delivery'] == 'pending':
                        event.update(delivery='superseded', reason='已有更新的同类操作')
                self.events[key] = {'id': key, 'action': action, 'phase': 'action',
                                    'text': ACTION_NOTICES[action], 'created': now, 'expires': now + 90,
                                    'binding': config.get('binding'), 'delivery': 'pending',
                                    'not_before': now + 2 if action.startswith('open:') else now}
                atomic(self.file, self.events)
            event = self.events[key]
            return {'id': key, 'delivery': event['delivery']}

    def inspect(self):
        binary = self.host / 'doubao-notifier'
        if not binary.is_file():
            return {'status': 'waiting', 'reason': '本机通知助手尚未配置'}
        result = subprocess.run([str(binary)], input='{"mode":"inspect"}', text=True,
                                capture_output=True, timeout=5)
        return json.loads(result.stdout)

    def bind_input(self, inspected):
        if inspected.get('status') != 'ready':
            raise ValueError(inspected.get('reason') or '请在豆包中连接此对话')
        try:
            w, h, x, y = [float(inspected[k]) for k in ('width', 'height', 'inputX', 'inputY')]
            valid = all(math.isfinite(v) for v in (w,h,x,y)) and w >= 600 and h >= 400 and 15 < x < w * .5 and h - 200 < y < h - 35
        except (KeyError, TypeError, ValueError):
            valid = False
        title = inspected.get('title')
        if not valid or not isinstance(title, str) or not title.strip():
            raise ValueError('请将鼠标停在豆包左下方空输入框的文字区域，再连接一次')
        with self.lock:
            config = {k: inspected[k] for k in ('title','width','height','inputX','inputY')}
            config.update(enabled=True, enabled_at=self.clock(), binding=uuid.uuid4().hex)
            atomic(self.config_file, config)
            for e in self.events.values():
                if e['delivery'] == 'pending':
                    e.update(delivery='expired', reason='已更换接收对话，旧通知不补发')
            atomic(self.file, self.events)
            self.note = '已连接此豆包对话'
            self.next_send = 0

    def snapshot(self):
        with self.lock:
            config = self.config()
            counts = {}
            current = []
            for event in self.events.values():
                counts[event['delivery']] = counts.get(event['delivery'], 0) + 1
                if event.get('binding') == config.get('binding') and event['delivery'] != 'local':
                    current.append(event)
            latest = max(current, key=lambda e:e['created']) if current else None
            return {'enabled': bool(config.get('enabled')), 'counts': counts,
                    'target': config.get('title', ''),
                    'latest': {k:latest.get(k) for k in ('id','action','delivery','reason','created')} if latest else None,
                    'status': self.note or ('等待工作台任务' if config.get('enabled') else '未连接豆包通知')}

    def tick(self):
        with self.lock:
            config = self.config()
            if not config.get('enabled') or self.clock() < self.next_send:
                return
            if any(e['delivery'] == 'uncertain' and e.get('binding') == config.get('binding') for e in self.events.values()):
                self.note = '有一条通知的发送结果待核对，已暂停自动发送'
                return
            event = next((e for e in self.events.values() if e['delivery'] == 'pending'), None)
            if not event:
                return
            if event.get('action') == 'open:cut':
                event.update(delivery='ignored', reason='打开剪辑师页面不发送通知')
                atomic(self.file, self.events)
                return
            if event.get('binding') != config.get('binding') or self.clock() > event.get('expires', event['created'] + 1800):
                event.update(delivery='expired', reason='通知已过期，请重新点击操作按钮')
                self.note = event['reason']
                atomic(self.file, self.events)
                return
            if self.clock() < event.get('not_before', 0):
                return
            event['delivery'] = 'sending'
            atomic(self.file, self.events)
        try:
            result = self.sender(config, event['text'])
        except Exception:
            result = {'status': 'uncertain', 'reason': '发送结果未确认，未自动重发'}
        with self.lock:
            state = result.get('status')
            event['delivery'] = {'sent': 'sent', 'waiting': 'pending'}.get(state, 'uncertain')
            event['reason'] = str(result.get('reason', ''))[:180]
            self.note = event['reason'] or ('豆包已收到状态通知' if state == 'sent' else '通知等待发送')
            if state == 'sent':
                event['sent_at'] = self.clock()
            self.next_send = self.clock() + (15 if state == 'sent' else 3)
            atomic(self.file, self.events)

    def native_send(self, config, text):
        binary = self.host / 'doubao-notifier'
        if not binary.is_file():
            return {'status': 'waiting', 'reason': '本机通知助手尚未配置'}
        payload = {'mode': 'send', 'binding': config, 'text': text}
        process = subprocess.run([str(binary)], input=json.dumps(payload), text=True,
                                 capture_output=True, timeout=20)
        return json.loads(process.stdout)

    def start(self):
        if self.thread and self.thread.is_alive():
            return
        if self.events:
            atomic(self.file, self.events)
        def loop():
            while not self.stop.wait(1):
                try:
                    self.tick()
                except Exception:
                    self.note = '通知暂停；任务继续执行'
        self.thread = threading.Thread(target=loop, name='doubao-notifications', daemon=True)
        self.thread.start()
