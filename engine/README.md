# Rapfi engine (Lv 6)

Level 6 of the computer opponent runs the **real Rapfi engine** in the browser
via WebAssembly. This folder contains only a small worker bridge; the engine
loader, binary and neural-network weights are fetched at runtime from a
pinned, CORS-enabled distribution.

## What is in here

| File | Purpose |
| --- | --- |
| `engine-worker.js` | Web Worker bridge: loads the Emscripten glue from the pinned distribution, feeds Gomocup-protocol commands to the engine's stdin and streams stdout lines back to the page. |

The engine runtime itself (`rapfi-single-simd128.js` glue, ~39 KB;
`rapfi-single-simd128.wasm`, ~1.2 MB; and `rapfi.data`, ~40 MB, which packages
the Rapfi NNUE weights: `mix9svqfreestyle_bs15`, `mix9svqrenju_bs15_white`,
`mix9svqstandard_bs15` plus model files) is downloaded on first use from the
following pinned sources, tried in order:

Glue (jsDelivr):

1. `https://cdn.jsdelivr.net/gh/dupdupduck/dupdupduck.github.io@1418750a970a168215b9297903867bf6974c5a64/build/rapfi-single-simd128.js`
2. `https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/1418750a970a168215b9297903867bf6974c5a64/build/rapfi-single-simd128.js`

WASM:

1. `https://cdn.jsdelivr.net/gh/dupdupduck/dupdupduck.github.io@1418750a970a168215b9297903867bf6974c5a64/build/rapfi-single-simd128.wasm`
2. `https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/1418750a970a168215b9297903867bf6974c5a64/build/rapfi-single-simd128.wasm`
3. `https://dupdupduck.github.io/build/rapfi-single-simd128.wasm`

Data package (over the jsDelivr size limit):

1. `https://raw.githubusercontent.com/dupdupduck/dupdupduck.github.io/1418750a970a168215b9297903867bf6974c5a64/build/rapfi.data`
2. `https://dupdupduck.github.io/build/rapfi.data`

The commit SHA `1418750a970a168215b9297903867bf6974c5a64` is pinned in
`index.html` (`RAPFI_SHA`) so builds stay reproducible.

## Protocol

The game drives Rapfi with the Gomocup (piskvork) protocol:

- `START <size>` — start a new game on an `<size>`×`<size>` board (9/13/15)
- `INFO RULE 0` — free-style rule, matching the game (overlines win, no forbidden moves)
- `INFO timeout_turn 1500`, `INFO timeout_match 2147480000` — thinking budget
- `BEGIN` — engine plays the first move
- `TURN x,y` — the human moved at (x,y); the engine replies with its move
- `BOARD x,y,c … DONE` — full position sync (c: 1 = engine's stones, 2 = opponent's)
- `STOP` / `TAKEBACK x,y` — cancel a running search / roll the engine board back

Moves arrive on stdout as `x,y` lines.

## Attribution and licensing

- Rapfi — one of the strongest Gomoku/Renju engines (Gomocup 2023/2024/2025
  champion engine line), by the Rapfi developers: <https://github.com/dotb1ue/rapfi>.
  License: **GPL-3.0-or-later**. This repository loads an unmodified build of
  the engine as a separate component and does not distribute modified Rapfi
  source; the game code itself is MIT licensed (see the root `LICENSE`).
- WASM browser build and weights package: produced by the
  [gomoku-calculator](https://github.com/dhbloo/gomoku-calculator) project's
  Rapfi Emscripten pipeline, mirrored from
  <https://github.com/dupdupduck/dupdupduck.github.io> (commit
  `1418750a970a168215b9297903867bf6974c5a64`).

## Failure behaviour

If the engine cannot be loaded (offline, unsupported browser without WASM
SIMD, blocked CDN), the game automatically falls back to the built-in
deep-search opponent used by Lv 5 and shows a notice; no data is lost.
