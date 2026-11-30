(function () {
  // Pool AI v0.1: aimed pot search with a safety fallback. No DOM.
  const Core = window.PoolCore;
  if (!Core) {
    return;
  }

  function distanceToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) {
      return Math.hypot(px - x1, py - y1);
    }
    let t = ((px - x1) * dx + (py - y1) * dy) / lengthSquared;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function pathClear(balls, from, to, ignore) {
    const clearance = Core.TABLE.ballRadius * 2 - 1;
    for (let index = 0; index < balls.length; index += 1) {
      const current = balls[index];
      if (!current.active || current === ignore || current === from.ball || current.isCue) {
        continue;
      }
      if (distanceToSegment(current.x, current.y, from.x, from.y, to.x, to.y) < clearance) {
        return false;
      }
    }
    return true;
  }

  function groupTargets(balls, group) {
    if (group === 'eight') {
      return balls.filter((current) => current.active && !current.isCue && current.number === 8);
    }
    return balls.filter((current) => (
      current.active
      && !current.isCue
      && Core.groupOf(current.number) === group
    ));
  }

  function chooseShot(balls, options) {
    const settings = options || {};
    const cue = balls.find((current) => current.isCue);
    if (!cue || !cue.active) {
      return null;
    }

    let group = settings.group;
    if (!group || (group !== 'eight' && groupTargets(balls, group).length === 0)) {
      group = groupTargets(balls, 'eight').length > 0 ? 'eight' : null;
    }

    const targets = group ? groupTargets(balls, group) : [];
    let best = null;
    const radius = Core.TABLE.ballRadius;

    targets.forEach((target) => {
      Core.TABLE.pockets.forEach((pocket) => {
        const pocketDx = pocket.x - target.x;
        const pocketDy = pocket.y - target.y;
        const pocketDistance = Math.hypot(pocketDx, pocketDy);
        if (pocketDistance < radius) {
          return;
        }

        const ux = pocketDx / pocketDistance;
        const uy = pocketDy / pocketDistance;
        const ghost = {
          x: target.x - ux * radius * 2,
          y: target.y - uy * radius * 2
        };

        if (ghost.x < Core.TABLE.left + radius
          || ghost.x > Core.TABLE.right - radius
          || ghost.y < Core.TABLE.top + radius
          || ghost.y > Core.TABLE.bottom - radius) {
          return;
        }

        const cueDx = ghost.x - cue.x;
        const cueDy = ghost.y - cue.y;
        const cueDistance = Math.hypot(cueDx, cueDy);
        if (cueDistance < radius) {
          return;
        }
        const aimX = cueDx / cueDistance;
        const aimY = cueDy / cueDistance;
        const cut = aimX * ux + aimY * uy;
        if (cut < 0.18) {
          return;
        }

        if (!pathClear(balls, { x: cue.x, y: cue.y, ball: cue }, ghost, target)) {
          return;
        }
        if (!pathClear(balls, { x: target.x, y: target.y, ball: target }, pocket, cue)) {
          return;
        }

        const centerBonus = group === 'eight' ? 24 : 0;
        const score = cut * 120
          + 90
          - cueDistance * 0.07
          - pocketDistance * 0.09
          + centerBonus;

        const power = Math.max(
          0.35,
          Math.min(0.92, 0.42 + (cueDistance + pocketDistance) / 1800 + (1 - cut) * 0.15)
        );

        if (!best || score > best.score) {
          best = {
            angle: Math.atan2(cueDy, cueDx),
            power,
            target: target.number,
            pocket: { x: pocket.x, y: pocket.y },
            score,
            safety: false
          };
        }
      });
    });

    if (best) {
      return best;
    }

    // No clean pot: hit the nearest legal target and let the table decide.
    let safest = null;
    targets.forEach((target) => {
      const dx = target.x - cue.x;
      const dy = target.y - cue.y;
      const distance = Math.hypot(dx, dy);
      if (!safest || distance < safest.distance) {
        safest = {
          angle: Math.atan2(dy, dx),
          power: 0.38,
          target: target.number,
          pocket: null,
          score: 0,
          safety: true,
          distance
        };
      }
    });

    if (safest) {
      return safest;
    }

    return {
      angle: 0,
      power: 0.35,
      target: null,
      pocket: null,
      score: 0,
      safety: true
    };
  }

  window.PoolAI = {
    chooseShot
  };
})();
