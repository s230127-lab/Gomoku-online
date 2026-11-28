/*
 * Rapfi engine worker — Gomoku-online (Lv 6 · Rapfi)
 *
 * Bridges the Emscripten build of the Rapfi gomoku engine
 * (https://github.com/dotb1ue/rapfi, GPL-3.0-or-later) to the game page.
 * Rapfi speaks the Gomocup piskvork protocol over stdin/stdout; this worker
 * forwards commands sent by the page to the engine's stdin and streams every
 * stdout line back as {type:'stdout'} messages.
 *
 * The Emscripten glue, the .wasm binary and the neural-network data package
 * (rapfi.data, ~40 MB) are NOT stored in this repository: they are fetched at
 * runtime from a pinned, CORS-enabled distribution passed in the init message
 * (urls.glue / urls.wasm / urls.data). See engine/README.md for details and
 * attribution.
 */
'use strict';

let instance = null;
let starting = false;
let attempt = 0;
let URLS = { wasm: [], data: [], glue: [] };

function describeErr(err) {
  if (err == null) return 'unknown error';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return (err.name ? err.name + ': ' : '') + err.message;
  if (typeof err === 'object') {
    if (err.name === 'ExitStatus') return 'engine exited (status ' + err.status + ')';
    try { return JSON.stringify(err); } catch (x) { return String(err); }
  }
  return String(err);
}

function send(type, data) {
  self.postMessage({ type: type, data: data });
}

self.addEventListener('error', e => {
  send('worker-error', describeErr(e.error || e.message || e));
  if (e.preventDefault) e.preventDefault();
});
self.addEventListener('unhandledrejection', e => {
  send('worker-error', 'rejection: ' + describeErr(e.reason));
  if (e.preventDefault) e.preventDefault();
});

function locateFile(url) {
  if (/\.data$/.test(url)) return URLS.data[Math.min(attempt, URLS.data.length - 1)];
  if (/\.wasm$/.test(url)) return URLS.wasm[Math.min(attempt, URLS.wasm.length - 1)];
  return url;
}

function start() {
  if (starting) return;
  starting = true;
  loadGlue(0);
}

/* Load the Emscripten glue from the pinned distribution (tried in order). */
function loadGlue(i) {
  if (typeof self.Rapfi === 'function') return runFactory();
  const list = URLS.glue || [];
  if (i >= list.length) {
    starting = false;
    send('error', 'engine loader unavailable');
    return;
  }
  let loaded = false;
  try {
    importScripts(list[i]);
    loaded = typeof self.Rapfi === 'function';
  } catch (err) {
    loaded = false;
  }
  if (loaded) return runFactory();
  loadGlue(i + 1);
}

function runFactory() {
  const factory = self.Rapfi;
  factory({
    locateFile: locateFile,
    onReceiveStdout: o => send('stdout', o),
    onReceiveStderr: o => send('stderr', o),
    onExit: c => { instance = null; send('exit', c); },
    setStatus: s => send('status', s)
  }).then(mod => {
    instance = mod;
    starting = false;
    send('ready');
  }).catch(err => {
    instance = null;
    starting = false;
    send('retry', attempt + 1);
  });
}

self.onmessage = function (e) {
  const d = e.data || {};
  if (d.type === 'init') {
    attempt = d.attempt || 0;
    URLS = d.urls || URLS;
    start();
  } else if (d.type === 'command') {
    try {
      if (instance) instance.sendCommand(d.data);
    } catch (err) {
      send('worker-error', describeErr(err));
    }
  }
};
