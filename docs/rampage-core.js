(function () {
  // Rampage v0.1: climb three buildings, punch them into rubble, and survive the army.
  const MAX_CITY = 3;
  const BUILDING_X = [40, 270, 500];
  const BUILDING_W = 180;
  const COLS = 4;
  const COL_W = 45;
  const FLOORS = 5;
  const FLOOR_H = 80;
  const GROUND_Y = 560;
  const MAX_HEALTH = 100;
  const GROUND_SPEED = 220;
  const STEP_TIME = 0.17;
  const PUNCH_COOLDOWN = 0.28;
  const PUNCH_SCORE = 100;
  const CIVILIAN_SCORE = 200;
  const COLLAPSE_SCORE = 1000;
  const TANK_SCORE = 300;
  const HELI_SCORE = 300;
  const CITY_BONUS = 2000;
  const HEAL = 12;
  const BOMB_DAMAGE = 8;
  const SHELL_DAMAGE = 12;
  const MAX_LOG = 30;
  const CIVILIAN_CELLS = [
    [[3, 1], [5, 2]],
    [[2, 2], [4, 0]],
    [[3, 3], [5, 1]]
  ];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function floorY(floor) {
    return GROUND_Y - (floor - 1) * FLOOR_H;
  }

  function cellCenterX(building, col) {
    return building.x + (col + 0.5) * COL_W;
  }

  function playerCenter(state) {
    const player = state.player;
    return {
      x: player.x,
      y: player.mode === 'building' ? floorY(player.floor) - 35 : GROUND_Y - 30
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

  function makeBuildings(city) {
    const hp = 3 + city;
    return BUILDING_X.map((x, index) => {
      const civilians = CIVILIAN_CELLS[index] || [];
      const cells = [];
      for (let floor = 1; floor <= FLOORS; floor += 1) {
        for (let col = 0; col < COLS; col += 1) {
          cells.push({
            floor,
            col,
            destroyed: false,
            civilian: civilians.some(([f, c]) => f === floor && c === col)
          });
        }
      }
      return {
        index,
        x,
        width: BUILDING_W,
        hp,
        maxHp: hp,
        rubble: false,
        cells
      };
    });
  }

  function makeTanks(state) {
    return [
      { id: 'tank-0', x: 240, alive: true, fireTimer: 1 + state.rng() * 0.8 },
      { id: 'tank-1', x: 460, alive: true, fireTimer: 1.4 + state.rng() * 0.8 }
    ];
  }

  function makeHelis(state) {
    const count = state.city >= 3 ? 2 : 1;
    return Array.from({ length: count }, (_, index) => ({
      id: `heli-${state.city}-${index}`,
      x: index === 0 ? 120 : 600,
      y: 110,
      vx: index === 0 ? 82 : -82,
      fireTimer: 1.1 + state.rng() * 0.8
    }));
  }

  function startCity(state, city) {
    state.city = city;
    state.cityDelay = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.punchHeld = false;
    state.punchCooldown = 0;
    state.buildings = makeBuildings(city);
    state.tanks = makeTanks(state);
    state.helis = makeHelis(state);
    state.bombs = [];
    state.shells = [];
    state.heliSpawnTimer = 0;
    state.maxHelis = city >= 3 ? 2 : 1;
    state.player.mode = 'ground';
    state.player.building = 0;
    state.player.floor = 0;
    state.player.col = 0;
    state.player.x = 360;
    state.player.y = GROUND_Y;
    state.player.dir = 1;
    state.player.moveTimer = 0;
    state.player.punchTimer = 0;
    state.player.punchCooldown = 0;
    state.player.hurtTimer = 0;
    pushLog(state, 'rampage.cityStart', {
      city,
      health: state.health
    }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      city: 1,
      maxCity: MAX_CITY,
      score: 0,
      health: MAX_HEALTH,
      maxHealth: MAX_HEALTH,
      time: 0,
      cityDelay: 0,
      moveX: 0,
      moveY: 0,
      punchHeld: false,
      punchCooldown: 0,
      heliSpawnTimer: 0,
      maxHelis: 1,
      player: {
        mode: 'ground',
        building: 0,
        floor: 0,
        col: 0,
        x: 360,
        y: GROUND_Y,
        dir: 1,
        moveTimer: 0,
        punchTimer: 0,
        punchCooldown: 0,
        hurtTimer: 0
      },
      buildings: makeBuildings(1),
      helis: [],
      tanks: [],
      bombs: [],
      shells: [],
      log: []
    };
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.city = 1;
    state.score = 0;
    state.health = MAX_HEALTH;
    state.time = 0;
    state.cityDelay = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.punchHeld = false;
    state.punchCooldown = 0;
    state.player.mode = 'ground';
    state.player.building = 0;
    state.player.floor = 0;
    state.player.col = 0;
    state.player.x = 360;
    state.player.y = GROUND_Y;
    state.player.dir = 1;
    state.player.moveTimer = 0;
    state.player.punchTimer = 0;
    state.player.punchCooldown = 0;
    state.player.hurtTimer = 0;
    state.buildings = makeBuildings(1);
    state.helis = [];
    state.tanks = [];
    state.bombs = [];
    state.shells = [];
    state.log = [];
    pushLog(state, 'rampage.intro', {}, 'system');
    startCity(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    const idle = !state.moveX && !state.moveY;
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if (state.moveX) {
      state.player.dir = state.moveX;
    }
    if (state.player.mode === 'building' && idle) {
      state.player.moveTimer = STEP_TIME;
    }
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function setPunching(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.punchHeld = Boolean(on);
    return true;
  }

  function damagePlayer(state, amount, source) {
    if (state.player.hurtTimer > 0 || state.phase !== 'playing') {
      return [];
    }
    state.health = Math.max(0, state.health - amount);
    state.player.hurtTimer = 0.9;
    pushLog(state, 'rampage.hurt', {
      health: state.health,
      source
    }, 'bad');
    const events = [{
      type: 'hurt',
      x: state.player.x,
      y: state.player.mode === 'building' ? floorY(state.player.floor) - 35 : GROUND_Y - 30,
      health: state.health,
      source
    }];
    if (state.health <= 0) {
      state.phase = 'lost';
      pushLog(state, 'rampage.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
    }
    return events;
  }

  function exitToGround(state, building) {
    state.player.mode = 'ground';
    state.player.building = building ? building.index : 0;
    state.player.floor = 0;
    state.player.col = 0;
    state.player.x = building ? building.x + building.width / 2 : 360;
    state.player.y = GROUND_Y;
    state.player.moveTimer = 0;
  }

  function tryEnterBuilding(state) {
    const building = state.buildings.find((entry) => (
      !entry.rubble && state.player.x >= entry.x && state.player.x <= entry.x + entry.width
    ));
    if (!building) {
      return false;
    }
    const col = clamp(Math.floor((state.player.x - building.x) / COL_W), 0, COLS - 1);
    state.player.mode = 'building';
    state.player.building = building.index;
    state.player.floor = 1;
    state.player.col = col;
    state.player.x = cellCenterX(building, col);
    state.player.y = floorY(1);
    return true;
  }

  function movePlayer(state, step) {
    const player = state.player;
    if (player.mode === 'ground') {
      if (state.moveX) {
        player.x = clamp(player.x + state.moveX * GROUND_SPEED * step, 20, 700);
        player.dir = state.moveX;
      }
      if (state.moveY < 0) {
        tryEnterBuilding(state);
      }
      return;
    }
    const building = state.buildings[player.building];
    if (!building || building.rubble) {
      exitToGround(state, null);
      return;
    }
    player.moveTimer += step;
    let guard = 0;
    while (player.moveTimer >= STEP_TIME && guard < 4) {
      player.moveTimer -= STEP_TIME;
      if (state.moveX) {
        const nextCol = clamp(player.col + state.moveX, 0, COLS - 1);
        if (nextCol !== player.col) {
          player.col = nextCol;
          player.x = cellCenterX(building, player.col);
          player.dir = state.moveX;
        }
      } else if (state.moveY) {
        if (state.moveY < 0 && player.floor < FLOORS) {
          player.floor += 1;
        } else if (state.moveY > 0) {
          if (player.floor > 1) {
            player.floor -= 1;
          } else {
            exitToGround(state, building);
            break;
          }
        }
        player.y = player.floor > 0 ? floorY(player.floor) : GROUND_Y;
      }
      guard += 1;
      if (player.mode !== 'building') {
        break;
      }
    }
  }

  function punch(state) {
    if (state.punchCooldown > 0 || state.phase !== 'playing') {
      return [];
    }
    state.punchCooldown = PUNCH_COOLDOWN;
    state.player.punchTimer = 0.18;
    const player = state.player;
    const events = [];
    if (player.mode === 'building') {
      const building = state.buildings[player.building];
      if (!building || building.rubble) {
        return [];
      }
      if (player.floor === FLOORS) {
        const heli = state.helis.find((entry) => Math.abs(entry.x - player.x) < 60);
        if (heli) {
          state.helis = state.helis.filter((entry) => entry !== heli);
          state.score += HELI_SCORE;
          state.heliSpawnTimer = 4;
          pushLog(state, 'rampage.heli', {
            points: HELI_SCORE
          }, 'good');
          events.push({
            type: 'heli',
            x: heli.x,
            y: heli.y,
            points: HELI_SCORE
          });
          return events;
        }
      }
      const cell = building.cells.find((entry) => (
        entry.floor === player.floor && entry.col === player.col
      ));
      let civilian = false;
      let heal = 0;
      if (cell && !cell.destroyed) {
        cell.destroyed = true;
        if (cell.civilian) {
          civilian = true;
          heal = Math.min(HEAL, state.maxHealth - state.health);
          state.health = Math.min(state.maxHealth, state.health + HEAL);
          state.score += CIVILIAN_SCORE;
          pushLog(state, 'rampage.eat', {
            points: CIVILIAN_SCORE,
            health: state.health
          }, 'good');
        }
      }
      building.hp = Math.max(0, building.hp - 1);
      state.score += PUNCH_SCORE;
      events.push({
        type: 'punch',
        building: building.index,
        floor: player.floor,
        col: player.col,
        x: player.x,
        y: player.y,
        civilian,
        heal,
        points: PUNCH_SCORE + (civilian ? CIVILIAN_SCORE : 0),
        hp: building.hp,
        maxHp: building.maxHp
      });
      if (building.hp <= 0) {
        building.rubble = true;
        building.cells.forEach((entry) => {
          entry.destroyed = true;
        });
        state.score += COLLAPSE_SCORE;
        pushLog(state, 'rampage.collapse', {
          points: COLLAPSE_SCORE
        }, 'good');
        events.push({
          type: 'collapse',
          building: building.index,
          x: building.x + building.width / 2,
          y: GROUND_Y,
          points: COLLAPSE_SCORE
        });
        if (player.building === building.index) {
          exitToGround(state, building);
        }
      }
      return events;
    }
    const tank = state.tanks.find((entry) => entry.alive && Math.abs(entry.x - player.x) < 70);
    if (tank) {
      tank.alive = false;
      state.score += TANK_SCORE;
      pushLog(state, 'rampage.tank', {
        points: TANK_SCORE
      }, 'good');
      events.push({
        type: 'tank',
        x: tank.x,
        y: GROUND_Y - 18,
        points: TANK_SCORE
      });
      return events;
    }
    events.push({
      type: 'punchGround',
      x: player.x,
      y: GROUND_Y - 30
    });
    return events;
  }

  function updatePlayer(state, step) {
    const player = state.player;
    player.punchCooldown = Math.max(0, player.punchCooldown - step);
    player.punchTimer = Math.max(0, player.punchTimer - step);
    player.hurtTimer = Math.max(0, player.hurtTimer - step);
    if (state.cityDelay > 0) {
      return [];
    }
    movePlayer(state, step);
    if (state.punchHeld) {
      return punch(state);
    }
    return [];
  }

  function updateHelis(state, step) {
    const events = [];
    state.maxHelis = state.city >= 3 ? 2 : 1;
    if (state.helis.length < state.maxHelis) {
      state.heliSpawnTimer = Math.max(0, state.heliSpawnTimer - step);
      if (state.heliSpawnTimer <= 0) {
        const fromLeft = state.rng() < 0.5;
        state.helis.push({
          id: `heli-${state.city}-spawn-${Math.floor(state.rng() * 1e6)}`,
          x: fromLeft ? 60 : 660,
          y: 110,
          vx: fromLeft ? 82 : -82,
          fireTimer: 1.2 + state.rng() * 0.8
        });
        state.heliSpawnTimer = 3;
      }
    }
    const target = playerCenter(state);
    state.helis.forEach((heli) => {
      heli.x += heli.vx * step;
      if (heli.x < 35 || heli.x > 685) {
        heli.vx *= -1;
        heli.x = clamp(heli.x, 35, 685);
      }
      heli.fireTimer -= step;
      if (heli.fireTimer <= 0) {
        if (Math.abs(heli.x - target.x) < 70) {
          state.bombs.push({
            x: heli.x,
            y: heli.y + 12,
            vy: 60,
            damage: BOMB_DAMAGE
          });
          heli.fireTimer = 2.1;
        } else {
          heli.fireTimer = 0.5;
        }
      }
    });
    state.bombs.forEach((bomb) => {
      bomb.vy += 300 * step;
      bomb.y += bomb.vy * step;
      if (Math.abs(bomb.x - target.x) < 26 && Math.abs(bomb.y - target.y) < 30) {
        bomb.dead = true;
        events.push(...damagePlayer(state, bomb.damage, 'bomb'));
      } else if (bomb.y > GROUND_Y) {
        bomb.dead = true;
      }
    });
    state.bombs = state.bombs.filter((bomb) => !bomb.dead);
    return events;
  }

  function updateTanks(state, step) {
    const events = [];
    const player = state.player;
    state.tanks.forEach((tank) => {
      if (!tank.alive) {
        return;
      }
      tank.fireTimer -= step;
      if (tank.fireTimer > 0) {
        return;
      }
      tank.fireTimer = 1.8 + state.rng() * 0.6;
      if (player.mode !== 'ground' || Math.abs(tank.x - player.x) > 390) {
        return;
      }
      const direction = Math.sign(player.x - tank.x) || 1;
      state.shells.push({
        x: tank.x + direction * 20,
        y: GROUND_Y - 22,
        vx: direction * 250,
        damage: SHELL_DAMAGE
      });
    });
    state.shells.forEach((shell) => {
      shell.x += shell.vx * step;
      if (shell.x < -20 || shell.x > 740) {
        shell.dead = true;
        return;
      }
      if (player.mode === 'ground'
        && Math.abs(shell.x - player.x) < 24
        && Math.abs(shell.y - (GROUND_Y - 30)) < 26) {
        shell.dead = true;
        events.push(...damagePlayer(state, shell.damage, 'shell'));
      }
    });
    state.shells = state.shells.filter((shell) => !shell.dead);
    return events;
  }

  function completeCity(state) {
    state.score += CITY_BONUS;
    state.health = Math.min(state.maxHealth, state.health + 10);
    state.cityDelay = 2.2;
    state.helis = [];
    state.tanks.forEach((tank) => {
      tank.alive = false;
    });
    state.bombs = [];
    state.shells = [];
    pushLog(state, 'rampage.cityClear', {
      city: state.city,
      bonus: CITY_BONUS
    }, 'good');
    return [{
      type: 'cityClear',
      city: state.city,
      bonus: CITY_BONUS,
      health: state.health
    }];
  }

  function finishCityDelay(state, step) {
    if (state.cityDelay <= 0) {
      return [];
    }
    state.cityDelay = Math.max(0, state.cityDelay - step);
    if (state.cityDelay > 0) {
      return [];
    }
    if (state.city >= MAX_CITY) {
      state.phase = 'won';
      const bonus = 1000 + state.health * 10;
      state.score += bonus;
      pushLog(state, 'rampage.matchWon', {
        score: state.score
      }, 'good');
      return [{
        type: 'matchEnd',
        won: true,
        score: state.score,
        bonus
      }];
    }
    startCity(state, state.city + 1);
    return [{
      type: 'cityStart',
      city: state.city
    }];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    if (state.cityDelay > 0) {
      return finishCityDelay(state, step);
    }
    const events = [];
    events.push(...updatePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.buildings.every((building) => building.rubble)) {
      events.push(...completeCity(state));
      return events;
    }
    events.push(...updateHelis(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateTanks(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      city: state.city,
      maxCity: state.maxCity,
      score: state.score,
      health: state.health,
      maxHealth: state.maxHealth,
      time: state.time,
      cityDelay: state.cityDelay,
      player: { ...state.player },
      buildings: state.buildings.map((building) => ({
        ...building,
        cells: building.cells.map((cell) => ({ ...cell }))
      })),
      buildingsLeft: state.buildings.filter((building) => !building.rubble).length,
      helis: state.helis.map((heli) => ({ ...heli })),
      tanks: state.tanks.map((tank) => ({ ...tank })),
      bombs: state.bombs.map((bomb) => ({ ...bomb })),
      shells: state.shells.map((shell) => ({ ...shell })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.RampageCore = {
    MAX_CITY,
    BUILDING_X,
    BUILDING_W,
    COLS,
    COL_W,
    FLOORS,
    FLOOR_H,
    GROUND_Y,
    MAX_HEALTH,
    GROUND_SPEED,
    STEP_TIME,
    PUNCH_COOLDOWN,
    PUNCH_SCORE,
    CIVILIAN_SCORE,
    COLLAPSE_SCORE,
    TANK_SCORE,
    HELI_SCORE,
    CITY_BONUS,
    HEAL,
    BOMB_DAMAGE,
    SHELL_DAMAGE,
    floorY,
    cellCenterX,
    create,
    start,
    setDirection,
    clearDirection,
    setPunching,
    update,
    counts
  };
})();
