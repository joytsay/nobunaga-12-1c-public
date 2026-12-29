# P17.0C2 地圖轉換工具

由地圖檔產生 `lib/map170.js`、`public/general-*.glb`、`public/blue-*.webp` 與 `public/btn-*.png`。需要 Python 3、numpy 與 Pillow。地圖檔不隨專案提供，請從 README 的資料站連結下載。

在一個空的工作目錄放入 `map17/map.bin`（地圖檔）、`map17/files/`（以 `mpq.py` 解出的資料表與 `war3map.j`，檔名的反斜線改為底線）、`map17/roster.json`（由 `roster2.py` 產生）及 `war3nobu/`（資料站三頁名單的純文字），再從該目錄依序執行：

1. `all.py` 轉換模型。
2. `skills.py`、`gen.py --write` 產生武將資料。技能原文與數值來自能力表和 `war3map.w3a`。
3. `pack.py 74` 壓縮貼圖與動畫。

`jass.py A08F` 會列出指定技能在 `war3map.j` 的觸發程式，用來核對間隔、半徑與傷害。技能規則寫在 `lib/moves.js`，數值一律讀取各級說明文字。
