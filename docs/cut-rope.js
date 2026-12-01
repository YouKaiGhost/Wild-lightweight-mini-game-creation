(function () {
  const Core = window.CutRopeCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('cutrope-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('cutrope-overlay');
  const overlayTitle = document.getElementById('cutrope-overlay-title');
  const overlayText = document.getElementById('cutrope-overlay-text');
  const overlayNext = document.getElementById('cutrope-overlay-next');
  const statusDot = document.getElementById('cutrope-status-dot');
  const statusText = document.getElementById('cutrope-status-text');
  const levelLabel = document.getElementById('cutrope-level');
  const starsEl = document.getElementById('cutrope-stars');
  const cutsEl = document.getElementById('cutrope-cuts');
  const ropesEl = document.getElementById('cutrope-ropes');
  const prevButton = document.getElementById('cutrope-prev');
  const nextButton = document.getElementById('cutrope-level-next');
  const resetButton = document.getElementById('cutrope-reset');

  const W = Core.W;
  const H = Core.H;
  const AMBIENT = [];
  let ambientSeed = 7123;
  for (let index = 0; index < 56; index += 1) {
    ambientSeed = (ambientSeed * 16807) % 2147483647;
    const x = (ambientSeed / 2147483647) * W;
    ambientSeed = (ambientSeed * 16807) % 2147483647;
    const y = 28 + (ambientSeed / 2147483647) * 590;
    ambientSeed = (ambientSeed * 16807) % 2147483647;
    AMBIENT.push({
      x,
      y,
      r: 0.7 + (ambientSeed / 2147483647) * 1.7,
      phase: (ambientSeed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    core: Core.create(0),
    pointer: null,
    trail: null,
    cutter: { x: W / 2, y: 180, visible: false },
    sparks: [],
    overlayShown: false,
    clock: 0,
    dpr: 1
  };
  state.cutter = defaultCutter(state.core);

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function defaultCutter(core) {
    const rope = core.ropes.find((item) => item.active) || core.ropes[0];
    if (!rope) {
      return { x: core.candy.x, y: core.candy.y - 80, visible: false };
    }
    return {
      x: (rope.x + core.candy.x) / 2,
      y: (rope.y + core.candy.y) / 2,
      visible: false
    };
  }

  function collectedText() {
    return `${Core.collectedStars(state.core)} / ${state.core.stars.length}`;
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('cutrope.wonStatus');
    }
    if (state.core.phase === 'lost') {
      return t('cutrope.lostStatus');
    }
    if (state.core.phase === 'ready') {
      return t('cutrope.ready');
    }
    const active = Core.activeRopes(state.core);
    if (active === 0) {
      return t('cutrope.noRopesStatus');
    }
    if (active === 1) {
      return t('cutrope.playingOne');
    }
    return format(t('cutrope.playingMany'), { ropes: active });
  }

  function renderHUD() {
    const core = state.core;
    starsEl.textContent = collectedText();
    cutsEl.textContent = String(core.cuts);
    ropesEl.textContent = String(Core.activeRopes(core));
    levelLabel.textContent = format(t('cutrope.levelLabel'), {
      level: core.levelIndex + 1,
      total: Core.LEVELS.length
    });
    statusDot.className = `cutrope-status-dot ${core.phase}`;
    statusText.textContent = statusMessage();
    prevButton.disabled = core.levelIndex === 0;
    nextButton.disabled = core.levelIndex === Core.LEVELS.length - 1;
    canvas.setAttribute('aria-busy', core.phase === 'won' || core.phase === 'lost' ? 'true' : 'false');
  }

  function renderOverlay() {
    const core = state.core;
    const done = core.phase === 'won' || core.phase === 'lost';
    if (!done) {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    const total = core.stars.length;
    const stars = Core.collectedStars(core);
    if (core.phase === 'won') {
      overlayTitle.textContent = stars === total ? t('cutrope.perfectTitle') : t('cutrope.wonTitle');
      overlayText.textContent = format(
        t(stars === total ? 'cutrope.perfectText' : 'cutrope.wonText'),
        { stars, total, cuts: core.cuts }
      );
      overlayNext.textContent = core.levelIndex === Core.LEVELS.length - 1
        ? t('cutrope.playAgain')
        : t('cutrope.nextLevel');
    } else {
      overlayTitle.textContent = t('cutrope.lostTitle');
      overlayText.textContent = t('cutrope.lostText');
      overlayNext.textContent = t('cutrope.retryLevel');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function refresh() {
    renderHUD();
    renderOverlay();
    draw();
  }

  function loadLevel(index, focus) {
    state.core = Core.loadLevel(index);
    state.pointer = null;
    state.trail = null;
    state.sparks = [];
    state.cutter = defaultCutter(state.core);
    state.overlayShown = false;
    refresh();
    if (focus !== false) {
      canvas.focus({ preventScroll: true });
    }
  }

  function resetLevel() {
    loadLevel(state.core.levelIndex);
  }

  function changeLevel(delta) {
    const next = Math.max(0, Math.min(Core.LEVELS.length - 1, state.core.levelIndex + delta));
    if (next === state.core.levelIndex) {
      return;
    }
    loadLevel(next);
  }

  function overlayAction() {
    if (state.core.phase === 'won') {
      if (state.core.levelIndex >= Core.LEVELS.length - 1) {
        loadLevel(0);
      } else {
        loadLevel(state.core.levelIndex + 1);
      }
      return;
    }
    if (state.core.phase === 'lost') {
      resetLevel();
    }
  }

  function addBurst(point, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 150;
      const life = 0.34 + Math.random() * 0.38;
      state.sparks.push({
        x: point.x,
        y: point.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        gravity: 130,
        size: 2 + Math.random() * 3,
        color,
        life,
        maxLife: life
      });
    }
  }

  function updateEffects(dt) {
    if (state.trail) {
      state.trail.life -= dt;
      if (state.trail.life <= 0) {
        state.trail = null;
      }
    }
    state.sparks.forEach((spark) => {
      spark.life -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += spark.gravity * dt;
      spark.vx *= 0.985;
      spark.size *= 0.994;
    });
    state.sparks = state.sparks.filter((spark) => spark.life > 0);
  }

  function cutWithPoint(point) {
    const cuts = Core.cutAt(state.core, point);
    if (cuts > 0) {
      addBurst(point, '#f6d365', 10);
      refresh();
    }
    return cuts;
  }

  function cutWithSegment(from, to) {
    const cuts = Core.cutSegment(state.core, from, to);
    if (cuts > 0) {
      addBurst(to, '#f6d365', 9);
      refresh();
    }
    return cuts;
  }

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H
    };
  }

  function trimTrail(points) {
    return points.slice(Math.max(0, points.length - 20));
  }

  function drawBackdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#12382b');
    sky.addColorStop(0.55, '#0a2119');
    sky.addColorStop(1, '#05110d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const halo = ctx.createRadialGradient(W / 2, 210, 20, W / 2, 210, 520);
    halo.addColorStop(0, 'rgba(246, 211, 101, 0.12)');
    halo.addColorStop(0.5, 'rgba(101, 229, 239, 0.045)');
    halo.addColorStop(1, 'rgba(5, 17, 13, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#c7f36b';
    drawLeaf(44, 114, 2.2, -0.55);
    drawLeaf(674, 176, 2.7, 0.65);
    drawLeaf(40, 610, 2.5, 2.6);
    drawLeaf(684, 570, 2.2, -2.5);
    ctx.restore();

    AMBIENT.forEach((speck) => {
      const twinkle = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(state.clock * 1.2 + speck.phase));
      ctx.beginPath();
      ctx.arc(speck.x, speck.y, speck.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(246, 241, 220, ${twinkle})`;
      ctx.fill();
    });

    const floor = ctx.createRadialGradient(360, 668, 24, 360, 668, 240);
    floor.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
    floor.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 500, W, 220);

    ctx.strokeStyle = 'rgba(199, 243, 107, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, 684, 254, Math.PI * 1.13, Math.PI * 1.87);
    ctx.stroke();
  }

  function drawLeaf(x, y, scale, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(18, -16, 36, -12, 46, 4);
    ctx.bezierCurveTo(30, 14, 12, 13, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  function traceStar(x, y, outer, inner, rotation) {
    ctx.beginPath();
    for (let index = 0; index < 10; index += 1) {
      const angle = rotation + (index * Math.PI) / 5;
      const radius = index % 2 === 0 ? outer : inner;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  }

  function drawStars() {
    state.core.stars.forEach((star, index) => {
      if (star.collected) {
        return;
      }
      const pulse = 1 + Math.sin(state.clock * 3.2 + index * 1.7) * 0.06;
      ctx.save();
      ctx.translate(star.x, star.y);
      ctx.scale(pulse, pulse);
      ctx.rotate(Math.sin(state.clock * 1.4 + index) * 0.12);
      ctx.shadowColor = 'rgba(246, 211, 101, 0.8)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#f6d365';
      traceStar(0, 0, Core.STAR_RADIUS + 3, (Core.STAR_RADIUS + 3) * 0.43, -Math.PI / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#9a6510';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 249, 214, 0.9)';
      ctx.beginPath();
      ctx.arc(-4, -5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawAnchorsAndRopes() {
    state.core.ropes.forEach((rope) => {
      if (rope.active) {
        const candy = state.core.candy;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(rope.x + 2, rope.y + 3);
        ctx.lineTo(candy.x + 2, candy.y + 3);
        ctx.stroke();

        ctx.strokeStyle = '#c18b50';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(rope.x, rope.y);
        ctx.lineTo(candy.x, candy.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 232, 184, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.moveTo(rope.x, rope.y);
        ctx.lineTo(candy.x, candy.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#d7a45f';
      ctx.beginPath();
      ctx.arc(rope.x, rope.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#5b3a1b';
      ctx.beginPath();
      ctx.arc(rope.x, rope.y, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 245, 212, 0.8)';
      ctx.beginPath();
      ctx.arc(rope.x - 2.6, rope.y - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawCandy() {
    const candy = state.core.candy;
    const won = state.core.phase === 'won';
    const lost = state.core.phase === 'lost';
    if (lost && (candy.y > H + 50 || candy.x < -60 || candy.x > W + 60)) {
      return;
    }
    const cx = won ? state.core.monster.x : candy.x;
    const cy = won ? state.core.monster.y + 7 : candy.y;
    const speedAngle = Math.max(-0.6, Math.min(0.6, candy.vx / 700));
    const angle = won ? Math.sin(state.clock * 9) * 0.08 : speedAngle + Math.sin(state.clock * 2.7) * 0.05;
    const scale = won ? 0.86 : 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.shadowColor = 'rgba(228, 87, 46, 0.5)';
    ctx.shadowBlur = 16;

    ctx.fillStyle = '#d94d2c';
    ctx.beginPath();
    ctx.moveTo(-15, -5);
    ctx.quadraticCurveTo(-28, -16, -32, -8);
    ctx.quadraticCurveTo(-26, 0, -32, 9);
    ctx.quadraticCurveTo(-23, 13, -15, 6);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(15, -5);
    ctx.quadraticCurveTo(28, -16, 32, -8);
    ctx.quadraticCurveTo(26, 0, 32, 9);
    ctx.quadraticCurveTo(23, 13, 15, 6);
    ctx.closePath();
    ctx.fill();

    const body = ctx.createLinearGradient(-12, -16, 12, 18);
    body.addColorStop(0, '#ffc35c');
    body.addColorStop(0.5, '#f2913b');
    body.addColorStop(1, '#e4572e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8f3b20';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 248, 214, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-1, 0, 11, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 253, 235, 0.88)';
    ctx.beginPath();
    ctx.ellipse(-6, -6, 4.5, 3.1, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8f3b20';
    ctx.beginPath();
    ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMonster() {
    const monster = state.core.monster;
    const phase = state.core.phase;
    const won = phase === 'won';
    const lost = phase === 'lost';
    const bob = Math.sin(state.clock * 2.1) * 3;
    const chew = won ? 1 + Math.sin(state.clock * 17) * 0.035 : 1;
    const faceLook = lost ? { x: 0, y: 3 } : {
      x: Math.max(-4, Math.min(4, (state.core.candy.x - monster.x) / 80)),
      y: Math.max(-3, Math.min(3, (state.core.candy.y - monster.y) / 100))
    };

    ctx.save();
    ctx.translate(monster.x, monster.y + bob);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 48, 66, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Leaf-shaped ears keep the little monster original and forest-like.
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * 27, -47);
      ctx.rotate(side * -0.58);
      const ear = ctx.createLinearGradient(0, -34, 0, 4);
      ear.addColorStop(0, '#b5e265');
      ear.addColorStop(1, '#5b9637');
      ctx.fillStyle = ear;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-13, -12, -13, -34, 0, -43);
      ctx.bezierCurveTo(13, -34, 13, -12, 0, 4);
      ctx.fill();
      ctx.strokeStyle = '#315c27';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(238, 255, 184, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(0, -33);
      ctx.stroke();
      ctx.restore();
    });

    ctx.scale(chew, chew);
    const body = ctx.createLinearGradient(0, -62, 0, 64);
    body.addColorStop(0, '#a6d957');
    body.addColorStop(0.55, '#77ae3d');
    body.addColorStop(1, '#4f822e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 55, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#315c27';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#507f2d';
    ctx.beginPath();
    ctx.ellipse(-34, 46, 20, 11, -0.18, 0, Math.PI * 2);
    ctx.ellipse(34, 46, 20, 11, 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(199, 243, 107, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-27, -31, 18, 11, -0.5, 0, Math.PI * 2);
    ctx.fill();

    if (won) {
      ctx.strokeStyle = '#24311d';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-22, -16, 10, Math.PI * 0.08, Math.PI * 0.92);
      ctx.arc(22, -16, 10, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
    } else {
      [-1, 1].forEach((side) => {
        ctx.fillStyle = '#f7f1e3';
        ctx.beginPath();
        ctx.ellipse(side * 22, -17, 12.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(49, 92, 39, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#1d2a18';
        ctx.beginPath();
        ctx.arc(side * 22 + faceLook.x, -17 + faceLook.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.beginPath();
        ctx.arc(side * 22 + faceLook.x - 1.8, -19 + faceLook.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.fillStyle = 'rgba(228, 87, 46, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-40, 13, 11, 6, -0.2, 0, Math.PI * 2);
    ctx.ellipse(40, 13, 11, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();

    if (lost) {
      ctx.strokeStyle = '#24311d';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 38, 17, Math.PI * 1.13, Math.PI * 1.87);
      ctx.stroke();
    } else if (won) {
      ctx.fillStyle = '#3c2119';
      ctx.beginPath();
      ctx.ellipse(0, 21, 23, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f28092';
      ctx.beginPath();
      ctx.ellipse(0, 29, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#3c2119';
      ctx.beginPath();
      ctx.ellipse(0, 25, 25, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f28092';
      ctx.beginPath();
      ctx.ellipse(0, 35, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7f1e3';
      ctx.fillRect(-18, 8, 8, 7);
      ctx.fillRect(10, 8, 8, 7);
    }

    ctx.restore();
  }

  function drawTrail() {
    const points = state.pointer ? state.pointer.points : (state.trail ? state.trail.points : null);
    if (!points || points.length < 2) {
      return;
    }
    const lifeRatio = state.pointer ? 1 : Math.max(0, state.trail.life / state.trail.maxLife);
    const trimmed = trimTrail(points);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let index = 1; index < trimmed.length; index += 1) {
      const ratio = index / trimmed.length;
      ctx.strokeStyle = `rgba(255, 247, 204, ${0.18 + ratio * 0.62 * lifeRatio})`;
      ctx.lineWidth = 2 + ratio * 3;
      ctx.shadowColor = 'rgba(246, 211, 101, 0.65)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(trimmed[index - 1].x, trimmed[index - 1].y);
      ctx.lineTo(trimmed[index].x, trimmed[index].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSparks() {
    state.sparks.forEach((spark) => {
      const alpha = Math.max(0, spark.life / spark.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = spark.color;
      ctx.shadowColor = spark.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, Math.max(0.4, spark.size), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawCutter() {
    if (!state.cutter.visible || state.core.phase === 'won' || state.core.phase === 'lost') {
      return;
    }
    const { x, y } = state.cutter;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.clock * 0.55);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#f6d365';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let index = 0; index < 4; index += 1) {
      const angle = (index * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 9, Math.sin(angle) * 9);
      ctx.lineTo(Math.cos(angle) * 14, Math.sin(angle) * 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 590);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackdrop();
    drawAnchorsAndRopes();
    drawStars();
    drawMonster();
    drawCandy();
    drawTrail();
    drawSparks();
    drawVignette();
    drawCutter();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixels = Math.round(W * dpr);
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    draw();
  }

  function physicsStep(dt) {
    if (state.core.phase !== 'playing') {
      return;
    }
    const beforeStars = Core.collectedStars(state.core);
    const beforePhase = state.core.phase;
    Core.step(state.core, dt);
    const afterStars = Core.collectedStars(state.core);
    if (afterStars > beforeStars) {
      state.core.stars.forEach((star) => {
        if (star.collected && !star.burst) {
          star.burst = true;
          addBurst(star, '#f6d365', 12);
        }
      });
      renderHUD();
    }
    if (state.core.phase !== beforePhase) {
      if (state.core.phase === 'won') {
        addBurst(state.core.monster, '#c7f36b', 24);
      }
      refresh();
    }
  }

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock += delta;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 20) {
      physicsStep(FIXED_STEP);
      accumulator -= FIXED_STEP;
      steps += 1;
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const point = toCanvas(event);
    state.pointer = {
      id: event.pointerId,
      points: [point],
      last: point,
      moved: false
    };
    state.trail = null;
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
    cutWithPoint(point);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.pointer || state.pointer.id !== event.pointerId) {
      return;
    }
    event.preventDefault();
    const point = toCanvas(event);
    const last = state.pointer.last;
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.4) {
      return;
    }
    if (Math.hypot(point.x - last.x, point.y - last.y) > 2) {
      state.pointer.moved = true;
    }
    cutWithSegment(last, point);
    state.pointer.last = point;
    state.pointer.points = trimTrail(state.pointer.points.concat(point));
  });

  function finishPointer(event) {
    if (!state.pointer || state.pointer.id !== event.pointerId) {
      return;
    }
    const point = toCanvas(event);
    const pointer = state.pointer;
    if (Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y) > 0.4) {
      cutWithSegment(pointer.last, point);
      pointer.points = trimTrail(pointer.points.concat(point));
      if (Math.hypot(point.x - pointer.points[0].x, point.y - pointer.points[0].y) > 4) {
        pointer.moved = true;
      }
    }
    if (!pointer.moved) {
      cutWithPoint(point);
    }
    state.trail = {
      points: pointer.points.slice(),
      life: 0.28,
      maxLife: 0.28
    };
    state.pointer = null;
    if (canvas.releasePointerCapture && canvas.hasPointerCapture
      && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', (event) => {
    if (!state.pointer || state.pointer.id !== event.pointerId) {
      return;
    }
    state.trail = {
      points: state.pointer.points.slice(),
      life: 0.2,
      maxLife: 0.2
    };
    state.pointer = null;
  });

  function moveCutter(dx, dy) {
    state.cutter.visible = true;
    state.cutter.x = Math.max(22, Math.min(W - 22, state.cutter.x + dx));
    state.cutter.y = Math.max(22, Math.min(H - 22, state.cutter.y + dy));
    draw();
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    const gameDone = state.core.phase === 'won' || state.core.phase === 'lost';

    if (!gameDone && (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright')) {
      event.preventDefault();
      moveCutter(
        key === 'arrowright' ? 28 : (key === 'arrowleft' ? -28 : 0),
        key === 'arrowdown' ? 28 : (key === 'arrowup' ? -28 : 0)
      );
      return;
    }
    if (!gameDone && event.code === 'Space') {
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        state.cutter.visible = true;
        cutWithPoint(state.cutter);
        draw();
      }
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      resetLevel();
      return;
    }
    if (key === '[' && !event.repeat) {
      event.preventDefault();
      changeLevel(-1);
      return;
    }
    if (key === ']' && !event.repeat) {
      event.preventDefault();
      changeLevel(1);
    }
  });

  prevButton.addEventListener('click', () => changeLevel(-1));
  nextButton.addEventListener('click', () => changeLevel(1));
  resetButton.addEventListener('click', resetLevel);
  overlayNext.addEventListener('click', overlayAction);

  document.addEventListener('languagechange', () => {
    refresh();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  renderHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
