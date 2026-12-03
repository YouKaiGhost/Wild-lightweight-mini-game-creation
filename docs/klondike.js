(function () {
  const Core = window.KlondikeCore;
  if (!Core) {
    return;
  }

  const stockEl = document.getElementById('klondike-stock');
  const wasteEl = document.getElementById('klondike-waste');
  const tableauEl = document.getElementById('klondike-tableau');
  const foundations = Array.from(document.querySelectorAll('.klondike-foundation'));
  const scroller = document.querySelector('.klondike-board-scroll');
  if (!stockEl || !wasteEl || !tableauEl || !scroller) {
    return;
  }

  const overlay = document.getElementById('klondike-overlay');
  const overlayTitle = document.getElementById('klondike-overlay-title');
  const overlayText = document.getElementById('klondike-overlay-text');
  const overlayNext = document.getElementById('klondike-overlay-next');
  const statusDot = document.getElementById('klondike-status-dot');
  const statusText = document.getElementById('klondike-status-text');
  const scoreEl = document.getElementById('klondike-score');
  const movesEl = document.getElementById('klondike-moves');
  const bestEl = document.getElementById('klondike-best');
  const newButton = document.getElementById('klondike-new');

  const STORAGE_KEY = 'wlmg-klondike-best';
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    selected: null
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, String(state.best));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function syncBest() {
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function selectedCard() {
    if (!state.selected) {
      return null;
    }
    if (state.selected.type === 'waste') {
      return state.core.waste[state.core.waste.length - 1] || null;
    }
    return state.core.tableau[state.selected.pile][state.selected.index] || null;
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('klondike.wonStatus');
    }
    if (state.selected) {
      const card = selectedCard();
      if (state.selected.type === 'waste') {
        return format(t('klondike.selectedWaste'), { card: card ? Core.cardLabel(card) : '' });
      }
      const pile = state.core.tableau[state.selected.pile];
      return format(t('klondike.selectedTableau'), {
        pile: state.selected.pile + 1,
        count: pile.length - state.selected.index
      });
    }
    return t('klondike.defaultStatus');
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(counts.score);
    movesEl.textContent = String(counts.moves);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    statusDot.className = `klondike-status-dot ${state.core.phase === 'won' ? 'won' : 'playing'}`;
    stockEl.setAttribute('aria-label', format(t('klondike.stockCount'), {
      count: state.core.stock.length
    }));
  }

  function renderOverlay() {
    if (state.core.phase !== 'won') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = t('klondike.wonTitle');
    overlayText.textContent = format(t('klondike.wonText'), {
      score: state.core.score,
      moves: state.core.moves,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('klondike.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function makeCard(card, options) {
    const faceUp = card && card.faceUp;
    const el = document.createElement(faceUp ? 'button' : 'div');
    el.className = 'klondike-card';
    if (faceUp) {
      el.type = 'button';
      el.classList.add(Core.colorOf(card) === 'red' ? 'is-red' : 'is-black');
      const rank = document.createElement('span');
      rank.className = 'klondike-rank';
      rank.textContent = Core.rankLabel(card.rank);
      const suit = document.createElement('span');
      suit.className = 'klondike-suit';
      suit.textContent = Core.SUIT_SYMBOL[card.suit];
      el.appendChild(rank);
      el.appendChild(suit);
      el.setAttribute('aria-label', Core.cardLabel(card));
    } else {
      el.classList.add('is-down');
      el.setAttribute('aria-hidden', 'true');
    }
    if (options && options.selected) {
      el.classList.add('is-selected');
    }
    return el;
  }

  function renderStock() {
    stockEl.innerHTML = '';
    stockEl.classList.toggle('is-empty', state.core.stock.length === 0);
    if (state.core.stock.length > 0) {
      const back = document.createElement('span');
      back.className = 'klondike-back';
      const count = document.createElement('span');
      count.className = 'klondike-count';
      count.textContent = String(state.core.stock.length);
      stockEl.appendChild(back);
      stockEl.appendChild(count);
      stockEl.disabled = false;
    } else if (state.core.waste.length > 0) {
      const recycle = document.createElement('span');
      recycle.className = 'klondike-recycle';
      recycle.textContent = '↻';
      stockEl.appendChild(recycle);
      stockEl.disabled = false;
    } else {
      const empty = document.createElement('span');
      empty.className = 'klondike-empty-mark';
      empty.textContent = '—';
      stockEl.appendChild(empty);
      stockEl.disabled = true;
    }
  }

  function renderWaste() {
    wasteEl.innerHTML = '';
    const card = state.core.waste[state.core.waste.length - 1];
    if (!card) {
      const empty = document.createElement('span');
      empty.className = 'klondike-empty-slot';
      wasteEl.appendChild(empty);
      return;
    }
    const selected = state.selected && state.selected.type === 'waste';
    const el = makeCard(card, { selected });
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      if (state.selected && state.selected.type === 'waste') {
        state.selected = null;
        updateHUD();
        renderBoard();
        return;
      }
      state.selected = { type: 'waste' };
      updateHUD();
      renderBoard();
    });
    el.addEventListener('dblclick', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const result = Core.moveWasteToFoundation(state.core, card.suit);
      if (result.ok) {
        state.selected = null;
        afterMove(result);
      }
    });
    wasteEl.appendChild(el);
  }

  function renderFoundations() {
    foundations.forEach((foundation) => {
      const suit = foundation.dataset.suit;
      foundation.innerHTML = '';
      const pile = state.core.foundations[suit];
      foundation.setAttribute('aria-label', `${suit} foundation`);
      if (pile.length === 0) {
        const mark = document.createElement('span');
        mark.className = 'klondike-foundation-mark';
        mark.textContent = Core.SUIT_SYMBOL[suit];
        foundation.appendChild(mark);
      } else {
        foundation.appendChild(makeCard(pile[pile.length - 1]));
      }
      foundation.onclick = (event) => {
        event.stopPropagation();
        if (!state.selected) {
          return;
        }
        const result = state.selected.type === 'waste'
          ? Core.moveWasteToFoundation(state.core, suit)
          : (state.selected.index === state.core.tableau[state.selected.pile].length - 1
            ? Core.moveTableauToFoundation(state.core, state.selected.pile)
            : { ok: false });
        if (result.ok) {
          state.selected = null;
          afterMove(result);
        }
      };
    });
  }

  function renderTableau() {
    tableauEl.innerHTML = '';
    state.core.tableau.forEach((pile, pileIndex) => {
      const column = document.createElement('div');
      column.className = 'klondike-column';
      column.dataset.pile = String(pileIndex);
      column.addEventListener('click', (event) => {
        if (event.target !== column) {
          return;
        }
        if (!state.selected) {
          return;
        }
        const result = state.selected.type === 'waste'
          ? Core.moveWasteToTableau(state.core, pileIndex)
          : Core.moveTableauToTableau(state.core, state.selected.pile, state.selected.index, pileIndex);
        if (result.ok) {
          state.selected = null;
          afterMove(result);
        }
      });

      if (pile.length === 0) {
        const empty = document.createElement('button');
        empty.type = 'button';
        empty.className = 'klondike-empty-column';
        empty.textContent = 'K';
        empty.setAttribute('aria-label', 'Empty tableau column, kings only');
        empty.addEventListener('click', (event) => {
          event.stopPropagation();
          if (!state.selected) {
            return;
          }
          const result = state.selected.type === 'waste'
            ? Core.moveWasteToTableau(state.core, pileIndex)
            : Core.moveTableauToTableau(state.core, state.selected.pile, state.selected.index, pileIndex);
          if (result.ok) {
            state.selected = null;
            afterMove(result);
          }
        });
        column.appendChild(empty);
      }

      pile.forEach((card, cardIndex) => {
        const isSelected = state.selected
          && state.selected.type === 'tableau'
          && state.selected.pile === pileIndex
          && cardIndex >= state.selected.index;
        const el = makeCard(card, { selected: isSelected });
        if (card.faceUp) {
          el.addEventListener('click', (event) => {
            event.stopPropagation();
            if (state.selected) {
              if (state.selected.type === 'tableau'
                && state.selected.pile === pileIndex
                && state.selected.index === cardIndex) {
                state.selected = null;
                updateHUD();
                renderBoard();
                return;
              }
              const result = state.selected.type === 'waste'
                ? Core.moveWasteToTableau(state.core, pileIndex)
                : Core.moveTableauToTableau(state.core, state.selected.pile, state.selected.index, pileIndex);
              if (result.ok) {
                state.selected = null;
                afterMove(result);
                return;
              }
            }
            if (Core.isSequence(state.core, pileIndex, cardIndex)) {
              state.selected = { type: 'tableau', pile: pileIndex, index: cardIndex };
              updateHUD();
              renderBoard();
            }
          });
          el.addEventListener('dblclick', (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (cardIndex !== pile.length - 1) {
              return;
            }
            const result = Core.moveTableauToFoundation(state.core, pileIndex);
            if (result.ok) {
              state.selected = null;
              afterMove(result);
            }
          });
        }
        column.appendChild(el);
      });
      tableauEl.appendChild(column);
    });
  }

  function renderBoard() {
    const scrollLeft = scroller.scrollLeft;
    renderStock();
    renderWaste();
    renderFoundations();
    renderTableau();
    scroller.scrollLeft = scrollLeft;
  }

  function afterMove(result) {
    if (state.core.phase === 'won') {
      syncBest();
    }
    updateHUD();
    renderOverlay();
    renderBoard();
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.selected = null;
    updateHUD();
    renderOverlay();
    renderBoard();
  }

  stockEl.addEventListener('click', () => {
    const result = Core.drawStock(state.core);
    if (result.ok) {
      state.selected = null;
      updateHUD();
      renderBoard();
    }
  });

  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    renderBoard();
  });

  updateHUD();
  renderOverlay();
  renderBoard();
})();
