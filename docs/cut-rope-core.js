(function () {
  // Cut the Rope v0.1: three trial levels, rope constraints, swipe cutting. No DOM.
  const W = 720;
  const H = 720;
  const GRAVITY = 1600;
  const CANDY_RADIUS = 20;
  const STAR_RADIUS = 15;
  const MONSTER_RADIUS = 58;
  const CUT_RADIUS = 18;

  const LEVELS = [
    {
      name: 'First drop',
      anchors: [{ x: 360, y: 100 }],
      candy: { x: 360, y: 260 },
      stars: [{ x: 360, y: 380 }, { x: 360, y: 460 }, { x: 360, y: 540 }],
      monster: { x: 360, y: 660 }
    },
    {
      name: 'Double hold',
      anchors: [{ x: 220, y: 110 }, { x: 500, y: 110 }],
      candy: { x: 360, y: 270 },
      stars: [{ x: 220, y: 323 }, { x: 350, y: 500 }, { x: 345, y: 390 }],
      monster: { x: 360, y: 660 }
    },
    {
      name: 'Three ropes',
      anchors: [{ x: 180, y: 120 }, { x: 360, y: 90 }, { x: 540, y: 120 }],
      candy: { x: 420, y: 280 },
      stars: [{ x: 380, y: 330 }, { x: 240, y: 400 }, { x: 350, y: 540 }],
      monster: { x: 420, y: 660 }
    }
  ];

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function create(levelIndex) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const level = LEVELS[index];
    const candy = { x: level.candy.x, y: level.candy.y, vx: 0, vy: 0 };
    const ropes = level.anchors.map((anchor) => ({
      x: anchor.x,
      y: anchor.y,
      length: distance(anchor, candy),
      active: true
    }));
    return {
      levelIndex: index,
      candy,
      ropes,
      stars: level.stars.map((star) => ({ x: star.x, y: star.y, collected: false })),
      monster: { ...level.monster, radius: MONSTER_RADIUS },
      phase: 'ready',
      cuts: 0,
      time: 0
    };
  }

  function segmentIntersectionParams(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y };
    const s = { x: d.x - c.x, y: d.y - c.y };
    const denom = r.x * s.y - r.y * s.x;
    if (Math.abs(denom) < 1e-9) {
      return null;
    }
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / denom;
    const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / denom;
    if (t < 0 || t > 1 || u < 0 || u > 1) {
      return null;
    }
    return { t, u };
  }

  function segmentIntersection(a, b, c, d) {
    return Boolean(segmentIntersectionParams(a, b, c, d));
  }

  function pointSegmentProjection(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) {
      return {
        x: a.x,
        y: a.y,
        t: 0,
        distance: Math.hypot(point.x - a.x, point.y - a.y)
      };
    }
    let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
    t = Math.max(0, Math.min(1, t));
    const x = a.x + t * dx;
    const y = a.y + t * dy;
    return {
      x,
      y,
      t,
      distance: Math.hypot(point.x - x, point.y - y)
    };
  }

  function pointSegmentDistance(point, a, b) {
    return pointSegmentProjection(point, a, b).distance;
  }

  // Cuts near the candy knot or the anchor pin do not count: the player has to
  // swipe through the rope itself.
  function canCutAt(point, rope, candy) {
    return distance(point, candy) > CANDY_RADIUS + 4
      && distance(point, rope) > 10;
  }

  function cutSegment(state, from, to) {
    let cuts = 0;
    state.ropes.forEach((rope) => {
      if (!rope.active) {
        return;
      }
      const hit = segmentIntersectionParams(from, to, rope, state.candy);
      if (!hit) {
        return;
      }
      const point = {
        x: rope.x + (state.candy.x - rope.x) * hit.u,
        y: rope.y + (state.candy.y - rope.y) * hit.u
      };
      if (!canCutAt(point, rope, state.candy)) {
        return;
      }
      rope.active = false;
      cuts += 1;
    });
    if (cuts > 0) {
      state.cuts += cuts;
      if (state.phase === 'ready') {
        state.phase = 'playing';
      }
    }
    return cuts;
  }

  function cutAt(state, point) {
    let cuts = 0;
    state.ropes.forEach((rope) => {
      if (!rope.active) {
        return;
      }
      const projection = pointSegmentProjection(point, rope, state.candy);
      if (projection.distance > CUT_RADIUS || !canCutAt(projection, rope, state.candy)) {
        return;
      }
      rope.active = false;
      cuts += 1;
    });
    if (cuts > 0) {
      state.cuts += cuts;
      if (state.phase === 'ready') {
        state.phase = 'playing';
      }
    }
    return cuts;
  }

  function collectStars(state) {
    state.stars.forEach((star) => {
      if (!star.collected && distance(state.candy, star) < CANDY_RADIUS + STAR_RADIUS) {
        star.collected = true;
      }
    });
  }

  function applyRopes(state) {
    const candy = state.candy;
    for (let pass = 0; pass < 5; pass += 1) {
      state.ropes.forEach((rope) => {
        if (!rope.active) {
          return;
        }
        const dx = candy.x - rope.x;
        const dy = candy.y - rope.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= rope.length || dist === 0) {
          return;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        candy.x = rope.x + nx * rope.length;
        candy.y = rope.y + ny * rope.length;
        const radial = candy.vx * nx + candy.vy * ny;
        if (radial > 0) {
          candy.vx -= radial * nx;
          candy.vy -= radial * ny;
        }
      });
    }
  }

  function step(state, dt) {
    if (state.phase !== 'playing') {
      return { won: state.phase === 'won', lost: state.phase === 'lost', cut: false };
    }

    state.time += dt;
    const candy = state.candy;
    candy.vy += GRAVITY * dt;
    candy.vx *= 0.999;
    candy.vy *= 0.999;
    candy.x += candy.vx * dt;
    candy.y += candy.vy * dt;
    applyRopes(state);
    collectStars(state);

    if (distance(candy, state.monster) < state.monster.radius) {
      state.phase = 'won';
      candy.vx = 0;
      candy.vy = 0;
      return { won: true, lost: false, cut: false };
    }
    if (candy.y > H + 80 || candy.x < -100 || candy.x > W + 100) {
      state.phase = 'lost';
      return { won: false, lost: true, cut: false };
    }
    return { won: false, lost: false, cut: false };
  }

  function reset(state) {
    return create(state.levelIndex);
  }

  function loadLevel(index) {
    return create(index);
  }

  function collectedStars(state) {
    return state.stars.filter((star) => star.collected).length;
  }

  function activeRopes(state) {
    return state.ropes.filter((rope) => rope.active).length;
  }

  window.CutRopeCore = {
    W,
    H,
    GRAVITY,
    CANDY_RADIUS,
    STAR_RADIUS,
    MONSTER_RADIUS,
    CUT_RADIUS,
    LEVELS,
    create,
    reset,
    loadLevel,
    cutSegment,
    cutAt,
    step,
    collectedStars,
    activeRopes,
    segmentIntersection,
    pointSegmentDistance
  };
})();
