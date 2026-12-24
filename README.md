# 地底一口氣

地底基地生存遊戲：養人物、接管線、組合資源，把電、水、氧氣和食物做成閉環。

線上玩：https://vbpig0603.github.io/foni/

- 手機會自動進精簡模式，平板和電腦會進全模式，都能從選單切換。
- 畫面風格在選單裡切換，共六種。
- 存檔留在同一台裝置的瀏覽器裡。

## 修改

原始碼在 `src/`，`index.html` 是產生出來的，不要直接改。

    node src/build.js   # 重新產生 index.html
    node src/bot.js     # 讓自動玩家跑幾局，檢查平衡

- `sim.js`：規則與模擬
- `look.js`：六種畫面風格的顏色、材質與光線
- `art.js`：繪圖
- `ui.js`、`shell.html`：操作與畫面
