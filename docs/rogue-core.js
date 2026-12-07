(function () {
  // Rogue v0.1: a small procedural dungeon, bump combat, and three floors.
  const SIZE = 9;
  const MAX_DEPTH = 3;
  const VIEW_RADIUS = 3;
  const PLAYER_HP = 20;
  const PLAYER_ATTACK = 3;
  const PLAYER_DEFENSE = 1;
  const POTION_HEAL = 8;
  const SCROLL_DAMAGE = 4;
  const MAX_LOG = 40;

  const TILE = {
    WALL: 0,
    FLOOR: 1,
    STAIRS: 2
  };

  const ENEMY_TYPES = {
    rat: {
      nameKey: 'rogue.enemy.rat',
      symbol: 'r',
      hp: 3,
      attack: 1,
      gold: 1,
      color: '#c9a96f'
    },
    goblin: {
      nameKey: 'rogue.enemy.goblin',
      symbol: 'g',
      hp: 5,
      attack: 2,
      gold: 2,
      color: '#8ce99a'
    },
    warden: {
      nameKey: 'rogue.enemy.warden',
      symbol: 'W',
      hp: 12,
      attack: 3,
      gold: 10,
      color: '#ff6b6b'
    }
  };

  const ITEM_TYPES = {
    potion: { nameKey: 'rogue.item.potion', symbol: '!' },
    scroll: { nameKey: 'rogue.item.scroll', symbol: '?' },
    gold: { nameKey: 'rogue.item.gold', symbol: '$' },
    relic: { nameKey: 'rogue.item.relic', symbol: '*' }
  };

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyGrid(value) {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(value));
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      depth: 1,
      maxDepth: MAX_DEPTH,
      grid: emptyGrid(TILE.WALL),
      rooms: [],
      player: {
        x: 1,
        y: 1,
        hp: PLAYER_HP,
        maxHp: PLAYER_HP,
        attack: PLAYER_ATTACK,
        defense: PLAYER_DEFENSE
      },
      enemies: [],
      items: [],
      seen: emptyGrid(false),
      visible: emptyGrid(false),
      potions: 1,
      scrolls: 1,
      gold: 0,
      kills: 0,
      turns: 0,
      score: 0,
      lossReason: '',
      log: []
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function randInt(state, min, max) {
    return min + Math.floor(state.rng() * (max - min + 1));
  }

  function inBounds(x, y) {
    return x >= 0 && x < SIZE && y >= 0 && y < SIZE;
  }

  function center(room) {
    return {
      x: room.x + Math.floor(room.w / 2),
      y: room.y + Math.floor(room.h / 2)
    };
  }

  function overlaps(a, b) {
    return (
      a.x < b.x + b.w + 1 &&
      a.x + a.w + 1 > b.x &&
      a.y < b.y + b.h + 1 &&
      a.y + a.h + 1 > b.y
    );
  }

  function fallbackRooms() {
    return [
      { x: 1, y: 1, w: 3, h: 3 },
      { x: 5, y: 1, w: 3, h: 3 },
      { x: 1, y: 5, w: 3, h: 3 },
      { x: 5, y: 5, w: 3, h: 3 }
    ];
  }

  function carveRoom(grid, room) {
    for (let y = room.y; y < room.y + room.h; y += 1) {
      for (let x = room.x; x < room.x + room.w; x += 1) {
        grid[y][x] = TILE.FLOOR;
      }
    }
  }

  function carveCorridor(state, a, b) {
    const horizontalFirst = state.rng() < 0.5;
    const carveH = (fromX, toX, y) => {
      const start = Math.min(fromX, toX);
      const end = Math.max(fromX, toX);
      for (let x = start; x <= end; x += 1) {
        if (state.grid[y][x] === TILE.WALL) {
          state.grid[y][x] = TILE.FLOOR;
        }
      }
    };
    const carveV = (fromY, toY, x) => {
      const start = Math.min(fromY, toY);
      const end = Math.max(fromY, toY);
      for (let y = start; y <= end; y += 1) {
        if (state.grid[y][x] === TILE.WALL) {
          state.grid[y][x] = TILE.FLOOR;
        }
      }
    };
    if (horizontalFirst) {
      carveH(a.x, b.x, a.y);
      carveV(a.y, b.y, b.x);
    } else {
      carveV(a.y, b.y, a.x);
      carveH(a.x, b.x, b.y);
    }
  }

  function buildRooms(state) {
    const rooms = [];
    for (let attempt = 0; attempt < 90 && rooms.length < 5; attempt += 1) {
      const w = 2 + Math.floor(state.rng() * 2);
      const h = 2 + Math.floor(state.rng() * 2);
      const x = 1 + Math.floor(state.rng() * (SIZE - w - 2));
      const y = 1 + Math.floor(state.rng() * (SIZE - h - 2));
      const room = { x, y, w, h };
      if (rooms.some((other) => overlaps(room, other))) {
        continue;
      }
      rooms.push(room);
    }
    return rooms.length >= 4 ? rooms : fallbackRooms();
  }

  function occupied(state, x, y) {
    if (state.player.x === x && state.player.y === y) {
      return true;
    }
    if (state.enemies.some((enemy) => enemy.x === x && enemy.y === y)) {
      return true;
    }
    return state.items.some((item) => item.x === x && item.y === y);
  }

  function freeTileInRoom(state, room) {
    const candidates = [];
    for (let y = room.y; y < room.y + room.h; y += 1) {
      for (let x = room.x; x < room.x + room.w; x += 1) {
        if (
          inBounds(x, y) &&
          state.grid[y][x] === TILE.FLOOR &&
          !occupied(state, x, y)
        ) {
          candidates.push({ x, y });
        }
      }
    }
    if (!candidates.length) {
      return null;
    }
    return candidates[Math.floor(state.rng() * candidates.length)];
  }

  function spawnEnemy(state, type, x, y) {
    const template = ENEMY_TYPES[type];
    state.enemies.push({
      id: `${type}-${state.enemies.length}-${state.depth}`,
      type,
      nameKey: template.nameKey,
      symbol: template.symbol,
      color: template.color,
      x,
      y,
      hp: template.hp,
      maxHp: template.hp,
      attack: template.attack,
      gold: template.gold
    });
  }

  function spawnItem(state, type, x, y, amount) {
    const template = ITEM_TYPES[type];
    state.items.push({
      id: `${type}-${state.items.length}-${state.depth}`,
      type,
      nameKey: template.nameKey,
      symbol: template.symbol,
      x,
      y,
      amount: amount || 0
    });
  }

  function updateVisibility(state) {
    state.visible = emptyGrid(false);
    for (let dy = -VIEW_RADIUS; dy <= VIEW_RADIUS; dy += 1) {
      for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx += 1) {
        const x = state.player.x + dx;
        const y = state.player.y + dy;
        if (inBounds(x, y)) {
          state.visible[y][x] = true;
          state.seen[y][x] = true;
        }
      }
    }
  }

  function generateDepth(state, depth) {
    state.depth = depth;
    state.grid = emptyGrid(TILE.WALL);
    state.rooms = buildRooms(state);
    state.enemies = [];
    state.items = [];
    state.seen = emptyGrid(false);
    state.visible = emptyGrid(false);

    state.rooms.forEach((room) => carveRoom(state.grid, room));
    for (let index = 1; index < state.rooms.length; index += 1) {
      carveCorridor(state, center(state.rooms[index - 1]), center(state.rooms[index]));
    }

    const first = center(state.rooms[0]);
    state.player.x = first.x;
    state.player.y = first.y;

    const lastRoom = state.rooms[state.rooms.length - 1];
    const last = center(lastRoom);

    if (depth < MAX_DEPTH) {
      state.grid[last.y][last.x] = TILE.STAIRS;
    } else {
      state.grid[last.y][last.x] = TILE.FLOOR;
      spawnItem(state, 'relic', last.x, last.y);
    }

    for (let index = 1; index < state.rooms.length; index += 1) {
      const room = state.rooms[index];
      let count = 1 + (state.rng() < 0.35 ? 1 : 0);
      if (depth === MAX_DEPTH && index === state.rooms.length - 1) {
        count = 1;
        const wardenTile = freeTileInRoom(state, room);
        if (wardenTile) {
          spawnEnemy(state, 'warden', wardenTile.x, wardenTile.y);
        }
      }
      for (let enemyIndex = 0; enemyIndex < count; enemyIndex += 1) {
        const tile = freeTileInRoom(state, room);
        if (!tile) {
          continue;
        }
        const type = depth === 1
          ? (state.rng() < 0.65 ? 'rat' : 'goblin')
          : (state.rng() < 0.45 ? 'rat' : 'goblin');
        spawnEnemy(state, type, tile.x, tile.y);
      }
    }

    const itemRooms = state.rooms.slice(1);
    if (itemRooms.length) {
      const potionRoom = itemRooms[Math.floor(state.rng() * itemRooms.length)];
      const potionTile = freeTileInRoom(state, potionRoom);
      if (potionTile) {
        spawnItem(state, 'potion', potionTile.x, potionTile.y);
      }
      const scrollRoom = itemRooms[Math.floor(state.rng() * itemRooms.length)];
      const scrollTile = freeTileInRoom(state, scrollRoom);
      if (scrollTile) {
        spawnItem(state, 'scroll', scrollTile.x, scrollTile.y);
      }
      itemRooms.forEach((room) => {
        const goldTile = freeTileInRoom(state, room);
        if (goldTile) {
          spawnItem(state, 'gold', goldTile.x, goldTile.y, 3 + Math.floor(state.rng() * 5));
        }
      });
    }

    updateVisibility(state);
    pushLog(state, 'rogue.depthStart', { depth }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.depth = 1;
    state.player = {
      x: 1,
      y: 1,
      hp: PLAYER_HP,
      maxHp: PLAYER_HP,
      attack: PLAYER_ATTACK,
      defense: PLAYER_DEFENSE
    };
    state.potions = 1;
    state.scrolls = 1;
    state.gold = 0;
    state.kills = 0;
    state.turns = 0;
    state.score = 0;
    state.lossReason = '';
    state.log = [];
    pushLog(state, 'rogue.intro', {}, 'system');
    generateDepth(state, 1);
    return state.log.slice();
  }

  function enemyAt(state, x, y) {
    return state.enemies.find((enemy) => enemy.x === x && enemy.y === y) || null;
  }

  function itemAt(state, x, y) {
    return state.items.find((item) => item.x === x && item.y === y) || null;
  }

  function lose(state) {
    state.phase = 'lost';
    state.lossReason = 'hp';
    state.score = state.gold + state.depth * 100 + state.kills * 20;
    pushLog(state, 'rogue.lost', { depth: state.depth }, 'bad');
  }

  function win(state) {
    state.phase = 'won';
    state.score = 1000 + state.gold + state.player.hp * 10 + state.depth * 100 + state.kills * 20;
    pushLog(state, 'rogue.relic', {}, 'good');
    pushLog(state, 'rogue.won', { score: state.score }, 'good');
  }

  function pickupAt(state) {
    const item = itemAt(state, state.player.x, state.player.y);
    if (!item) {
      return;
    }
    state.items = state.items.filter((entry) => entry !== item);
    if (item.type === 'potion') {
      state.potions += 1;
      pushLog(state, 'rogue.pickupPotion', {}, 'good');
    } else if (item.type === 'scroll') {
      state.scrolls += 1;
      pushLog(state, 'rogue.pickupScroll', {}, 'good');
    } else if (item.type === 'gold') {
      state.gold += item.amount;
      pushLog(state, 'rogue.pickupGold', { amount: item.amount }, 'good');
    } else if (item.type === 'relic') {
      win(state);
    }
  }

  function enemyTurn(state) {
    state.enemies.slice().forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      const dx = state.player.x - enemy.x;
      const dy = state.player.y - enemy.y;
      const distance = Math.abs(dx) + Math.abs(dy);
      if (distance === 1) {
        const damage = Math.max(1, enemy.attack + randInt(state, 0, 1) - state.player.defense);
        state.player.hp -= damage;
        pushLog(state, 'rogue.hurt', {
          enemy: enemy.nameKey,
          damage,
          hp: Math.max(0, state.player.hp)
        }, 'bad');
        if (state.player.hp <= 0) {
          lose(state);
        }
        return;
      }
      if (distance > 5) {
        return;
      }
      const stepX = Math.sign(dx);
      const stepY = Math.sign(dy);
      const candidates = Math.abs(dx) >= Math.abs(dy)
        ? [[stepX, 0], [0, stepY]]
        : [[0, stepY], [stepX, 0]];
      for (const [moveX, moveY] of candidates) {
        if (!moveX && !moveY) {
          continue;
        }
        const nx = enemy.x + moveX;
        const ny = enemy.y + moveY;
        if (
          inBounds(nx, ny) &&
          state.grid[ny][nx] !== TILE.WALL &&
          !enemyAt(state, nx, ny) &&
          !(state.player.x === nx && state.player.y === ny)
        ) {
          enemy.x = nx;
          enemy.y = ny;
          break;
        }
      }
    });
  }

  function endTurn(state) {
    state.turns += 1;
    enemyTurn(state);
    if (state.phase === 'playing') {
      updateVisibility(state);
    }
  }

  function attack(state, enemy) {
    const damage = state.player.attack + randInt(state, 0, 2);
    enemy.hp -= damage;
    pushLog(state, 'rogue.hit', {
      enemy: enemy.nameKey,
      damage,
      hp: Math.max(0, enemy.hp)
    }, 'good');
    if (enemy.hp <= 0) {
      state.enemies = state.enemies.filter((entry) => entry !== enemy);
      state.kills += 1;
      state.gold += enemy.gold;
      pushLog(state, 'rogue.kill', { enemy: enemy.nameKey, gold: enemy.gold }, 'good');
    }
  }

  function move(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (!inBounds(nx, ny) || state.grid[ny][nx] === TILE.WALL) {
      pushLog(state, 'rogue.blocked', {}, 'error');
      return false;
    }
    const enemy = enemyAt(state, nx, ny);
    if (enemy) {
      attack(state, enemy);
      endTurn(state);
      return true;
    }
    state.player.x = nx;
    state.player.y = ny;
    pickupAt(state);
    if (state.phase === 'won') {
      return true;
    }
    if (state.grid[ny][nx] === TILE.STAIRS) {
      pushLog(state, 'rogue.stairsHere', {}, 'system');
    }
    endTurn(state);
    return true;
  }

  function wait(state) {
    if (state.phase !== 'playing') {
      return false;
    }
    pushLog(state, 'rogue.waitLog', {}, 'system');
    endTurn(state);
    return true;
  }

  function usePotion(state) {
    if (state.phase !== 'playing') {
      return false;
    }
    if (state.potions <= 0) {
      pushLog(state, 'rogue.noPotion', {}, 'error');
      return false;
    }
    if (state.player.hp >= state.player.maxHp) {
      pushLog(state, 'rogue.potionFull', {}, 'error');
      return false;
    }
    state.potions -= 1;
    const healed = Math.min(POTION_HEAL, state.player.maxHp - state.player.hp);
    state.player.hp += healed;
    pushLog(state, 'rogue.potion', { healed }, 'good');
    endTurn(state);
    return true;
  }

  function useScroll(state) {
    if (state.phase !== 'playing') {
      return false;
    }
    if (state.scrolls <= 0) {
      pushLog(state, 'rogue.noScroll', {}, 'error');
      return false;
    }
    if (!state.enemies.length) {
      pushLog(state, 'rogue.scrollQuiet', {}, 'error');
      return false;
    }
    state.scrolls -= 1;
    const targets = state.enemies.slice();
    targets.forEach((enemy) => {
      enemy.hp -= SCROLL_DAMAGE;
      if (enemy.hp <= 0) {
        state.enemies = state.enemies.filter((entry) => entry !== enemy);
        state.kills += 1;
        state.gold += enemy.gold;
      }
    });
    pushLog(state, 'rogue.scroll', { count: targets.length, damage: SCROLL_DAMAGE }, 'good');
    endTurn(state);
    return true;
  }

  function descend(state) {
    if (state.phase !== 'playing') {
      return false;
    }
    if (state.depth >= MAX_DEPTH || state.grid[state.player.y][state.player.x] !== TILE.STAIRS) {
      pushLog(state, 'rogue.descendBlocked', {}, 'error');
      return false;
    }
    state.depth += 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
    pushLog(state, 'rogue.descendLog', { depth: state.depth, healed: 2 }, 'good');
    generateDepth(state, state.depth);
    return true;
  }

  function counts(state) {
    return {
      phase: state.phase,
      depth: state.depth,
      maxDepth: state.maxDepth,
      grid: state.grid.map((row) => row.slice()),
      rooms: state.rooms.map((room) => ({ ...room })),
      player: { ...state.player },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      items: state.items.map((item) => ({ ...item })),
      seen: state.seen.map((row) => row.slice()),
      visible: state.visible.map((row) => row.slice()),
      potions: state.potions,
      scrolls: state.scrolls,
      gold: state.gold,
      kills: state.kills,
      turns: state.turns,
      score: state.score,
      lossReason: state.lossReason,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      })),
      canDescend: state.depth < MAX_DEPTH &&
        state.grid[state.player.y][state.player.x] === TILE.STAIRS,
      enemyCount: state.enemies.length
    };
  }

  window.RogueCore = {
    SIZE,
    MAX_DEPTH,
    VIEW_RADIUS,
    PLAYER_HP,
    PLAYER_ATTACK,
    PLAYER_DEFENSE,
    POTION_HEAL,
    SCROLL_DAMAGE,
    TILE,
    ENEMY_TYPES,
    ITEM_TYPES,
    create,
    start,
    move,
    wait,
    usePotion,
    useScroll,
    descend,
    counts,
    updateVisibility
  };
})();
