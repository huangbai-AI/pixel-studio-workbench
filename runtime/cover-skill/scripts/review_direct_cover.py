#!/usr/bin/env python3
"""Review the current brief without imposing a portrait layout or Q-body geometry.

Visual findings are supplied by a reviewer, not detected by this script.
Numeric gates apply only when explicitly included in requirements.metrics.
"""
from argparse import ArgumentParser
from fractions import Fraction
import json
import math
from pathlib import Path

from PIL import Image


def review(image_path, annotation):
    with Image.open(image_path) as image:
        width, height = image.size
    requirements = annotation['requirements']
    target_ratio = float(Fraction(requirements['ratio'].replace(':', '/')))
    if target_ratio <= 0:
        raise ValueError('requirements.ratio must be positive')
    checks = {'requested_ratio': abs(width / height / target_ratio - 1) <= 0.005}
    findings = annotation['visual_checks']
    if not findings or any(type(value) is not bool for value in findings.values()):
        raise ValueError('visual_checks must contain actual reviewed true/false findings')
    checks.update({f'visual:{key}': value for key, value in findings.items()})

    if 'title' in annotation:
        title = annotation['title']
        checks['exact_title'] = title['expected'] == title['observed']
        for key in ('tall_glyphs', 'legible'):
            if type(title[key]) is not bool:
                raise ValueError(f'title.{key} must be an inspected true/false value')
            checks[f'title:{key}'] = title[key]
    elif requirements.get('title_required', True):
        raise ValueError('title review required; set title_required=false for a no-title cover')

    measurements = annotation.get('measurements', {})
    for key, limits in requirements.get('metrics', {}).items():
        if not isinstance(limits, list) or len(limits) != 2 or limits[0] > limits[1]:
            raise ValueError(f'metric {key} needs [minimum, maximum]')
        value = measurements[key]
        if not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError(f'metric {key} must be a finite measured number')
        checks[f'metric:{key}'] = limits[0] <= value <= limits[1]

    return {
        'image': str(Path(image_path).resolve()),
        'canvas': [width, height],
        'measurements': measurements,
        'checks': checks,
        'pass': all(checks.values()),
        'failed': [key for key, passed in checks.items() if not passed],
        'scope': 'Canvas measured by script; visual findings and optional measurements supplied by reviewer. Not human acceptance.',
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('image', type=Path)
    parser.add_argument('review', type=Path, help='Current review JSON; see references/direct-cover-review.md')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        result = review(args.image, json.loads(args.review.read_text(encoding='utf-8')))
    except (OSError, ValueError, KeyError, TypeError, ZeroDivisionError) as error:
        parser.error(str(error))
    rendered = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    print(rendered, end='')
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered, encoding='utf-8')
    if not result['pass']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
