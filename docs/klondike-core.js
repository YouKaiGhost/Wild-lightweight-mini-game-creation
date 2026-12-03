(function () {
  // Klondike solitaire v0.1: 7 tableau piles, draw-one stock, four foundations, and click-to-move rules. No DOM.
  const SUITS = ['S', 'H', 'D', 'C'];
  const SUIT_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const RANK_LABEL = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  const TABLEAU = 7;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeDeck() {
    const deck = [];
    SUITS.forEach((suit) => {
      for (let rank = 1; rank <= 13; rank += 1) {
        deck.push({ suit, rank, faceUp: false });
      }
    });
    return deck;
  }

  function shuffle(deck, rng) {
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(rng() * (index + 1));
      const temp = deck[index];
      deck[index] = deck[swap];
      deck[swap] = temp;
    }
    return deck;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    const deck = shuffle(makeDeck(), rng);
    const tableau = Array.from({ length: TABLEAU }, () => []);
    for (let column = 0; column < TABLEAU; column += 1) {
      for (let row = 0; row <= column; row += 1) {
        const card = deck.pop();
        card.faceUp = row === column;
        tableau[column].push(card);
      }
    }
    const stock = deck.map((card) => {
      card.faceUp = false;
      return card;
    });
    return {
      seed: actualSeed,
      phase: 'playing',
      stock,
      waste: [],
      foundations: { S: [], H: [], D: [], C: [] },
      tableau,
      moves: 0,
      score: 0,
      rng
    };
  }

  function colorOf(card) {
    return card.suit === 'H' || card.suit === 'D' ? 'red' : 'black';
  }

  function rankLabel(rank) {
    return RANK_LABEL[rank] || String(rank);
  }

  function cardLabel(card) {
    return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
  }

  function foundationCount(state) {
    return SUITS.reduce((sum, suit) => sum + state.foundations[suit].length, 0);
  }

  function updateScore(state) {
    const won = state.phase === 'won';
    state.score = foundationCount(state) * 10 + (won ? 500 : 0);
  }

  function checkWin(state) {
    const complete = SUITS.every((suit) => state.foundations[suit].length === 13);
    if (complete) {
      state.phase = 'won';
      updateScore(state);
      return true;
    }
    return false;
  }

  function canMoveToFoundation(state, card, suit) {
    if (!card) {
      return false;
    }
    const pile = state.foundations[suit || card.suit];
    if (!pile) {
      return false;
    }
    if (card.suit !== suit && suit) {
      return false;
    }
    if (pile.length === 0) {
      return card.rank === 1;
    }
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  function canDropOnTableau(state, card, pileIndex) {
    const pile = state.tableau[pileIndex];
    if (!pile) {
      return false;
    }
    if (pile.length === 0) {
      return card.rank === 13;
    }
    const top = pile[pile.length - 1];
    return top.faceUp && colorOf(top) !== colorOf(card) && card.rank === top.rank - 1;
  }

  function isSequence(state, pileIndex, cardIndex) {
    const pile = state.tableau[pileIndex];
    if (!pile || cardIndex < 0 || cardIndex >= pile.length) {
      return false;
    }
    if (!pile[cardIndex].faceUp) {
      return false;
    }
    for (let index = cardIndex; index < pile.length; index += 1) {
      if (!pile[index].faceUp) {
        return false;
      }
      if (index > cardIndex) {
        const previous = pile[index - 1];
        const current = pile[index];
        if (current.rank !== previous.rank - 1 || colorOf(current) === colorOf(previous)) {
          return false;
        }
      }
    }
    return true;
  }

  function revealTop(pile) {
    if (pile.length > 0) {
      pile[pile.length - 1].faceUp = true;
    }
  }

  function drawStock(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.stock.length === 0) {
      if (state.waste.length === 0) {
        return { ok: false, error: 'empty', events: [] };
      }
      state.stock = state.waste.slice().reverse().map((card) => {
        card.faceUp = false;
        return card;
      });
      state.waste = [];
      state.moves += 1;
      updateScore(state);
      return { ok: true, events: [{ type: 'recycle' }] };
    }
    const card = state.stock.pop();
    card.faceUp = true;
    state.waste.push(card);
    state.moves += 1;
    updateScore(state);
    return { ok: true, events: [{ type: 'draw' }] };
  }

  function moveWasteToFoundation(state, suit) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    const card = state.waste[state.waste.length - 1];
    if (!card || !canMoveToFoundation(state, card, suit)) {
      return { ok: false, error: 'illegal', events: [] };
    }
    state.waste.pop();
    state.foundations[suit || card.suit].push(card);
    state.moves += 1;
    updateScore(state);
    checkWin(state);
    return { ok: true, events: [{ type: 'foundation', suit: card.suit }] };
  }

  function moveWasteToTableau(state, pileIndex) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    const card = state.waste[state.waste.length - 1];
    if (!card || !canDropOnTableau(state, card, pileIndex)) {
      return { ok: false, error: 'illegal', events: [] };
    }
    state.waste.pop();
    state.tableau[pileIndex].push(card);
    state.moves += 1;
    updateScore(state);
    return { ok: true, events: [{ type: 'tableau', pile: pileIndex }] };
  }

  function moveTableauToFoundation(state, pileIndex) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    const pile = state.tableau[pileIndex];
    if (!pile || pile.length === 0) {
      return { ok: false, error: 'empty', events: [] };
    }
    const card = pile[pile.length - 1];
    if (!canMoveToFoundation(state, card)) {
      return { ok: false, error: 'illegal', events: [] };
    }
    pile.pop();
    state.foundations[card.suit].push(card);
    revealTop(pile);
    state.moves += 1;
    updateScore(state);
    checkWin(state);
    return { ok: true, events: [{ type: 'foundation', suit: card.suit }] };
  }

  function moveTableauToTableau(state, fromPile, cardIndex, toPile) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (fromPile === toPile || !isSequence(state, fromPile, cardIndex)) {
      return { ok: false, error: 'illegal', events: [] };
    }
    const pile = state.tableau[fromPile];
    const card = pile[cardIndex];
    if (!canDropOnTableau(state, card, toPile)) {
      return { ok: false, error: 'illegal', events: [] };
    }
    const moving = pile.splice(cardIndex);
    state.tableau[toPile] = state.tableau[toPile].concat(moving);
    revealTop(pile);
    state.moves += 1;
    updateScore(state);
    return { ok: true, events: [{ type: 'tableau', pile: toPile }] };
  }

  function counts(state) {
    return {
      foundations: foundationCount(state),
      moves: state.moves,
      score: state.score,
      stock: state.stock.length,
      waste: state.waste.length
    };
  }

  window.KlondikeCore = {
    SUITS,
    SUIT_SYMBOL,
    TABLEAU,
    create,
    drawStock,
    canMoveToFoundation,
    canDropOnTableau,
    isSequence,
    moveWasteToFoundation,
    moveWasteToTableau,
    moveTableauToFoundation,
    moveTableauToTableau,
    counts,
    colorOf,
    cardLabel,
    rankLabel,
    foundationCount,
    updateScore
  };
})();
