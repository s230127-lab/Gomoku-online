# models/ — AI 引擎檔案

此目錄存放兩款 AI 引擎的執行檔案，由 GitHub Actions 工作流
[`.github/workflows/install-models.yml`](../.github/workflows/install-models.yml)
自動下載並提交（GitHub Release 資產不帶 CORS 頭，瀏覽器無法跨域讀取，
因此必須與網頁同源部署）：

| 引擎 | 等級 | 檔案 | 來源 | 大小 |
| --- | --- | --- | --- | --- |
| Katagomo | Lv 5 | `models/katagomo.onnx` | [hzyhhzy/KataGomo](https://github.com/hzyhhzy/KataGomo) release `gomoku20261004`（`katagomo_b24c256h8tflrs.onnx`） | ~88 MB |
| Rapafi | Lv 6 | `models/rapfi/rapfi-single-simd128.js` `.wasm` `.data` | [brianhliou/rapfi-wasm](https://github.com/brianhliou/rapfi-wasm) release `v0.1.0`（Rapfi `1387d113` 單線程 SIMD128 瀏覽器構建） | ~41 MB |

- `katagomo.onnx` 輸入 `input_spatial [1,22,15,15]` + `input_global [1,39]`，
  輸出 `out_policy [1,4,226]` 與 `out_value [1,3]`，編碼語義對應 KataGomo
  （分支 Gom2024）`NNInputs::fillRowV101`，並已用真實模型實測驗證。
- Rapfi 構建以 Gomocup（piskvork）協議通信：`START 15`、`INFO rule 0`（無禁手）、
  `BOARD` + 棋譜 + `DONE`。`rapfi.data` 內含網絡檔案與配置（CC0，見上游 NETWORKS-LICENSE）。
- 若工作流尚未運行，頁面仍可正常遊玩：Lv 5 首次使用時才會嘗試下載模型，
  Lv 6 首次使用時才會載入 Rapfi；失敗時自動退回 Lv 4。
