# 五子棋線上 Gomoku Online

以繁體中文為預設界面的瀏覽器五子棋遊戲，可切換為英文。可在電腦、平板和手機上游玩，支援人機對弈、同機雙人對弈，以及面對面對弈。介面與架構採用同系列圍棋專案 [weiqi_online](https://github.com/s230127-lab/weiqi_online) 的設計：歡迎頁、規則確認頁、新手導覽、對局狀態列、面對面模式與勝利動畫均與該專案一致。

![board](https://img.shields.io/badge/board-15%C3%9715-c2571b) ![engines](https://img.shields.io/badge/AI-Katagomo%20Lv5%20%2B%20Rapafi%20Lv6-7a3cf0)

## 功能

- **9／13／15 路棋盤（預設 15×15），無禁手規則**：黑先白後，先在橫、豎或斜線連成五子者勝。Lv 5 Katagomo 模型僅支援 15×15，選擇其他棋盤時自動改用 Lv 4。
- **三種對弈模式**：人機對弈、雙人對弈、面對面對弈。
- **六級電腦**：
  - Lv 1–4：內建啟發式搜尋與蒙地卡羅模擬（700／2800 次模擬）。
  - **Lv 5 · Katagomo 模型**（難度等級 5）：KataGomo（[hzyhhzy/KataGomo](https://github.com/hzyhhzy/KataGomo)，KataGo 式 AlphaZero 架構）匯出的 ONNX 模型，透過 onnxruntime-web 在瀏覽器內推理，首次使用時下載。
  - **Lv 6 · Rapafi 引擎**（難度等級 6）：Rapfi（[dhbloo/rapfi](https://github.com/dhbloo/rapfi)）的瀏覽器 WASM 構建（[brianhliou/rapfi-wasm](https://github.com/brianhliou/rapfi-wasm) v0.1.0），以 Gomocup 協議在隱藏 iframe 的 Worker 內搜尋，首次使用時載入。
- **棋局分析（Gomocalc）**：按「分析目前局面」或「整局棋譜分析」，即在新分頁開啟 Gomoku Calculator（原 [gomocalc.github.io](https://gomocalc.github.io)，現已遷移至 [gomocalc.com](https://gomocalc.com)）並自動帶入目前棋局，查看勝率、最佳著手與主要變化；亦可直接複製 Gomocalc 格式棋譜（如 `h8i9j10`）到該站貼上分析。頁面另附本機快速形勢走勢圖。
- **Google 登入與 Firebase 排行榜**：總戰績榜（勝 3 分、和 1 分）與各等級最快取勝時間榜。未設定 Firebase 或未登入時，對弈功能完全不受影響。
- **新手引導、計時、自動開新局、勝利彩帶**等細節。

## 對弈模式

| 模式 | 說明 |
| --- | --- |
| 人機對弈 | 與電腦對弈。可選擇 Lv 1–Lv 6，以及自己執黑（先行）或執白。 |
| 雙人對弈 | 兩位玩家輪流使用同一台設備和同一個棋盤。 |
| 面對面對弈 | 將平板或筆電平放在兩位玩家中間；白方坐上方、黑方坐下方，雙方資訊區會朝向各自一側。認輸需連按兩次以防誤觸。 |

## 電腦等級與 AI 引擎

| 等級 | 引擎 | 說明 |
| --- | --- | --- |
| Lv 1 | 內建 | 隨機落子（有五連即取勝）。 |
| Lv 2 | 內建 | 戰術規則：取勝、擋四、依威脅評分落子。 |
| Lv 3 | 內建 | 候選點蒙地卡羅模擬（700 次）。 |
| Lv 4 | 內建 | 更多候選點、更多模擬（2800 次），思考最久的內建等級。 |
| **Lv 5** | **Katagomo**（難度 5） | Katagomo b24c256 ONNX 模型（88 MB），單次策略推理 + 快速模型價值頭重排，開局帶少量隨機。 |
| **Lv 6** | **Rapafi**（難度 6） | Rapfi WASM 引擎完整搜尋，每手 3 秒預算，透過 Gomocup 協議溝通。 |

Katagomo 模型的張量編碼語義對應 KataGomo（Gom2024 分支）`NNInputs::fillRowV101`：空間 22 通道（棋盤、當前方、對方、禁手點、VCF 勝點）＋ 全局 39 通道（無禁手規則標記），值頭輸出「當前方勝／對方勝／無結果」。以上語義已用真實模型做過實測驗證（四連必勝點、擋四點、值頭視角）。

## 棋局分析（Gomocalc）

- Gomoku Calculator 原託管於 `gomocalc.github.io`，現整站遷移至 `gomocalc.com`；舊域名的跳轉**不保留路徑**，因此本專案的分析連結直接指向 `gomocalc.com/#/<棋譜>`，確保棋局自動帶入。
- 棋譜格式與 gomocalc 前端 `posStr` 一致：每手「列字母 + 行號」連寫，如 `h8i9j10`。
- 分析在新分頁進行，計算完全發生在 Gomocalc 網站內；本頁內建的黑方形勢走勢圖僅為本機快速估算，僅供參考。

## 部署到 GitHub Pages

1. 把整個專案推送到 GitHub 倉庫，在倉庫 Settings → Pages 選擇從 `main` 分支部署。
2. 首次推送後，手動觸發（或由工作流自動運行）**Install AI engine models** 工作流；它會把 Katagomo ONNX 模型與 Rapfi WASM 構建下載到 `models/` 並提交。模型安裝完成前，Lv 5／Lv 6 會在首次使用時嘗試下載，失敗則自動退回 Lv 4。
3. **Firebase（可選）**：目前 `index.html` 已設定此專案的 Firebase Web app。請在 Firebase Console → Authentication → Sign-in method 啟用 Google；再到 Authentication → Settings → Authorized domains 加入 `s230127-lab.github.io`（只填主機名稱，不要加 `https://` 或路徑）。建立 Firestore 並部署 `firestore.rules`。若你在 Google Cloud Console 限制 Web API key，網站來源限制需允許 `https://s230127-lab.github.io/*`；API restrictions 需保留 `identitytoolkit.googleapis.com`（Identity Toolkit API）及 `securetoken.googleapis.com`（Token Service API）。使用其他 Firebase 專案時，請以該專案 Firebase Console 的 Web app configuration 替換 `index.html` 內的 `firebaseConfig`。

### 專案結構

```
├── index.html          # 主遊戲（單檔應用：棋盤、AI、Gomocalc 分析、Firebase）
├── engine-rapfi.html   # Rapfi WASM 引擎橋接頁（隱藏 iframe + Worker）
├── firestore.rules     # Firestore 安全規則（排行榜）
├── models/
│   ├── README.md       # 模型檔案說明（由工作流安裝）
│   ├── katagomo.onnx   # Lv 5 Katagomo 模型（工作流下載）
│   └── rapfi/          # Lv 6 Rapafi 構建（工作流下載）
└── .github/workflows/
    ├── validate-game.yml    # 內嵌 JavaScript 語法檢查
    └── install-models.yml   # 下載並提交 AI 引擎模型
```

部署到 GitHub Pages 或其他靜態網站主機時，請保留整個專案結構，尤其是 `models/`、`engine-rapfi.html`、`firestore.rules` 和許可文件。

## 本地運行

直接用瀏覽器打開 `index.html` 即可遊玩（Lv 1–4、雙人與面對面模式完全離線可用）。Lv 5／Lv 6 與排行榜需要 HTTP 服務：

```sh
python3 -m http.server 8000
# 然後打開 http://localhost:8000/
```

## 致謝與許可

- 介面與架構對標 [weiqi_online](https://github.com/s230127-lab/weiqi_online)。
- [KataGomo](https://github.com/hzyhhzy/KataGomo)（Katagomo 模型，見 `KATAGOMO_LICENSE.txt`）。
- [Rapfi](https://github.com/dhbloo/rapfi) 引擎及其瀏覽器構建 [rapfi-wasm](https://github.com/brianhliou/rapfi-wasm)（GPL-3.0，見 `RAPFI_LICENSE.txt`；網絡檔案 CC0）。
- [Gomoku Calculator (Gomocalc)](https://gomocalc.com/)（原 gomocalc.github.io）線上棋局分析。
- [onnxruntime-web](https://github.com/microsoft/onnxruntime) 與 [Chart.js](https://www.chartjs.org/)。
