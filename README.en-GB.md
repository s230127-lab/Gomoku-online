# Gomoku 五子棋

A browser gomoku game with Traditional Chinese as the default interface. Playable on computers, tablets and phones, with games against the computer, two players on one device, and face-to-face play.

[繁體中文](./README.md) · [简体中文](./README.zh-CN.md) · [English (UK)](./README.en-GB.md) · [English (US)](./README.en-US.md)

## About this project

This project is a gomoku game built around a single web page. The main program is an `index.html` shell plus game modules in `js/`, with a small bridge in `engine/` that loads the Rapfi engine; no server or database is needed, and the Lv 1–5 computer opponents run entirely in the browser.

- **Game website:** [GitHub Pages](https://s230127-lab.github.io/Gomoku-online/)
- **GitHub repository:** https://github.com/s230127-lab/Gomoku-online
- **Main game program:** [index.html](./index.html)

## Features

- **Three play modes:** versus the computer, two players, face-to-face.
- **Six computer levels:** Lv 1–5 run in the browser, from random moves to a deep eight-ply search; Lv 6 runs the real Rapfi engine compiled to WebAssembly.
- **Three board sizes:** 9×9, 13×13 and 15×15 (the standard gomoku board).
- **Colour choice:** in computer mode, choose to play Black or White.
- **Game controls:** undo, hint, resign, new game, and an option to restart automatically after finishing.
- **Timer:** shows the game duration; can be stopped and resumed manually.
- **Win display:** the winning line is highlighted on the board, with a victory animation and a result page.
- **Face-to-face layout:** when sharing a tablet or laptop, White's information faces up and Black's faces down.
- **Beginner guide:** explains how to play, with an option to reopen it during the game.
- **Bilingual interface:** Traditional Chinese and English, switchable at any time.

## Getting started

Open the [game website](https://s230127-lab.github.io/Gomoku-online/) to play. A recent version of Chrome, Edge, Firefox or Safari is recommended.

## Play modes

| Mode | Description |
| --- | --- |
| Versus computer | Play against the computer. Choose Lv 1–Lv 6, the board size and your colour. |
| Two players | Two players take turns on the same device and board. |
| Face-to-face | Place the tablet or laptop between the two players; White sits at the top, Black at the bottom, and each side's information and buttons face them. |

Face-to-face mode suits a shared device. Resigning requires a second confirmation to reduce accidental taps.

## Computer levels

| Level | Name | How it plays |
| --- | --- | --- |
| Lv 1 | Beginner | Chooses random points near existing stones. |
| Lv 2 | Easy | Uses pattern scoring (five, open four, four, open three and so on); takes immediate wins and blocks the opponent's five-in-a-row points, with a little randomness. |
| Lv 3 | Intermediate | Two-ply alpha-beta search that considers the opponent's best reply. |
| Lv 4 | Advanced | Alpha-beta search up to four plies deep (iterative deepening with a time limit); handles double open threes, four-three forks and other compound threats. |
| Lv 5 | Katagomo | Built-in deep search: alpha-beta pruning of up to eight plies (iterative deepening, up to six seconds per move), clearly stronger than Lv 4. |
| Lv 6 | Rapfi | Runs the real [Rapfi](https://github.com/dotb1ue/rapfi) engine (a top Gomocup engine) compiled to WebAssembly, thinking in a background worker over the Gomocup protocol; about 40 MB of engine and network files are downloaded on first use, with an automatic fallback to the built-in Lv 5 search if loading fails. |

Lv 1–5 all run in the browser and no model is downloaded. Lv 6 downloads the engine files (about 40 MB) from a pinned distribution on first use and the browser caches them. Actual thinking time varies with device performance and board size.

## Basic rules

1. **Black plays first:** Black moves first, then players alternate placing stones on the intersections.
2. **Five in a row wins:** the first side to align five or more stones horizontally, vertically or diagonally wins.
3. **Free-style rules:** there are no forbidden moves; overlines of six or more stones also win.
4. **Draw:** if the board fills up without five in a row, the game is a draw.
5. **Resign:** either side may resign at any time; face-to-face mode asks for confirmation.

## Controls

- **Place a stone:** click or tap an intersection.
- **Undo:** return to the previous position; in computer mode the computer's reply is undone as well.
- **Hint:** the computer suggests a move for the side to play, shown as a dashed ring on the board.
- **Resign:** end the game; face-to-face mode asks for confirmation.
- **Stop timer:** pause the clock and lock the board; play resumes after the timer continues.
- **New game:** restart, changing the mode, board size, colour and computer level.

## Language and beginner guide

The interface supports Traditional Chinese and English, switchable on the welcome page or at the top of the game screen. The choice is saved in the current browser.

The beginner guide appears on first play. It can be skipped, and reopened at any time via the "How to play" button.

## Local preview and deployment

The game consists of a single HTML file plus the engine loader. Opening `index.html` directly in a browser is enough for Lv 1–5; the Lv 6 Rapfi engine needs to be served over HTTP or GitHub Pages (use the command below for a local preview).

Run this in the project root:

```bash
python -m http.server 8000
```

Then open http://localhost:8000/.

### GitHub Pages setup

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select the `main` branch and the `/(root)` directory.
4. Save the settings and wait for GitHub Pages to finish deploying.

Site URL: https://s230127-lab.github.io/Gomoku-online/

## Project structure

```text
.
├── index.html
├── js/
│   ├── i18n.js
│   ├── game-1.js
│   ├── game-2.js
│   ├── game-3.js
│   └── game-4.js
├── engine/
│   ├── engine-worker.js
│   └── README.md
├── LICENSE
├── README.md
├── README.zh-CN.md
├── README.en-GB.md
├── README.en-US.md
└── .github/
    └── workflows/
        └── validate-game.yml
```

## Automated checks

The **Validate game JavaScript** workflow in GitHub Actions extracts and syntax-checks the inline boot script inside `index.html` whenever it changes; the page also self-checks at load time that the `js/` game modules loaded completely. Pushes and pull requests touching `index.html` trigger the check.

## Licence

This project is released under the [MIT Licence](./LICENSE). The Rapfi engine used by Lv 6 is a separate component released under GPL-3.0-or-later (see [engine/README.md](./engine/README.md)); this repository loads an unmodified browser build of it with attribution.
