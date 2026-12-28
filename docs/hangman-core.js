(function () {
  const W = 720, H = 640, HH = 58, MAX_MISSES = 6, CORRECT_BASE = 20, EXTRA_OCCURRENCE = 10, WORD_BASE_BONUS = 100, MISS_BONUS = 25, ROUND_DELAY = 1.3, MAX_LOG = 24, ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const WORDS = [
    { word: 'TIGER', category: 'animal' }, { word: 'PENGUIN', category: 'animal' }, { word: 'DOLPHIN', category: 'animal' }, { word: 'ELEPHANT', category: 'animal' }, { word: 'GIRAFFE', category: 'animal' }, { word: 'BUTTERFLY', category: 'animal' },
    { word: 'CHOCOLATE', category: 'food' }, { word: 'PANCAKE', category: 'food' }, { word: 'LEMONADE', category: 'food' }, { word: 'SPAGHETTI', category: 'food' }, { word: 'WATERMELON', category: 'food' },
    { word: 'RAINBOW', category: 'nature' }, { word: 'VOLCANO', category: 'nature' }, { word: 'BLIZZARD', category: 'nature' }, { word: 'SUNFLOWER', category: 'nature' }, { word: 'MOUNTAIN', category: 'nature' },
    { word: 'TELESCOPE', category: 'object' }, { word: 'UMBRELLA', category: 'object' }, { word: 'BACKPACK', category: 'object' }, { word: 'PENDULUM', category: 'object' }, { word: 'LIGHTHOUSE', category: 'object' },
    { word: 'LIBRARY', category: 'place' }, { word: 'CASTLE', category: 'place' }, { word: 'VILLAGE', category: 'place' },
    { word: 'ASTRONAUT', category: 'people' }, { word: 'PIRATE', category: 'people' }
  ];
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function rand(s) { s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0; return s.rngState / 4294967296; }
  function shuffleDeck(s) { const deck = WORDS.map((_, i) => i); for (let i = deck.length - 1; i > 0; i -= 1) { const j = Math.floor(rand(s) * (i + 1)), tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp; } s.deck = deck; s.deckIndex = 0; }
  function pickNextWord(s, ev) {
    if (!s.deck || s.deckIndex >= s.deck.length) shuffleDeck(s); const entry = WORDS[s.deck[s.deckIndex]]; s.deckIndex += 1; s.word = entry.word; s.category = entry.category; s.length = entry.word.length; s.hintKey = 'hangman.hint.' + entry.word.toLowerCase(); s.categoryKey = 'hangman.category.' + entry.category; s.misses = 0; s.guessed = []; s.roundDelay = 0; s.lastSolvedWord = null; s.lastSolvedBonus = 0; addLog(s, 'hangman.newWord', { category: entry.category, length: s.length }, 'system'); if (ev) ev.push({ type: 'newWord', length: s.length, category: entry.category });
  }
  function initState(s) { s.rngState = 0x48414e47; s.deck = null; s.deckIndex = 0; s.word = ''; s.category = 'animal'; s.categoryKey = 'hangman.category.animal'; s.hintKey = 'hangman.hint.tiger'; s.length = 0; s.score = 0; s.wordsSolved = 0; s.misses = 0; s.guessed = []; s.totalGuesses = 0; s.correctGuesses = 0; s.wrongGuesses = 0; s.roundDelay = 0; s.lastSolvedWord = null; s.lastSolvedBonus = 0; s.reason = null; s.log = []; pickNextWord(s, null); s.log = []; }
  function create() { const s = { phase: 'ready', log: [], pendingEvents: [] }; initState(s); return s; }
  function start(s) { s.phase = 'playing'; s.pendingEvents = []; initState(s); addLog(s, 'hangman.intro', {}, 'system'); pickNextWordAgain(s); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })); }
  function pickNextWordAgain(s) { s.deck = null; s.deckIndex = 0; s.rngState = 0x48414e47; pickNextWord(s, null); }
  function guess(s, raw) {
    if (!s || s.phase !== 'playing' || s.roundDelay > 0) return []; const ch = String(raw === undefined || raw === null ? '' : raw).trim().toUpperCase(); if (ch.length !== 1 || ALPHABET.indexOf(ch) === -1) return [{ type: 'invalid' }]; if (s.guessed.indexOf(ch) !== -1) return [{ type: 'duplicate', letter: ch }];
    s.guessed.push(ch); s.totalGuesses += 1; const ev = [], word = s.word;
    if (word.indexOf(ch) !== -1) {
      s.correctGuesses += 1; const positions = []; for (let i = 0; i < word.length; i += 1) if (word[i] === ch) positions.push(i); const points = CORRECT_BASE + EXTRA_OCCURRENCE * (positions.length - 1); s.score += points; const solved = word.split('').every(l => s.guessed.indexOf(l) !== -1); ev.push({ type: 'correct', letter: ch, positions, points, score: s.score, solved });
      if (solved) { const bonus = WORD_BASE_BONUS + MISS_BONUS * (MAX_MISSES - s.misses); s.score += bonus; s.wordsSolved += 1; s.roundDelay = ROUND_DELAY; s.lastSolvedWord = word; s.lastSolvedBonus = bonus; addLog(s, 'hangman.wordSolved', { word, bonus, score: s.score }, 'good'); ev.push({ type: 'wordSolved', word, bonus, score: s.score, wordsSolved: s.wordsSolved, roundDelay: ROUND_DELAY }); }
      return ev;
    }
    s.wrongGuesses += 1; s.misses += 1; const left = MAX_MISSES - s.misses;
    if (s.misses >= MAX_MISSES) { s.phase = 'lost'; s.reason = 'hanged'; s.roundDelay = 0; addLog(s, 'hangman.hanged', { word, score: s.score, words: s.wordsSolved }, 'bad'); ev.push({ type: 'wrong', letter: ch, misses: s.misses, missesLeft: 0, score: s.score }); ev.push({ type: 'hanged', word, score: s.score, wordsSolved: s.wordsSolved }); ev.push({ type: 'matchEnd', won: false, reason: 'hanged', score: s.score, wordsSolved: s.wordsSolved, word, misses: s.misses, totalGuesses: s.totalGuesses }); return ev; }
    addLog(s, 'hangman.wrongGuess', { letter: ch, missesLeft: left }, 'bad'); ev.push({ type: 'wrong', letter: ch, misses: s.misses, missesLeft: left, score: s.score }); return ev;
  }
  function update(s, dt) { if (!Number.isFinite(dt) || dt <= 0 || s.phase !== 'playing') return []; if (s.roundDelay > 0) { s.roundDelay = Math.max(0, s.roundDelay - dt); if (s.roundDelay <= 0) { const ev = []; pickNextWord(s, ev); return ev; } } return []; }
  function counts(s) {
    const pattern = s.word.split('').map(l => s.guessed.indexOf(l) !== -1 || s.phase === 'lost' || s.roundDelay > 0 ? l : '_'), wrongLetters = s.guessed.filter(l => s.word.indexOf(l) === -1);
    return { phase: s.phase, score: s.score, wordsSolved: s.wordsSolved, misses: s.misses, missesLeft: MAX_MISSES - s.misses, maxMisses: MAX_MISSES, guessed: s.guessed.slice(), wrongLetters, word: s.word, category: s.category, categoryKey: s.categoryKey, hintKey: s.hintKey, length: s.length, pattern, patternText: pattern.join(' '), solved: s.roundDelay > 0 || s.wordsSolved > 0 && s.word.split('').every(l => s.guessed.indexOf(l) !== -1), roundDelay: s.roundDelay, lastSolvedWord: s.lastSolvedWord, lastSolvedBonus: s.lastSolvedBonus, totalGuesses: s.totalGuesses, correctGuesses: s.correctGuesses, wrongGuesses: s.wrongGuesses, deckRemaining: s.deck ? s.deck.length - s.deckIndex : 0, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.HangmanCore = { W, H, HH, MAX_MISSES, CORRECT_BASE, EXTRA_OCCURRENCE, WORD_BASE_BONUS, MISS_BONUS, ROUND_DELAY, ALPHABET, WORDS, create, start, guess, update, counts };
})();
