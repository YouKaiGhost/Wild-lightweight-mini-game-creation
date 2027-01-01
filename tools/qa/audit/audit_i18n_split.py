#!/usr/bin/env python3
"""Verify per-page split i18n bundles resolve and bind in both languages.

Post-#351 audit: for every docs/*.html page it parses the matching
i18n-<stem>.js bundle keys, loads the page, switches EN/ZH, and reports
missing keys, unbound data-i18n* attributes, console/page errors and 4xx/5xx
responses. Exits 1 when any page fails.

Environment overrides (all optional):
  WILD_REPO_ROOT  Repo root containing docs/ (default: three levels up from
                  this file: tools/qa/audit -> tools/qa -> tools -> root).
  WILD_BASE_URL   Base URL of the local static site (default http://127.0.0.1:8000/).
  WILD_CHROMIUM   Chromium executable (default /usr/bin/chromium; when the path
                  does not exist, Playwright's bundled Chromium is launched).
  WILD_PAGES      Comma-separated page file names to audit (default: all pages).
  WILD_MAX_PAGES  Audit at most N sorted pages (small-sample smoke runs).
"""
import os, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
AUDIT_DIR=Path(__file__).resolve().parent
REPO_ROOT=Path(os.environ.get('WILD_REPO_ROOT', AUDIT_DIR.parents[2]))
DOCS=REPO_ROOT/'docs'; BASE=os.environ.get('WILD_BASE_URL','http://127.0.0.1:8000/')
CHROMIUM=os.environ.get('WILD_CHROMIUM','/usr/bin/chromium')
pages=sorted(DOCS.glob('*.html'))
_pages_env=os.environ.get('WILD_PAGES','').strip()
if _pages_env:
    _wanted={x.strip() for x in _pages_env.split(',') if x.strip()}
    pages=[n for n in pages if n.name in _wanted]
    _missing=sorted(_wanted-{n.name for n in pages})
    if _missing:
        print(f'WARNING: WILD_PAGES entries not found under {DOCS}: {_missing}', file=sys.stderr)
_max_pages_env=os.environ.get('WILD_MAX_PAGES','').strip()
if _max_pages_env:
    pages=pages[:int(_max_pages_env)]
fail=[]; t0=time.time()
with sync_playwright() as p:
    _launch_kwargs={'headless':True,'args':['--no-sandbox']}
    if Path(CHROMIUM).exists(): _launch_kwargs['executable_path']=CHROMIUM
    b=p.chromium.launch(**_launch_kwargs)
    ctx=b.new_context(viewport={'width':1280,'height':900}); page=ctx.new_page()
    errs=[]; bad=[]
    page.on('pageerror',lambda e:errs.append(str(e))); page.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None); page.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    for n,h in enumerate(pages,1):
        bundle=DOCS/f'i18n-{h.stem}.js'
        keys=list(dict.fromkeys(re.findall(r'^      "((?:[^"\\]|\\.)+)":', bundle.read_text(), re.M)))
        keys=[k.replace('\\"','"').replace('\\\\','\\') for k in keys]
        errs.clear(); bad.clear()
        page.goto(BASE+h.name, wait_until='load'); page.wait_for_timeout(40)
        res=page.evaluate("""(keys) => { const out={missing:[],bound:[]}; for(const lang of ['en','zh']) { I18N.setLang(lang); for(const k of keys) { if (I18N.t(k)===k) out.missing.push(lang+':'+k); } for(const e of document.querySelectorAll('[data-i18n]')) { const k=e.dataset.i18n; if(!e.textContent || e.textContent===k || e.textContent===I18N.t(k)&&I18N.t(k)===k) out.bound.push(lang+':text:'+k); } for(const e of document.querySelectorAll('[data-i18n-aria-label]')) { const k=e.dataset.i18nAriaLabel; if(e.getAttribute('aria-label')===k) out.bound.push(lang+':aria:'+k); } for(const e of document.querySelectorAll('[data-i18n-placeholder]')) { const k=e.dataset.i18nPlaceholder; if(e.getAttribute('placeholder')===k) out.bound.push(lang+':placeholder:'+k); } const tk=document.documentElement.dataset.titleKey; if(!document.title || document.title===tk || document.title===I18N.t(tk)&&I18N.t(tk)===tk) out.bound.push(lang+':title'); const dk=document.documentElement.dataset.descriptionKey; const dm=document.querySelector('meta[name="description"]'); if(dm && dm.content===dk) out.bound.push(lang+':desc'); } I18N.setLang('en'); return out; }""", keys)
        if errs or bad or res['missing'] or res['bound']:
            fail.append((h.name, errs[:2], [x[0] for x in bad[:2]], res['missing'][:5], res['bound'][:5]))
        if n%40==0: print(f'{n}/{len(pages)} elapsed {time.time()-t0:.1f}s fails {len(fail)}', flush=True)
    b.close()
print(f'AUDIT pages {len(pages)} failures {len(fail)} elapsed {time.time()-t0:.1f}s')
for f in fail: print('FAIL', f)
if fail: sys.exit(1)
