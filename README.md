# 碎界互動桌布 · Shattered Realms Desktop Arena (`sr-wallpaper`)

[✦ 碎界官網](https://sr.hoshivel.com/?utm_source=sr_wallpaper&utm_medium=readme) · [▶ 網頁免登入試玩](https://demo.sr.hoshivel.com/?utm_source=sr_wallpaper&utm_medium=readme) · [Minecraft (sr-mc)](https://github.com/Hoshivel/sr-mc) · [2D 微縮版 (sr-mini)](https://github.com/Hoshivel/sr-mini) · [互動桌布 (sr-wallpaper)](https://github.com/Hoshivel/sr-wallpaper)

靜謐、低負載、可直接在桌面遊玩的 **2.5D 元素地形浮島 Web 桌布**，為 **Wallpaper Engine**（相容 Steam Workshop）設計，也可在任何現代桌面瀏覽器中直接開啟體驗。

> A serene, ultra-low-idle-CPU playable 2.5D floating hex island Web Wallpaper for **Wallpaper Engine** (Steam Workshop ready), also playable directly in any desktop browser. Apache-2.0 licensed, zero runtime dependencies, 100% offline.

## 特色

- **37 格立體等角浮島**：柔緩星海與極光背景、浮島懸岩底盤、分層崖面、環境光遮蔽、微幅滑鼠視差與平緩呼吸浮動，四周留白便於擺放桌面圖示。
- **三套視覺主題**：`frostfire`（霜焰浮島）、`starmark`（星痕高臺）、`glacial`（冰原裂谷）。
- **五種元素筆刷與地形反應**：
  - **烈焰 (`fire`)**：點燃草地／森林形成三環野火蔓延（隨後自動復原）；蒸騰溪水為雲霧；融化冰與雪；引爆翠藤觸發金色**翠藤星爆**。
  - **寒霜 (`frost`)**：凍結溪水為晶冰；撫平焦土與蒸氣為覆雪；並可短暫減緩火靈火。
  - **石垣 (`wall`)**：平滑升起雕紋石柱（再次點擊收回，非殘局模式 18 秒後自動沉降）。
  - **翠藤 (`vine`)**：於鄰近格萌發發光翠藤，最適合搭配烈焰連鎖引爆。
  - **復原 (`restore`)**：將點擊處與周圍一環輕柔還原為主題原始地貌。
- **三種運作模式**：
  - **沙盒 (`sandbox`)**：自由施放元素連鎖，地形於平靜後自動再生。
  - **殘局 (`puzzle`)**：6 道平靜的 1–3 步確定性元素微殘局，附脈衝目標信標與 `n/m` 進度（各題採用專屬預設主題配色）。
  - **演武 (`ambient`)**：雙自主靈火（火靈／霜靈）悠緩巡遊浮島並觸發反應，無操作時亦自然生動。
- **低負載與 Wallpaper Engine 原生整合**：
  - `setPaused(true)` 時立即呼叫 `cancelAnimationFrame` 並停用時鐘計時器，全螢幕遊戲時零閒置負載。
  - 開啟 `idleThrottle` 後，無操作滿 10 秒自動降頻至 **15 FPS**；移動滑鼠或點擊立即恢復 `fpsLimit`。
  - 音效預設靜音（`sound: false`），右下工具列可一鍵收合，`?` 資訊卡絕不自動彈出。
- **零執行期相依與純相對路徑**：`vite.config.ts` 設定 `base: "./"`，產物 100% 離線可用、無任何外部字型或網路請求。

## 開發與驗證

需求：Node.js `>=22.23.4`

```sh
npm ci
npm run dev       # 本機預覽（http://localhost:5175）
npm run typecheck # TypeScript 嚴格檢查
npm test          # 確定性引擎、殘局、屬性與四語測試
npm run build     # 建置 dist/、產生 Workshop ZIP 並執行靜態稽核
hoshi test
```

`npm run build` 會同步產生 Steam Workshop 壓縮包：`dist-workshop/sr-wallpaper-workshop.zip`。

## 匯入 Wallpaper Engine 與發佈至 Steam Workshop

1. 執行 `npm run build`，取得 `dist/` 目錄與 `dist-workshop/sr-wallpaper-workshop.zip`。
2. **方式 A（推薦：開啟已封裝專案）**：
   - 將 `dist/` 完整複製（或解壓 `dist-workshop/sr-wallpaper-workshop.zip`）至 `<Steam>/steamapps/common/wallpaper_engine/projects/myprojects/sr-wallpaper/`。
   - 在 Wallpaper Engine 編輯器開啟該資料夾內的 `project.json`。
3. **方式 B（透過 Create Wallpaper 新建）**：
   - 開啟 **Wallpaper Engine** → 左下角 **Open Wallpaper / 開啟桌布** → **Create Wallpaper / 製作桌布**，選取 **`dist/index.html`**（由編輯器產生新的專案檔）。
   - 將 `dist/assets/`、`dist/favicon.svg`、`dist/preview.jpg` 複製到新專案資料夾，並把 `dist/project.json` 內的 `general.properties` 合併進新專案的 `project.json`。
4. 在屬性面板可直接調整語言（`locale`）、模式（`mode`）、主題（`theme`）、幀率上限（`fpsLimit`）、閒置降頻（`idleThrottle`）、時鐘、控制列、微粒、音效與主題色；Wallpaper Engine 主程式的 `applyGeneralProperties.fps` 亦會自動生效並覆寫較高的幀率上限。
5. 確認預覽圖 `dist/preview.jpg` 後，即可透過編輯器的 **Workshop → Prepare for publishing** 發佈。

> **驗證狀態**：Windows 真機 Wallpaper Engine 匯入與 10 項屬性即時調整尚屬**待驗收**（本機／CI 僅完成無頭瀏覽器與靜態產物稽核）。

## 碎界衍生生態導航

| 專案 | 遊戲／平台 | 衍生玩法簡介 |
| :--- | :--- | :--- |
| [sr-demo](https://demo.sr.hoshivel.com/?utm_source=sr_wallpaper&utm_medium=readme) | Web / Cloudflare Workers | 純本地離線 2.5D 六角格元素戰術對戰（免登入試玩） |
| [sr-mini](https://github.com/Hoshivel/sr-mini) | Web / itch.io | 極簡 2D 火柴人 7×5 元素連鎖謎題與無盡波次 |
| [sr-wallpaper](https://github.com/Hoshivel/sr-wallpaper) | Wallpaper Engine / Web | 低負載 37 格浮島元素沙盒與靜謐微殘局 |
| [sr-mc](https://github.com/Hoshivel/sr-mc) | Minecraft（Data Pack / Fabric / Forge / NeoForge / Quilt） | 零設定元素地形戰術資料包與多載入器模組 |
| [sr-dst](https://github.com/Hoshivel/sr-dst) | Don't Starve Together（Lua 5.1） | 營火星盤與元素符文模組 |
| [sr-balatro](https://github.com/Hoshivel/sr-balatro) | Balatro（Steamodded / Lua） | 元素連鎖牌組與小丑牌模組 |
| [sr-mindustry](https://github.com/Hoshivel/sr-mindustry) | Mindustry v7/v8（PC / Android） | 元素迷宮塔防模組 |
| [sr-terraria](https://github.com/Hoshivel/sr-terraria) | Terraria（tModLoader 1.4.4 / C#） | 元素法杖與星盤介面模組 |
| [sr-stardew](https://github.com/Hoshivel/sr-stardew) | Stardew Valley 1.6（SMAPI / C#） | 星之果實沙龍第三台元素街機模組 |
| [sr-sts](https://github.com/Hoshivel/sr-sts) | Slay the Spire（BaseMod / Java 8） | 地形編織者元素戰場模組 |

## 授權與連結

- 授權條款：[Apache-2.0](./LICENSE)
- 免費瀏覽器試玩：[demo.sr.hoshivel.com](https://demo.sr.hoshivel.com/?utm_source=sr_wallpaper&utm_medium=readme)
- 官方網站：[sr.hoshivel.com](https://sr.hoshivel.com/?utm_source=sr_wallpaper&utm_medium=readme#play)
