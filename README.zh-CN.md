# 五子棋在线 Gomoku Online

以繁体中文为默认界面的浏览器五子棋游戏，可切换为英文。可在电脑、平板和手机上游玩，支持人机对弈、同机双人对弈，以及面对面对弈。界面与架构采用同系列围棋项目 [weiqi_online](https://github.com/s230127-lab/weiqi_online) 的设计：欢迎页、规则确认页、新手引导、对局状态栏、面对面模式与胜利动画均与该项目一致。

## 功能

- **9／13／15 路棋盘（默认 15×15），无禁手规则**：黑先白后，先在横、竖或斜线连成五子者胜。Lv 5 Katagomo 模型仅支持 15×15，选择其他棋盘时自动改用 Lv 4。
- **三种对弈模式**：人机对弈、双人对弈、面对面对弈。
- **六级电脑**：
  - Lv 1–4：内建启发式搜索与蒙特卡洛模拟（700／2800 次模拟）。
  - **Lv 5 · Katagomo 模型**（难度等级 5）：KataGomo（[hzyhhzy/KataGomo](https://github.com/hzyhhzy/KataGomo)，KataGo 式 AlphaZero 架构）导出的 ONNX 模型，通过 onnxruntime-web 在浏览器内推理，首次使用时下载。
  - **Lv 6 · Rapafi 引擎**（难度等级 6）：Rapfi（[dhbloo/rapfi](https://github.com/dhbloo/rapfi)）的浏览器 WASM 构建（[brianhliou/rapfi-wasm](https://github.com/brianhliou/rapfi-wasm) v0.1.0），以 Gomocup 协议在隐藏 iframe 的 Worker 内搜索，首次使用时载入。
- **棋局分析（Gomocalc）**：按「分析目前局面」或「整局棋谱分析」，即在新标签页打开 Gomoku Calculator（原 [gomocalc.github.io](https://gomocalc.github.io)，现已迁移至 [gomocalc.com](https://gomocalc.com)）并自动带入当前棋局，查看胜率、最佳着法与主要变化；也可直接复制 Gomocalc 格式棋谱（如 `h8i9j10`）到该站粘贴分析。页面另附本机快速形势走势图。
- **Google 登录与 Firebase 排行榜**：总战绩榜（胜 3 分、和 1 分）与各等级最快取胜时间榜。未设置 Firebase 或未登录时，对弈功能完全不受影响。
- **新手引导、计时、自动开新局、胜利彩带**等细节。

## 对弈模式

| 模式 | 说明 |
| --- | --- |
| 人机对弈 | 与电脑对弈。可选择 Lv 1–Lv 6，以及自己执黑（先行）或执白。 |
| 双人对弈 | 两位玩家轮流使用同一台设备和同一个棋盘。 |
| 面对面对弈 | 将平板或笔记本平放在两位玩家中间；白方坐上方、黑方坐下方，双方信息区会朝向各自一侧。认输需连按两次以防误触。 |

## 电脑等级与 AI 引擎

| 等级 | 引擎 | 说明 |
| --- | --- | --- |
| Lv 1 | 内建 | 随机落子（有五连即取胜）。 |
| Lv 2 | 内建 | 战术规则：取胜、挡四、依威胁评分落子。 |
| Lv 3 | 内建 | 候选点蒙特卡洛模拟（700 次）。 |
| Lv 4 | 内建 | 更多候选点、更多模拟（2800 次），思考最久的内建等级。 |
| **Lv 5** | **Katagomo**（难度 5） | Katagomo b24c256 ONNX 模型（88 MB），单次策略推理 + 快速模型价值头重排，开局带少量随机。 |
| **Lv 6** | **Rapafi**（难度 6） | Rapfi WASM 引擎完整搜索，每手 3 秒预算，通过 Gomocup 协议沟通。 |

Katagomo 模型的张量编码语义对应 KataGomo（Gom2024 分支）`NNInputs::fillRowV101`：空间 22 通道（棋盘、当前方、对方、禁手点、VCF 胜点）＋ 全局 39 通道（无禁手规则标记），值头输出「当前方胜／对方胜／无结果」。以上语义已用真实模型做过实测验证（四连必胜点、挡四点、值头视角）。

## 棋局分析（Gomocalc）

- Gomoku Calculator 原托管于 `gomocalc.github.io`，现整站迁移至 `gomocalc.com`；旧域名的跳转**不保留路径**，因此本项目的分析链接直接指向 `gomocalc.com/#/<棋谱>`，确保棋局自动带入。
- 棋谱格式与 gomocalc 前端 `posStr` 一致：每手「列字母 + 行号」连写，如 `h8i9j10`。
- 分析在新标签页进行，计算完全发生在 Gomocalc 网站内；本页内建的黑方形势走势图仅为本机快速估算，仅供参考。

## 部署到 GitHub Pages

1. 把整个项目推送到 GitHub 仓库，在仓库 Settings → Pages 选择从 `main` 分支部署。
2. 首次推送后，手动触发（或由工作流自动运行）**Install AI engine models** 工作流；它会把 Katagomo ONNX 模型与 Rapfi WASM 构建下载到 `models/` 并提交。模型安装完成前，Lv 5／Lv 6 会在首次使用时尝试下载，失败则自动退回 Lv 4。
3. **Firebase（可选）**：创建 Firebase 项目，启用 Google 登录与 Firestore，然后把配置填入 `index.html`顶部的 `FIREBASE_CONFIG`，并部署 `firestore.rules`。未填写时登录与排行榜自动停用，游戏正常运行。

### 项目结构

```
├── index.html          # 主游戏（单文件应用：棋盘、AI、Gomocalc 分析、Firebase）
├── engine-rapfi.html   # Rapfi WASM 引擎桥接页（隐藏 iframe + Worker）
├── firestore.rules     # Firestore 安全规则（排行榜）
├── models/
│   ├── README.md       # 模型文件说明（由工作流安装）
│   ├── katagomo.onnx   # Lv 5 Katagomo 模型（工作流下载）
│   └── rapfi/          # Lv 6 Rapafi 构建（工作流下载）
└── .github/workflows/
    ├── validate-game.yml    # 内嵌 JavaScript 语法检查
    └── install-models.yml   # 下载并提交 AI 引擎模型
```

部署到 GitHub Pages 或其他静态网站主机时，请保留整个项目结构，尤其是 `models/`、`engine-rapfi.html`、`firestore.rules` 和许可文件。

## 本地运行

直接用浏览器打开 `index.html` 即可游玩（Lv 1–4、双人与面对面模式完全离线可用）。Lv 5／Lv 6 与排行榜需要 HTTP 服务：

```sh
python3 -m http.server 8000
# 然后打开 http://localhost:8000/
```

## 致谢与许可

- 界面与架构对标 [weiqi_online](https://github.com/s230127-lab/weiqi_online)。
- [KataGomo](https://github.com/hzyhhzy/KataGomo)（Katagomo 模型，见 `KATAGOMO_LICENSE.txt`）。
- [Rapfi](https://github.com/dhbloo/rapfi) 引擎及其浏览器构建 [rapfi-wasm](https://github.com/brianhliou/rapfi-wasm)（GPL-3.0，见 `RAPFI_LICENSE.txt`；网络文件 CC0）。
- [Gomoku Calculator (Gomocalc)](https://gomocalc.com/)（原 gomocalc.github.io）线上棋局分析。
- [onnxruntime-web](https://github.com/microsoft/onnxruntime) 与 [Chart.js](https://www.chartjs.org/)。
