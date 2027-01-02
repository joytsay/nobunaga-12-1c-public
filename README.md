# 《信長之野望》12.1c 網頁版

第 12 版的可攜式原始碼。玩家以暱稱加入兩隊各五人的戰局，也可以進入演武場，由九位電腦武將陪練。共 97 位武將：武將帳篷提供織田軍 35 位和聯合軍 34 位專屬武將，港口提供 27 位共同可選的中立武將，另有 1 位本站自創、兩軍皆可選用的「酒池肉林軍」武將（由原版模型改裝，見 `scripts/make-guest.py`）。其中 23 位的模型取自 12.1c，技能與數值依信長之野望資訊站的 16.3B2 版資料；73 位取自 P17.0C2 地圖。內建模型、技能特效、召喚物、武將語音、主畫面與戰場音樂取自《魔獸爭霸III》，著作權屬 Blizzard Entertainment。選角可預覽模型和動作。部分技能與特效為網頁版近似實作。專案收尾與交付規則見 AGENTS.md。
參考資料url: [信長之野望P資料站](https://sites.google.com/view/war3nobu/)、[refrozen（Warcraft III: The Frozen Throne 1.26a 逆向工程，Apple Silicon）](https://github.com/retronative/refrozen)、[信長之野望資訊站](https://war3nobu.wltw.org/)

## 本機啟動

使用 Node.js 24.22.1 以上版本、npm 和 Git。建置命令也會呼叫系統的 zip 及 unzip。Windows 可在 WSL 中執行。

首次啟動時，先在專案根目錄安裝套件、建置遊戲並建立本機 D1 資料表。

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_arena.sql
npm start
```

開啟終端機顯示的本機網址。再次啟動已建置的版本只需執行 `npm start`。開發時使用 `npm run dev`。資料表只需建立一次。

| 位置 | 用途 |
| --- | --- |
| `/` | 暱稱登入、線上大廳與 5v5 |
| `/?practice=1` | 演武場 |
| `/?practice=1&effects=1` | 八招戰場演示。按「定格」看招式最明顯的瞬間，左右換招或重播。 |
| `/?practice=1&model=1` | 織田信長 3D 模型與動畫 |

### 自架公開網址

`scripts/serve-public.mjs` 以 HTTPS 對外提供遊戲，並擋下 Wrangler 的除錯端點。先讓遊戲在本機 8790 埠執行，再啟動代理：

```sh
npm start -- --port 8790
TLS_CERT=cert.pem TLS_KEY=key.pem node scripts/serve-public.mjs
```

預設網址為 `https://主機:4200/121c`，根網址和其他頁面一律回 404。可用 `PUBLIC_PORT`、`PUBLIC_PATH` 和 `ORIGIN_PORT` 調整。

## 連線移動預測

連線戰場依照 [Cheetah 的 Three.js 教學](https://purrnet.dev/docs/cheetah/getting-started/your-first-game?engine=three-js) 加入本機移動模擬。每個分頁只在本機跑一份 Cheetah 0.56.0，處理十個玩家席位的方向與位置。三維模型由既有的 Three.js 場景繪製。瀏覽器仍透過原房間 API 傳送操作，伺服器以每秒 10 次更新戰局，判定命中與勝負，無須 PurrLay 金鑰或額外房間。

點開戰場的 FPS 面板可查看「移動預測」。Cheetah 60 Hz 指每秒 60 次模擬更新，實際幀率與網路往返時間另列。WebAssembly 尚未載入或初始化失敗時，自動沿用內建的 JavaScript 預測。

`npm run dev` 和 `npm run build` 都會先執行 `npm run build:motion`。第一次建置需連線下載官方編譯器（Linux x64 約 98 MB），之後會使用快取。也可用 `PURR_COMMAND` 指定相同版本的 `bin/purr` 絕對路徑。修改 `motion/src/` 後請重新執行 `npm run build:motion` 並重新整理網頁。產生的 WebAssembly 和模組位於 `public/motion/`。

## 專案結構

- `app/` 包含 React 介面與房間 API。
- `lib/` 包含 Three.js 戰場、人物骨架、軟體繪圖、遊戲規則與音效。
  - `lib/particles.js` 是 GPU 粒子批次，`lib/ultimates.js` 是各絕招的 3D 特效。不支援 WebGL 時改用 `lib/skillfx.js` 的 2D 特效，選角預覽也使用 2D 特效。
  - `lib/map121.js` 與 `lib/map170.js` 是兩版地圖的武將資料。`lib/moves.js`（P17）與 `lib/moves121.js`（12.1c）定義技能規則，`lib/craft.js` 負責執行。`lib/atlas.js` 是戰場尺寸與三路座標，取自 12.1c 地圖。`scripts/map170/` 是由地圖產生資料與模型的工具。
- `public/` 包含 GLB、貼圖、介面與音訊。
- `drizzle/` 包含 D1 結構。玩家資料和本機資料庫不隨專案提供。
- `server/` 與 `src/ohmygame/` 包含演武模擬器和 SDK。

## 驗證與匯出

執行 `npm run test:studio` 測試角色動畫、房間同步、戰鬥、輸入與完整對局。執行 `npm run export:dojo` 產生可匯入 OhMyGame 的單機演武專案 `public/Sengoku-Dojo.zip`。完整多人模式使用 Vinext、Cloudflare Workers 和 D1，部署時需設定自己的 DB 綁定並執行資料庫遷移。單純推送到 GitHub 不會更新既有網站。

這份匯出已去除來源網站的專案識別碼和部署歷史。第三方程式碼授權請參閱 `public/ohmygame-LICENSE.txt`、`scripts/vite/sites-vite-plugin.LICENSE` 和 `vendor/`。遊戲素材不包含在上述程式碼授權內。
