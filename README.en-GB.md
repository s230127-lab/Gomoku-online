# Gomoku Online

A browser-based Gomoku (five-in-a-row) game with Traditional Chinese as the default interface, switchable to English. Playable on desktop, tablet and mobile against the computer, with two-player and face-to-face modes. The interface and architecture mirror the companion Go project [weiqi_online](https://github.com/s230127-lab/weiqi_online): the welcome page, rules confirmation, first-play guide, game status bar, face-to-face mode and win animation all match that project.

## Features

- **9×9 / 13×13 / 15×15 boards (15×15 default), free-style rules**: Black moves first; five or more in a row (horizontally, vertically or diagonally) wins. The Lv 5 Katagomo model serves 15×15 only; other board sizes fall back to Lv 4.
- **Three game modes**: human vs computer, two players on one device, and face-to-face play.
- **Six computer levels**:
  - Lv 1–4: built-in heuristic search and Monte-Carlo playouts (700 / 2800 playouts).
  - **Lv 5 · Katagomo model** (strength level 5): an ONNX model exported from KataGomo ([hzyhhzy/KataGomo](https://github.com/hzyhhzy/KataGomo), a KataGo-style AlphaZero architecture), running in the browser via onnxruntime-web; downloaded on first use.
  - **Lv 6 · Rapafi engine** (strength level 6): the browser WASM build of Rapfi ([dhbloo/rapfi](https://github.com/dhbloo/rapfi), [brianhliou/rapfi-wasm](https://github.com/brianhliou/rapfi-wasm) v0.1.0), searching inside a Worker in a hidden iframe over the Gomocup protocol; loads on first use.
- **Position analysis (Gomocalc)**: press "Analyse current position" or "Analyse whole game" to open Gomoku Calculator (originally [gomocalc.github.io](https://gomocalc.github.io), now [gomocalc.com](https://gomocalc.com)) in a new tab with the current game preloaded, showing win rate, best moves and main lines. The move list can also be copied in Gomocalc format (e.g. `h8i9j10`) and pasted there. A local quick evaluation chart is also built in.
- **Google sign-in and a Firebase leaderboard**: an overall ranking (win 3 pts, draw 1 pt) plus fastest-win boards per level. Without Firebase or sign-in, playing works exactly the same.
- Guided tutorial, timer, auto-restart, win confetti and other touches.

## Game modes

| Mode | Description |
| --- | --- |
| Human vs CPU | Choose Lv 1–Lv 6 and play Black (first) or White. |
| Two players | Take turns on the same device and board. |
| Face to face | Lay the tablet or laptop flat between the two players; White sits at the top, Black at the bottom, and each side's info panel faces its player. Resign requires a second confirming press. |

## Computer levels and AI engines

| Level | Engine | Description |
| --- | --- | --- |
| Lv 1 | Built-in | Random moves (takes a five when available). |
| Lv 2 | Built-in | Tactical rules: win, block fours, threat-scored moves. |
| Lv 3 | Built-in | Monte-Carlo playouts on candidate moves (700 playouts). |
| Lv 4 | Built-in | More candidates and playouts (2800) — the strongest built-in level. |
| **Lv 5** | **Katagomo** (level 5) | Katagomo b24c256 ONNX model (88 MB); one policy pass per move, value-head re-ranking when fast, slight opening variety. |
| **Lv 6** | **Rapafi** (level 6) | Full Rapfi WASM search with a 3-second budget per move, communicated over the Gomocup protocol. |

The Katagomo tensor encoding follows KataGomo (branch Gom2024) `NNInputs::fillRowV101`: 22 spatial channels (board, current player, opponent, forbidden points, VCF win point) plus 39 global channels (free-style rule flag), and the value head outputs current-player win / opponent win / no-result. These semantics were verified against the real model (forced-five completion, four-blocking, value perspective).

## Position analysis (Gomocalc)

- Gomoku Calculator was originally hosted at `gomocalc.github.io` and has moved to `gomocalc.com`. The old domain's redirect **does not preserve the path**, so analysis links in this project point directly at `gomocalc.com/#/<move-list>` so the position is carried over.
- The move-list format matches gomocalc's front-end `posStr`: each move is a column letter plus row number, concatenated (e.g. `h8i9j10`).
- Analysis runs in a new tab and all computation happens on the Gomocalc site. The built-in Black-evaluation chart is only a local quick estimate for reference.

## Deploying to GitHub Pages

1. Push the whole project to a GitHub repository, then in Settings → Pages deploy from the `main` branch.
2. After the first push, run the **Install AI engine models** workflow (or let it run automatically); it downloads the Katagomo ONNX model and the Rapfi WASM build into `models/` and commits them. Until then, Lv 5 / Lv 6 attempt the download on first use and fall back to Lv 4 on failure.
3. **Firebase (optional)**: create a Firebase project, enable Google sign-in and Firestore, fill `FIREBASE_CONFIG` at the top of `index.html`, and deploy `firestore.rules`. If left unfilled, sign-in and the leaderboard stay disabled and the game works normally.

### Project structure

```
├── index.html          # Main game (single-file app: board, AI, Gomocalc analysis, Firebase)
├── engine-rapfi.html   # Rapfi WASM engine bridge (hidden iframe + Worker)
├── firestore.rules     # Firestore security rules (leaderboard)
├── models/
│   ├── README.md       # Model file notes (installed by the workflow)
│   ├── katagomo.onnx   # Lv 5 Katagomo model (downloaded by the workflow)
│   └── rapfi/          # Lv 6 Rapafi build (downloaded by the workflow)
└── .github/workflows/
    ├── validate-game.yml    # Inline JavaScript syntax check
    └── install-models.yml   # Download and commit AI engine models
```

When deploying to GitHub Pages or any other static host, keep the full project structure — especially `models/`, `engine-rapfi.html`, `firestore.rules` and the licence files.

## Running locally

Open `index.html` in a browser to play (Lv 1–4, two-player and face-to-face modes work fully offline). Lv 5 / Lv 6 and the leaderboard need an HTTP server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

## Credits and licences

- Interface and architecture mirror [weiqi_online](https://github.com/s230127-lab/weiqi_online).
- [KataGomo](https://github.com/hzyhhzy/KataGomo) (Katagomo model, see `KATAGOMO_LICENSE.txt`).
- The [Rapfi](https://github.com/dhbloo/rapfi) engine and its browser build [rapfi-wasm](https://github.com/brianhliou/rapfi-wasm) (GPL-3.0, see `RAPFI_LICENSE.txt`; network files CC0).
- [Gomoku Calculator (Gomocalc)](https://gomocalc.com/) (originally gomocalc.github.io) for online position analysis.
- [onnxruntime-web](https://github.com/microsoft/onnxruntime) and [Chart.js](https://www.chartjs.org/).
