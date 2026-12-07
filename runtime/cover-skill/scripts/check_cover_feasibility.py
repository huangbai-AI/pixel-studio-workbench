#!/usr/bin/env python3
"""Optional box preflight for a supplied composition; no default portrait geometry."""
from argparse import ArgumentParser
import json


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--canvas', nargs=2, type=int, required=True, metavar=('WIDTH', 'HEIGHT'))
    parser.add_argument('--box', nargs=5, action='append', default=[], metavar=('LABEL', 'LEFT', 'TOP', 'RIGHT', 'BOTTOM'))
    args = parser.parse_args()
    width, height = args.canvas
    if width <= 0 or height <= 0:
        parser.error('canvas dimensions must be positive')
    boxes = []
    for label, *coords in args.box:
        try:
            left, top, right, bottom = map(float, coords)
        except ValueError:
            parser.error('box coordinates must be numbers')
        if not left < right or not top < bottom:
            parser.error(f'{label} is empty or inverted')
        boxes.append({'label': label, 'box': [left, top, right, bottom],
                      'inside_canvas': 0 <= left < right <= width and 0 <= top < bottom <= height})
    print(json.dumps({'canvas': args.canvas, 'boxes': boxes,
                      'scope': 'Reports positions only. Intentional cropping and overlap are design choices; no automatic rejection.'}, indent=2))


if __name__ == '__main__':
    main()
