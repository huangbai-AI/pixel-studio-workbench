# Current-brief review helper

Use scripts/review_direct_cover.py only when a machine-readable report helps. It measures the saved canvas and combines actual reviewer findings with explicit numeric requirements. It does not detect identity, creativity, text or perspective automatically. Do not invent booleans to obtain a pass.

```sh
python3 scripts/review_direct_cover.py /absolute/cover.png /absolute/review.json --output /absolute/report.json
```

Example schema (fill every finding after looking at the actual image):

```json
{
  "requirements": {"ratio": "4:3"},
  "title": {
    "expected": "个人网站",
    "observed": "个人网站",
    "tall_glyphs": true,
    "legible": true
  },
  "visual_checks": {
    "topic_specific_idea_reads": true,
    "requested_identity_and_performance": true,
    "spatial_relationships_coherent": true,
    "current_revision_preserved": true
  }
}
```

Select relevant visual findings from quality-gate.md. For a no-title cover, omit title and set requirements.title_required to false. No head box, Q-body, title position, fixed hierarchy, single-pass provenance or mandatory overlap is needed.

Only if the user explicitly specifies a numeric target, add requirements.metrics, e.g. {"title_height_fraction": [0.32, 0.34]}, plus the actual value under measurements using the same key. Do not add such targets by default. In perspective text, a screen-space glyph box does not measure the font's undistorted proportions; review the intended tall letterform in its surface plane.

Legacy check_cover_geometry.py, where present, now delegates to the same current-brief review format. Former head/body CLI flags and annotation schema are retired. check_cover_feasibility.py is an optional coordinate report: --canvas WIDTH HEIGHT --box LABEL LEFT TOP RIGHT BOTTOM. It reports deliberate crops without rejecting them. Neither helper defines the creative layout.

render_title.py, where present, is an optional horizontal typesetting helper. Its explicit height/location arguments describe one rendering task, not a cover template. Use other typesetting or compositing methods for curved, vertical, spatial or occluded text.

Do not call a report human approval. A failed result is still delivered within the authorized round; another generation needs authorization.
