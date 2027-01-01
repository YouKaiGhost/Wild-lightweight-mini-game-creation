#!/usr/bin/env python3
"""Historical one-off maintenance toolkit from the 200-game production push.

WARNING - MANUAL REVIEW REQUIRED BEFORE REUSE:
This is NOT a read-only audit. It contains mutating helpers (for example
insert_i18n() rewrites docs/i18n.js, while gen_html()/integrate_site()
generate and wire new game pages) and hard-coded historical anchors (such as
the 'tron.kicker' insertion marker and the pre/post-#351 file layout). Those
anchors may no longer exist after later refactors, so calling its mutating
functions against the current tree can trip assertions or rewrite files in
unexpected ways. Review every function and its assumptions against the current
repository before running it. The read-only parse_i18n()/validate() helpers may
still be useful as reference.

During the tools/qa bootstrap only path/URL configuration was parameterized:
  WILD_REPO_ROOT  Repository root (default: three levels up from this file:
                  tools/qa/audit -> tools/qa -> tools -> repository root).
  WILD_SITE_URL   Published site base URL (historical default kept).
"""
import os, re, html, subprocess, sys, json
from pathlib import Path
from collections import Counter
AUDIT_DIR = Path(__file__).resolve().parent
ROOT = Path(os.environ.get('WILD_REPO_ROOT', AUDIT_DIR.parents[2]))
DOCS = ROOT / 'docs'
URL = os.environ.get('WILD_SITE_URL', 'https://youkaighost.github.io/Wild-lightweight-mini-game-creation/')

def parse_i18n():
    """Load merged EN/ZH dictionaries from the split base + per-page bundles."""
    base = (DOCS / 'i18n.js').read_text()
    m = re.search(r'^    en: (\{.*\}),\n    zh: (\{.*\})\n  \};$', base, re.M)
    assert m, 'i18n base objects not found'
    en, zh = json.loads(m.group(1)), json.loads(m.group(2))
    for b in sorted(DOCS.glob('i18n-*.js')):
        t = b.read_text()
        mm = re.match(r'window\.I18N\.add\((\{.*\})\);\s*$', t, re.S)
        assert mm, b.name
        obj = json.loads(mm.group(1))
        en.update(obj['en']); zh.update(obj['zh'])
    return en, zh

def esc(v): return html.escape(v, quote=True)
def short_zh(name): return re.sub(r'（.*?）', '', name).strip()

def insert_i18n(en_block, zh_block, existing_ok=None):
    p = DOCS / 'i18n.js'; s = p.read_text()
    a_en = "      'tron.kicker': 'Recreation 70',\n"; a_zh = "      'tron.kicker': '复刻 70',\n"
    assert s.count(a_en) == 1 and s.count(a_zh) == 1
    assert s.count(a_en + '') == 1
    # collision check: parse existing key names
    en, zh = parse_i18n()
    def keys(block):
        return set(k.replace("\\'", "'") for k in re.findall(r"^      '((?:[^'\\]|\\.)+)': '", block, re.M))
    nk_en, nk_zh = keys(en_block), keys(zh_block)
    assert nk_en == nk_zh, ('en/zh key mismatch', sorted(nk_en ^ nk_zh)[:10])
    coll = (set(en) | set(zh)) & nk_en
    assert not coll, ('key collision', sorted(coll)[:10])
    s = s.replace(a_en, en_block + a_en).replace(a_zh, zh_block + a_zh)
    p.write_text(s)

def gen_html(slug, prefix, stats, controls_html, info_html, legend, next_slug, notes=True, aside_extra='', tip=True, legend_title=True, caption=True, board_label=True, journey=True, log=True, stats_cls=''):
    """stats: list of (label_key, id_suffix, initial_text); controls_html/info_html/legend: list of (mark_class, key) or raw block.
       Convention keys: meta.<prefix>Title, meta.<prefix>Description, <prefix>.kicker,..."""
    en, zh = parse_i18n()
    def T(k):
        assert k in en, k
        return esc(en[k])
    P = prefix
    stats_html = ''.join(f'<div class="score-box"><span data-i18n="{k}">{T(k)}</span><strong id="{P}-{i}">{esc(str(init))}</strong></div>' for k, i, init in stats)
    if isinstance(controls_html, str):
        ctrl = controls_html
    else:
        ctrl = controls_html
    if isinstance(info_html, list):
        info = ''.join(f'<div class="lock-info-row"><span data-i18n="{k}">{T(k)}</span><strong id="{P}-{i}" class="{cls}">{esc(v)}</strong></div>' for k, i, cls, v in info_html)
    else:
        info = info_html
    legend_html = ''.join(f'<span><b class="lock-glyph {mark}"></b><span data-i18n="{k}">{T(k)}</span></span>' for mark, k in legend)
    tip_html = f'<p class="lock-tip" data-i18n="{P}.tip">{T(P+".tip")}</p>' if tip else ''
    cap_html = f'<p class="game-caption" data-i18n="{P}.caption">{T(P+".caption")}</p>' if caption else ''
    journey_html = f'<div id="{P}-journey" class="lock-journey"><span class="lock-journey-kicker" data-i18n="{P}.journeyKicker">{T(P+".journeyKicker")}</span><h2 id="{P}-journey-title">{T(P+".readyTitle")}</h2><p id="{P}-journey-text">{T(P+".readyText")}</p><div class="lock-journey-actions"><button id="{P}-journey-next" class="button button-primary" type="button" data-i18n="{P}.startRun">{T(P+".startRun")}</button></div></div>' if journey else ''
    log_html = f'<div class="lock-terminal"><div id="{P}-log" class="lock-log" role="log" aria-label="{T(P+".logLabel")}" aria-live="polite" data-i18n-aria-label="{P}.logLabel"></div></div>' if log else ''
    legend_card = f'<div class="lock-legend-card"><p class="lock-legend-title" data-i18n="{P}.legendTitle">{T(P+".legendTitle")}</p><div class="lock-legend {P}-legend">{legend_html}</div></div>' if legend else ''
    notes_html = ''
    if notes:
        notes_html = f'''    <section class="section wrap lock-notes" id="notes"><div class="section-head"><p class="kicker" data-i18n="{P}.notesKicker">{T(P+".notesKicker")}</p><h2 data-i18n="{P}.notesTitle">{T(P+".notesTitle")}</h2><p data-i18n="{P}.notesLead">{T(P+".notesLead")}</p></div><div class="note-grid"><article class="note-card"><span class="note-index">01</span><h3 data-i18n="{P}.note1Title">{T(P+".note1Title")}</h3><p data-i18n="{P}.note1Text">{T(P+".note1Text")}</p></article><article class="note-card"><span class="note-index">02</span><h3 data-i18n="{P}.note2Title">{T(P+".note2Title")}</h3><p data-i18n="{P}.note2Text">{T(P+".note2Text")}</p></article></div></section>
'''
    out = f'''<!doctype html>
<html lang="en" data-title-key="meta.{P}Title" data-description-key="meta.{P}Description">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#7c2d12"><meta name="description" content="{T('meta.'+P+'Description')}"><title>{T('meta.'+P+'Title')}</title><link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="styles.css"></head>
<body>
  <a class="skip-link" href="#main" data-i18n="skip">Skip to content</a>
  <header class="site-header"><div class="header-inner wrap"><a class="brand" href="index.html" aria-label="Wild Lightweight Mini-Game Creation"><span class="brand-mark" aria-hidden="true">W</span><span class="brand-name">wild<br><span>mini</span></span></a><nav class="site-nav" aria-label="Primary"><a href="games.html" class="is-active" data-i18n="nav.games">Games</a><a href="index.html#log" data-i18n="nav.log">Recreation log</a><a href="index.html#notes" data-i18n="nav.notes">Design notes</a><a href="index.html#assets" data-i18n="nav.assets">Assets</a><a href="index.html#maker" data-i18n="nav.about">About</a></nav><button id="lang-toggle" class="lang-toggle" type="button" aria-label="Switch to Chinese"><span aria-hidden="true">中文</span></button></div></header>
  <main id="main">
    <section class="section play-section lock-play" id="play"><div class="wrap">
      <div class="section-head"><p class="kicker" data-i18n="{P}.kicker">{T(P+".kicker")}</p><h1 data-i18n="{P}.title">{T(P+".title")}</h1><p class="section-lede" data-i18n="{P}.lead">{T(P+".lead")}</p></div>
      <div class="game-layout lock-layout">
        <div class="game-board lock-board-shell">
          <div class="lock-board-wrap"><canvas id="{P}-canvas" class="lock-canvas" width="720" height="640" tabindex="0" role="img" aria-label="{T(P+".boardLabel")}" data-i18n-aria-label="{P}.boardLabel"></canvas></div>
          {journey_html}
          {log_html}
          {cap_html}
        </div>
        <aside class="game-panel lock-panel">
          <div class="lock-status-card"><span class="lock-status-dot" id="{P}-status-dot" aria-hidden="true"></span><span id="{P}-status-text" aria-live="polite">{T(P+".readyStatus")}</span></div>
          <div class="score-row lock-stats {P}-stats {stats_cls}">{stats_html}</div>
          <div class="lock-controls-card {P}-controls">
            {ctrl}
            {info}
            {tip_html}
          </div>
          {legend_card}
          {aside_extra}
          <p class="lock-best" id="{P}-best">{T(P+".bestNone")}</p><div class="game-actions"><button id="{P}-new" class="button button-primary" type="button" data-i18n="{P}.newGame">{T(P+".newGame")}</button></div>
          <p class="game-hint" data-i18n="{P}.controls">{T(P+".controls")}</p>
          <p class="game-hint" data-i18n="{P}.touch">{T(P+".touch")}</p>
          <p class="game-note" data-i18n="{P}.note">{T(P+".note")}</p>
          <p class="game-next"><a class="text-link" href="{next_slug}.html" data-i18n="{P}.next">{T(P+".next")}</a></p>
        </aside>
      </div>
    </div></section>
{notes_html}  </main>
  <footer class="site-footer"><div class="wrap footer-inner"><p data-i18n="footer.note">This site is built with plain HTML, CSS, and JavaScript. No trackers, no build step. The games can use anything.</p><p><a href="https://github.com/YouKaiGhost/Wild-lightweight-mini-game-creation" data-i18n="footer.repo">Source on GitHub</a> · <a href="games.html" data-i18n="footer.games">All games</a> · <a id="footer-assets-link" href="https://github.com/YouKaiGhost/Wild-lightweight-mini-game-creation/blob/main/assets/README.md" data-i18n="footer.assets">Assets guide</a> · <span data-i18n="footer.license">MIT licensed. Take what is useful.</span></p></div></footer>
  <noscript><p class="noscript">This demo needs JavaScript for the game and the language toggle. / 本 demo 需要 JavaScript 才能运行游戏和切换语言。</p></noscript>
  <script src="i18n.js"></script><script src="{slug}-core.js"></script><script src="{slug}.js"></script>
</body>
</html>
'''
    (DOCS / f'{slug}.html').write_text(out)
    return out

def insert_css(css_text):
    p = DOCS / 'styles.css'; s = p.read_text()
    anchor = "\n@media (prefers-reduced-motion: reduce) {"
    assert s.count(anchor) == 1
    s = s.replace(anchor, '\n' + css_text.strip('\n') + '\n' + anchor)
    p.write_text(s)
    assert s.count('{') == s.count('}'), ('css braces', s.count('{'), s.count('}'))

def integrate_site(slug, prefix, prev_slug, prev_en, prev_zh, new_en, new_zh, summary_en, summary_zh, game_card_class=None):
    en, zh = parse_i18n()
    def T(k): return esc(en[k])
    # games.html
    p = DOCS / 'games.html'; s = p.read_text()
    idx = len(re.findall(r'<a class="game-card[^"]*" href="([^"]+)"', s)) + 1
    end = s.rfind('      </div>\n    </section>\n  </main>')
    assert end != -1
    card = f'''        <a class="game-card game-card-{game_card_class or prefix}" href="{slug}.html">
          <span class="game-card-index">{idx}</span>
          <h2 data-i18n="games.{prefix}.name">{T('games.'+prefix+'.name')}</h2>
          <p data-i18n="games.{prefix}.text">{T('games.'+prefix+'.text')}</p>
          <span class="game-card-footer">
            <span class="pill pill-live" data-i18n="games.{prefix}.status">{T('games.'+prefix+'.status')}</span>
            <span class="game-card-cta" data-i18n="games.play">{T('games.play')}</span>
          </span>
        </a>
'''
    s = s[:end] + '\n' + card + s[end:]
    p.write_text(s)
    # index.html
    p = DOCS / 'index.html'; s = p.read_text()
    end = s.rfind('          </tbody>'); assert end != -1
    row = f'''            <tr>
              <td><strong><a href="{slug}.html" data-i18n="log.{prefix}">{T('log.'+prefix)}</a></strong></td>
              <td><span class="pill pill-live" data-i18n="log.{prefix}Status">{T('log.'+prefix+'Status')}</span></td>
              <td data-i18n="log.{prefix}Lesson">{T('log.'+prefix+'Lesson')}</td>
            </tr>
'''
    s = s[:end] + row + s[end:]
    p.write_text(s)
    # README.md
    p = ROOT / 'README.md'; s = p.read_text()
    old = ' · [Read the design notes]'; assert s.count(old) == 1
    s = s.replace(old, f' · [Play {new_en}]({URL}{slug}.html)' + old)
    tail = f', and {prev_en}'; assert s.count(tail) == 3, ('README tail', s.count(tail))
    s = s.replace(tail, f', {prev_en}, and {new_en}')
    old = f'- **{prev_en}:** <{URL}{prev_slug}.html>\n'; assert s.count(old) == 1, ('README url', prev_en)
    s = s.replace(old, old + f'- **{new_en}:** <{URL}{slug}.html>\n')
    m = re.search(rf'^\| {re.escape(prev_en)} \| Playable · v0\.1 \|.*\n', s, re.M); assert m, ('README table', prev_en)
    row = f'| {new_en} | Playable · v0.1 | {summary_en} |\n'
    s = s[:m.end()] + row + s[m.end():]
    p.write_text(s)
    # README.zh-CN.md
    p = ROOT / 'README.zh-CN.md'; s = p.read_text()
    old = ' · [设计笔记]'; assert s.count(old) == 1
    nshort = short_zh(new_zh)
    s = s.replace(old, f' · [试玩{nshort}]({URL}{slug}.html)' + old)
    tail = f'和{prev_zh}'; assert s.count(tail) == 3, ('README zh tail', s.count(tail))
    s = s.replace(tail, f'、{prev_zh}和{new_zh}')
    pshort = short_zh(prev_zh)
    old = f'- **{pshort}：** <{URL}{prev_slug}.html>\n'; assert s.count(old) == 1, ('README zh url', pshort)
    s = s.replace(old, old + f'- **{nshort}：** <{URL}{slug}.html>\n')
    m = re.search(rf'^\| {re.escape(prev_zh)} \| 可玩 · v0\.1 \|.*\n', s, re.M); assert m, ('README zh table', prev_zh)
    s = s[:m.end()] + f'| {new_zh} | 可玩 · v0.1 | {summary_zh} |\n' + s[m.end():]
    p.write_text(s)
    # games READMEs
    p = ROOT / 'games/README.md'; s = p.read_text()
    old = f'and {prev_en} recreations in'; assert s.count(old) == 1, ('games/README en', prev_en)
    s = s.replace(old, f'{prev_en}, and {new_en} recreations in'); p.write_text(s)
    p = ROOT / 'games/README.zh-CN.md'; s = p.read_text()
    old = f'和{prev_zh}，因为它们'; assert s.count(old) == 1, ('games/README zh', prev_zh)
    s = s.replace(old, f'、{prev_zh}和{new_zh}，因为它们'); p.write_text(s)
    return idx

def validate(slug, prefix, extra_dynamic=(), check_next=True):
    """Run syntax check, i18n parity/no dups, HTML keys, JS/core used keys, unused prefix keys, counts, README link count, CSS braces."""
    for f in [f'{slug}-core.js', f'{slug}.js', 'i18n.js', f'i18n-{slug}.js']:
        subprocess.run(['node', '--check', str(DOCS / f)], check=True)
    # check key duplicates across base + bundles explicitly
    all_keys = {'en': [], 'zh': []}
    base = (DOCS / 'i18n.js').read_text()
    bm = re.search(r'^    en: (\{.*\}),\n    zh: (\{.*\})\n  \};$', base, re.M)
    assert bm, 'i18n base objects not found'
    for lang, txt in zip(('en', 'zh'), bm.groups()): all_keys[lang].extend(json.loads(txt).keys())
    for b in sorted(DOCS.glob('i18n-*.js')):
        mm = re.match(r'window\.I18N\.add\((\{.*\})\);\s*$', b.read_text(), re.S)
        assert mm, b.name
        obj = json.loads(mm.group(1))
        for lang in ('en', 'zh'): all_keys[lang].extend(obj[lang].keys())
    en, zh = parse_i18n()
    assert len(all_keys['en']) == len(all_keys['zh']) == len(en) == len(zh), ('i18n counts/dups', len(all_keys['en']), len(all_keys['zh']), len(en), len(zh))
    keyset = set(en)
    assert keyset == set(zh), 'en/zh key set mismatch'
    html = (DOCS / f'{slug}.html').read_text()
    ids = set(re.findall(r'data-i18n(?:-aria-label)?="([^"]+)"', html))
    assert all(k in keyset for k in ids), sorted(k for k in ids if k not in keyset)
    meta = {re.search(a + r'="([^"]+)"', html).group(1) for a in ('data-title-key', 'data-description-key')}
    assert meta <= keyset
    js = (DOCS / f'{slug}.js').read_text(); core = (DOCS / f'{slug}-core.js').read_text()
    used = set(re.findall(r"'(" + re.escape(prefix) + r"\.[a-zA-Z0-9_.]+)'", js + core)) | ids | meta | set(extra_dynamic)
    used.discard(prefix + '.')
    used.discard(prefix + '.coop')
    # also dynamic prefix literals like t('prefix.' + ...) won't match unless extra_dynamic supplied
    missing = sorted(k for k in used if k not in keyset and not any(real.startswith(k) for real in keyset)); assert not missing, ('missing keys', missing)
    allk = {k for k in keyset if k.startswith(prefix + '.') or k in (f'games.{prefix}.name', f'games.{prefix}.text', f'games.{prefix}.status', f'log.{prefix}', f'log.{prefix}Status', f'log.{prefix}Lesson', f'meta.{prefix}Title', f'meta.{prefix}Description')}
    cards_html = (DOCS / 'games.html').read_text(); rows_html = (DOCS / 'index.html').read_text()
    unused = sorted(k for k in allk if k not in used and k not in cards_html and k not in rows_html and not any(x in cards_html for x in [k]))
    # note HTML static keys are in ids so covered
    assert not unused, ('unused keys', unused)
    for k in (f'games.{prefix}.name', f'games.{prefix}.text', f'games.{prefix}.status', f'log.{prefix}', f'log.{prefix}Status', f'log.{prefix}Lesson'):
        assert k in keyset, k
    assert f'data-i18n="games.{prefix}.name"' in cards_html and f'data-i18n="log.{prefix}"' in rows_html
    css_files = [DOCS / 'styles.css'] + sorted(DOCS.glob('styles-*.css'))
    css = {f.name: f.read_text() for f in css_files}
    assert all(t.count('{') == t.count('}') for t in css.values())
    css_braces = sum(t.count('{') for t in css.values())
    cards = len(re.findall(r'<a class="game-card[^"]*" href="([^"]+)"', cards_html)); rows = len(re.findall(r'<tr>\s*<td><strong><a href="([^"]+)"', rows_html)); pages = len(list(DOCS.glob('*.html')))
    for f in ['README.md', 'README.zh-CN.md']:
        t = (ROOT / f).read_text(); assert t.count(f'{slug}.html') == 2, (f, f'{slug}.html', t.count(f'{slug}.html'))
    print(f'VALID {slug}: i18n {len(en)} keys, prefix {len(allk)}, cards {cards}, rows {rows}, pages {pages}, css braces {css_braces}')
    return cards, rows, pages
