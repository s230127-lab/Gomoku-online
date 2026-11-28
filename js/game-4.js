  /* ================= drawing ================= */
  let S = 0, pad = 0, cell = 0;
  let stoneAnimations = [];
  let stoneAnimationFrame = 0;

  function clearStoneAnimations() {
    if (stoneAnimationFrame) cancelAnimationFrame(stoneAnimationFrame);
    stoneAnimationFrame = 0;
    stoneAnimations = [];
  }

  function renderStoneAnimations() {
    const now = performance.now();
    stoneAnimations = stoneAnimations.filter(a => now - a.started < a.duration);
    draw();
    if (stoneAnimations.length) {
      stoneAnimationFrame = requestAnimationFrame(renderStoneAnimations);
    } else {
      stoneAnimationFrame = 0;
    }
  }

  function animateBoardDiff(before, after, duration = 280) {
    if (!before || !after) return;
    if (reduceMotion()) {
      clearStoneAnimations();
      return;
    }
    const now = performance.now();
    const changes = [];
    const changedPositions = new Set();
    for (let p = 0; p < N * N; p++) {
      const oldColor = before[p] || EMPTY;
      const newColor = after[p] || EMPTY;
      if (oldColor === newColor) continue;
      changedPositions.add(p);
      if (oldColor !== EMPTY) changes.push({ p, color: oldColor, kind: 'remove', started: now, duration });
      if (newColor !== EMPTY) changes.push({ p, color: newColor, kind: 'place', started: now, duration });
    }
    if (!changes.length) return;
    stoneAnimations = stoneAnimations.filter(a => !changedPositions.has(a.p));
    stoneAnimations.push(...changes);
    if (stoneAnimationFrame) cancelAnimationFrame(stoneAnimationFrame);
    draw();
    stoneAnimationFrame = requestAnimationFrame(renderStoneAnimations);
  }

  function resize() {
    const w = $('wrap').clientWidth || 360;
    const dpr = window.devicePixelRatio || 1;
    S = w;
    cv.width = w * dpr;
    cv.height = w * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pad = w / (N + 1) * 0.95;
    cell = (w - pad * 2) / (N - 1);
    draw();
  }

  function stars() {
    if (N === 15) return [[3, 3], [11, 3], [3, 11], [11, 11], [7, 7]];
    if (N === 13) return [[3, 3], [9, 3], [3, 9], [9, 9], [6, 6]];
    return [[2, 2], [6, 2], [2, 6], [6, 6], [4, 4]];
  }

  function stone(px, py, color, alpha = 1, scale = 1) {
    const r = cell * 0.47 * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(px + r * 0.08, py + r * 0.12, r, 0, 7);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fill();
    const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
    if (color === B) { g.addColorStop(0, '#5b5b58'); g.addColorStop(1, '#0d0d0c'); }
    else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cbc8bd'); }
    ctx.beginPath();
    ctx.arc(px, py, r, 0, 7);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!S || !board) return;
    ctx.clearRect(0, 0, S, S);
    const wood = ctx.createLinearGradient(0, 0, S, S);
    wood.addColorStop(0, '#dcae62');
    wood.addColorStop(1, '#c99a50');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(120,80,20,.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const y = (i + 0.5) * S / 28;
      ctx.beginPath();
      ctx.moveTo(0, y + Math.sin(i) * 3);
      ctx.bezierCurveTo(S * .3, y + 4, S * .6, y - 4, S, y + Math.cos(i) * 3);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3a2a10';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const p = pad + i * cell;
      ctx.moveTo(pad, p + .5); ctx.lineTo(S - pad, p + .5);
      ctx.moveTo(p + .5, pad); ctx.lineTo(p + .5, S - pad);
    }
    ctx.stroke();
    ctx.strokeRect(pad + .5, pad + .5, S - pad * 2, S - pad * 2);
    ctx.fillStyle = '#3a2a10';
    for (const [sx, sy] of stars()) {
      ctx.beginPath();
      ctx.arc(pad + sx * cell, pad + sy * cell, Math.max(2.5, cell * 0.09), 0, 7);
      ctx.fill();
    }
    const now = performance.now();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = idx(x, y), v = board[p];
      if (!v) continue;
      const isAnimatingIn = stoneAnimations.some(a => a.p === p && a.kind === 'place');
      if (!isAnimatingIn) stone(pad + x * cell, pad + y * cell, v);
    }
    for (const animation of stoneAnimations) {
      const progress = Math.max(0, Math.min(1, (now - animation.started) / animation.duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      const x = animation.p % N, y = (animation.p / N) | 0;
      if (animation.kind === 'place') {
        stone(pad + x * cell, pad + y * cell, animation.color, 0.35 + 0.65 * eased, 0.18 + 0.82 * eased);
      } else {
        stone(pad + x * cell, pad + y * cell, animation.color, 1 - eased, 1 - 0.78 * eased);
      }
    }
    if (winCells && winCells.length) {
      const first = winCells[0], last = winCells[winCells.length - 1];
      ctx.strokeStyle = 'rgba(179,38,30,.85)';
      ctx.lineWidth = Math.max(3, cell * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pad + first[0] * cell, pad + first[1] * cell);
      ctx.lineTo(pad + last[0] * cell, pad + last[1] * cell);
      ctx.stroke();
      for (const [wx, wy] of winCells) {
        ctx.beginPath();
        ctx.arc(pad + wx * cell, pad + wy * cell, cell * 0.34, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(179,38,30,.95)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    if (hintCell && phase === 'play' && board[idx(hintCell[0], hintCell[1])] === EMPTY) {
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(pad + hintCell[0] * cell, pad + hintCell[1] * cell, cell * 0.36, 0, Math.PI * 2);
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#2f5d50';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (lastMove && phase === 'play' && !winCells) {
      const [lx, ly] = lastMove;
      ctx.beginPath();
      ctx.arc(pad + lx * cell, pad + ly * cell, cell * 0.17, 0, 7);
      ctx.strokeStyle = board[idx(lx, ly)] === B ? '#fff' : '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (hover && canHuman() && board[idx(hover[0], hover[1])] === EMPTY) {
      stone(pad + hover[0] * cell, pad + hover[1] * cell, turn, 0.45);
    }
  }

  function canHuman() {
    if (manualTimerPaused || busy || phase !== 'play') return false;
    return mode !== 'bot' || turn === human;
  }

  function pointFromEvent(e) {
    const rect = cv.getBoundingClientRect();
    const sx = S / rect.width;
    const px = (e.clientX - rect.left) * sx;
    const py = (e.clientY - rect.top) * sx;
    const x = Math.round((px - pad) / cell);
    const y = Math.round((py - pad) / cell);
    if (x < 0 || y < 0 || x >= N || y >= N) return null;
    return [x, y];
  }
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const p = pointFromEvent(e);
    if (!hover || !p || hover[0] !== p[0] || hover[1] !== p[1]) { hover = p; draw(); }
  });
  cv.addEventListener('pointerleave', () => { hover = null; draw(); });
  cv.addEventListener('click', e => {
    if (!canHuman()) return;
    const p = pointFromEvent(e);
    if (!p) return;
    play(p[0], p[1]);
  });

  /* ================= wiring ================= */
  $('launchBtn').onclick = () => {
    $('rulesReadButton').setAttribute('aria-pressed', 'false');
    $('rulesReadButton').classList.remove('primary');
    $('rulesStart').disabled = true;
    document.body.classList.add('show-rules');
  };
  $('rulesBack').onclick = () => { document.body.classList.remove('show-rules'); };
  $('rulesReadButton').onclick = () => {
    const accepted = $('rulesReadButton').getAttribute('aria-pressed') !== 'true';
    $('rulesReadButton').setAttribute('aria-pressed', String(accepted));
    $('rulesReadButton').classList.toggle('primary', accepted);
    $('rulesStart').disabled = !accepted;
  };
  $('rulesStart').onclick = () => {
    if ($('rulesReadButton').getAttribute('aria-pressed') !== 'true') return;
    const firstPlay = !hasCompletedGuide();
    document.body.classList.remove('pre-game', 'show-rules');
    init();
    if (firstPlay) openGuide();
  };
  $('langSelect').onchange = e => applyLanguage(e.target.value);
  $('gameLang').onchange = e => applyLanguage(e.target.value);
  $('homeBtn').onclick = returnHome;
  $('endHomeBtn').onclick = returnHome;
  $('endNewGameBtn').onclick = init;
  $('timerToggle').onclick = toggleGameTimer;
  $('guideBtn').onclick = openGuide;
  $('guideClose').onclick = closeGuide;
  $('guideSkip').onclick = closeGuide;
  $('guidePrev').onclick = () => { guideStep = Math.max(0, guideStep - 1); renderGuide(); };
  $('guideNext').onclick = () => {
    const steps = (I18N[language] || I18N.zh).guideSteps || [];
    if (guideStep >= steps.length - 1) closeGuide();
    else { guideStep++; renderGuide(); }
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('playGuide').hidden) { closeGuide(); return; }
    if (e.key === 'Tab' && !$('playGuide').hidden) {
      const focusable = Array.from($('playGuide').querySelectorAll('button:not(:disabled)'));
      if (!focusable.length) return;
      if (e.shiftKey && document.activeElement === focusable[0]) {
        e.preventDefault(); focusable[focusable.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        e.preventDefault(); focusable[0].focus();
      }
    }
  });
  $('new').onclick = init;
  $('undo').onclick = undo;
  $('hint').onclick = requestHint;
  $('resign').onclick = () => resign(mode === 'bot' ? human : turn);
  $('autoRestart').onchange = () => {
    if (!$('autoRestart').checked) { clearRestart(); update(); }
    else if (phase === 'done') scheduleRestart();
  };
  $('menu').onclick = () => document.body.classList.toggle('show-opts');
  ['mode', 'level', 'color', 'size'].forEach(id => { $(id).onchange = init; });

  function returnHome() {
    clearRestart();
    stopFx();
    clearStoneAnimations();
    clearHint();
    lastResultBuilder = null;
    lastEndData = null;
    token++;
    busy = false;
    stopGameTimer();
    document.body.classList.remove('show-game-end', 'show-rules', 'face-on', 'show-opts');
    document.body.classList.add('pre-game');
  }

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    let lastW = 0;
    new ResizeObserver(() => {
      const w = $('wrap').clientWidth;
      if (w && w !== lastW) { lastW = w; resize(); }
    }).observe($('wrap'));
  }
  if (window.__GOMOKU_TEST) window.__GOMOKU_TEST.api = {
    play,
    undo,
    init,
    setCell: (x, y, c) => { board[idx(x, y)] = c; },
    winLineAt: (x, y, c) => winLineAt(board, x, y, c),
    evalPoint: (x, y, c) => evalPoint(board, x, y, c),
    findFive: c => findFive(c),
    genCands: (c, k) => genCands(c, k),
    get board() { return board; },
    get state() { return { N, turn, phase, busy, moves: moveLog.length, mode, level, human }; }
  };
  try { language = localStorage.getItem('gomoku-language') === 'en' ? 'en' : 'zh'; } catch (e) { language = 'zh'; }
  applyLanguage(language, false);
  init();
