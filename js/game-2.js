  /* ================= Rapfi engine (Lv 6) ================= */
  /* The real Rapfi engine (https://github.com/dotb1ue/rapfi, GPL-3.0) speaks the
     Gomocup piskvork protocol over stdin/stdout. The WebAssembly build is loaded
     from a pinned, CORS-enabled distribution; the engine itself runs in a worker
     (or on the main thread as a fallback). If it cannot be loaded, the game
     falls back to the built-in deep search (Lv 5). See engine/README.md. */
  const RAPFI_SHA = '1418750a970a168215b9297903867bf6974c5a64';
  const RAPFI_WASM_URLS = [
    'https://cdn.jsdelivr.net/gh/dupdupduck/dupdupduck.github.io@' + RAPFI_SHA + '/build/rapfi-single-simd128.wasm',
    'https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/' + RAPFI_SHA + '/build/rapfi-single-simd128.wasm',
    'https://dupdupduck.github.io/build/rapfi-single-simd128.wasm'
  ];
  const RAPFI_DATA_URLS = [
    'https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/' + RAPFI_SHA + '/build/rapfi.data',
    'https://dupdupduck.github.io/build/rapfi.data'
  ];
  const RAPFI_GLUE_URLS = [
    'https://cdn.jsdelivr.net/gh/dupdupduck/dupdupduck.github.io@' + RAPFI_SHA + '/build/rapfi-single-simd128.js',
    'https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/' + RAPFI_SHA + '/build/rapfi-single-simd128.js'
  ];
  const Engine = {
    worker: null, mainInst: null, useMain: false,
    ready: false, starting: false, broken: false, attempt: 0,
    onReady: null, watchdog: 0,
    ensure(cb) {
      if (this.broken || this.ready) { if (cb) cb(); return; }
      const prev = this.onReady;
      this.onReady = prev ? () => { prev(); if (cb) cb(); } : (cb || null);
      if (!this.starting) this.start();
    },
    start() {
      this.starting = true;
      clearTimeout(this.watchdog);
      this.watchdog = setTimeout(() => this.fail('timeout'), 150000);
      if (typeof Worker === 'function') {
        try {
          const w = new Worker('engine/engine-worker.js');
          w.onmessage = e => this.handleMsg(e.data);
          w.onerror = () => this.fail('worker');
          this.worker = w; this.useMain = false;
          w.postMessage({ type: 'init', attempt: this.attempt, urls: { wasm: RAPFI_WASM_URLS, data: RAPFI_DATA_URLS, glue: RAPFI_GLUE_URLS } });
          return;
        } catch (e) { this.worker = null; }
      }
      this.startMain();
    },
    startMain() {
      this.useMain = true;
      const tryLoad = i => {
        if (typeof window.Rapfi === 'function') { this.makeInstance(window.Rapfi); return; }
        if (i >= RAPFI_GLUE_URLS.length) { this.fail('script'); return; }
        const s = document.createElement('script');
        s.src = RAPFI_GLUE_URLS[i];
        s.onload = () => tryLoad(i + 1);
        s.onerror = () => tryLoad(i + 1);
        document.head.appendChild(s);
      };
      tryLoad(0);
    },
    makeInstance(factory) {
      const dataUrl = RAPFI_DATA_URLS[Math.min(this.attempt, RAPFI_DATA_URLS.length - 1)];
      const wasmUrl = RAPFI_WASM_URLS[Math.min(this.attempt, RAPFI_WASM_URLS.length - 1)];
      factory({
        locateFile: url => (/\.data$/.test(url) ? dataUrl : (/\.wasm$/.test(url) ? wasmUrl : url)),
        onReceiveStdout: o => engineOnLine(o),
        onReceiveStderr: () => {},
        onExit: () => { this.ready = false; this.mainInst = null; },
        setStatus: s => engineLoadProgress(String(s || ''))
      }).then(inst => {
        this.mainInst = inst;
        this.engineReady();
      }).catch(() => { this.retry(); });
    },
    engineReady() {
      this.ready = true; this.starting = false;
      clearTimeout(this.watchdog);
      engineWaitingLoad = false;
      const cb = this.onReady; this.onReady = null;
      update();
      if (cb) cb();
    },
    handleMsg(d) {
      if (!d) return;
      if (d.type === 'ready') this.engineReady();
      else if (d.type === 'stdout') engineOnLine(d.data);
      else if (d.type === 'status') engineLoadProgress(String(d.data || ''));
      else if (d.type === 'retry') {
        this.attempt = d.data || (this.attempt + 1);
        this.starting = false;
        clearTimeout(this.watchdog);
        try { if (this.worker) this.worker.terminate(); } catch (e) {}
        this.worker = null;
        this.start();
      } else if (d.type === 'error' || d.type === 'worker-error' || d.type === 'exit') {
        this.fail(String(d.data || d.type));
      }
    },
    retry() {
      this.starting = false; this.ready = false;
      this.attempt++;
      if (this.attempt < Math.max(RAPFI_DATA_URLS.length, RAPFI_WASM_URLS.length)) {
        try { if (this.worker) this.worker.terminate(); } catch (e) {}
        this.worker = null;
        this.start();
        return;
      }
      this.fail('load');
    },
    fail(reason) {
      if (this.broken) return;
      this.broken = true; this.ready = false; this.starting = false;
      clearTimeout(this.watchdog);
      try { if (this.worker) this.worker.terminate(); } catch (e) {}
      this.worker = null; this.mainInst = null;
      engineWaitingLoad = false;
      console.warn('[Rapfi] engine unavailable (' + reason + '); using the built-in search.');
      $('msg').textContent = say('engineFallback');
      engineThinking = false;
      const pend = enginePending; enginePending = null;
      const cb = this.onReady; this.onReady = null;
      if (cb) { cb(); return; }
      if (pend && pend.kind === 'move' && pend.tok === token) botTurn(pend.tok);
    },
    send(cmd) {
      if (!this.ready) return;
      if (this.useMain) {
        const inst = this.mainInst;
        setTimeout(() => { try { if (inst && inst.sendCommand) inst.sendCommand(cmd); } catch (e) {} }, 30);
      } else if (this.worker) {
        this.worker.postMessage({ type: 'command', data: cmd });
      }
    }
  };

  function engineLoadProgress(text) {
    const m = /(\d+)\s*\/\s*(\d+)/.exec(text);
    engineLoadStatus = m && +m[2] > 0 ? Math.min(100, Math.round(100 * m[1] / m[2])) + '%' : '';
    if (engineWaitingLoad && busy) $('msg').textContent = say('engineLoading') + (engineLoadStatus ? ' ' + engineLoadStatus : '');
  }

  function engineTurnMs() { return level === 6 ? 1500 : 400; }

  function engineSync() {
    Engine.send('START ' + N);
    Engine.send('INFO RULE 0');
    Engine.send('INFO timeout_turn ' + engineTurnMs());
    Engine.send('INFO timeout_match 2147480000');
    Engine.send('INFO PONDERING 0');
    engineSize = N;
    engineLen = 0;
  }

  function engineRequestMove(tok) {
    if (Engine.broken) return runSearch(botColor(), 8, 6000, 20, 14, mv => finishBot(tok, mv));
    if (!Engine.ready) {
      engineWaitingLoad = true;
      update();
      Engine.ensure(() => { if (tok === token && level === 6 && mode === 'bot' && phase === 'play' && turn === botColor()) botTurn(tok); });
      return;
    }
    if (engineThinking) {
      /* The engine may still be searching (e.g. a stale request after a game
         reset): commands are dropped while it thinks, so stop the search and
         defer the new request until its late reply has been consumed. */
      enginePending = { kind: 'discard', tok, after: () => { engineLen = -1; engineRequestMove(tok); } };
      Engine.send('STOP');
      return;
    }
    const len = moveLog.length;
    if (engineSize !== N || engineLen < 0 || len < engineLen) engineSync();
    if (len === 0 && engineLen === 0) {
      enginePending = { kind: 'move', tok };
      engineThinking = true;
      Engine.send('BEGIN');
    } else if (len === engineLen + 1 && moveLog[len - 1].c !== botColor()) {
      const mv = moveLog[len - 1];
      enginePending = { kind: 'move', tok };
      engineThinking = true;
      Engine.send('TURN ' + (mv.p % N) + ',' + ((mv.p / N) | 0));
      engineLen = len;
    } else {
      const lines = ['BOARD'];
      for (let i = 0; i < len; i++) {
        const mv = moveLog[i];
        lines.push((mv.p % N) + ',' + ((mv.p / N) | 0) + ',' + (mv.c === botColor() ? 1 : 2));
      }
      lines.push('DONE');
      enginePending = { kind: 'move', tok };
      engineThinking = true;
      Engine.send(lines.join('\n'));
      engineLen = len;
    }
  }

  function engineOnLine(line) {
    if (line == null) return;
    const m = /^\s*(\d+),\s*(\d+)\s*$/.exec(String(line));
    if (!m) return;
    engineThinking = false;
    const x = +m[1], y = +m[2];
    const pending = enginePending;
    enginePending = null;
    if (!pending) {
      Engine.send('TAKEBACK ' + x + ',' + y);
      engineLen = -1;
      return;
    }
    if (pending.kind === 'discard') {
      Engine.send('TAKEBACK ' + x + ',' + y);
      engineLen = -1;
      if (pending.after) pending.after();
      return;
    }
    if (pending.tok !== token) { engineLen = -1; return; }
    const ok = x >= 0 && y >= 0 && x < N && y < N && board && board[idx(x, y)] === EMPTY;
    finishBot(pending.tok, ok ? { x: x, y: y } : null);
    if (ok) engineLen = moveLog.length;
  }

  /* ================= computer opponent ================= */
  function botColor() { return opp(human); }

  function maybeBot() {
    if (mode !== 'bot' || phase !== 'play' || turn !== botColor() || busy || manualTimerPaused) return;
    busy = true;
    update();
    const tok = token;
    setTimeout(() => {
      if (tok !== token) return;
      if (manualTimerPaused) { busy = false; update(); return; }
      botTurn(tok);
    }, 250);
  }

  function botTurn(tok) {
    const color = botColor();
    if (level >= 2) {
      const win = findFive(color);
      if (win) return finishBot(tok, { x: win[0], y: win[1] });
      const block = findFive(opp(color));
      if (block) return finishBot(tok, { x: block[0], y: block[1] });
    }
    if (level === 1) {
      const any = nearCells(2);
      const list = [];
      if (any) {
        for (let p = 0; p < nearCap; p++) {
          if (board[p] === EMPTY && nearStamp[p] === nearStampV) list.push({ x: p % N, y: (p / N) | 0 });
        }
      }
      if (!list.length) { const m = N >> 1; list.push({ x: m, y: m }); }
      return finishBot(tok, list[(Math.random() * list.length) | 0]);
    }
    if (level === 2) {
      const cands = genCands(color, 4);
      if (!cands.length) { const m = N >> 1; return finishBot(tok, { x: m, y: m }); }
      const weights = [8, 4, 2, 1];
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let pick = cands[0];
      for (let i = 0; i < cands.length; i++) { r -= weights[i]; if (r <= 0) { pick = cands[i]; break; } }
      return finishBot(tok, pick);
    }
    if (level === 3) return runSearch(color, 2, 1200, 12, 12, mv => finishBot(tok, mv));
    if (level === 4) return runSearch(color, 4, 2800, 16, 10, mv => finishBot(tok, mv));
    if (level === 6 && !Engine.broken) return engineRequestMove(tok);
    return runSearch(color, 8, 6000, 20, 14, mv => finishBot(tok, mv));
  }

  function finishBot(tok, mv) {
    if (tok !== token) return;
    busy = false;
    if (!mv) {
      for (let p = 0; p < N * N; p++) {
        if (board[p] === EMPTY) { mv = { x: p % N, y: (p / N) | 0 }; break; }
      }
    }
    if (mv) play(mv.x, mv.y);
  }

  function requestHint() {
    if (busy || manualTimerPaused || phase !== 'play') return;
    if (mode === 'bot' && turn !== human) return;
    busy = true;
    const tok = token;
    update();
    $('msg').textContent = say('hintPending');
    setTimeout(() => {
      if (tok !== token) return;
      runSearch(turn, 2, 1200, 14, 12, mv => {
        if (tok !== token) return;
        busy = false;
        hintCell = mv ? Array.of(mv.x, mv.y) : null;
        update();
        if (!mv) $('msg').textContent = say('hintNone');
      });
    }, 30);
  }

  function clearHint() { hintCell = null; }

