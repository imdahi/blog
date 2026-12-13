# Dahi 的技術部落格 ![code-size](https://img.shields.io/github/languages/code-size/dahisea/blowfi)

Hugo + [Blowfish](https://blowfish.page/) 的個人站點：Linux、Cloudflare CDN/WAF、OpenWrt、DNS 與網路調校的實戰筆記。
線上版：<https://dahi.icu>

## 結構

| 路徑 | 用途 |
| --- | --- |
| `config/_default/` | Hugo 設定（`hugo.toml`、`params.toml`、語言、選單、`module.toml`） |
| `content/` | 文章與頁面，以繁體為母本 |
| `layouts/` | 覆寫 Blowfish 的樣板（`extend-head`、`extend-footer`、`meta/views`、語言選單） |
| `projects/foot/` | 頁尾元件與 API 的獨立專案：訪客卡片、Umami 統計、繁簡引擎、邊緣 API |
| `assets/js/` | 由 `projects/foot` 產生的檔案（已提交，讓單純 `hugo` 也能建置） |
| `scripts/` | 建置前處理、繁簡轉換、社群卡片產生器 |

## 開發

```bash
npm install                       # sharp，僅 scripts/social-card 需要
bash scripts/prebuild.sh          # 產生 assets/js 與 *.zh-SG.md
hugo server -D
```

Windows 用 `pwsh -File scripts/prebuild.ps1`；繁簡文案互轉用
`node scripts/s2t-text.mjs hant <file>`。

`*.zh-SG.md` 是 `scripts/prebuild.*` 產生的鏡像，已在 `.gitignore` 中，不要手動編輯。

## 頁尾 / 分析資料流

- `layouts/partials/meta/views.html` 只輸出 `data-views='["/a/","/zh-sg/a/"]'`。
- `assets/js/umami.js`（來源 `projects/foot/src/umami.js`）向 Umami Cloud 的分享 API 取數，
  一次 `/metrics` 補滿整頁計數，並用 `sessionStorage` 快取。
- `assets/js/foot.js` 負責上線計時與訪客卡片，資料來自 `projects/foot/src/whour.worker.js`
  部署出的邊緣 API。
- 設定集中在 `params.toml` 的 `[umamiStats]`、`[footApi]`、`[s2t]`。

### Umami（官方 Cloud）

`umami.yu.ac.cn` 已停用，站點改走 <https://cloud.umami.is>（region `us`）。

| 設定 | 值 |
| --- | --- |
| `[umamiAnalytics] websiteid` | `74f81639-1668-4346-9475-ed89658d59e0` |
| `[umamiStats] shareId` | `sJX1qdaaqpPUG6OD`（<https://cloud.umami.is/share/sJX1qdaaqpPUG6OD>） |
| API base | `https://cloud.umami.is/analytics/us/api`（由 `region` 推導） |

兩個值留空時站點不會載入統計腳本，瀏覽數位置顯示 `—`；換帳號或換站點後用
`node scripts/umami-check.mjs <shareId> [--region us|eu]` 先驗證一次。

GTM 容器 `GTM-NT6DQD78` 裡原本有一條 `Umami` custom HTML 標籤，硬寫死
`https://umami.yu.ac.cn/script.js`（舊 id `2e20b135-…`），與本站 tracker 重複計數。
該標籤已移除，發布版容器只剩 `Google`、`Microsoft Clarity`、`Baidu` 三條；
現在站點的統計來源只有本倉庫輸出的那個 tracker。

## 部署

Push 到 `main` 後由 GitHub Actions（`.github/workflows/hugo.yml`）建置並發佈到
`gh-pages`；Netlify 設定（`netlify.toml`）為備援，兩者都先跑 `scripts/prebuild.sh`。
Hugo 版本固定於 `0.161.1`，主題以 Hugo Module 引入（見 `config/_default/module.toml`）。

## 贊助

本站點及其附屬網路服務由 [**VPS.Town**](https://vps.town/) 提供贊助。

## 授權

文章著作權歸作者所有；站點程式碼以本倉庫授權條款開放（見 `LICENSE`）。
