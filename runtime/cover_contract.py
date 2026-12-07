"""The cover workbench always delivers one portrait and two landscape formats."""
COVER_RATIOS = ['3:4', '4:3', '16:9']
def normalize_cover(body):
 body.update(count=3, ratio=COVER_RATIOS[0], ratios=list(COVER_RATIOS), useHuangbai=True)
 return body
