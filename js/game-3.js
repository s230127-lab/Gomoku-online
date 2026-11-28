  /* ================= game flow ================= */
  function readSettings() {
    mode = $('mode').value;
    level = +$('level').value;
    human = +$('color').value;
    $('level').style.display = $('color').style.display = mode === 'bot' ? '' : 'none';
    document.body.classList.toggle('face-on', mode === 'face');
    $('menu').style.display = mode === 'face' ? '' : 'none';
  }

  function init() {
    if (manualTimerPaused && gameStartedAt && gameEndedAt == null) return;
    document.body.classList.remove('show-game-end');
    clearRestart();
    stopFx();
    clearStoneAnimations();
    clearHint();
    token++;
    busy = false;
    enginePending = null;
    engineWaitingLoad = false;
    readSettings();
    gameStartedAt = performance.now();
    gameEndedAt = null;
    gameElapsedBeforeTick = 0;
    gameTickStartedAt = gameStartedAt;
    manualTimerPaused = false;
    updateGameTimer();
    N = +$('size').value;
    buildLines(N);
    if (mode === 'face') document.body.classList.remove('show-opts');
    board = new Array(N * N).fill(EMPTY);
    turn = B;
    lastMove = null;
    winCells = null;
    phase = 'play';
    history = [];
    moveLog = [];
    $('result').classList.remove('show');
    resultHTML = '';
    lastResultBuilder = null;
    lastEndData = null;
    resize();
    update();
    maybeBot();
  }

  function snapshot() {
    history.push({
      board: board.slice(),
      turn,
      lastMove: lastMove ? lastMove.slice() : null,
      movesLen: moveLog.length
    });
  }

  function play(x, y) {
    if (manualTimerPaused || busy || phase !== 'play') return;
    if (!board) return;
    const p = idx(x, y);
    if (x < 0 || y < 0 || x >= N || y >= N || board[p] !== EMPTY) return;
    clearHint();
    snapshot();
    const before = history.at(-1).board;
    board[p] = turn;
    moveLog.push({ c: turn, p: p });
    lastMove = [x, y];
    const line = winLineAt(board, x, y, turn);
    animateBoardDiff(before, board);
    if (line) {
      winCells = line;
      endGame(turn, 'five');
      update();
      return;
    }
    if (moveLog.length >= N * N) {
      endGame(0, 'draw');
      update();
      return;
    }
    turn = opp(turn);
    update();
    maybeBot();
  }

  function undo() {
    if (manualTimerPaused || busy || !history.length) return;
    clearRestart();
    clearHint();
    const before = board.slice();
    do {
      const h = history.pop();
      board = h.board;
      turn = h.turn;
      lastMove = h.lastMove;
      moveLog.length = h.movesLen;
    } while (mode === 'bot' && turn !== human && history.length);
    winCells = null;
    phase = 'play';
    resultHTML = '';
    lastResultBuilder = null;
    lastEndData = null;
    document.body.classList.remove('show-game-end');
    $('result').classList.remove('show');
    animateBoardDiff(before, board);
    update();
    maybeBot();
  }

  function resign(loser) {
    if (manualTimerPaused || busy || phase !== 'play') return;
    clearHint();
    endGame(opp(loser), 'resign');
    update();
  }

  function endGame(winner, how) {
    phase = 'done';
    token++;
    busy = false;
    stopGameTimer();
    const durationMs = Math.round(elapsedGameMs());
    updateGameTimer();
    const builder = () => {
      let head;
      if (how === 'five') head = winner === B ? say('blackWin') : say('whiteWin');
      else if (how === 'resign') head = winner === B ? say('blackResigned') : say('whiteResigned');
      else head = say('boardFull');
      return '<b>' + head + '</b>';
    };
    showResult(builder);
    const sub = how === 'five' ? say('fiveWin') : how === 'resign' ? say('resigned') : '';
    celebrate(winner, sub);
    showGameEnd({ how, winner, moves: moveLog.length, durationMs });
    scheduleRestart();
  }

  function showResult(builder) {
    lastResultBuilder = builder;
    resultHTML = builder();
    const r = $('result');
    r.innerHTML = resultHTML;
    r.classList.add('show');
  }

  function showGameEnd(data) {
    lastEndData = data;
    document.body.classList.add('show-game-end');
    const sum = $('gameEndSummary');
    sum.replaceChildren();
    $('gameEndTitle').textContent = data.winner === 0 ? say('resultDraw') : (data.winner === B ? say('blackWin') : say('whiteWin'));
    $('gameEndSubtitle').textContent = data.how === 'five' ? say('endFiveSubtitle')
      : data.how === 'resign' ? say('endResignSubtitle') : say('endDrawSubtitle');
    const add = text => { const p = document.createElement('p'); p.textContent = text; sum.appendChild(p); };
    if (data.winner !== 0) add(fmtText('endWinner', { side: data.winner === B ? say('black') : say('white') }));
    add(fmtText('endMoves', { n: data.moves }));
    add(fmtText('endDuration', { t: formatDuration(data.durationMs) }));
    $('endHomeBtn').textContent = say('endHome');
    $('endNewGameBtn').textContent = say('endNewGame');
    $('endRestartNote').textContent = '';
  }

  /* ================= auto restart ================= */
  let restartTimer = 0, restartLeft = null;
  function clearRestart() {
    clearInterval(restartTimer);
    restartTimer = 0;
    restartLeft = null;
  }
  function scheduleRestart() {
    clearRestart();
    if (!$('autoRestart').checked) {
      $('endRestartNote').textContent = '';
      return;
    }
    const end = performance.now() + 9000;
    if (document.body.classList.contains('show-game-end'))
      $('endRestartNote').textContent = fmtText('endAutoRestart', { n: 9 });
    restartTimer = setInterval(() => {
      const left = Math.ceil((end - performance.now()) / 1000);
      if (left <= 0) { clearRestart(); init(); return; }
      if (document.body.classList.contains('show-game-end'))
        $('endRestartNote').textContent = fmtText('endAutoRestart', { n: left });
      const v = left <= 5 ? left : null;
      if (v !== restartLeft) { restartLeft = v; update(); }
    }, 250);
  }
  const restartNote = () => (restartLeft != null ? fmtText('waitRestart', { n: restartLeft }) : '');

  /* ================= win animation ================= */
  let fxTimer = 0, fxRaf = 0, fxId = 0;
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function stopFx() {
    fxId++;
    clearTimeout(fxTimer);
    if (window.cancelAnimationFrame) window.cancelAnimationFrame(fxRaf);
    $('fx').classList.remove('show');
    const c = $('fxc');
    if (c.width) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }

  function celebrate(winner, sub) {
    stopFx();
    const botWin = mode === 'bot' && winner === botColor();
    const title = winner === 0 ? say('resultDraw')
      : mode === 'bot' ? (winner === human ? say('youWin') : say('compWin'))
      : (winner === B ? say('blackWin') : say('whiteWin'));
    $('bT1').textContent = $('bT2').textContent = title;
    $('bS1').textContent = $('bS2').textContent = sub || '';
    $('fx').classList.add('show');
    const myId = fxId;
    const click = () => stopFx();
    document.querySelectorAll && document.querySelectorAll('#fx .banner').forEach(b => (b.onclick = click));
    if (winner === 0 || reduceMotion()) { fxTimer = setTimeout(stopFx, 4500); return; }

    const w = window.innerWidth || 800, h = window.innerHeight || 600;
    const dpr = window.devicePixelRatio || 1;
    const c = $('fxc');
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = ['#e6b84a', '#d94f4f', '#4fa38a', '#4a78c9', '#f2efe6', '#b06ad8'];
    const parts = [];
    const t0 = performance.now();
    const DUR = 6800;
    let launches = 0, nextLaunch = 250, finale = false;
    const raf = window.requestAnimationFrame || (f => setTimeout(() => f(performance.now()), 16));

    function addConfetti(n) {
      for (let i = 0; i < n; i++) parts.push({
        k: 'c', x: Math.random() * w, y: -20 - Math.random() * 60,
        vx: (Math.random() - .5) * 1.6, vy: 2 + Math.random() * 3,
        r: Math.random() * 6.28, vr: (Math.random() - .5) * .3,
        s: 6 + Math.random() * 7, col: pal[(Math.random() * pal.length) | 0]
      });
    }
    function addStone() {
      const r = 10 + Math.random() * 10;
      parts.push({ k: 's', x: r + Math.random() * (w - 2 * r), y: -r, vx: (Math.random() - .5) * 1.2, vy: 1 + Math.random() * 2, r, col: winner === B ? 'b' : 'w' });
    }
    function launch(col, sx) {
      const x = sx !== undefined ? sx : w * (0.12 + 0.76 * Math.random());
      const ty = h * (0.12 + 0.3 * Math.random());
      parts.push({ k: 'r', x, y: h + 6, vx: (Math.random() - .5) * .8, vy: -Math.sqrt(2 * .12 * (h - ty)), col: col || pal[(Math.random() * pal.length) | 0], tr: [] });
    }
    function spark(x, y, a, sp, col, decay, grav) {
      parts.push({ k: 'f', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: decay || .014, grav: grav === undefined ? .05 : grav, col, tr: [] });
    }
    function explode(x, y, col) {
      const type = (Math.random() * 4) | 0;
      const col2 = pal[(Math.random() * pal.length) | 0];
      if (type === 0) {
        for (let i = 0; i < 70; i++) spark(x, y, Math.random() * 6.283, 1.2 + Math.random() * 3.6, col);
      } else if (type === 1) {
        const n = 44, r0 = Math.random() * 6.283;
        for (let i = 0; i < n; i++) spark(x, y, r0 + i / n * 6.283, 3.4, col, .016);
      } else if (type === 2) {
        for (let i = 0; i < 36; i++) spark(x, y, i / 36 * 6.283, 2.2, col, .016);
        for (let i = 0; i < 36; i++) spark(x, y, i / 36 * 6.283 + .09, 4.2, col2, .016);
      } else {
        for (let i = 0; i < 60; i++) spark(x, y, Math.random() * 6.283, 1 + Math.random() * 3.2, '#f0c24a', .0075, .075);
      }
    }

    function frame(now) {
      if (myId !== fxId) return;
      const el = now - t0;
      g.clearRect(0, 0, w, h);
      if (botWin) {
        if (el < 2800 && Math.random() < .55) addStone();
        if (launches < 3 && el > nextLaunch) { launch(pal[(Math.random() * 2) | 0 ? 0 : 4]); launches++; nextLaunch = el + 800; }
      } else {
        if (el < 2800) addConfetti(2);
        if (launches < 9 && el > nextLaunch) { launch(); launches++; nextLaunch = el + 380 + Math.random() * 160; }
        if (!finale && el > 3900) { finale = true; [.2, .5, .8].forEach((f, i) => launch(pal[i * 2], w * f)); }
      }
      const fade = Math.min(1, (DUR - el) / 800);
      g.globalAlpha = Math.max(0, fade);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.k === 'c') {
          p.x += p.vx + Math.sin(p.y / 28) * .8; p.y += p.vy; p.r += p.vr;
          if (p.y > h + 30) { parts.splice(i, 1); continue; }
          g.save(); g.translate(p.x, p.y); g.rotate(p.r);
          g.fillStyle = p.col; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
        } else if (p.k === 's') {
          p.vy += .09; p.x += p.vx; p.y += p.vy;
          if (p.y > h - p.r) { p.y = h - p.r; p.vy *= -.45; if (Math.abs(p.vy) < 1) p.vy = 0; p.vx *= .8; }
          const gr = g.createRadialGradient(p.x - p.r * .3, p.y - p.r * .35, p.r * .1, p.x, p.y, p.r);
          if (p.col === 'b') { gr.addColorStop(0, '#5b5b58'); gr.addColorStop(1, '#0d0d0c'); }
          else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cbc8bd'); }
          g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fillStyle = gr; g.fill();
          g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
        } else if (p.k === 'r') {
          p.tr.push(p.x, p.y); if (p.tr.length > 14) p.tr.splice(0, 2);
          p.x += p.vx; p.y += p.vy; p.vy += .12;
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = 2; g.lineCap = 'round';
          for (let t = 2; t < p.tr.length; t += 2) {
            g.globalAlpha = Math.max(0, fade) * (t / p.tr.length) * .8;
            g.strokeStyle = p.col; g.beginPath(); g.moveTo(p.tr[t - 2], p.tr[t - 1]); g.lineTo(p.tr[t], p.tr[t + 1]); g.stroke();
          }
          g.restore();
          g.globalAlpha = Math.max(0, fade);
          if (p.vy >= -.6) { explode(p.x, p.y, p.col); parts.splice(i, 1); continue; }
        } else {
          p.tr.push(p.x, p.y); if (p.tr.length > 8) p.tr.splice(0, 2);
          p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.vx *= .985; p.vy *= .995; p.life -= p.decay;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          const tw = .65 + .35 * Math.random();
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          g.strokeStyle = p.col; g.lineWidth = 1.6;
          for (let t = 2; t < p.tr.length; t += 2) {
            g.globalAlpha = Math.max(0, fade) * p.life * (t / p.tr.length) * .5;
            g.beginPath(); g.moveTo(p.tr[t - 2], p.tr[t - 1]); g.lineTo(p.tr[t], p.tr[t + 1]); g.stroke();
          }
          g.globalAlpha = Math.max(0, fade) * p.life * .22 * tw;
          g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 5, 0, 7); g.fill();
          g.globalAlpha = Math.max(0, fade) * p.life * tw;
          g.beginPath(); g.arc(p.x, p.y, 2, 0, 7); g.fill();
          g.restore();
          g.globalAlpha = Math.max(0, fade);
        }
      }
      g.globalAlpha = 1;
      if (el < DUR) fxRaf = raf(frame); else stopFx();
    }
    fxRaf = raf(frame);
  }

  /* ================= language ================= */
  function applyLanguage(next, refresh = true) {
    language = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem('gomoku-language', language); } catch (e) {}
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-Hant';
    ['langSelect', 'gameLang'].forEach(id => { if ($(id)) $(id).value = language; });
    const labels = {
      launchBtn: 'launch', rulesStart: 'play', rulesBack: 'back', guideBtn: 'guideButton',
      homeBtn: 'home', menu: 'menu', new: 'newGame',
      undo: 'undo', hint: 'hint', resign: 'resign',
      endHomeBtn: 'endHome', endNewGameBtn: 'endNewGame',
      autoRestartLabel: 'autoRestart',
      rulesTitle: 'rulesTitle', rulesIntro: 'rulesIntro'
    };
    for (const [id, key] of Object.entries(labels)) if ($(id)) $(id).textContent = say(key);
    $('welcomeTitle').textContent = say('homeTitle');
    $('welcomeSubtitle').textContent = say('welcomeSubtitle');
    if ($('gameTimerLabel')) $('gameTimerLabel').textContent = say('timerLabel');
    const modeOpts = $('mode').options;
    [say('modeBot'), say('modeTwo'), say('modeFace')].forEach((v, i) => { if (modeOpts[i]) modeOpts[i].text = v; });
    const levelOpts = $('level').options;
    ['level1', 'level2', 'level3', 'level4', 'level5', 'level6'].forEach((k, i) => { if (levelOpts[i]) levelOpts[i].text = say(k); });
    $('color').options[0].text = say('youBlack');
    $('color').options[1].text = say('youWhite');
    ['size9', 'size13', 'size15'].forEach((k, i) => { if ($('size').options[i]) $('size').options[i].text = say(k); });
    $('sB').querySelector('b').textContent = say('black');
    $('sW').querySelector('b').textContent = say('white');
    const faceTopName = $('faceTop').querySelector('.fp-name');
    const faceBottomName = $('faceBottom').querySelector('.fp-name');
    if (faceTopName) faceTopName.textContent = say('white');
    if (faceBottomName) faceBottomName.textContent = say('black');
    const detailsEl = document.querySelector('details');
    const detailsSummary = document.querySelector('details summary');
    if (detailsSummary) detailsSummary.textContent = say('detailTitle');
    if (detailsEl) detailsEl.querySelectorAll('p').forEach((p, i) => { p.textContent = (I18N[language].details || [])[i] || ''; });
    const list = $('rulesList');
    list.replaceChildren();
    I18N[language].rules.forEach(item => { const li = document.createElement('li'); li.textContent = item; list.appendChild(li); });
    if ($('rulesReadButton')) $('rulesReadButton').textContent = say('rulesReadText');
    if ($('playGuide') && !$('playGuide').hidden) renderGuide();
    if (lastResultBuilder) {
      resultHTML = lastResultBuilder();
      const r = $('result');
      r.innerHTML = resultHTML;
      r.classList.toggle('show', !!resultHTML);
    }
    if (refresh && board) update();
    if (refresh && document.body.classList.contains('show-game-end') && lastEndData) showGameEnd(lastEndData);
  }

  /* ================= face-to-face panels ================= */
  const faceTpl = '<div class="fp-info"><i class="dot"></i><div><b class="fp-name"></b><span class="fp-cap"></span></div></div>' +
    '<div class="fp-msg"></div><div class="fp-btns"><button data-act="undo">悔棋</button>' +
    '<button data-act="hint">提示</button><button data-act="resign">認輸</button></div>' +
    '<div class="fp-result"></div>';
  ['faceTop', 'faceBottom'].forEach(id => {
    const el = $(id);
    el.innerHTML = faceTpl;
    el.addEventListener('click', e => {
      const btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn || btn.disabled) return;
      const c = +el.dataset.c, act = btn.dataset.act;
      if (act === 'undo') undo();
      else if (act === 'hint') requestHint();
      else if (act === 'resign') {
        if (btn.dataset.arm) { delete btn.dataset.arm; btn.textContent = say('resign'); resign(c); }
        else {
          btn.dataset.arm = '1'; btn.textContent = say('confirmResign');
          setTimeout(() => { if (btn.dataset.arm) { delete btn.dataset.arm; btn.textContent = say('resign'); } }, 3000);
        }
      }
    });
  });

  function updateFace() {
    if (mode !== 'face') return;
    [['faceTop', W], ['faceBottom', B]].forEach(([id, c]) => {
      const el = $(id);
      el.classList.toggle('active', phase === 'play' && turn === c);
      el.querySelector('.dot').className = 'dot ' + (c === B ? 'b' : 'w');
      el.querySelector('.fp-name').textContent = c === B ? say('black') : say('white');
      let count = 0;
      if (board) for (let p = 0; p < board.length; p++) if (board[p] === c) count++;
      el.querySelector('.fp-cap').textContent = say('stones') + ' ' + count;
      let m;
      if (phase === 'play') m = turn === c ? say('yourTurn') : say('waiting');
      else m = say('gameOver') + restartNote();
      el.querySelector('.fp-msg').textContent = m;
      const q = a => el.querySelector('[data-act="' + a + '"]');
      q('undo').textContent = say('undo');
      q('hint').textContent = say('hint');
      q('resign').textContent = say('resign');
      const paused = manualTimerPaused;
      q('undo').disabled = paused || busy || !history.length;
      q('hint').disabled = paused || busy || phase !== 'play' || turn !== c;
      q('resign').disabled = paused || busy || phase !== 'play';
      const r = el.querySelector('.fp-result');
      r.classList.toggle('show', !!resultHTML);
      r.innerHTML = resultHTML;
    });
  }

  /* ================= status refresh ================= */
  function role(c) {
    if (mode !== 'bot') return '';
    return (c === human ? say('roleYou') : (level >= 5 ? say('roleEngine') + say('engineName' + level) : say('roleLv') + level)) + ' · ';
  }

  function update() {
    updateGameTimer();
    let cB = 0, cW = 0;
    if (board) for (let p = 0; p < board.length; p++) { const v = board[p]; if (v === B) cB++; else if (v === W) cW++; }
    $('capB').textContent = role(B) + say('stones') + ' ' + cB;
    $('capW').textContent = role(W) + say('stones') + ' ' + cW;
    $('sB').classList.toggle('active', phase === 'play' && turn === B);
    $('sW').classList.toggle('active', phase === 'play' && turn === W);
    $('undo').disabled = manualTimerPaused || busy;
    $('hint').disabled = manualTimerPaused || busy || phase !== 'play' || (mode === 'bot' && turn !== human);
    $('resign').disabled = manualTimerPaused || busy || phase !== 'play';
    ['mode', 'level', 'color', 'size', 'autoRestart', 'new'].forEach(id => {
      if ($(id)) $(id).disabled = manualTimerPaused;
    });
    updateTimerButton();
    if (phase === 'play') {
      $('msg').textContent = busy ? (engineWaitingLoad ? say('engineLoading') + (engineLoadStatus ? ' ' + engineLoadStatus : '') : say('botThinking')) : (turn === B ? say('blackTurn') : say('whiteTurn'));
    } else {
      $('msg').textContent = say('gameOver') + restartNote();
    }
    updateFace();
    draw();
  }

