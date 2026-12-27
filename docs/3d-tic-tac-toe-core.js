(function () {
  const W = 720, H = 640, HH = 58, SIZE = 4, DEPTH = 4, CELLS = 64, HUMAN = 1, AI = 2, MAX_LOG = 24;
  const DIRS = [];
  for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
    if (dx === 0 && dy === 0 && dz === 0) continue; const first = dx !== 0 ? dx : dy !== 0 ? dy : dz; if (first < 0) continue; DIRS.push([dx, dy, dz]);
  }
  function inBounds(x, y, z) { return x >= 0 && x < SIZE && y >= 0 && y < SIZE && z >= 0 && z < DEPTH; }
  const LINES = [];
  for (let z = 0; z < DEPTH; z += 1) for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) for (const [dx, dy, dz] of DIRS) {
    if (!inBounds(x - dx, y - dy, z - dz) && inBounds(x + 3 * dx, y + 3 * dy, z + 3 * dz)) { const line = []; for (let i = 0; i < 4; i += 1) line.push(idx(x + i * dx, y + i * dy, z + i * dz)); LINES.push(line); }
  }
  const LINES_BY_CELL = Array.from({ length: CELLS }, () => []);
  LINES.forEach((line, li) => line.forEach(ci => LINES_BY_CELL[ci].push(li)));
  function idx(x, y, z) { return z * 16 + y * 4 + x; }
  function coords(i) { return { x: i % 4, y: Math.floor(i / 4) % 4, z: Math.floor(i / 16) }; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function emptyBoard() { return new Array(CELLS).fill(0); }
  function create() {
    return { phase: 'ready', log: [], board: emptyBoard(), turn: 'human', winner: null, result: null, score: 0, moves: 0, humanMoves: 0, aiMoves: 0, lastAi: null, winLine: [], record: { wins: 0, draws: 0, losses: 0 }, time: 0, pendingEvents: [] };
  }
  function start(s) {
    const rec = s.record && typeof s.record.wins === 'number' ? { wins: s.record.wins || 0, draws: s.record.draws || 0, losses: s.record.losses || 0 } : { wins: 0, draws: 0, losses: 0 };
    s.phase = 'playing'; s.log = []; s.board = emptyBoard(); s.turn = 'human'; s.winner = null; s.result = null; s.score = 0; s.moves = 0; s.humanMoves = 0; s.aiMoves = 0; s.lastAi = null; s.winLine = []; s.record = rec; s.time = 0; s.pendingEvents = [];
    addLog(s, 'ttt.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function winningLines(board, player) { const out = []; for (const line of LINES) { if (board[line[0]] === player && board[line[1]] === player && board[line[2]] === player && board[line[3]] === player) out.push(line); } return out; }
  function finish(s, result) {
    const humanWin = result === 'win'; s.result = result; s.winner = result === 'win' ? 'human' : result === 'loss' ? 'ai' : 'draw'; s.turn = 'over';
    if (humanWin) { s.winLine = winningLines(s.board, HUMAN)[0] || []; s.score = Math.max(100, 1000 - s.humanMoves * 40); s.phase = 'won'; s.record.wins += 1; addLog(s, 'ttt.humanWin', { score: s.score }, 'good'); }
    else if (result === 'loss') { s.winLine = winningLines(s.board, AI)[0] || []; s.score = 0; s.phase = 'lost'; s.record.losses += 1; addLog(s, 'ttt.aiWin', {}, 'bad'); }
    else { s.winLine = []; s.score = 250; s.phase = 'draw'; s.record.draws += 1; addLog(s, 'ttt.draw', {}, 'narration'); }
    addEvent(s, { type: 'matchEnd', result, score: s.score, winner: s.winner, line: s.winLine.slice() });
  }
  function place(s, cell, player) {
    if (s.phase !== 'playing' || cell < 0 || cell >= CELLS || s.board[cell] !== 0) return null;
    const c = coords(cell); s.board[cell] = player;
    if (player === HUMAN) { s.humanMoves += 1; s.moves += 1; addLog(s, 'ttt.human', { layer: c.z + 1, row: c.y + 1, column: c.x + 1 }, 'system'); }
    else { s.aiMoves += 1; s.moves += 1; s.lastAi = cell; addLog(s, 'ttt.ai', { layer: c.z + 1, row: c.y + 1, column: c.x + 1 }, 'system'); }
    const lines = winningLines(s.board, player);
    if (lines.length) { finish(s, player === HUMAN ? 'win' : 'loss'); return { cell, player, win: true, line: lines[0].slice() }; }
    if (s.board.every(v => v !== 0)) { finish(s, 'draw'); return { cell, player, win: false, draw: true }; }
    return { cell, player, win: false };
  }
  function humanMove(s, cell) {
    if (s.phase !== 'playing' || s.turn !== 'human') return null; const res = place(s, cell, HUMAN); if (!res) return null;
    if (s.phase === 'playing') s.turn = 'ai'; addEvent(s, { type: 'placed', player: 'human', cell, x: coords(cell).x, y: coords(cell).y, z: coords(cell).z, win: res.win }); return res;
  }
  function immediateWins(board, player) { let n = 0; for (const line of LINES) { let p = 0, empty = -1, blocked = false; for (const ci of line) { const v = board[ci]; if (v === player) p += 1; else if (v === 0) empty = ci; else { blocked = true; break; } } if (!blocked && p === 3 && empty >= 0) n += 1; } return n; }
  function scoreMove(board, cell, me, opp) {
    let score = 0, ownWinning = 0, oppWinning = 0;
    for (const li of LINES_BY_CELL[cell]) { const line = LINES[li]; let m = 0, o = 0; for (const ci of line) { if (ci === cell) continue; if (board[ci] === me) m += 1; else if (board[ci] === opp) o += 1; }
      if (m === 3 && o === 0) ownWinning += 1; if (o === 3 && m === 0) oppWinning += 1;
      if (o === 0) score += [0, 5, 60, 900, 120000][m + 1]; if (m === 0) score += [0, 2, 30, 450, 60000][o + 1] * 0.55;
    }
    score += LINES_BY_CELL[cell].length * 0.25;
    return { score, ownWinning, oppWinning };
  }
  function bestMove(board) {
    let best = -1, bestScore = -Infinity, bestKey = -1;
    for (let cell = 0; cell < CELLS; cell += 1) { if (board[cell] !== 0) continue; const sm = scoreMove(board, cell, AI, HUMAN); let score = sm.score;
      if (sm.ownWinning > 0) score += 100000 + sm.ownWinning * 5000; else if (sm.oppWinning > 0) score += 55000 + sm.oppWinning * 2000;
      // two-ply check: after this move, punish if human gets an immediate winning reply
      board[cell] = AI; const aiNow = winningLines(board, AI).length; if (!aiNow) { const threats = immediateWins(board, HUMAN); if (threats > 0) score -= 48000 * Math.min(threats, 3); const ownThreats = immediateWins(board, AI); score += ownThreats * 1200; } board[cell] = 0;
      const key = score * 100 + LINES_BY_CELL[cell].length; if (key > bestKey) { bestKey = key; bestScore = score; best = cell; }
    }
    return best;
  }
  function aiTurn(s) {
    if (s.phase !== 'playing' || s.turn !== 'ai') return null; const cell = bestMove(s.board); if (cell < 0) return null; const res = place(s, cell, AI); if (s.phase === 'playing') s.turn = 'human'; const c = coords(cell); addEvent(s, { type: 'placed', player: 'ai', cell, x: c.x, y: c.y, z: c.z, win: res.win }); return res;
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } if (s.phase !== 'playing') return ev; s.time += Math.min(dt, 0.05); return ev;
  }
  function counts(s) {
    return { phase: s.phase, board: s.board.slice(), turn: s.turn, winner: s.winner, result: s.result, score: s.score, moves: s.moves, humanMoves: s.humanMoves, aiMoves: s.aiMoves, humanCount: s.board.filter(v => v === HUMAN).length, aiCount: s.board.filter(v => v === AI).length, emptyCount: s.board.filter(v => v === 0).length, lastAi: s.lastAi, winLine: s.winLine.slice(), record: Object.assign({}, s.record), time: s.time, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.TicTacToe3DCore = { W, H, HH, SIZE, DEPTH, CELLS, HUMAN, AI, LINES, LINES_BY_CELL, create, start, update, humanMove, aiTurn, bestMove, winningLines, counts, coords };
})();
