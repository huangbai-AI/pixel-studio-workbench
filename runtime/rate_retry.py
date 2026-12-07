"""Retry only confirmed throttling; keep one job and cancellable backoff."""
import math,re,time

def is_rate_limit(diagnostic):
 text=diagnostic.lower()
 if any(x in text for x in ('insufficient_quota','billing_hard_limit','payment_required','invalid_api_key','authentication_error')):return False
 return bool(re.search(r'\b429\b|too many requests|rate[ _-]?limit(?:ed|ing|_exceeded)?|请求过于频繁|请求频率|服务限流',text))

def retry_delay(attempt,diagnostic=''):
 delay=min(300,30*2**min(max(0,attempt-1),4))
 # Honor explicit relative retry hints when available.
 m=re.search(r'(?:retry-after["\s]*[:=]|retry (?:in|after))\s*(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?|m|minutes?)?',diagnostic,re.I)
 if m:
  v=float(m[1]);unit=(m[2] or 's').lower()
  if unit.startswith('m') and not unit.startswith('ms') and not unit.startswith('mill'):v*=60
  elif unit.startswith('ms') or unit.startswith('mill'):v/=1000
  delay=max(delay,math.ceil(v))
 return delay

def wait_for_retry(j,persist,delay,lock,clock=time.monotonic,sleep=time.sleep):
 deadline=clock()+delay;previous=None
 while True:
  remaining=max(0,math.ceil(deadline-clock()))
  with lock:
   if j['status']=='cancelled':return False
   if remaining!=previous:
    j.update(retry_waiting=True,retry_at=time.time()+remaining,stage=f"{j.get('retry_reason','AI 限流')}，{remaining} 秒后第 {j['retry_count']} 次重试")
    persist(j);previous=remaining
   if not remaining:return True
  sleep(min(.25,max(0,deadline-clock())))
