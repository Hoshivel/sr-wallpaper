<!-- hoshivel:agent-rules v1 -> https://github.com/Hoshivel/workspace -->

# AGENTS.md — sr-wallpaper

> 共通流程以 [workspace](https://github.com/Hoshivel/workspace) 的 `AGENTS.md`
> 為準；本檔只列本倉庫規則。

## 0. 開工前

1. 讀 `../workspace/focus.md` 與 `../workspace/AGENTS.md`；缺少時先
   `git clone https://github.com/Hoshivel/workspace.git ../workspace`，
   取不到就停止並說明。
2. 待辦與日誌在 `workspace/todo/sr-wallpaper/`、`workspace/logs/sr-wallpaper/`；
   不得在本倉庫另建副本。

## 1. 入場閱讀順序

1. `README.md` —— 本倉庫的定位、Wallpaper Engine 匯入與低負載設計說明。
2. `src/engine/` —— 純確定性元素地形引擎（37 格浮島、地形反應、雙 AI 靈火與 6 關殘局）。
3. `src/render/` —— 2.5D 等角浮島 Canvas 渲染器、調色盤與靜音預設的 Web Audio 音效。
4. `src/wallpaperApi.ts` 與 `public/project.json` —— Wallpaper Engine 屬性對接與暫停／節能控制器。
5. `src/i18n/messages.ts` —— 四語字典（`zh-TW`、`zh-CN`、`en`、`ja`）。

## 2. 驗證

改動後執行；綠燈再更新該事項的 `Status:`（`Editing` → `待驗證`）：

```sh
npm run typecheck
npm test
npm run build
hoshi test
```

`npm run build` 會依序執行型別檢查、單元測試、`vite build`、`scripts/build-workshop.mjs` 產生 Steam Workshop 壓縮包，以及 `scripts/check-dist.mjs` 靜態相對路徑與外部請求稽核。

## 3. 這個倉庫的特殊規則

- **本倉庫是公開倉庫**，採 Apache-2.0 授權。不得提交私有倉庫 Git 歷史、內部服務或拓撲描述、內網位址、金鑰或任何非公開素材。
- **零執行期相依與全相對路徑**：`package.json` 不得加入 `dependencies`；`vite.config.ts` 必須保持 `base: "./"`，產物 `dist/index.html` 的所有 `src`／`href` 皆須為相對路徑，以符合 Wallpaper Engine CEF 本機載入。
- **離線與靜默預設**：執行期不得發出任何 `fetch`、`WebSocket`、`EventSource`、`XMLHttpRequest`、`sendBeacon` 或載入外部字型／CDN；音效（`sound`）預設必須關閉，且 `?` 資訊卡不得自動開啟。
- **確定性引擎與低負載節能**：`src/engine/` 不得呼叫 `Math.random`、`Date` 或 DOM／網路 API，隨機一律透過 `src/engine/rng.ts`。`setPaused(true)` 必須立即取消 `requestAnimationFrame` 並停止模擬計時；`idleThrottle` 開啟且無互動達 10 秒時須降頻至 15 FPS。
- **屬性鍵對齊與四語一致**：`public/project.json` 的 `general.properties` 鍵名必須與 `src/wallpaperApi.ts` 的 `parseUserProperties` 完全一致。`zh-TW` 為文案型別正本，`zh-CN`、`en`、`ja` 必須缺一不可。
- 文件與註解沿用倉庫既有風格：**正體中文為主**（程式碼註解英文），
  狀態關鍵字（`Status:` 的那幾個值）保持原樣以利機器辨識。
