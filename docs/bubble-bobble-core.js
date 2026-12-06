(function () {
  // Bubble Bobble v0.1: a one-screen bubble platformer with rooms and trapped enemies.
  const W = 720;
  const H = 640;
  const FLOOR_Y = 600;
  const PLAYER_W = 38;
  const PLAYER_H = 46;
  const PLAYER_SPEED = 260;
  const JUMP_SPEED = 660;
  const GRAVITY = 1500;
  const MAX_FALL = 900;
  const ENEMY_SIZE = 34;
  const BUBBLE_RADIUS = 18;
  const BUBBLE_TRAVEL_SPEED = 220;
  const BUBBLE_RISE = 80;
  const BUBBLE_TRAPPED_RISE = 60;
  const FIRE_COOLDOWN = 0.38;
  const MAX_BUBBLES = 6;
  const PLAYER_LIVES = 3;
  const INVULN_TIME = 1.5;
  const ROOM_BONUS = 250;
  const CONTROLS = ['left', 'right', 'jump', 'fire'];
  const PLATFORMS = [
    { x: 70, y: 470, w: 230, h: 18 },
    { x: 420, y: 410, w: 230, h: 18 },
    { x: 210, y: 300, w: 300, h: 18 }
  ];
  const ENEMY_TYPES = {
    blob: { color: '#8ce99a', points: 100, speed: 40 },
    hopper: { color: '#ffd166', points: 120, speed: 64 },
    spiky: { color: '#b197fc', points: 150, speed: 34 }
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

  function emptyControls() {
    return { left: false, right: false, jump: false, fire: false };
  }

  function createPlayer() {
    return {
      x: (W - PLAYER_W) / 2,
      y: FLOOR_Y - PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true
    };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      score: 0,
      lives: PLAYER_LIVES,
      room: 1,
      roomTotal: 0,
      player: createPlayer(),
      controls: emptyControls(),
      jumpQueued: false,
      fireQueued: false,
      fireCooldown: 0,
      invulnUntil: 1,
      enemies: [],
      bubbles: [],
      nextId: 1,
      lossReason: ''
    };
  }

  function resetPlayer(state) {
    state.player = createPlayer();
    state.invulnUntil = state.time + INVULN_TIME;
    state.jumpQueued = false;
    state.fireQueued = false;
  }

  function roomEnemyCount(room) {
    return Math.min(6, 3 + Math.floor((room - 1) / 3));
  }

  function spawnEnemies(state) {
    const count = roomEnemyCount(state.room);
    state.enemies = [];
    state.roomTotal = count;
    for (let index = 0; index < count; index += 1) {
      const platformIndex = index % PLATFORMS.length;
      const platform = PLATFORMS[platformIndex];
      const slot = Math.floor(index / PLATFORMS.length);
      const typeName = ['blob', 'hopper', 'spiky'][(index + state.room) % 3];
      const type = ENEMY_TYPES[typeName];
      const width = ENEMY_SIZE;
      const jitter = Math.floor(state.rng() * 17) - 8;
      const x = Math.max(
        platform.x + 6,
        Math.min(
          platform.x + platform.w - width - 6,
          platform.x + 18 + slot * 92 + (index * 17) % 30 + jitter
        )
      );
      state.enemies.push({
        id: state.nextId,
        type: typeName,
        color: type.color,
        points: type.points,
        x,
        y: platform.y - ENEMY_SIZE,
        w: width,
        h: ENEMY_SIZE,
        platform: platformIndex,
        dir: index % 2 === 0 ? 1 : -1,
        speed: type.speed + Math.min(26, (state.room - 1) * 3),
        phase: index * 1.7
      });
      state.nextId += 1;
    }
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.score = 0;
    state.lives = PLAYER_LIVES;
    state.room = 1;
    state.controls = emptyControls();
    state.jumpQueued = false;
    state.fireQueued = false;
    state.fireCooldown = 0;
    state.bubbles = [];
    state.nextId = 1;
    state.lossReason = '';
    resetPlayer(state);
    state.invulnUntil = 1;
    spawnEnemies(state);
    return [{ type: 'start', room: state.room, total: state.roomTotal }];
  }

  function setControl(state, control, active) {
    if (!CONTROLS.includes(control)) {
      return false;
    }
    if (active && state.phase !== 'playing') {
      return false;
    }
    state.controls[control] = Boolean(active);
    if (active && control === 'jump') {
      state.jumpQueued = true;
    }
    if (active && control === 'fire') {
      state.fireQueued = true;
    }
    return true;
  }

  function spawnBubble(state) {
    if (state.bubbles.length >= MAX_BUBBLES) {
      return null;
    }
    const player = state.player;
    const bubble = {
      id: state.nextId,
      x: player.x + PLAYER_W / 2 + player.facing * (PLAYER_W / 2 + 10),
      y: player.y + PLAYER_H * 0.42,
      vx: player.facing * BUBBLE_TRAVEL_SPEED,
      vy: 0,
      age: 0,
      state: 'travel',
      trapped: false,
      color: '',
      points: 0,
      wobble: state.rng() * Math.PI * 2
    };
    state.nextId += 1;
    state.bubbles.push(bubble);
    return bubble;
  }

  function enemyHitByBubble(bubble, enemy) {
    const closestX = Math.max(enemy.x, Math.min(bubble.x, enemy.x + enemy.w));
    const closestY = Math.max(enemy.y, Math.min(bubble.y, enemy.y + enemy.h));
    const dx = bubble.x - closestX;
    const dy = bubble.y - closestY;
    return dx * dx + dy * dy < BUBBLE_RADIUS * BUBBLE_RADIUS;
  }

  function playerHitsBubble(player, bubble) {
    const closestX = Math.max(player.x, Math.min(bubble.x, player.x + PLAYER_W));
    const closestY = Math.max(player.y, Math.min(bubble.y, player.y + PLAYER_H));
    const dx = bubble.x - closestX;
    const dy = bubble.y - closestY;
    return dx * dx + dy * dy < BUBBLE_RADIUS * BUBBLE_RADIUS;
  }

  function playerHitsEnemy(player, enemy) {
    return player.x < enemy.x + enemy.w &&
      player.x + PLAYER_W > enemy.x &&
      player.y < enemy.y + enemy.h &&
      player.y + PLAYER_H > enemy.y;
  }

  function popBubble(state, bubble, events, auto) {
    const index = state.bubbles.indexOf(bubble);
    if (index < 0) {
      return;
    }
    state.bubbles.splice(index, 1);
    if (bubble.trapped) {
      state.score += bubble.points;
      events.push({
        type: 'pop',
        x: bubble.x,
        y: bubble.y,
        color: bubble.color,
        points: bubble.points,
        auto: Boolean(auto)
      });
    }
  }

  function hurtPlayer(state, enemy, events) {
    state.lives -= 1;
    state.controls = emptyControls();
    state.jumpQueued = false;
    state.fireQueued = false;
    state.bubbles = [];
    events.push({ type: 'death', x: enemy.x, y: enemy.y, lives: state.lives });
    if (state.lives <= 0) {
      state.phase = 'lost';
      state.lossReason = 'enemies';
      events.push({ type: 'lost', score: state.score });
      return;
    }
    spawnEnemies(state);
    resetPlayer(state);
    events.push({ type: 'reset', room: state.room, total: state.roomTotal });
  }

  function clearRoom(state, events) {
    const bonus = ROOM_BONUS;
    const cleared = state.room;
    state.score += bonus;
    state.room += 1;
    state.bubbles = [];
    spawnEnemies(state);
    resetPlayer(state);
    state.invulnUntil = state.time + 1;
    state.fireCooldown = 0;
    events.push({
      type: 'room',
      cleared,
      room: state.room,
      bonus,
      total: state.roomTotal
    });
  }

  function updatePlayer(state, dt, events) {
    const player = state.player;
    const dir = (state.controls.right ? 1 : 0) - (state.controls.left ? 1 : 0);
    if (dir !== 0) {
      player.facing = dir;
      player.x = Math.max(0, Math.min(W - PLAYER_W, player.x + dir * PLAYER_SPEED * dt));
    }

    if (state.jumpQueued) {
      if (player.onGround) {
        player.vy = -JUMP_SPEED;
        player.onGround = false;
      }
      state.jumpQueued = false;
    }

    const previousBottom = player.y + PLAYER_H;
    player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt);
    player.y += player.vy * dt;
    player.onGround = false;

    if (player.y + PLAYER_H >= FLOOR_Y) {
      player.y = FLOOR_Y - PLAYER_H;
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy >= 0) {
      for (const platform of PLATFORMS) {
        const newBottom = player.y + PLAYER_H;
        if (
          previousBottom <= platform.y &&
          newBottom >= platform.y &&
          player.x + PLAYER_W > platform.x &&
          player.x < platform.x + platform.w
        ) {
          player.y = platform.y - PLAYER_H;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    }

    if ((state.controls.fire || state.fireQueued) && state.time >= state.fireCooldown) {
      const bubble = spawnBubble(state);
      if (bubble) {
        state.fireQueued = false;
        state.fireCooldown = state.time + FIRE_COOLDOWN;
        events.push({ type: 'blow', x: bubble.x, y: bubble.y });
      }
    }
  }

  function updateBubbles(state, dt, events) {
    for (let index = state.bubbles.length - 1; index >= 0; index -= 1) {
      const bubble = state.bubbles[index];
      bubble.age += dt;
      if (bubble.state === 'travel') {
        bubble.x += bubble.vx * dt;
        if (bubble.age >= 0.3) {
          bubble.state = 'float';
          bubble.vx *= 0.2;
          bubble.vy = -BUBBLE_RISE;
        }
      } else {
        bubble.x += bubble.vx * dt + Math.sin(state.time * 3 + bubble.wobble) * 10 * dt;
        bubble.y -= (bubble.trapped ? BUBBLE_TRAPPED_RISE : BUBBLE_RISE) * dt;
      }
      bubble.x = Math.max(BUBBLE_RADIUS, Math.min(W - BUBBLE_RADIUS, bubble.x));

      if (bubble.y < 30) {
        popBubble(state, bubble, events, true);
        continue;
      }

      if (!bubble.trapped) {
        const enemy = state.enemies.find((candidate) => enemyHitByBubble(bubble, candidate));
        if (enemy) {
          state.enemies = state.enemies.filter((candidate) => candidate !== enemy);
          bubble.trapped = true;
          bubble.state = 'float';
          bubble.vx *= 0.2;
          bubble.vy = -BUBBLE_TRAPPED_RISE;
          bubble.color = enemy.color;
          bubble.points = enemy.points;
          events.push({
            type: 'trap',
            x: bubble.x,
            y: bubble.y,
            color: enemy.color,
            points: enemy.points
          });
          continue;
        }
      } else if (playerHitsBubble(state.player, bubble)) {
        popBubble(state, bubble, events, false);
      }
    }
  }

  function updateEnemies(state, dt) {
    state.enemies.forEach((enemy) => {
      const platform = PLATFORMS[enemy.platform];
      enemy.x += enemy.dir * enemy.speed * dt;
      if (enemy.x < platform.x + 6) {
        enemy.x = platform.x + 6;
        enemy.dir = 1;
      } else if (enemy.x + enemy.w > platform.x + platform.w - 6) {
        enemy.x = platform.x + platform.w - enemy.w - 6;
        enemy.dir = -1;
      }
    });
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;

    updatePlayer(state, step, events);
    updateBubbles(state, step, events);
    updateEnemies(state, step);

    if (state.time >= state.invulnUntil) {
      const hit = state.enemies.find((enemy) => playerHitsEnemy(state.player, enemy));
      if (hit) {
        hurtPlayer(state, hit, events);
        return events;
      }
    }

    if (state.enemies.length === 0 && !state.bubbles.some((bubble) => bubble.trapped)) {
      clearRoom(state, events);
    }

    return events;
  }

  function counts(state) {
    const trapped = state.bubbles.filter((bubble) => bubble.trapped).length;
    return {
      phase: state.phase,
      time: state.time,
      score: state.score,
      lives: state.lives,
      room: state.room,
      roomTotal: state.roomTotal,
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      enemiesLeft: state.enemies.length + trapped,
      bubbles: state.bubbles.map((bubble) => ({ ...bubble })),
      bubbleCount: state.bubbles.length,
      trapped,
      player: { ...state.player },
      controls: { ...state.controls },
      invulnUntil: state.invulnUntil,
      platforms: PLATFORMS.map((platform) => ({ ...platform })),
      floor: FLOOR_Y,
      lossReason: state.lossReason
    };
  }

  window.BubbleBobbleCore = {
    W,
    H,
    FLOOR_Y,
    PLAYER_W,
    PLAYER_H,
    PLAYER_SPEED,
    JUMP_SPEED,
    GRAVITY,
    BUBBLE_RADIUS,
    MAX_BUBBLES,
    PLAYER_LIVES,
    INVULN_TIME,
    ROOM_BONUS,
    CONTROLS,
    PLATFORMS,
    ENEMY_TYPES,
    roomEnemyCount,
    create,
    start,
    setControl,
    update,
    counts
  };
})();
