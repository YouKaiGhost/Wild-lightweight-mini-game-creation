#!/usr/bin/env python3
"""Collect computed typography styles and text-overflow hints across pages.

Historical QA script from the 2026-12 mobile typography pass. The audit JS and
aggregation are unchanged; only configuration resolution was parameterized.

Environment overrides (all optional):
  WILD_REPO_ROOT  Repo root containing docs/ (default: three levels up from
                  this file: tools/qa/audit -> tools/qa -> tools -> root).
  WILD_BASE_URL   Base URL of the local static site (default http://127.0.0.1:8000/).
  WILD_CHROMIUM   Chromium executable (default /usr/bin/chromium; when the path
                  does not exist, Playwright's bundled Chromium is launched).
  WILD_PAGES      Comma-separated page file names to audit (default: all pages).
  WILD_MAX_PAGES  Audit at most N sorted pages (small-sample smoke runs).
"""
import json, os, time, sys
from pathlib import Path
from collections import defaultdict, Counter
from playwright.sync_api import sync_playwright
AUDIT_DIR = Path(__file__).resolve().parent
REPO_ROOT = Path(os.environ.get('WILD_REPO_ROOT', AUDIT_DIR.parents[2]))
DOCS = REPO_ROOT / 'docs'
BASE=os.environ.get('WILD_BASE_URL','http://127.0.0.1:8000/')
CHROMIUM=os.environ.get('WILD_CHROMIUM','/usr/bin/chromium')
pages=sorted(p.name for p in DOCS.glob('*.html'))
_pages_env=os.environ.get('WILD_PAGES','').strip()
if _pages_env:
    _wanted={x.strip() for x in _pages_env.split(',') if x.strip()}
    pages=[n for n in pages if n in _wanted]
    _missing=sorted(_wanted-set(pages))
    if _missing:
        print(f'WARNING: WILD_PAGES entries not found under {DOCS}: {_missing}', file=sys.stderr)
_max_pages_env=os.environ.get('WILD_MAX_PAGES','').strip()
if _max_pages_env:
    pages=pages[:int(_max_pages_env)]
SELS=['.kicker','h1','.section-lede','.game-hint','.game-note','.game-caption','.game-next','.lock-tip','.note-card h3','.note-card p','.note-index','.score-box span','.score-box strong','.lock-info-row span','.lock-info-row strong','.game-actions .button','.lock-journey','.lock-journey h2','.lock-journey p','.lock-legend span','.kangaroo-legend span','.roc-legend span','.site-footer p','.footer-inner p','.stat-label','.status-text','.lock-log','.lock-line','.game-panel','.site-nav a']
JS=r"""
(sels) => {
  const out={};
  for (const sel of sels) {
    const el=document.querySelector(sel);
    if (!el) continue;
    const cs=getComputedStyle(el);
    out[sel]={fs:cs.fontSize,lh:cs.lineHeight,ff:cs.fontFamily.split(',')[0],fw:cs.fontWeight,ta:cs.textAlign,tt:cs.textTransform,ls:cs.letterSpacing,mt:cs.marginTop,mb:cs.marginBottom,pt:cs.paddingTop,pb:cs.paddingBottom,disp:cs.display};
  }
  // text overflow-ish checks
  const overflow=[];
  for (const el of document.querySelectorAll('p,h1,h2,h3,span,strong,button,a,label,li,td,th')) {
    if (!el.textContent.trim()) continue;
    const cs=getComputedStyle(el);
    if (cs.display==='none'||cs.visibility==='hidden') continue;
    const r=el.getBoundingClientRect(); if (!r.width||!r.height) continue;
    if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX==='visible' && cs.whiteSpace!=='nowrap') {
      // ignore text overflowing parent because parent clips? just collect
      if (el.closest('.table-wrap')) continue;
      overflow.push([el.tagName, el.id||'', (el.className||'').toString().slice(0,60), el.scrollWidth, el.clientWidth, el.textContent.trim().slice(0,40)]);
    }
  }
  return {styles:out, overflow:overflow.slice(0,10)};
}
"""
t0=time.time(); style_vals=defaultdict(lambda: defaultdict(Counter)); pages_with_sel=defaultdict(list); overflow_pages=[]
with sync_playwright() as p:
    _launch_kwargs={'headless':True,'args':['--no-sandbox']}
    if Path(CHROMIUM).exists(): _launch_kwargs['executable_path']=CHROMIUM
    b=p.chromium.launch(**_launch_kwargs)
    ctx=b.new_context(viewport={'width':390,'height':844})
    page=ctx.new_page()
    for i,name in enumerate(pages,1):
        page.goto(BASE+name,wait_until='load'); page.wait_for_timeout(30)
        res=page.evaluate(JS,SELS)
        for sel,vals in res['styles'].items():
            pages_with_sel[sel].append(name)
            for k,v in vals.items():
                if k in ('fs','lh','ta','tt','fw','disp','mt','mb'):
                    style_vals[sel][k][v]+=1
        if res['overflow']:
            overflow_pages.append((name,res['overflow']))
        if i%50==0: print(i,flush=True)
    b.close()
print('elapsed',round(time.time()-t0,1))
for sel in SELS:
    n=len(pages_with_sel[sel])
    if not n: continue
    print(f'=== {sel} pages={n}')
    for k in ('fs','lh','fw','ta','tt','disp','mt','mb'):
        c=style_vals[sel][k]
        if not c: continue
        print(' ',k, c.most_common(8))
print('=== overflow pages',len(overflow_pages))
for x in overflow_pages[:30]: print('OV',x)
