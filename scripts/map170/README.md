# P17.0C2 地圖轉換工具

由地圖檔產生 `lib/map170.js`、`public/general-*.glb`、`public/blue-*.webp`、`public/btn-*.png` 與技能特效 `public/warfx.json`、`public/warfx.webp`。需要 Python 3、numpy 與 Pillow。地圖檔不隨專案提供，請從 README 的資料站連結下載。

在一個空的工作目錄放入 `map17/map.bin`（地圖檔）、`map17/files/`（以 `mpq.py` 解出的資料表與 `war3map.j`，檔名的反斜線改為底線）、`map17/roster.json`（由 `roster2.py` 產生）、`map121/`（12.1c AI 地圖，內容與 `map17/` 相同：`map.bin` 與 `files/`，只有 `fxpack.py` 使用）及 `war3nobu/`（資料站三頁名單的純文字），再從該目錄依序執行：

1. `all.py` 轉換模型。
2. `skills.py`、`gen.py --write` 產生武將資料。技能原文與數值來自能力表和 `war3map.w3a`。
3. `pack.py 74` 壓縮貼圖與動畫。只能在 `gen.py --write` 之後執行一次。
4. `fxpack.py` 把技能用到的原始特效（粒子、光帶、發光模型）打包，由 `lib/warfx.js` 播放。
5. `creatures.py` 轉換召喚物、招式物件與配送馬匹的模型，寫入 `public/general-<名稱>.glb` 與 `lib/creatures.js`，再以 `pack.py 74 <名稱…>` 壓縮。哪個技能用哪個模型、大小與顏色記在 `lib/callups.js`。

戰場音樂由 `scripts/audio/battle.sh` 轉檔。離線包不含戰場音樂。
5. `voices.py <魔獸爭霸III 檔案> write` 依地圖的 `unitSound` 打包武將語音 `public/voice-*.mp3`、`public/cry-*.mp3` 與 `lib/voices.js`，需要 ffmpeg。

地圖沒有附帶的內建模型、貼圖與圖示由 `stock.py` 從解開的《魔獸爭霸III》檔案讀取，預設位置是 `~/rea-output/war3-all`，可用環境變數 `WAR3_FILES` 指定。`nums.py` 列出各技能的數值編號，`shrink.py` 把 12.1c 模型內的 PNG 貼圖改為 WebP。

`jass.py A08F` 會列出指定技能在 `war3map.j` 的觸發程式，用來核對間隔、半徑與傷害。技能規則寫在 `lib/moves.js`，沿用 12.1c 模型的 23 位武將寫在 `lib/moves163.js`（資料由 `scripts/map163/gen.py` 從信長之野望資訊站的網頁文字產生），數值一律讀取各級說明文字。

技能圖示 `public/skills.webp` 與 `lib/skillicons.js` 由 `scripts/icons/gen.py` 依兩張地圖的技能表產生。
