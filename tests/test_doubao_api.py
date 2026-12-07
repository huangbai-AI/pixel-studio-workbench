import json
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'runtime'))
import server as s
from doubao_link import Link, atomic


class APIEvents(unittest.TestCase):
    def test_real_request_routes_emit_deduplicated_notifications(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            link = Link(data, lambda *_: {'status': 'sent'})
            atomic(link.config_file, {'enabled': True, 'enabled_at': time.time() - 1, 'binding': 'test'})
            with patch.multiple(s, DATA=data, DOUBAO=link, JOBS={}, CANCELLED_IDS=set(), CODEX='test'):
                http = s.ThreadingHTTPServer(('127.0.0.1', 0), s.Handler)
                with patch.multiple(s, PORT=http.server_port, ORIGIN=f'http://127.0.0.1:{http.server_port}'):
                    threading.Thread(target=http.serve_forever, daemon=True).start()
                    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                    def request(path, body=None, auth=True):
                        headers = {'Content-Type': 'application/json'}
                        if auth:
                            headers['X-Studio-Token'] = s.TOKEN
                        req = urllib.request.Request(s.ORIGIN + path, headers=headers,
                            data=None if body is None else json.dumps(body).encode())
                        try:
                            with opener.open(req, timeout=3) as response:
                                return response.status, json.load(response)
                        except urllib.error.HTTPError as error:
                            return error.code, json.load(error)
                    try:
                        self.assertEqual(request('/api/doubao/status', auth=False)[0], 403)
                        self.assertTrue(request('/api/doubao/status')[1]['enabled'])
                        with patch.object(s, 'worker'):
                            code, job = request('/api/jobs', {'page': 'copy:大纲', 'request': 'private'})
                            self.assertEqual(code, 202)
                            request('/api/jobs/' + job['id'] + '/cancel', {})
                            request('/api/jobs/' + job['id'] + '/cancel', {})
                        self.assertEqual([e['phase'] for e in link.events.values()], ['queued', 'cancelled'])
                        with patch.object(s, 'sync_feishu', return_value={'ok': True}):
                            self.assertEqual(request('/api/feishu/sync', {'requestId': 'test-sync'})[0], 200)
                        self.assertEqual(list(link.events.values())[-1]['phase'], 'done')
                        with patch.object(s, 'read_tables', side_effect=ValueError('test failure')):
                            self.assertEqual(request('/api/feishu/read-table', {'requestId': 'test-read'})[0], 400)
                        self.assertEqual(list(link.events.values())[-1]['phase'], 'error')
                        self.assertNotIn('private', link.file.read_text())
                        action = {'action': 'review-started', 'requestId': 'b' * 32}
                        self.assertEqual(request('/api/doubao/actions', action, auth=False)[0], 403)
                        for bad in [[], {**action, 'text': 'private'}, {**action, 'action': 'unknown'}, {**action, 'requestId': 'bad'}]:
                            self.assertEqual(request('/api/doubao/actions', bad)[0], 400)
                        before = len(link.events)
                        code, ignored = request('/api/doubao/actions', {'action':'open:cut', 'requestId':'c'*32})
                        self.assertEqual(code, 202)
                        self.assertEqual(ignored['delivery'], 'ignored')
                        self.assertEqual(len(link.events), before)
                        self.assertEqual(request('/api/doubao/actions', action)[0], 202)
                        self.assertEqual(request('/api/doubao/actions', action)[0], 202)
                        self.assertEqual(len(link.events), before + 1)
                        self.assertEqual(list(link.events.values())[-1]['delivery'], 'pending')
                    finally:
                        http.shutdown(); http.server_close()


if __name__ == '__main__':
    unittest.main()
