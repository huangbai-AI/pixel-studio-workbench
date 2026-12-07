import base64
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from visual_review import prepare_frames, validate_result


class VisualReview(unittest.TestCase):
    def test_preserves_time_and_evidence(self):
        item = {'time': 5.12, 'text': '字幕挡住了按钮', 'evidence': '下方字幕覆盖蓝色提交按钮'}
        result = validate_result(json.dumps({'summary': '采样检查', 'reviews': [item]}), [0, 5.12])
        self.assertEqual(result['reviews'], [item])

    def test_rejects_invented_timestamp_and_missing_evidence(self):
        for row in [{'time': 4, 'text': '修改字幕', 'evidence': '字幕遮挡'}, {'time': 0, 'text': '修改字幕'}]:
            with self.assertRaises(ValueError):
                validate_result(json.dumps({'summary': '检查', 'reviews': [row]}), [0, 5.12])

    def test_empty_findings_are_valid(self):
        self.assertEqual(validate_result('{"summary":"采样范围内未见明确问题","reviews":[]}', [0, 5])['reviews'], [])

    def test_rejects_bad_image_and_out_of_order_frames(self):
        image = 'data:image/jpeg;base64,' + base64.b64encode(b'\xff\xd8\xff\x00\xff\xd9').decode()
        with tempfile.TemporaryDirectory() as tmp:
            for frames in [[{'time': 0, 'image': 'file:///etc/passwd'}]*2,
                           [{'time': 5, 'image': image}, {'time': 0, 'image': image}]]:
                with self.assertRaises(ValueError):
                    prepare_frames({'duration': 10, 'frames': frames}, Path(tmp))
