(function () {
  // Pool physics v0.2: pure table, ball, group, and collision logic. No DOM.
  const TABLE = {
    width: 800,
    height: 600,
    left: 40,
    top: 40,
    right: 760,
    bottom: 560,
    ballRadius: 20,
    pocketRadius: 34,
    pockets: [
      { x: 40, y: 40 },
      { x: 400, y: 40 },
      { x: 760, y: 40 },
      { x: 40, y: 560 },
      { x: 400, y: 560 },
      { x: 760, y: 560 }
    ]
  };

  const COLORS = {
    1: '#e8c547',
    2: '#5b8def',
    3: '#e4572e',
    4: '#a06bd6',
    5: '#ef9a45',
    6: '#68c978',
    7: '#9c3d3d',
    8: '#1f2a24',
    9: '#e8c547',
    10: '#5b8def',
    11: '#e4572e',
    12: '#a06bd6',
    13: '#ef9a45',
    14: '#68c978',
    15: '#9c3d3d'
  };

  const CUE_COLOR = '#f7f1e3';
  const FRICTION = 240;
  const STOP_SPEED = 8;
  const CUSHION_BOUNCE = 0.82;
  const BALL_BOUNCE = 0.96;
  const SHOT_MIN = 180;
  const SHOT_MAX = 1150;

  const PRACTICE_RACK = [
    { number: 1, x: 560, y: 300 },
    { number: 2, x: 602, y: 279 },
    { number: 3, x: 602, y: 321 },
    { number: 4, x: 644, y: 258 },
    { number: 5, x: 644, y: 300 },
    { number: 6, x: 644, y: 342 }
  ];

  const EIGHT_BALL_RACK = [
    { number: 1, x: 560, y: 300 },
    { number: 9, x: 596, y: 280 },
    { number: 2, x: 596, y: 320 },
    { number: 3, x: 632, y: 260 },
    { number: 8, x: 632, y: 300 },
    { number: 10, x: 632, y: 340 },
    { number: 11, x: 668, y: 240 },
    { number: 4, x: 668, y: 280 },
    { number: 12, x: 668, y: 320 },
    { number: 5, x: 668, y: 360 },
    { number: 6, x: 704, y: 220 },
    { number: 13, x: 704, y: 260 },
    { number: 7, x: 704, y: 300 },
    { number: 14, x: 704, y: 340 },
    { number: 15, x: 704, y: 380 }
  ];

  function ball(number, x, y, color, isCue) {
    return {
      number,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      isCue: Boolean(isCue),
      stripe: !isCue && number >= 9 && number <= 15,
      active: true
    };
  }

  function createRack(kind) {
    const balls = [ball(0, 220, 300, CUE_COLOR, true)];
    const rack = kind === 'eightball' ? EIGHT_BALL_RACK : PRACTICE_RACK;
    rack.forEach((entry) => {
      balls.push(ball(entry.number, entry.x, entry.y, COLORS[entry.number], false));
    });
    return balls;
  }

  function groupOf(number) {
    if (number >= 1 && number <= 7) {
      return 'solids';
    }
    if (number >= 9 && number <= 15) {
      return 'stripes';
    }
    return number === 8 ? 'eight' : null;
  }

  function shoot(cue, angle, power) {
    if (!cue || !cue.active) {
      return;
    }
    const clamped = Math.max(0, Math.min(1, power));
    const speed = SHOT_MIN + (SHOT_MAX - SHOT_MIN) * clamped;
    cue.vx = Math.cos(angle) * speed;
    cue.vy = Math.sin(angle) * speed;
  }

  function step(balls, dt) {
    const pocketed = [];

    for (let index = 0; index < balls.length; index += 1) {
      const current = balls[index];
      if (!current.active) {
        continue;
      }

      const speed = Math.hypot(current.vx, current.vy);
      if (speed > 0) {
        const nextSpeed = Math.max(0, speed - FRICTION * dt);
        if (nextSpeed <= STOP_SPEED) {
          current.vx = 0;
          current.vy = 0;
        } else {
          const scale = nextSpeed / speed;
          current.vx *= scale;
          current.vy *= scale;
        }
      }

      current.x += current.vx * dt;
      current.y += current.vy * dt;

      let pocketedNow = false;
      for (let pocketIndex = 0; pocketIndex < TABLE.pockets.length; pocketIndex += 1) {
        const pocket = TABLE.pockets[pocketIndex];
        if (Math.hypot(current.x - pocket.x, current.y - pocket.y) < TABLE.pocketRadius) {
          current.active = false;
          current.vx = 0;
          current.vy = 0;
          pocketed.push(current);
          pocketedNow = true;
          break;
        }
      }
      if (pocketedNow) {
        continue;
      }

      const radius = TABLE.ballRadius;
      if (current.x - radius < TABLE.left) {
        current.x = TABLE.left + radius;
        current.vx = Math.abs(current.vx) * CUSHION_BOUNCE;
      } else if (current.x + radius > TABLE.right) {
        current.x = TABLE.right - radius;
        current.vx = -Math.abs(current.vx) * CUSHION_BOUNCE;
      }
      if (current.y - radius < TABLE.top) {
        current.y = TABLE.top + radius;
        current.vy = Math.abs(current.vy) * CUSHION_BOUNCE;
      } else if (current.y + radius > TABLE.bottom) {
        current.y = TABLE.bottom - radius;
        current.vy = -Math.abs(current.vy) * CUSHION_BOUNCE;
      }
    }

    // Resolve ball-ball collisions with equal masses and a little restitution.
    for (let pass = 0; pass < 2; pass += 1) {
      for (let first = 0; first < balls.length; first += 1) {
        const a = balls[first];
        if (!a.active) {
          continue;
        }
        for (let second = first + 1; second < balls.length; second += 1) {
          const b = balls[second];
          if (!b.active) {
            continue;
          }

          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distance = Math.hypot(dx, dy);
          const minimum = TABLE.ballRadius * 2;
          if (distance >= minimum) {
            continue;
          }

          if (distance === 0) {
            dx = 1;
            dy = 0;
            distance = 1;
          }

          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = minimum - distance;
          a.x -= nx * overlap / 2;
          a.y -= ny * overlap / 2;
          b.x += nx * overlap / 2;
          b.y += ny * overlap / 2;

          const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relative < 0) {
            const impulse = -(1 + BALL_BOUNCE) * relative / 2;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }
        }
      }
    }

    return { pocketed };
  }

  function allStopped(balls) {
    return balls.every((current) => (
      !current.active || Math.hypot(current.vx, current.vy) < STOP_SPEED
    ));
  }

  function ballsLeft(balls, group) {
    return balls.filter((current) => (
      current.active
      && !current.isCue
      && (!group || groupOf(current.number) === group)
    )).length;
  }

  function findCueSpot(balls) {
    const candidates = [
      { x: 220, y: 300 },
      { x: 180, y: 300 },
      { x: 260, y: 300 },
      { x: 220, y: 240 },
      { x: 220, y: 360 },
      { x: 140, y: 300 },
      { x: 300, y: 300 }
    ];
    const minimum = TABLE.ballRadius * 2 + 4;

    for (let index = 0; index < candidates.length; index += 1) {
      const spot = candidates[index];
      const clear = balls.every((current) => (
        !current.active
        || current.isCue
        || Math.hypot(current.x - spot.x, current.y - spot.y) >= minimum
      ));
      if (clear) {
        return spot;
      }
    }
    return candidates[0];
  }

  function respawnCue(balls) {
    const cue = balls.find((current) => current.isCue);
    const spot = findCueSpot(balls);
    cue.x = spot.x;
    cue.y = spot.y;
    cue.vx = 0;
    cue.vy = 0;
    cue.active = true;
    return cue;
  }

  function raycast(balls, cue, angle) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const radius = TABLE.ballRadius;
    let best = Infinity;
    let hitBall = null;

    for (let index = 0; index < balls.length; index += 1) {
      const current = balls[index];
      if (!current.active || current.isCue) {
        continue;
      }
      const ox = current.x - cue.x;
      const oy = current.y - cue.y;
      const projection = ox * dx + oy * dy;
      if (projection <= 0) {
        continue;
      }
      const distanceSquared = ox * ox + oy * oy;
      const perpendicularSquared = distanceSquared - projection * projection;
      const sum = radius * 2;
      if (perpendicularSquared > sum * sum) {
        continue;
      }
      const distance = projection - Math.sqrt(sum * sum - perpendicularSquared);
      if (distance > 0 && distance < best) {
        best = distance;
        hitBall = current;
      }
    }

    const walls = [];
    if (dx > 0) {
      walls.push((TABLE.right - radius - cue.x) / dx);
    } else if (dx < 0) {
      walls.push((TABLE.left + radius - cue.x) / dx);
    }
    if (dy > 0) {
      walls.push((TABLE.bottom - radius - cue.y) / dy);
    } else if (dy < 0) {
      walls.push((TABLE.top + radius - cue.y) / dy);
    }
    walls.forEach((distance) => {
      if (distance > 0 && distance < best) {
        best = distance;
        hitBall = null;
      }
    });

    if (!Number.isFinite(best)) {
      best = 300;
    }

    return {
      x: cue.x + dx * best,
      y: cue.y + dy * best,
      distance: best,
      ball: hitBall
    };
  }

  window.PoolCore = {
    TABLE,
    COLORS,
    CUE_COLOR,
    SHOT_MIN,
    SHOT_MAX,
    createRack,
    groupOf,
    shoot,
    step,
    allStopped,
    ballsLeft,
    findCueSpot,
    respawnCue,
    raycast
  };
})();
