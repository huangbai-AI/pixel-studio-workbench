import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'runtime'))
from doubao_link import Link, atomic


class Notifications(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.now = 1000
        self.sent = []
        def send(config, text):
            self.sent.append(text)
            return {'status': 'sent'}
        self.link = Link(self.root, send, lambda: self.now)
        self.config = {'enabled': True, 'enabled_at': 999, 'binding': 'test-only'}
        atomic(self.link.config_file, self.config)
        self.job = {'id': 'a'*32, 'page': 'copy:大纲', 'created': 1000, 'status': 'queued',
                    'request': 'PRIVATE INPUT', 'result': 'PRIVATE RESULT'}

    def tearDown(self):
        self.temp.cleanup()

    def test_status_dedup_no_prompt_leak_or_retry_noise(self):
        for status in ('queued', 'running', 'running'):
            self.job['status'] = status
            self.link.record(self.job)
        self.link.tick()
        for status in ('done', 'done'):
            self.job['status'] = status
            self.link.record(self.job)
        self.assertEqual(len(self.link.events), 2)
        self.link.tick()
        self.assertEqual(len(self.sent), 1)
        self.now += 16
        self.link.tick()
        self.assertEqual(len(self.sent), 1)
        self.assertNotIn('PRIVATE', self.link.file.read_text())
        self.assertIn('生成大纲已完成', list(self.link.events.values())[-1]['text'])
        self.assertEqual(list(self.link.events.values())[-1]['delivery'], 'local')
        self.assertIn('使用可用工具', self.sent[0])
        self.assertIn('无需回复节点确认', self.sent[-1])
        self.assertNotIn('不调用工具', ''.join(self.sent))
        restored = Link(self.root, self.link.sender, lambda: self.now)
        restored.record(self.job)
        restored.tick()
        self.assertEqual(len(self.sent), 1)

    def test_disabled_old_jobs_and_unknown_pages_are_ignored(self):
        self.link.record({**self.job, 'created': 1})
        self.link.record({**self.job, 'page': 'user-supplied-arbitrary-text'})
        atomic(self.link.config_file, {'enabled': False})
        self.link.record(self.job)
        self.assertEqual(self.link.events, {})

    def test_waiting_retries_but_uncertain_stops_queue(self):
        self.link.record(self.job)
        self.link.sender = lambda *_: {'status': 'waiting', 'reason': '用户正在输入'}
        self.link.tick()
        self.assertEqual(next(iter(self.link.events.values()))['delivery'], 'pending')
        self.now += 4
        self.link.sender = lambda *_: {'status': 'uncertain'}
        self.link.tick()
        self.job['status'] = 'done'
        self.link.record(self.job)
        self.now += 20
        self.link.sender = lambda *_: self.fail('ambiguous send must block later notifications')
        self.link.tick()
        self.assertIn('暂停', self.link.snapshot()['status'])

    def test_process_crash_does_not_resend(self):
        self.link.record(self.job)
        next(iter(self.link.events.values()))['delivery'] = 'sending'
        atomic(self.link.file, self.link.events)
        restored = Link(self.root, lambda *_: self.fail('must not replay'))
        restored.tick()
        self.assertEqual(next(iter(restored.events.values()))['delivery'], 'uncertain')

    def test_cancel_dedup_and_binding_change(self):
        self.link.record(self.job)
        self.link.record(self.job)
        self.assertEqual(len(self.link.events), 1)
        atomic(self.link.config_file, {**self.config, 'binding': 'another-chat'})
        self.link.tick()
        self.assertEqual(next(iter(self.link.events.values()))['delivery'], 'expired')
        self.assertEqual(self.sent, [])

    def test_finished_before_delivery_does_not_send_stale_start(self):
        self.link.record(self.job)
        self.job['status'] = 'cancelled'
        self.link.record(self.job)
        self.link.record(self.job)
        self.link.tick()
        self.assertEqual(self.sent, [])
        self.assertEqual([e['delivery'] for e in self.link.events.values()], ['expired', 'local'])

    def test_local_review_action_is_durable_deduplicated_and_fixed(self):
        first = self.link.record_action('review-started', 'b' * 32)
        self.assertEqual(first['delivery'], 'pending')
        self.assertEqual(self.sent, [], 'Queueing does not block playback on native delivery')
        self.assertEqual(self.link.record_action('review-started', 'b' * 32), first)
        restored = Link(self.root, self.link.sender, lambda: self.now)
        self.now += 5
        restored.tick()
        self.assertEqual(len(self.sent), 1)
        self.assertIn('采样画面', self.sent[0])
        self.assertIn('未检查音频', self.sent[0])
        self.assertLessEqual(len(self.sent[0]), 220)
        restored.record_action('review-started', 'b' * 32)
        self.now += 16
        restored.tick()
        self.assertEqual(len(self.sent), 1)

    def test_local_review_waiting_actions_coalesce_expire_and_respect_binding(self):
        self.link.record_action('review-started', 'b' * 32)
        self.link.sender = lambda *_: {'status': 'waiting'}
        self.link.tick()
        self.link.record_action('review-started', 'c' * 32)
        self.assertEqual([e['delivery'] for e in self.link.events.values()], ['superseded', 'pending'])
        self.now += 91
        self.link.tick()
        self.assertEqual(list(self.link.events.values())[-1]['delivery'], 'expired')
        self.link.record_action('review-started', 'd' * 32)
        atomic(self.link.config_file, {**self.config, 'binding': 'other'})
        self.link.tick()
        self.assertEqual(list(self.link.events.values())[-1]['delivery'], 'expired')
        self.assertEqual(self.sent, [])

    def test_local_action_rejects_arbitrary_content_and_respects_disabled(self):
        for action, request_id in [('PRIVATE INPUT', 'b' * 32), ('review-started', '../../file'), ([], 'b' * 32)]:
            with self.assertRaises(ValueError):
                self.link.record_action(action, request_id)
        atomic(self.link.config_file, {'enabled': False})
        self.assertEqual(self.link.record_action('review-started', 'b' * 32)['delivery'], 'disabled')
        self.assertEqual(self.link.events, {})

    def test_uncertain_local_action_is_not_replayed(self):
        self.link.record_action('review-started', 'b' * 32)
        self.link.sender = lambda *_: {'status': 'uncertain'}
        self.link.tick()
        self.link.record_action('review-started', 'c' * 32)
        self.now += 20
        self.link.sender = lambda *_: self.fail('must not send after ambiguous delivery')
        self.link.tick()
        self.assertIn('暂停', self.link.snapshot()['status'])



class UpdatedNotifications(unittest.TestCase):
    setUp = Notifications.setUp
    tearDown = Notifications.tearDown
    def test_local_actions_and_other_desks_keep_their_notifications(self):
        from doubao_link import ACTION_NOTICES
        for action in ('open:copy', 'open:design', 'open:ops', 'open:dev', 'writer-started', 'cover-started'):
            self.assertIn(action, ACTION_NOTICES)
            self.assertLessEqual(len(ACTION_NOTICES[action]), 220)
        self.assertIn('调用写稿技能', ACTION_NOTICES['writer-started'])
        self.assertIn('实际图片', ACTION_NOTICES['cover-started'])

    def test_status_exposes_latest_delivery_without_claiming_receipt(self):
        self.link.record_action('review-started', 'b'*32)
        self.link.sender = lambda *_: {'status':'waiting', 'reason':'请回到绑定的豆包对话并恢复窗口大小'}
        self.link.tick()
        snapshot = self.link.snapshot()
        self.assertEqual(snapshot.get('latest', {}).get('delivery'), 'pending')
        self.assertIn('窗口大小', snapshot['latest']['reason'])
        self.now += 91
        self.link.tick()
        self.assertEqual(self.link.snapshot()['latest']['delivery'], 'expired')
        self.assertIn('过期', self.link.snapshot()['latest']['reason'])

    def test_action_replaces_unsent_navigation_notice(self):
        self.link.record_action('open:copy','a'*32)
        self.link.record_action('writer-started','b'*32)
        self.assertEqual([e['delivery'] for e in self.link.events.values()], ['superseded','pending'])
        self.link.tick()
        self.assertEqual(len(self.sent), 1)
        self.assertIn('大纲和脚本', self.sent[0])

    def test_editor_navigation_is_silent_but_review_still_sends(self):
        self.assertEqual(self.link.record_action('open:cut','a'*32), {'delivery':'ignored'})
        self.now += 3
        self.link.tick()
        self.assertEqual(self.sent, [])
        self.assertEqual(self.link.events, {})
        self.link.record_action('review-started','b'*32)
        self.link.tick()
        self.assertEqual(len(self.sent), 1)
        self.assertIn('审片意见', self.sent[0])

    def test_old_pending_editor_navigation_is_not_sent(self):
        self.link.record_action('open:copy','a'*32)
        event = next(iter(self.link.events.values()))
        event['action'] = 'open:cut'
        self.now += 3
        self.link.tick()
        self.assertEqual(self.sent, [])
        self.assertEqual(event['delivery'], 'ignored')

    def test_rebind_validates_pointer_and_expires_old_pending_without_replay(self):
        self.link.record_action('review-started','b'*32)
        ready={'status':'ready','title':'当前对话 - 豆包','width':1920,'height':1050,'inputX':150,'inputY':960}
        self.assertTrue(callable(getattr(self.link, 'bind_input', None)))
        for bad in ({**ready,'inputX':1500}, {**ready,'inputY':30}, {**ready,'status':'waiting'}, {**ready,'inputX':float('nan')}):
            with self.assertRaises(ValueError): self.link.bind_input(bad)
        self.link.bind_input(ready)
        self.assertEqual(self.link.config()['title'], ready['title'])
        self.assertNotEqual(self.link.config()['binding'], self.config['binding'])
        self.link.tick()
        self.assertEqual(self.sent, [])
        self.assertEqual(list(self.link.events.values())[0]['delivery'], 'expired')
        self.assertIsNone(self.link.snapshot()['latest'])

    def test_uncertain_from_old_binding_does_not_block_new_binding(self):
        self.link.record_action('review-started','b'*32)
        self.link.events['action:'+'b'*32]['delivery']='uncertain'
        atomic(self.link.config_file, {**self.config,'binding':'new'})
        self.link.record_action('review-started','c'*32)
        self.link.tick()
        self.assertEqual(len(self.sent), 1)
        self.assertEqual(self.link.events['action:'+'b'*32]['delivery'],'uncertain')


if __name__ == '__main__':
    unittest.main()
