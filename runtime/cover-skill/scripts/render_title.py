#!/usr/bin/env python3
"""Render a deterministic transparent headline layer for a cover."""

from argparse import ArgumentParser
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


def is_cjk(char: str) -> bool:
    return "\u3400" <= char <= "\u9fff"


def main() -> None:
    parser = ArgumentParser()
    parser.add_argument("title")
    parser.add_argument("output", type=Path)
    parser.add_argument("--width", type=int, default=1536)
    parser.add_argument("--height", type=int, default=2048)
    parser.add_argument("--fill", default="#FFFFFF")
    parser.add_argument("--glow", default="#FFFFFF")
    parser.add_argument("--outline", default="")
    parser.add_argument("--base", type=Path)
    parser.add_argument("--label", default="")
    parser.add_argument("--font", type=Path, default=Path(__file__).parents[1] / "assets/fonts/SourceHanSansSC-Heavy.otf")
    parser.add_argument("--latin-font", type=Path, default=Path(__file__).parents[1] / "assets/fonts/BebasNeue-Regular.ttf")
    parser.add_argument("--title-height-fraction", type=float, default=1 / 3)
    parser.add_argument("--glyph-height-width-ratio", type=float, default=2.0)
    parser.add_argument("--max-side-margin-px", type=int)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()

    if not args.title or args.width <= 0 or args.height <= 0:
        parser.error("title and positive canvas dimensions are required")
    if not 0 < args.title_height_fraction < 1 or args.glyph_height_width_ratio <= 0:
        parser.error("title height fraction and glyph ratio must be positive")
    if args.max_side_margin_px is not None and args.max_side_margin_px < 0:
        parser.error("max side margin must be non-negative")

    target_h = round(args.height * args.title_height_fraction)
    cjk_font = ImageFont.truetype(str(args.font), 512)
    latin_font = ImageFont.truetype(str(args.latin_font), 512)
    fonts = [cjk_font if is_cjk(c) else latin_font for c in args.title]
    boxes = [f.getbbox(c) for c, f in zip(args.title, fonts)]
    raw_span_h = max(b[3] for b in boxes) - min(b[1] for b in boxes)

    # Preserve one transform for every glyph. Fitting the whole line to a fixed
    # canvas width makes the same Chinese character square in wide formats.
    all_cjk = all(is_cjk(c) for c in args.title)
    if all_cjk:
        cell_w = target_h / args.glyph_height_width_ratio
        scale_x = cell_w / 512
        scale_y = target_h / raw_span_h
        tracking_px = cell_w * 0.04
        if args.max_side_margin_px is not None and len(boxes) > 1:
            needed = (args.width - 2 * args.max_side_margin_px - len(boxes) * cell_w) / (len(boxes) - 1)
            tracking_px = max(tracking_px, needed)
            if tracking_px > cell_w * 0.15:
                parser.error("title geometry cannot meet the requested side margin without excessive tracking; shorten/reflow the title or revise a constraint")
        tracking = tracking_px / scale_x
        raw_h = raw_span_h + 64
    else:
        # Latin/mixed titles keep their separate font system; do not claim that
        # their glyphs passed the Chinese 2:1 geometry gate.
        tracking = 20
        raw_h = raw_span_h + 64
        nominal_raw_w = sum(f.getlength(c) for c, f in zip(args.title, fonts)) + tracking * max(0, len(boxes) - 1)
        scale_x = (args.width * 0.94) / max(1, nominal_raw_w)
        scale_y = target_h / raw_span_h

    top = min(b[1] for b in boxes)
    def build_raw(spacing: float) -> Image.Image:
        width = round(sum(f.getlength(c) for c, f in zip(args.title, fonts)) + spacing * max(0, len(boxes) - 1) + 64)
        mask = Image.new("L", (width, raw_h))
        draw = ImageDraw.Draw(mask)
        cursor = 32.0
        for char, font, box in zip(args.title, fonts, boxes):
            draw.text((round(cursor - box[0]), 32 - top), char, font=font, fill=255)
            cursor += font.getlength(char) + spacing
        return mask.crop(mask.getbbox())

    raw = build_raw(tracking)
    if all_cjk and args.max_side_margin_px is not None and len(boxes) > 1:
        min_width = args.width - 2 * args.max_side_margin_px
        for _ in range(5):
            measured_width = round(raw.width * scale_x)
            if measured_width >= min_width:
                break
            tracking += (min_width - measured_width + 1) / ((len(boxes) - 1) * scale_x)
            if tracking * scale_x > cell_w * 0.15:
                parser.error("title cannot reach the requested side margin while preserving 2:1 glyph geometry")
            raw = build_raw(tracking)
    target_w = round(raw.width * scale_x)
    if target_w > args.width:
        parser.error("title does not fit the canvas at the required glyph ratio and height")
    glyph = raw.resize((target_w, round(raw.height * scale_y)), Image.Resampling.LANCZOS)
    target_h = glyph.height
    x = (args.width - target_w) // 2
    if args.max_side_margin_px is not None and max(x, args.width - x - target_w) > args.max_side_margin_px:
        parser.error("title cannot reach the requested side margin without changing glyph proportions")
    y = round(args.height * 0.025)

    alpha = Image.new("L", (args.width, args.height))
    alpha.paste(glyph, (x, y))
    out = Image.new("RGBA", alpha.size)
    if args.glow:
        glow = Image.new("RGBA", alpha.size, args.glow)
        glow.putalpha(alpha.filter(ImageFilter.GaussianBlur(max(2, round(target_h * 0.02)))))
        out.alpha_composite(glow)
    if args.outline:
        expanded = alpha.filter(ImageFilter.MaxFilter(max(3, round(target_h * 0.015) // 2 * 2 + 1)))
        edge = Image.new("RGBA", alpha.size, args.outline)
        edge.putalpha(expanded.point(lambda p: max(0, p - 40)))
        out.alpha_composite(edge)
    face = Image.new("RGBA", alpha.size, args.fill)
    face.putalpha(alpha)
    out.alpha_composite(face)
    if args.label:
        label_font = ImageFont.truetype(str(args.latin_font), round(args.height * 0.055))
        label_layer = Image.new("RGBA", alpha.size)
        label_draw = ImageDraw.Draw(label_layer)
        label_box = label_draw.textbbox((0, 0), args.label, font=label_font)
        label_x = args.width - x - (label_box[2] - label_box[0])
        label_y = y + target_h + round(args.height * 0.01)
        label_draw.text((label_x, label_y), args.label, font=label_font, fill=args.fill)
        out.alpha_composite(label_layer)
    if args.base:
        base = Image.open(args.base).convert("RGBA").resize((args.width, args.height), Image.Resampling.LANCZOS)
        base.alpha_composite(out)
        out = base
    args.output.parent.mkdir(parents=True, exist_ok=True)
    out.save(args.output)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps({
            "title": args.title,
            "canvas": [args.width, args.height],
            "title_core_bbox": [x, y, x + target_w, y + target_h],
            "title_height_fraction": target_h / args.height,
            "side_margins_px": [x, args.width - x - target_w],
            "cjk_font_cell_height_width_ratio": args.glyph_height_width_ratio if all_cjk else None,
            "tracking_px": round(tracking * scale_x, 2),
        }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
