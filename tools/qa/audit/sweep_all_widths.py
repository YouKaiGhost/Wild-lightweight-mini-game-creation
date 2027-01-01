#!/usr/bin/env python3
"""Sweep every docs/*.html page across 8 viewport widths for overflow/JS errors.

Historical QA script from the 2026-12 quality passes. During the tools/qa
bootstrap only configuration resolution was parameterized; scan logic and
thresholds are unchanged.

Environment overrides (all optional):
  WILD_REPO_ROOT  Repo root containing docs/ (default: three levels up from
                  this file: tools/qa/audit -> tools/qa -> tools -> root).
  WILD_BASE_URL   Base URL of the local static site (default http://127.0.0.1:8000/).
  WILD_CHROMIUM   Chromium executable (default /usr/bin/chromium; when the path
                  does not exist, Playwright's bundled Chromium is launched).
  WILD_WIDTHS     Comma-separated widths, e.g. "320,1280" (default 8 widths).
  WILD_PAGES      Comma-separated page file names to audit (default: all pages).
  WILD_MAX_PAGES  Audit at most N sorted pages (small-sample smoke runs).

Note: this original variant prints every FAIL line but historically exits 0;
use sweep_all_widths_fast.py (which exits 1 on failures) for gating.
"""
import os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

AUDIT_DIR = Path(__file__).resolve().parent
REPO_ROOT = Path(os.environ.get('WILD_REPO_ROOT', AUDIT_DIR.parents[2]))
DOCS = REPO_ROOT / 'docs'
BASE = os.environ.get('WILD_BASE_URL', 'http://127.0.0.1:8000/')
CHROMIUM = os.environ.get('WILD_CHROMIUM', '/usr/bin/chromium')
_widths_env = os.environ.get('WILD_WIDTHS', '').strip()
widths = [int(x) for x in _widths_env.split(',') if x.strip()] if _widths_env else [320, 390, 480, 720, 801, 980, 1280, 1440]
pages = sorted(p.name for p in DOCS.glob('*.html'))
_pages_env = os.environ.get('WILD_PAGES', '').strip()
if _pages_env:
    _wanted = {x.strip() for x in _pages_env.split(',') if x.strip()}
    pages = [n for n in pages if n in _wanted]
    _missing = sorted(_wanted - set(pages))
    if _missing:
        print(f'WARNING: WILD_PAGES entries not found under {DOCS}: {_missing}', file=sys.stderr)
_max_pages_env = os.environ.get('WILD_MAX_PAGES', '').strip()
if _max_pages_env:
    pages = pages[:int(_max_pages_env)]
failures = []
checks = 0
t0 = time.time()
with sync_playwright() as p:
    _launch_kwargs = {'headless': True, 'args': ['--no-sandbox']}
    if Path(CHROMIUM).exists():
        _launch_kwargs['executable_path'] = CHROMIUM
    b = p.chromium.launch(**_launch_kwargs)
    ctx = b.new_context(viewport={'width': 1280, 'height': 1000})
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    for i, name in enumerate(pages):
        for w in widths:
            page.set_viewport_size({'width': w, 'height': 1000})
            errs.clear()
            try:
                page.goto(BASE + name, wait_until='load', timeout=15000)
                page.wait_for_timeout(100)
                dims = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
                checks += 1
                if dims[0] > dims[1] + 1:
                    failures.append((name, w, 'overflow', dims))
                if errs:
                    failures.append((name, w, 'js', errs[:1]))
            except Exception as e:
                failures.append((name, w, 'error', str(e)[:160]))
        if (i + 1) % 25 == 0:
            print(f'{i+1}/{len(pages)} pages elapsed {time.time()-t0:.1f}s failures {len(failures)}', flush=True)
    b.close()
print(f'PAGES {len(pages)} WIDTHS {len(widths)} CHECKS {checks} FAILURES {len(failures)} ELAPSED {time.time()-t0:.1f}s')
for f in failures:
    print('FAIL', f)
