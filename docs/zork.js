(function () {
  const Core = window.ZorkCore;
  if (!Core) {
    return;
  }

  const sceneCanvas = document.getElementById('zork-canvas');
  const mapCanvas = document.getElementById('zork-map');
  if (!sceneCanvas || !mapCanvas) {
    return;
  }

  const sceneCtx = sceneCanvas.getContext('2d');
  const mapCtx = mapCanvas.getContext('2d');
  const roomTitleEl = document.getElementById('zork-room-title');
  const roomStateEl = document.getElementById('zork-room-state');
  const journey = document.getElementById('zork-journey');
  const journeyTitle = document.getElementById('zork-journey-title');
  const journeyText = document.getElementById('zork-journey-text');
  const journeyNext = document.getElementById('zork-journey-next');
  const logEl = document.getElementById('zork-log');
  const form = document.getElementById('zork-form');
  const input = document.getElementById('zork-input');
  const submitButton = document.getElementById('zork-submit');
  const statusDot = document.getElementById('zork-status-dot');
  const statusText = document.getElementById('zork-status-text');
  const turnsEl = document.getElementById('zork-turns');
  const itemsEl = document.getElementById('zork-items');
  const lampEl = document.getElementById('zork-lamp');
  const bestEl = document.getElementById('zork-best');
  const inventoryEl = document.getElementById('zork-inventory');
  const inventoryCountEl = document.getElementById('zork-inventory-count');
  const mapRoomsEl = document.getElementById('zork-map-rooms');
  const newButton = document.getElementById('zork-new');
  const commandButtons = Array.from(document.querySelectorAll('[data-zork-command]'));

  const W = 720;
  const H = 280;
  const MAP_W = 320;
  const MAP_H = 220;
  const STORAGE_KEY = 'wlmg-zork-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    mapDpr: 1,
    lastPhase: null,
    logLang: null,
    logLength: 0
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, String(state.best));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function syncBest() {
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function formatEntry(entry) {
    const values = {};
    const separator = t('zork.listSeparator');
    Object.entries(entry.values || {}).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        values[key] = value.map((item) => t(item)).join(separator);
      } else if (typeof value === 'string' && value.startsWith('zork.')) {
        values[key] = t(value);
      } else {
        values[key] = value;
      }
    });
    return format(t(entry.key), values);
  }

  function setupCanvases() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    state.mapDpr = dpr;
    const sceneW = Math.round(W * dpr);
    const sceneH = Math.round(H * dpr);
    if (sceneCanvas.width !== sceneW || sceneCanvas.height !== sceneH) {
      sceneCanvas.width = sceneW;
      sceneCanvas.height = sceneH;
    }
    const mapW = Math.round(MAP_W * dpr);
    const mapH = Math.round(MAP_H * dpr);
    if (mapCanvas.width !== mapW || mapCanvas.height !== mapH) {
      mapCanvas.width = mapW;
      mapCanvas.height = mapH;
    }
    sceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawBackdrop() {
    const background = sceneCtx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#171021');
    background.addColorStop(0.55, '#100b18');
    background.addColorStop(1, '#06040b');
    sceneCtx.fillStyle = background;
    sceneCtx.fillRect(0, 0, W, H);

    sceneCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let index = 0; index < 40; index += 1) {
      const x = (index * 137 + 43) % W;
      const y = (index * 79 + 19) % H;
      sceneCtx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawRockWall(side) {
    sceneCtx.save();
    sceneCtx.fillStyle = side === 'left' ? 'rgba(43, 31, 54, 0.72)' : 'rgba(35, 25, 45, 0.72)';
    sceneCtx.beginPath();
    if (side === 'left') {
      sceneCtx.moveTo(0, 0);
      sceneCtx.lineTo(120, 0);
      sceneCtx.lineTo(98, 54);
      sceneCtx.lineTo(128, 108);
      sceneCtx.lineTo(86, 164);
      sceneCtx.lineTo(118, 222);
      sceneCtx.lineTo(84, H);
      sceneCtx.lineTo(0, H);
    } else {
      sceneCtx.moveTo(W, 0);
      sceneCtx.lineTo(W - 116, 0);
      sceneCtx.lineTo(W - 92, 58);
      sceneCtx.lineTo(W - 126, 112);
      sceneCtx.lineTo(W - 84, 170);
      sceneCtx.lineTo(W - 116, 228);
      sceneCtx.lineTo(W - 86, H);
      sceneCtx.lineTo(W, H);
    }
    sceneCtx.closePath();
    sceneCtx.fill();
    sceneCtx.restore();
  }

  function drawLampGlow() {
    const glow = sceneCtx.createRadialGradient(340, 160, 16, 340, 160, 260);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.28)');
    glow.addColorStop(0.4, 'rgba(255, 180, 80, 0.12)');
    glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    sceneCtx.fillStyle = glow;
    sceneCtx.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const vignette = sceneCtx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 430);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    sceneCtx.fillStyle = vignette;
    sceneCtx.fillRect(0, 0, W, H);
  }

  function drawTrailhead() {
    const sky = sceneCtx.createLinearGradient(0, 0, 0, 190);
    sky.addColorStop(0, '#f6c453');
    sky.addColorStop(0.55, '#f7dfa5');
    sky.addColorStop(1, '#f3e7c9');
    sceneCtx.fillStyle = sky;
    sceneCtx.fillRect(0, 0, W, 190);

    const sun = sceneCtx.createRadialGradient(620, 62, 6, 620, 62, 90);
    sun.addColorStop(0, 'rgba(255, 250, 205, 0.95)');
    sun.addColorStop(0.5, 'rgba(255, 236, 160, 0.32)');
    sun.addColorStop(1, 'rgba(255, 236, 160, 0)');
    sceneCtx.fillStyle = sun;
    sceneCtx.fillRect(520, 0, 200, 170);
    sceneCtx.fillStyle = '#fff2b0';
    sceneCtx.beginPath();
    sceneCtx.arc(620, 62, 22, 0, Math.PI * 2);
    sceneCtx.fill();

    sceneCtx.fillStyle = '#b7a48a';
    sceneCtx.beginPath();
    sceneCtx.moveTo(0, 190);
    sceneCtx.lineTo(80, 150);
    sceneCtx.lineTo(160, 178);
    sceneCtx.lineTo(250, 138);
    sceneCtx.lineTo(350, 184);
    sceneCtx.lineTo(450, 146);
    sceneCtx.lineTo(540, 182);
    sceneCtx.lineTo(620, 156);
    sceneCtx.lineTo(720, 184);
    sceneCtx.lineTo(720, 206);
    sceneCtx.lineTo(0, 206);
    sceneCtx.closePath();
    sceneCtx.fill();

    const ground = sceneCtx.createLinearGradient(0, 190, 0, H);
    ground.addColorStop(0, '#c9a96f');
    ground.addColorStop(1, '#8d6b44');
    sceneCtx.fillStyle = ground;
    sceneCtx.fillRect(0, 190, W, H - 190);

    for (let index = 0; index < 6; index += 1) {
      const x = 50 + index * 104;
      const height = 54 + (index % 3) * 18;
      sceneCtx.fillStyle = '#3c5b45';
      sceneCtx.beginPath();
      sceneCtx.moveTo(x, 206);
      sceneCtx.lineTo(x - 18, 206);
      sceneCtx.lineTo(x, 206 - height);
      sceneCtx.lineTo(x + 18, 206);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.fillStyle = '#6e4b2f';
      sceneCtx.fillRect(x - 3, 204, 6, 10);
    }

    sceneCtx.fillStyle = '#4a3a34';
    sceneCtx.beginPath();
    sceneCtx.moveTo(330, 238);
    sceneCtx.lineTo(330, 184);
    sceneCtx.quadraticCurveTo(330, 138, 390, 138);
    sceneCtx.quadraticCurveTo(450, 138, 450, 184);
    sceneCtx.lineTo(450, 238);
    sceneCtx.closePath();
    sceneCtx.fill();
    sceneCtx.fillStyle = '#0a0710';
    sceneCtx.beginPath();
    sceneCtx.moveTo(344, 238);
    sceneCtx.lineTo(344, 188);
    sceneCtx.quadraticCurveTo(344, 154, 390, 154);
    sceneCtx.quadraticCurveTo(436, 154, 436, 188);
    sceneCtx.lineTo(436, 238);
    sceneCtx.closePath();
    sceneCtx.fill();

    sceneCtx.strokeStyle = 'rgba(80, 57, 35, 0.55)';
    sceneCtx.lineWidth = 10;
    sceneCtx.beginPath();
    sceneCtx.moveTo(380, H);
    sceneCtx.quadraticCurveTo(350, 240, 388, 214);
    sceneCtx.stroke();
  }

  function drawEcho() {
    drawRockWall('left');
    drawRockWall('right');

    sceneCtx.strokeStyle = 'rgba(199, 243, 107, 0.12)';
    sceneCtx.lineWidth = 2;
    for (let index = 0; index < 4; index += 1) {
      sceneCtx.beginPath();
      sceneCtx.arc(300, 132, 36 + index * 28, -0.9, 0.9);
      sceneCtx.stroke();
    }

    sceneCtx.fillStyle = 'rgba(101, 229, 239, 0.28)';
    sceneCtx.beginPath();
    sceneCtx.moveTo(560, 206);
    sceneCtx.bezierCurveTo(600, 196, 640, 224, 700, 208);
    sceneCtx.lineTo(700, 236);
    sceneCtx.bezierCurveTo(640, 250, 600, 222, 560, 236);
    sceneCtx.closePath();
    sceneCtx.fill();

    sceneCtx.fillStyle = 'rgba(0, 0, 0, 0.66)';
    sceneCtx.beginPath();
    sceneCtx.ellipse(300, 252, 80, 20, 0, 0, Math.PI * 2);
    sceneCtx.fill();
    sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    sceneCtx.lineWidth = 2;
    sceneCtx.beginPath();
    sceneCtx.ellipse(300, 250, 90, 24, 0, 0, Math.PI * 2);
    sceneCtx.stroke();
  }

  function drawStream() {
    drawRockWall('left');
    drawRockWall('right');
    const water = sceneCtx.createLinearGradient(0, 178, 0, H);
    water.addColorStop(0, 'rgba(101, 229, 239, 0.34)');
    water.addColorStop(1, 'rgba(35, 105, 130, 0.5)');
    sceneCtx.fillStyle = water;
    sceneCtx.fillRect(60, 178, W - 120, H - 178);

    for (let index = 0; index < 6; index += 1) {
      sceneCtx.strokeStyle = `rgba(220, 248, 250, ${0.12 + index * 0.03})`;
      sceneCtx.lineWidth = 2;
      sceneCtx.beginPath();
      sceneCtx.moveTo(90, 196 + index * 12);
      sceneCtx.bezierCurveTo(230, 188 + index * 12, 430, 208 + index * 12, 640, 194 + index * 12);
      sceneCtx.stroke();
    }

    [[160, 226, 18], [430, 238, 22], [560, 214, 13]].forEach(([x, y, size]) => {
      sceneCtx.fillStyle = '#4b3a43';
      sceneCtx.beginPath();
      sceneCtx.ellipse(x, y, size, size * 0.55, 0.2, 0, Math.PI * 2);
      sceneCtx.fill();
      sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      sceneCtx.lineWidth = 1;
      sceneCtx.stroke();
    });

    sceneCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let index = 0; index < 5; index += 1) {
      sceneCtx.beginPath();
      sceneCtx.arc(220 + index * 64, 202 + (index % 2) * 14, 1.5, 0, Math.PI * 2);
      sceneCtx.fill();
    }
  }

  function drawGallery() {
    drawRockWall('left');
    drawRockWall('right');

    const crystals = [
      [140, 220, 26, 92, '#65e5ef'],
      [210, 238, 18, 68, '#b197fc'],
      [520, 232, 22, 82, '#8ce99a'],
      [590, 244, 14, 54, '#65e5ef'],
      [440, 250, 12, 42, '#ffd166']
    ];
    crystals.forEach(([x, base, width, height, color]) => {
      sceneCtx.save();
      const glow = sceneCtx.createRadialGradient(x, base - height * 0.4, 4, x, base - height * 0.4, height);
      glow.addColorStop(0, `${color}66`);
      glow.addColorStop(1, `${color}00`);
      sceneCtx.fillStyle = glow;
      sceneCtx.beginPath();
      sceneCtx.arc(x, base - height * 0.4, height, 0, Math.PI * 2);
      sceneCtx.fill();
      sceneCtx.fillStyle = color;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x, base - height);
      sceneCtx.lineTo(x + width, base);
      sceneCtx.lineTo(x - width, base);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      sceneCtx.lineWidth = 1.5;
      sceneCtx.stroke();
      sceneCtx.restore();
    });

    if (state.game.roomItems.gallery && state.game.roomItems.gallery.includes('key')) {
      sceneCtx.save();
      sceneCtx.translate(380, 204);
      sceneCtx.rotate(-0.2);
      sceneCtx.strokeStyle = '#e8e1cd';
      sceneCtx.lineWidth = 5;
      sceneCtx.beginPath();
      sceneCtx.arc(-10, 0, 12, 0, Math.PI * 2);
      sceneCtx.stroke();
      sceneCtx.beginPath();
      sceneCtx.moveTo(2, 0);
      sceneCtx.lineTo(28, 0);
      sceneCtx.moveTo(20, 0);
      sceneCtx.lineTo(20, 9);
      sceneCtx.moveTo(26, 0);
      sceneCtx.lineTo(26, 7);
      sceneCtx.stroke();
      sceneCtx.restore();
    }
  }

  function drawCleft() {
    drawRockWall('left');
    drawRockWall('right');

    sceneCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    sceneCtx.fillRect(100, 0, W - 200, H);
    for (let index = 0; index < 5; index += 1) {
      sceneCtx.fillStyle = index % 2 === 0 ? 'rgba(72, 57, 82, 0.9)' : 'rgba(54, 42, 66, 0.9)';
      sceneCtx.fillRect(250 + index * 20, 130 + index * 22, 220 - index * 18, 18);
    }
    sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    sceneCtx.lineWidth = 2;
    sceneCtx.strokeRect(510, 74, 110, 146);
  }

  function drawDoor() {
    drawRockWall('left');
    drawRockWall('right');

    sceneCtx.fillStyle = '#3b3142';
    sceneCtx.beginPath();
    sceneCtx.roundRect(238, 42, 244, 208, 12);
    sceneCtx.fill();
    sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    sceneCtx.lineWidth = 3;
    sceneCtx.stroke();

    sceneCtx.fillStyle = state.game.vaultUnlocked ? '#5e4f4a' : '#4d3e36';
    sceneCtx.beginPath();
    sceneCtx.roundRect(254, 56, 212, 180, 8);
    sceneCtx.fill();
    sceneCtx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    sceneCtx.lineWidth = 2;
    for (let index = 0; index < 4; index += 1) {
      sceneCtx.beginPath();
      sceneCtx.moveTo(270 + index * 54, 56);
      sceneCtx.lineTo(270 + index * 54, 236);
      sceneCtx.stroke();
    }
    sceneCtx.fillStyle = '#2b2428';
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        sceneCtx.beginPath();
        sceneCtx.arc(276 + col * 42, 86 + row * 42, 3, 0, Math.PI * 2);
        sceneCtx.fill();
      }
    }
    sceneCtx.fillStyle = state.game.vaultUnlocked ? '#8ce99a' : '#cfd6d0';
    sceneCtx.beginPath();
    sceneCtx.arc(430, 146, 12, 0, Math.PI * 2);
    sceneCtx.fill();
    sceneCtx.fillStyle = '#17121c';
    sceneCtx.beginPath();
    sceneCtx.arc(430, 146, 4, 0, Math.PI * 2);
    sceneCtx.fill();
    if (state.game.vaultUnlocked) {
      sceneCtx.fillStyle = 'rgba(199, 243, 107, 0.18)';
      sceneCtx.fillRect(254, 56, 212, 8);
      sceneCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      sceneCtx.fillRect(470, 56, 18, 180);
    }
  }

  function drawVault() {
    drawRockWall('left');
    drawRockWall('right');

    sceneCtx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    sceneCtx.beginPath();
    sceneCtx.ellipse(360, 252, 120, 18, 0, 0, Math.PI * 2);
    sceneCtx.fill();
    sceneCtx.fillStyle = '#4b3a43';
    sceneCtx.beginPath();
    sceneCtx.moveTo(320, 232);
    sceneCtx.lineTo(400, 232);
    sceneCtx.lineTo(382, 180);
    sceneCtx.lineTo(338, 180);
    sceneCtx.closePath();
    sceneCtx.fill();

    if (state.game.roomItems.vault && state.game.roomItems.vault.includes('jewel')) {
      const glow = sceneCtx.createRadialGradient(360, 160, 4, 360, 160, 120);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.5)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      sceneCtx.fillStyle = glow;
      sceneCtx.fillRect(240, 40, 240, 220);
      sceneCtx.fillStyle = '#f2c14e';
      sceneCtx.beginPath();
      sceneCtx.moveTo(360, 130);
      sceneCtx.lineTo(390, 160);
      sceneCtx.lineTo(360, 194);
      sceneCtx.lineTo(330, 160);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      sceneCtx.lineWidth = 2;
      sceneCtx.stroke();
    } else {
      sceneCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      sceneCtx.lineWidth = 2;
      sceneCtx.strokeRect(344, 174, 32, 8);
    }

    for (let index = 0; index < 16; index += 1) {
      sceneCtx.fillStyle = `rgba(255, 255, 255, ${0.08 + (index % 4) * 0.03})`;
      sceneCtx.beginPath();
      sceneCtx.arc((index * 83 + 29) % W, 40 + (index * 47) % 180, 1.2, 0, Math.PI * 2);
      sceneCtx.fill();
    }
  }

  function drawScene() {
    sceneCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    sceneCtx.clearRect(0, 0, W, H);
    if (state.game.room === 'trailhead') {
      drawTrailhead();
    } else {
      drawBackdrop();
      if (state.game.room === 'echo') {
        drawEcho();
      } else if (state.game.room === 'stream') {
        drawStream();
      } else if (state.game.room === 'gallery') {
        drawGallery();
      } else if (state.game.room === 'cleft') {
        drawCleft();
      } else if (state.game.room === 'door') {
        drawDoor();
      } else if (state.game.room === 'vault') {
        drawVault();
      }
      if (state.game.lampLit) {
        drawLampGlow();
      }
      drawVignette();
    }
  }

  function mapPoint(room) {
    return {
      x: 26 + room.x * (MAP_W - 52),
      y: 20 + room.y * (MAP_H - 40)
    };
  }

  function drawMap() {
    mapCtx.setTransform(state.mapDpr, 0, 0, state.mapDpr, 0, 0);
    mapCtx.clearRect(0, 0, MAP_W, MAP_H);
    const background = mapCtx.createLinearGradient(0, 0, 0, MAP_H);
    background.addColorStop(0, 'rgba(17, 12, 26, 0.96)');
    background.addColorStop(1, 'rgba(7, 5, 12, 0.96)');
    mapCtx.fillStyle = background;
    mapCtx.fillRect(0, 0, MAP_W, MAP_H);

    const visited = new Set(Object.keys(state.game.visited));
    const current = state.game.room;
    const edges = [];
    Object.entries(Core.ROOMS).forEach(([id, room]) => {
      Object.entries(room.exits).forEach(([direction, target]) => {
        if (id < target) {
          edges.push({ from: id, to: target, direction });
        }
      });
    });

    edges.forEach(({ from, to }) => {
      const a = mapPoint(Core.ROOMS[from]);
      const b = mapPoint(Core.ROOMS[to]);
      const bothVisited = visited.has(from) && visited.has(to);
      let color = bothVisited ? 'rgba(199, 243, 107, 0.58)' : 'rgba(255, 255, 255, 0.18)';
      if (from === 'door' && to === 'vault' && !state.game.vaultUnlocked) {
        color = 'rgba(228, 87, 46, 0.45)';
      }
      if (from === 'echo' && to === 'cleft' && !state.game.lampLit) {
        color = 'rgba(228, 87, 46, 0.38)';
      }
      mapCtx.strokeStyle = color;
      mapCtx.lineWidth = bothVisited ? 2.5 : 1.4;
      mapCtx.setLineDash(bothVisited ? [] : [4, 5]);
      mapCtx.beginPath();
      mapCtx.moveTo(a.x, a.y);
      mapCtx.lineTo(b.x, b.y);
      mapCtx.stroke();
      mapCtx.setLineDash([]);
    });

    Object.entries(Core.ROOMS).forEach(([id, room]) => {
      const point = mapPoint(room);
      const isCurrent = id === current;
      const isVisited = visited.has(id);
      if (isCurrent) {
        mapCtx.fillStyle = 'rgba(199, 243, 107, 0.2)';
        mapCtx.beginPath();
        mapCtx.arc(point.x, point.y, 16, 0, Math.PI * 2);
        mapCtx.fill();
        mapCtx.fillStyle = '#c7f36b';
        mapCtx.beginPath();
        mapCtx.arc(point.x, point.y, 8, 0, Math.PI * 2);
        mapCtx.fill();
        mapCtx.strokeStyle = 'rgba(7, 5, 12, 0.9)';
        mapCtx.lineWidth = 2;
        mapCtx.stroke();
      } else if (isVisited) {
        mapCtx.fillStyle = 'rgba(140, 233, 154, 0.85)';
        mapCtx.beginPath();
        mapCtx.arc(point.x, point.y, 6, 0, Math.PI * 2);
        mapCtx.fill();
      } else {
        mapCtx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        mapCtx.beginPath();
        mapCtx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        mapCtx.fill();
      }
      const items = state.game.roomItems[id] || [];
      if (isVisited && items.length) {
        mapCtx.fillStyle = '#ffd166';
        mapCtx.beginPath();
        mapCtx.arc(point.x + 10, point.y - 10, 3.4, 0, Math.PI * 2);
        mapCtx.fill();
      }
    });
  }

  function draw() {
    drawScene();
    drawMap();
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('zork.readyStatus');
    }
    if (game.phase === 'won') {
      return t('zork.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('zork.lostStatus');
    }
    if (game.hasTreasure) {
      return format(t('zork.caveInStatus'), { turns: game.caveIn });
    }
    return format(t('zork.playingStatus'), {
      room: t(Core.ROOMS[game.room].titleKey)
    });
  }

  function renderStatus() {
    const game = state.game;
    const room = Core.ROOMS[game.room];
    roomTitleEl.textContent = t(room.titleKey);
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.hasTreasure ? 'danger' : game.phase;
    statusDot.className = `zork-status-dot ${dotPhase}`;
    if (game.phase === 'ready') {
      roomStateEl.textContent = t('zork.lampUnlit');
    } else if (game.phase === 'won') {
      roomStateEl.textContent = t('zork.wonStatus');
    } else if (game.phase === 'lost') {
      roomStateEl.textContent = t('zork.lostStatus');
    } else if (game.hasTreasure) {
      roomStateEl.textContent = format(t('zork.caveInShort'), { turns: game.caveIn });
    } else {
      roomStateEl.textContent = game.lampLit ? t('zork.lampLitShort') : t('zork.lampUnlit');
    }
  }

  function renderStats() {
    const game = state.game;
    turnsEl.textContent = String(game.turns);
    itemsEl.textContent = String(game.inventory.length);
    lampEl.textContent = game.lampLit ? t('zork.lampLitShort') : t('zork.lampUnlit');
    bestEl.textContent = state.best === null
      ? t('zork.bestNone')
      : format(t('zork.bestLine'), { best: state.best });
    const visited = Object.keys(game.visited).length;
    mapRoomsEl.textContent = format(t('zork.mapRooms'), {
      visited,
      total: Object.keys(Core.ROOMS).length
    });
  }

  function renderInventory() {
    inventoryEl.innerHTML = '';
    if (!state.game.inventory.length) {
      const item = document.createElement('li');
      item.className = 'is-empty';
      item.textContent = t('zork.inventoryEmptyShort');
      inventoryEl.appendChild(item);
    } else {
      state.game.inventory.forEach((id) => {
        const item = document.createElement('li');
        item.textContent = t(Core.ITEMS[id].nameKey);
        inventoryEl.appendChild(item);
      });
    }
    inventoryCountEl.textContent = String(state.game.inventory.length);
  }

  function appendLogLine(entry) {
    const line = document.createElement('p');
    line.className = `zork-line is-${entry.kind || 'narration'}`;
    line.textContent = formatEntry(entry);
    logEl.appendChild(line);
  }

  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const reset = state.logLang !== lang || state.logLength > state.game.log.length;
    if (reset) {
      logEl.innerHTML = '';
      state.logLength = 0;
    }
    if (!state.game.log.length) {
      if (!logEl.children.length) {
        const line = document.createElement('p');
        line.className = 'zork-line is-system';
        line.textContent = t('zork.logReady');
        logEl.appendChild(line);
      }
    } else {
      for (let index = state.logLength; index < state.game.log.length; index += 1) {
        appendLogLine(state.game.log[index]);
      }
    }
    state.logLength = state.game.log.length;
    state.logLang = lang;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderJourney() {
    const game = state.game;
    if (game.phase === 'playing') {
      journey.classList.add('is-hidden');
      state.lastPhase = 'playing';
      return;
    }
    journey.classList.remove('is-hidden');
    if (game.phase === 'ready') {
      journeyTitle.textContent = t('zork.readyTitle');
      journeyText.textContent = t('zork.readyText');
      journeyNext.textContent = t('zork.enterCave');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('zork.wonTitle');
      journeyText.textContent = format(t('zork.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        turns: game.turns
      });
      journeyNext.textContent = t('zork.playAgain');
    } else {
      journeyTitle.textContent = t('zork.lostTitle');
      journeyText.textContent = format(t('zork.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('zork.playAgain');
    }
    if (state.lastPhase !== game.phase) {
      journeyNext.focus({ preventScroll: true });
    }
    state.lastPhase = game.phase;
  }

  function renderCommands() {
    const playing = state.game.phase === 'playing';
    input.disabled = !playing;
    submitButton.disabled = !playing;
    commandButtons.forEach((button) => {
      button.disabled = !playing;
    });
  }

  function renderAll() {
    renderStatus();
    renderStats();
    renderInventory();
    renderLog();
    renderJourney();
    renderCommands();
    draw();
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.logLang = null;
    state.logLength = 0;
    logEl.innerHTML = '';
    input.value = '';
    renderAll();
    input.focus({ preventScroll: true });
  }

  function submitCommand(raw, focusInput) {
    if (state.game.phase !== 'playing') {
      return;
    }
    const value = String(raw || '').trim();
    if (!value) {
      if (focusInput) {
        input.focus({ preventScroll: true });
      }
      return;
    }
    if (value.toLowerCase() === 'restart') {
      startGame();
      return;
    }
    const result = Core.command(state.game, value);
    if (result.restart) {
      startGame();
      return;
    }
    if (state.game.phase === 'won' || state.game.phase === 'lost') {
      syncBest();
    }
    input.value = '';
    renderAll();
    if (state.game.phase === 'playing' && focusInput) {
      input.focus({ preventScroll: true });
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitCommand(input.value, true);
  });

  commandButtons.forEach((button) => {
    button.addEventListener('click', () => {
      submitCommand(button.dataset.zorkCommand, false);
    });
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('languagechange', () => {
    renderAll();
    if (state.game.phase === 'playing') {
      input.focus({ preventScroll: true });
    }
  });

  window.addEventListener('resize', setupCanvases);

  setupCanvases();
  renderAll();
  window.ZorkGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
