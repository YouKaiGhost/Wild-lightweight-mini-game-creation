(function () {
  'use strict';

  function normalize(value) {
    return String(value)
      .normalize('NFKC')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\u3400-\u9fff]+/g, ' ')
      .trim();
  }

  function init() {
    const form = document.getElementById('games-search-form');
    const input = document.getElementById('games-search-input');
    const clearButton = document.getElementById('games-search-clear');
    const count = document.getElementById('games-count');
    const empty = document.getElementById('games-empty');
    const emptyReset = document.getElementById('games-empty-reset');
    const resetButton = document.getElementById('games-reset');
    const filterGroup = document.getElementById('games-chips');
    const grid = document.getElementById('games-grid');

    if (!form || !input || !clearButton || !count || !empty || !emptyReset || !resetButton || !filterGroup || !grid) {
      return;
    }

    const cards = Array.from(grid.querySelectorAll('.game-card'));
    const total = cards.length;
    const chipButtons = Array.from(filterGroup.querySelectorAll('.games-chip'));
    let activeCategory = 'all';

    const entries = cards.map((card) => {
      const indexNode = card.querySelector('.game-card-index');
      const indexText = indexNode ? indexNode.textContent.trim() : '';
      const number = /^\d+$/.test(indexText) ? Number(indexText) : null;
      const haystack = normalize(card.dataset.search || '');
      return {
        card,
        number,
        category: card.dataset.category || '',
        haystack,
        compact: haystack.replace(/\s+/g, '')
      };
    });

    function translate(key, fallback) {
      if (window.I18N && typeof window.I18N.t === 'function') {
        const value = window.I18N.t(key);
        if (value && value !== key) {
          return value;
        }
      }
      return fallback;
    }

    function formatCount(shown) {
      return translate('games.search.count', 'Showing {shown} of {total} games')
        .replace(/\{shown\}/g, String(shown))
        .replace(/\{total\}/g, String(total));
    }

    function matches(entry, rawQuery, normalizedQuery, category) {
      if (category !== 'all' && entry.category !== category) {
        return false;
      }
      if (!rawQuery) {
        return true;
      }
      if (!normalizedQuery) {
        return false;
      }
      if (/^\d+$/.test(normalizedQuery) && entry.number !== null) {
        if (entry.number === Number(normalizedQuery)) {
          return true;
        }
      }
      const tokens = normalizedQuery.split(' ');
      return tokens.every((token) => entry.haystack.includes(token) || entry.compact.includes(token));
    }

    function syncChips() {
      chipButtons.forEach((button) => {
        const isActive = (button.dataset.category || 'all') === activeCategory;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    function update() {
      const rawQuery = input.value.trim();
      const normalizedQuery = normalize(rawQuery);
      let shown = 0;

      entries.forEach((entry) => {
        const visible = matches(entry, rawQuery, normalizedQuery, activeCategory);
        entry.card.hidden = !visible;
        if (visible) {
          shown += 1;
        }
      });

      syncChips();
      clearButton.disabled = input.value.length === 0;
      resetButton.disabled = rawQuery.length === 0 && activeCategory === 'all';
      count.textContent = formatCount(shown);
      empty.hidden = shown !== 0;
    }

    function resetSearch() {
      input.value = '';
      update();
      input.focus();
    }

    function resetAll() {
      input.value = '';
      activeCategory = 'all';
      update();
      input.focus();
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
    });

    input.addEventListener('input', update);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) {
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (input.value.length === 0) {
        return;
      }
      event.preventDefault();
      resetSearch();
    });

    clearButton.addEventListener('click', resetSearch);
    resetButton.addEventListener('click', resetAll);
    emptyReset.addEventListener('click', resetAll);

    filterGroup.addEventListener('click', (event) => {
      const button = event.target.closest('.games-chip');
      if (!button || !filterGroup.contains(button)) {
        return;
      }
      activeCategory = button.dataset.category || 'all';
      update();
    });

    document.addEventListener('languagechange', update);

    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
