芬妮手作｜2026 聖誕抽獎最終章・15 款聖誕手作教學

2026-12-14 Sally 核准後上線：https://fennystudio.github.io/fenny-christmas-15/ （GitHub Pages，main 分支根目錄，push 就更新）。
版型沿用 fenny-free-tutorials。每款三種按鈕：「▶ 看影片教學」連該款 IG Reels 一分鐘教學、「📖 看圖解教學」連既有教學頁（只有 6 款有）、「🛒 選購材料包」連官網。

- 抽獎區只放重點，參加細則以貼文為準；12/16（三）21:00（台灣時間）後自動改成「已開獎」。
- 卡片區最後一張「藍莓寶寶」是加碼款，不是聖誕款：頁面仍寫 15 款，不放進主視覺小圖與材料包區，XMAS50 不適用。設定是 `_work/make_page.py` 的 `BONUS`。
- 16 支 Reels（15 款＋加碼款）的核對結果在 `tests/reels.json`。之後有新的重發版要換連結，改 `_work/make_page.py` 的 `TUTORIALS`，並同步 `tests/reels.json`。
- 糖果千層聖誕樹、冰雪童話聖誕樹一律寫全名，測試會擋。
- GA4 沿用芬妮那組，事件前綴 `xmas15_`（view、click_bNNN、seen_bNNN、coupon_copy），對照表在 `tracking.json`。只有正式網域 fennystudio.github.io 會送數據，本機預覽不送。QA 用 `?fenny_qa=1&qa_run=<8 位以內英數>`。
- 2026-12-14 上線後以 QA 模式驗過：瀏覽、曝光、點擊都送出且 GA 端回 204；GA 後台報表尚未核對。

重建：`python3 _work/make_page.py`（`_work/` 不進版控，含單檔預覽 `_work/preview.html`）。
測試：`node --test tests/tracking.test.js`。
