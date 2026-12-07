"""Keep account review isolated from unrelated project drafts and workflow state."""
def review_input(body):
 return {key:body[key] for key in ('page','request','materials','analyticsSnapshot') if key in body}

def review_rules(skill):
 heading='### Missing Inputs, Errors and Overrides'
 if heading in skill:
  section=skill.split(heading,1)[1].split('\n### ',1)[0].split('\n## ',1)[0]
  rules='\n'.join(line for line in section.splitlines() if line.startswith('- '))
  return heading+'\n'+rules
 return '只分析提供的账号数据；保留真实零值，不把缺失值当零。保持指标名称、分母和统计周期一致，不编造趋势或因果。'
