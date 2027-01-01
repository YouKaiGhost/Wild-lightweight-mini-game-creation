#!/usr/bin/env python3
"""Full-dictionary i18n audit against a merged EN/ZH dictionary dump.

Historical audit from around the #351 i18n split. Unlike audit_i18n_split.py
(which reads the current per-page bundles), this script also checks rendered
text against the complete merged key set, so it needs an external dictionary
dump in the same shape as i18n_full.json:
    {"en": {"key": "..."}, "zh": {"key": "..."}}
The dump is intentionally NOT committed: it is a generated artifact (~1.9 MB)
that goes stale after dictionary edits. Provide it with WILD_I18N_FULL_JSON,
place it at tools/qa/audit/i18n_full.json, or (on the original workstation)
keep the historical /tmp/opencode/i18n_full.json fallback.

Environment overrides (all optional):
  WILD_REPO_ROOT       Repo root containing docs/ (default: three levels up
                       from this file: tools/qa/audit -> tools/qa -> tools -> root).
  WILD_BASE_URL        Base URL of the local static site (default http://127.0.0.1:8000/).
  WILD_CHROMIUM        Chromium executable (default /usr/bin/chromium; when the
                       path does not exist, Playwright's bundled Chromium is used).
  WILD_I18N_FULL_JSON  Path to the merged dictionary JSON described above.
  WILD_PAGES           Comma-separated page file names to audit (default: all).
  WILD_MAX_PAGES       Audit at most N sorted pages (small-sample smoke runs).
"""
import os, re, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
AUDIT_DIR=Path(__file__).resolve().parent
REPO_ROOT=Path(os.environ.get('WILD_REPO_ROOT', AUDIT_DIR.parents[2]))
DOCS=REPO_ROOT/'docs'; BASE=os.environ.get('WILD_BASE_URL','http://127.0.0.1:8000/')
CHROMIUM=os.environ.get('WILD_CHROMIUM','/usr/bin/chromium')
_json_env=os.environ.get('WILD_I18N_FULL_JSON','').strip()
if _json_env:
    _json_path=Path(_json_env)
    if not _json_path.exists():
        sys.exit(f'audit_i18n_full: WILD_I18N_FULL_JSON points to a missing file: {_json_path}')
else:
    _json_path=next((c for c in [AUDIT_DIR/'i18n_full.json', Path('/tmp/opencode/i18n_full.json')] if c.exists()), None)
if _json_path is None:
    sys.exit('audit_i18n_full: missing merged dictionary JSON. Set WILD_I18N_FULL_JSON '
             'to an i18n_full.json dump ({"en": {...}, "zh": {...}}), place one at '
             'tools/qa/audit/i18n_full.json, or regenerate it via the README; see module docstring.')
tr=json.load(open(_json_path)); keyset=set(tr['en'])
pages=sorted(DOCS.glob('*.html'))
_pages_env=os.environ.get('WILD_PAGES','').strip()
if _pages_env:
    _wanted={x.strip() for x in _pages_env.split(',') if x.strip()}
    pages=[h for h in pages if h.name in _wanted]
    _missing=sorted(_wanted-{h.name for h in pages})
    if _missing:
        print(f'WARNING: WILD_PAGES entries not found under {DOCS}: {_missing}', file=sys.stderr)
_max_pages_env=os.environ.get('WILD_MAX_PAGES','').strip()
if _max_pages_env:
    pages=pages[:int(_max_pages_env)]
KEY_RE=re.compile(r'\b[a-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+\b')
fail=[]; t0=time.time()
with sync_playwright() as p:
    _launch_kwargs={'headless':True,'args':['--no-sandbox']}
    if Path(CHROMIUM).exists(): _launch_kwargs['executable_path']=CHROMIUM
    b=p.chromium.launch(**_launch_kwargs)
    ctx=b.new_context(viewport={'width':1280,'height':900}); page=ctx.new_page()
    errs=[]; bad=[]
    page.on('pageerror',lambda e:errs.append(str(e)))
    page.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None)
    page.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    for n,h in enumerate(pages,1):
        bundle=DOCS/f'i18n-{h.stem}.js'
        # parse JS object keys via regex lines (keys are JSON string at line start)
        btxt=bundle.read_text()
        mm=re.match(r'window\.I18N\.add\((\{.*\})\);\n?$', btxt, re.S)
        assert mm, h.name
        bobj=json.loads(mm.group(1))
        uniq=list(bobj['en'].keys())
        assert set(uniq)==set(bobj['zh'].keys())
        errs.clear(); bad.clear()
        page.goto(BASE+h.name, wait_until='load'); page.wait_for_timeout(50)
        res=page.evaluate("""(keys) => {
          const out={missing:[],bound:[],leaks:[]};
          for (const lang of ['en','zh']) {
            I18N.setLang(lang);
            for (const k of keys) if (I18N.t(k)===k) out.missing.push(lang+':'+k);
            for (const e of document.querySelectorAll('[data-i18n]')) { const k=e.dataset.i18n; const v=e.textContent; if(!v || v===k || (I18N.t(k)===k && v===k)) out.bound.push(lang+':text:'+k); }
            for (const e of document.querySelectorAll('[data-i18n-aria-label]')) { const k=e.dataset.i18nAriaLabel; if(e.getAttribute('aria-label')===k) out.bound.push(lang+':aria:'+k); }
            for (const e of document.querySelectorAll('[data-i18n-placeholder]')) { const k=e.dataset.i18nPlaceholder; if(e.getAttribute('placeholder')===k) out.bound.push(lang+':ph:'+k); }
            const tk=document.documentElement.dataset.titleKey||'meta.title'; if(!document.title || document.title===tk) out.bound.push(lang+':title:'+tk);
            const dk=document.documentElement.dataset.descriptionKey||'meta.description'; const dm=document.querySelector('meta[name="description"]'); if(dm && dm.content===dk) out.bound.push(lang+':desc:'+dk);
            // scan rendered text + common attrs for dictionary keys leaked as fallback
            const text = document.body ? document.body.innerText : '';
            const attrs = [];
            for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
              for (const a of ['aria-label','title','placeholder','alt']) { const v=el.getAttribute(a); if(v) attrs.push(v); }
            }
            out.leaks.push([lang, text, attrs]);
          }
          I18N.setLang('en');
          return out;
        }""", uniq)
        # detect key-like leaks client side? do regex in Python on texts would be huge; do client regex? we'll run separate lightweight evaluate with keyset pattern using JS regex and filter only tokens matching lowercase dotted pattern; then return up to 20
        if not errs and not bad and not res['missing'] and not res['bound']:
            leaks=page.evaluate("""() => {
              const re=/\\b[a-z][A-Za-z0-9_]*(?:\\.[A-Za-z0-9_]+)+\\b/g;
              const out=[];
              for (const chunk of [document.body ? document.body.innerText : '', ...[...document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')].flatMap(el => ['aria-label','title','placeholder','alt'].map(a=>el.getAttribute(a)||''))]) {
                for (const m of chunk.matchAll(re)) out.push(m[0]);
              }
              return [...new Set(out)].slice(0,30);
            }""")
            leaked=[x for x in leaks if x in keyset]
            if leaked:
                fail.append((h.name,'leaks',leaked[:8]))
        else:
            fail.append((h.name, errs[:2], [x[0] for x in bad[:2]], res['missing'][:5], res['bound'][:5]))
        if n%40==0: print(f'{n}/{len(pages)} elapsed {time.time()-t0:.1f}s fails {len(fail)}', flush=True)
    b.close()
print(f'AUDIT pages {len(pages)} failures {len(fail)} elapsed {time.time()-t0:.1f}s')
for f in fail: print('FAIL', f)
if fail: sys.exit(1)
