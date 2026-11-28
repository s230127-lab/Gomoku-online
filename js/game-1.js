  const EMPTY = 0, B = 1, W = 2;
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  let language = 'zh';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const $ = id => document.getElementById(id);

  const I18N = window.__GOK_I18N;

  function say(key) {
    const dict = I18N[language] || I18N.zh;
    const value = dict && dict[key];
    return value == null ? String(key) : value;
  }

  function fmtText(key, values) {
    return Object.entries(values || {}).reduce((out, [k, v]) => out.replaceAll('{' + k + '}', String(v)), say(key));
  }

  /* ================= first-play guide ================= */
  const GUIDE_STORAGE_KEY = 'gomoku-first-play-guide-v1';
  let guideStep = 0;
  let guideCloseTimer = 0;
  function hasCompletedGuide() {
    try { return localStorage.getItem(GUIDE_STORAGE_KEY) === 'done'; } catch (e) { return false; }
  }
  function renderGuide() {
    const steps = (I18N[language] || I18N.zh).guideSteps || [];
    if (!steps.length || !$('playGuide')) return;
    guideStep = Math.max(0, Math.min(guideStep, steps.length - 1));
    $('guideProgress').textContent = fmtText('guideProgress', { current: guideStep + 1, total: steps.length });
    $('guideTitle').textContent = steps[guideStep].title;
    $('guideText').textContent = steps[guideStep].text;
    const guideDialog = $('playGuide').querySelector('.guide-dialog');
    if (guideDialog) {
      guideDialog.classList.remove('guide-step-change');
      void guideDialog.offsetWidth;
      guideDialog.classList.add('guide-step-change');
    }
    $('guidePrev').textContent = say('guidePrevious');
    $('guidePrev').disabled = guideStep === 0;
    $('guideNext').textContent = guideStep === steps.length - 1 ? say('guideFinish') : say('guideNext');
    $('guideSkip').textContent = say('guideSkip');
    $('guideClose').setAttribute('aria-label', say('guideClose'));
  }
  function openGuide() {
    clearTimeout(guideCloseTimer);
    const guide = $('playGuide');
    guide.classList.remove('guide-closing');
    guide.hidden = false;
    guide.setAttribute('aria-hidden', 'false');
    guideStep = 0;
    renderGuide();
    $('guideNext').focus();
  }
  function closeGuide() {
    const guide = $('playGuide');
    if (guide.hidden || guide.classList.contains('guide-closing')) return;
    clearTimeout(guideCloseTimer);
    guide.classList.add('guide-closing');
    guide.setAttribute('aria-hidden', 'true');
    try { localStorage.setItem(GUIDE_STORAGE_KEY, 'done'); } catch (e) {}
    if ($('guideBtn')) $('guideBtn').focus();
    guideCloseTimer = setTimeout(() => {
      guide.hidden = true;
      guide.classList.remove('guide-closing');
      guideCloseTimer = 0;
    }, reduceMotion() ? 0 : 230);
  }

  /* ================= state ================= */
  let N = 0, board = null, turn = B, lastMove = null, winCells = null, phase = 'play';
  let history = [], moveLog = [];
  let mode = 'bot', level = 3, human = B, busy = false, token = 0, resultHTML = '';
  let lastEndData = null, lastResultBuilder = null;
  let hintCell = null, hover = null;
  let gameStartedAt = 0, gameEndedAt = null;
  let engineSize = 0, engineLen = -1, enginePending = null, engineThinking = false, engineWaitingLoad = false, engineLoadStatus = '';
  let gameElapsedBeforeTick = 0, gameTickStartedAt = null;
  let manualTimerPaused = false;

  /* ================= game clock ================= */
  function elapsedGameMs() {
    if (!gameStartedAt) return 0;
    return Math.max(0, gameElapsedBeforeTick +
      (gameTickStartedAt == null ? 0 : performance.now() - gameTickStartedAt));
  }
  function pauseClockTick() {
    if (gameTickStartedAt == null) return;
    gameElapsedBeforeTick += Math.max(0, performance.now() - gameTickStartedAt);
    gameTickStartedAt = null;
  }
  function resumeClockTick() {
    if (!gameStartedAt || gameEndedAt != null || manualTimerPaused) return;
    if (gameTickStartedAt == null) gameTickStartedAt = performance.now();
  }
  function stopGameTimer() {
    if (gameEndedAt == null) {
      pauseClockTick();
      gameEndedAt = performance.now();
    }
    updateGameTimer();
  }
  function toggleGameTimer() {
    if (gameEndedAt != null || busy) return;
    manualTimerPaused = !manualTimerPaused;
    if (manualTimerPaused) pauseClockTick(); else resumeClockTick();
    update();
    if (!manualTimerPaused) maybeBot();
  }
  function updateTimerButton() {
    const button = $('timerToggle');
    if (!button) return;
    button.textContent = manualTimerPaused ? say('timerResume') : say('timerStop');
    button.disabled = gameEndedAt != null || busy;
    button.setAttribute('aria-pressed', String(manualTimerPaused));
    button.title = button.textContent;
  }
  function formatDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
    const parts = [];
    if (h) parts.push(h);
    parts.push(String(m).padStart(2, '0'), String(sec).padStart(2, '0'));
    return parts.join(':');
  }
  function updateGameTimer() {
    const el = $('gameTimer');
    if (el) el.textContent = formatDuration(elapsedGameMs());
    updateTimerButton();
  }
  setInterval(updateGameTimer, 500);

  const opp = c => (c === B ? W : B);
  const idx = (x, y) => y * N + x;

  /* ================= core rules ================= */
  function wouldFive(b, x, y, color) {
    for (let d = 0; d < 4; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1];
      let count = 1;
      for (let i = 1; i < 5; i++) {
        const nx = x + i * dx, ny = y + i * dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || b[ny * N + nx] !== color) break;
        count++;
      }
      for (let i = 1; i < 5; i++) {
        const nx = x - i * dx, ny = y - i * dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || b[ny * N + nx] !== color) break;
        count++;
      }
      if (count >= 5) return true;
    }
    return false;
  }

  function winLineAt(b, x, y, color) {
    for (let d = 0; d < 4; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1];
      const cells = [[x, y]];
      for (let i = 1; i < N; i++) {
        const nx = x + i * dx, ny = y + i * dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || b[ny * N + nx] !== color) break;
        cells.push([nx, ny]);
      }
      for (let i = 1; i < N; i++) {
        const nx = x - i * dx, ny = y - i * dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || b[ny * N + nx] !== color) break;
        cells.unshift([nx, ny]);
      }
      if (cells.length >= 5) return cells;
    }
    return null;
  }

  /* ================= evaluation engine ================= */
  /* Patterns are matched inside a 9-cell window centred on the candidate point.
     '1' = own stone, '2' = opponent stone or board edge, '0' = empty. */
  const PATS = [
    ['11111', 10000000],
    ['011110', 1000000],
    ['11110', 62000], ['01111', 62000], ['11011', 62000], ['10111', 62000], ['11101', 62000],
    ['01110', 12000],
    ['010110', 11000], ['011010', 11000],
    ['11100', 1100], ['00111', 1100],
    ['11010', 1000], ['01011', 1000], ['10110', 1000], ['01101', 1000],
    ['10011', 900], ['11001', 900], ['10101', 900],
    ['001100', 700],
    ['010100', 400], ['001010', 400],
    ['011000', 300], ['000110', 300],
    ['010010', 200],
    ['01000', 60], ['00010', 60], ['00100', 50]
  ];
  const W5 = [0, 2, 24, 320, 4200, 1000000];

  let LINES = [];
  function buildLines(n) {
    LINES = [];
    for (let y = 0; y < n; y++) {
      const line = [];
      for (let x = 0; x < n; x++) line.push(y * n + x);
      LINES.push(line);
    }
    for (let x = 0; x < n; x++) {
      const line = [];
      for (let y = 0; y < n; y++) line.push(y * n + x);
      LINES.push(line);
    }
    for (let c = -(n - 5); c <= n - 5; c++) {
      const line = [];
      for (let x = Math.max(0, c); x <= Math.min(n - 1, n - 1 + c); x++) line.push((x - c) * n + x);
      LINES.push(line);
    }
    for (let c = 4; c <= 2 * n - 6; c++) {
      const line = [];
      for (let x = Math.max(0, c - (n - 1)); x <= Math.min(n - 1, c); x++) line.push((c - x) * n + x);
      LINES.push(line);
    }
  }

  /* Whole-board score from Black's point of view, using sliding 5-windows. */
  function evaluateBoard(b) {
    let sB = 0, sW = 0;
    for (let li = 0; li < LINES.length; li++) {
      const line = LINES[li];
      let cB = 0, cW = 0;
      for (let i = 0; i < line.length; i++) {
        const v = b[line[i]];
        if (v === B) cB++; else if (v === W) cW++;
        if (i >= 5) {
          const u = b[line[i - 5]];
          if (u === B) cB--; else if (u === W) cW--;
        }
        if (i >= 4) {
          if (cB > 0 && cW === 0) sB += W5[cB];
          else if (cW > 0 && cB === 0) sW += W5[cW];
        }
      }
    }
    return sB - sW;
  }

  function evaluateFor(color) {
    return (color === B ? 1 : -1) * evaluateBoard(board);
  }

  let nearStamp = null, nearStampV = 0, nearCap = 0;
  function ensureNear() {
    const cap = N * N;
    if (nearCap !== cap) {
      nearCap = cap;
      nearStamp = new Int32Array(cap);
      nearStampV = 0;
    }
  }
  /* Marks every empty cell within `dist` of a stone; returns whether any stone exists. */
  function nearCells(dist) {
    ensureNear();
    nearStampV++;
    let any = false;
    for (let p = 0; p < nearCap; p++) {
      if (!board[p]) continue;
      any = true;
      const x = p % N, y = (p / N) | 0;
      const y0 = Math.max(0, y - dist), y1 = Math.min(N - 1, y + dist);
      const x0 = Math.max(0, x - dist), x1 = Math.min(N - 1, x + dist);
      for (let ny = y0; ny <= y1; ny++) {
        const row = ny * N;
        for (let nx = x0; nx <= x1; nx++) nearStamp[row + nx] = nearStampV;
      }
    }
    return any;
  }

  function findFive(color) {
    const any = nearCells(1);
    if (!any) return null;
    for (let p = 0; p < nearCap; p++) {
      if (board[p] !== EMPTY || nearStamp[p] !== nearStampV) continue;
      const x = p % N, y = (p / N) | 0;
      if (wouldFive(board, x, y, color)) return [x, y];
    }
    return null;
  }

  function evalPoint(b, x, y, color) {
    let total = 0, fours = 0, threes = 0;
    for (let d = 0; d < 4; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1];
      let s = '';
      for (let i = -4; i <= 4; i++) {
        if (i === 0) { s += '1'; continue; }
        const nx = x + i * dx, ny = y + i * dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) { s += '2'; continue; }
        const v = b[ny * N + nx];
        s += v === EMPTY ? '0' : (v === color ? '1' : '2');
      }
      let sc = 0;
      for (let k = 0; k < PATS.length; k++) {
        const pat = PATS[k][0];
        let a = s.indexOf(pat);
        while (a !== -1) {
          if (a <= 4 && a + pat.length >= 5) { sc = PATS[k][1]; break; }
          a = s.indexOf(pat, a + 1);
        }
        if (sc) break;
      }
      if (sc >= 62000) fours++;
      else if (sc >= 11000) threes++;
      total += sc;
    }
    if (fours && threes) total += 150000;        /* four-three fork */
    else if (fours >= 2) total += 400000;        /* double four */
    else if (threes >= 2) total += 60000;        /* double open three */
    return total;
  }

  function genCands(color, limit) {
    const any = nearCells(2);
    if (!any) {
      const m = N >> 1;
      return [{ x: m, y: m, s: 0 }];
    }
    const enemy = opp(color);
    const list = [];
    for (let p = 0; p < nearCap; p++) {
      if (board[p] !== EMPTY || nearStamp[p] !== nearStampV) continue;
      const x = p % N, y = (p / N) | 0;
      const atk = evalPoint(board, x, y, color);
      const def = evalPoint(board, x, y, enemy);
      let s = atk + def * 0.85;
      s += Math.min(x, y, N - 1 - x, N - 1 - y) * 2;
      if (lastMove && Math.abs(lastMove[0] - x) + Math.abs(lastMove[1] - y) <= 2) s += 30;
      list.push({ x, y, s });
    }
    list.sort((a, b) => b.s - a.s);
    return limit ? list.slice(0, limit) : list;
  }

  /* ================= alpha-beta search ================= */
  let timedOut = false;
  function negamax(depth, alpha, beta, color, deadline, innerLimit) {
    if (performance.now() > deadline) { timedOut = true; return evaluateFor(color); }
    if (findFive(color)) return 10000000 - (4 - depth) * 1000;
    if (depth <= 0) return evaluateFor(color);
    const cands = genCands(color, innerLimit);
    let best = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const p = idx(c.x, c.y);
      board[p] = color;
      const val = -negamax(depth - 1, -beta, -alpha, opp(color), deadline, innerLimit);
      board[p] = EMPTY;
      if (timedOut) return evaluateFor(color);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  /* Iterative deepening; between depths it yields to keep the page responsive. */
  function runSearch(color, maxDepth, budget, rootLimit, innerLimit, done) {
    const deadline = performance.now() + budget;
    const tok = token;
    let best = null;
    let depth = 2;
    timedOut = false;
    function step() {
      if (tok !== token) return;
      if (timedOut || depth > maxDepth || performance.now() >= deadline) { done(best); return; }
      const cands = genCands(color, rootLimit);
      if (!cands.length) { done(null); return; }
      if (best) {
        const bi = cands.findIndex(c => c.x === best.x && c.y === best.y);
        if (bi > 0) { const moved = cands.splice(bi, 1)[0]; cands.unshift(moved); }
      }
      let alpha = -Infinity;
      let localBest = null;
      let localScore = -Infinity;
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        const p = idx(c.x, c.y);
        let val;
        if (wouldFive(board, c.x, c.y, color)) {
          val = 10000000;
        } else {
          board[p] = color;
          val = -negamax(depth - 1, -Infinity, -alpha, opp(color), deadline, innerLimit);
          board[p] = EMPTY;
        }
        if (timedOut) break;
        if (val > localScore) { localScore = val; localBest = c; if (val > alpha) alpha = val; }
      }
      if (localBest && (!timedOut || !best)) best = localBest;
      depth++;
      setTimeout(step, 0);
    }
    setTimeout(step, 0);
  }

