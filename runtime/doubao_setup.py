#!/usr/bin/env python3
"""Explicit local setup; never reads browser sessions or installs global agents."""
import argparse
import json
import subprocess
import time
from pathlib import Path
from doubao_link import Link, atomic, host_directory


def main():
    parser = argparse.ArgumentParser(description='绑定本机豆包通知。先让目标对话保持在前台。')
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument('--status', action='store_true')
    actions.add_argument('--enable', action='store_true')
    actions.add_argument('--disable', action='store_true')
    actions.add_argument('--discard-pending', action='store_true', help='核对豆包后丢弃待发和结果不明的通知')
    parser.add_argument('--input-x', type=float, help='输入框内部相对窗口左上角的横坐标')
    parser.add_argument('--input-y', type=float, help='输入框内部相对窗口左上角的纵坐标')
    parser.add_argument('--pick-input', action='store_true', help='编译后给10秒点击豆包左侧空输入框，记录鼠标所在位置')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    link = Link(root / 'data', config_directory=host_directory())
    if args.status:
        print(json.dumps(link.snapshot(), ensure_ascii=False)); return
    if args.disable:
        atomic(link.config_file, {**link.config(), 'enabled': False})
        print('已关闭豆包通知，工作台任务不受影响。'); return
    if args.discard_pending:
        # Stop the service before this command to avoid racing its in-memory queue.
        raise SystemExit('请先关闭本机工作台服务，再核对并归档 runtime/data/doubao-events.json；不自动重发结果不明的通知。')
    if not args.pick_input and (args.input_x is None or args.input_y is None):
        parser.error('绑定需要 --input-x 和 --input-y；先根据当前窗口核对输入框位置。')
    link.host.mkdir(parents=True, exist_ok=True)
    binary = link.host / 'doubao-notifier'
    # Some Macs have a newer default SDK than their Swift compiler supports.
    sdk_paths = [None] + sorted(Path('/Library/Developer/CommandLineTools/SDKs').glob('MacOSX[0-9]*.*.sdk'), reverse=True)
    for sdk in sdk_paths:
        command = ['/usr/bin/swiftc'] + (['-sdk', str(sdk)] if sdk else [])
        compiled = subprocess.run(command + [str(root / 'DoubaoNotifier.swift'), '-o', str(binary)],
                                  text=True, capture_output=True)
        if compiled.returncode == 0:
            break
    else:
        raise SystemExit('本机编译工具无法构建通知助手：' + compiled.stderr[-1200:])
    if args.pick_input:
        print('请在10秒内点击豆包目标对话左侧的空输入框，并将鼠标停留在输入框内。', flush=True)
        time.sleep(10)
    response = subprocess.run([str(binary)], input='{"mode":"inspect"}', text=True,
                              capture_output=True, timeout=10, check=True)
    inspected = json.loads(response.stdout)
    if inspected['status'] != 'ready':
        raise SystemExit(inspected['reason'])
    if args.pick_input:
        args.input_x, args.input_y = inspected['inputX'], inspected['inputY']
    if not (0 < args.input_x < inspected['width'] and 0 < args.input_y < inspected['height']):
        parser.error('输入框坐标不在当前窗口内')
    inspected.update(inputX=args.input_x, inputY=args.input_y)
    link.bind_input(inspected)
    print('已绑定当前豆包对话。窗口尺寸不变且输入框为空时发送任务通知。')


if __name__ == '__main__':
    main()
