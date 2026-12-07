"""Validate real sampled frames and model findings; no preset review fallback."""
import base64
import binascii
import json
import math
import re


def prepare_frames(body, run):
    frames = body.get('frames')
    duration = body.get('duration')
    if not isinstance(duration, (int, float)) or not math.isfinite(duration) or duration <= 0:
        raise ValueError('视频时长无效')
    if not isinstance(frames, list) or not 2 <= len(frames) <= 36:
        raise ValueError('需要 2 至 36 张带时间戳的实际画面')
    paths, times = [], []
    for index, item in enumerate(frames):
        t, data = item.get('time'), item.get('image')
        if isinstance(t, bool) or not isinstance(t, (float, int)) or not math.isfinite(t) or not 0 <= t < duration:
            raise ValueError('采样时间超出原片')
        if times and t <= times[-1]:
            raise ValueError('采样时间必须按顺序排列且不重复')
        if not isinstance(data, str) or not data.startswith('data:image/jpeg;base64,') or len(data) > 200000:
            raise ValueError('采样图片格式或大小无效')
        try:
            image = base64.b64decode(data.split(',', 1)[1], validate=True)
        except binascii.Error as exc:
            raise ValueError('采样图片编码无效') from exc
        if not image.startswith(b'\xff\xd8\xff') or not image.endswith(b'\xff\xd9'):
            raise ValueError('采样文件不是 JPEG')
        path = run / f'frame-{index:02d}.jpg'
        path.write_bytes(image)
        paths.append(path)
        times.append(t)
    return paths, times


def validate_result(answer, times):
    raw = re.sub(r'^```(?:json)?\s*|\s*```$', '', answer.strip())
    try:
        value = json.loads(raw)
    except ValueError as exc:
        raise ValueError('审片返回格式不完整，未加入批注，请重试') from exc
    if not isinstance(value, dict) or not isinstance(value.get('summary'), str) or not isinstance(value.get('reviews'), list):
        raise ValueError('审片结果缺少说明或意见列表')
    if len(value['reviews']) > 36:
        raise ValueError('审片意见数量异常')
    result = []
    for row in value['reviews']:
        if not isinstance(row, dict):
            raise ValueError('审片意见格式无效')
        t = row.get('time')
        if isinstance(t, bool) or not isinstance(t, (float, int)) or not any(abs(t - sample) < .02 for sample in times):
            raise ValueError('审片意见时间不在实际采样画面中')
        if any(not isinstance(row.get(key), str) or not row[key].strip() or len(row[key]) > 2000 for key in ('text', 'evidence')):
            raise ValueError('审片意见缺少画面依据')
        result.append({key: row[key] for key in ('time', 'text', 'evidence')})
    return {'summary': value['summary'][:2000], 'reviews': sorted(result, key=lambda r: r['time'])}
