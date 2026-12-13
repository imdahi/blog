# foot — 頁尾元件與邊緣 API

原本散在 `layouts/partials/extend-head.html`、`extend-head-uncached.html` 與
`p.yu.ac.cn/assets/js/general-foot.js` 的頁尾程式碼，集中在這個專案裡維護，
再由 `build.mjs` 產出到部落格的 `assets/js/`。

```
projects/foot/
├── src/
│   ├── foot.js         頁尾元件：上線計時、訪客卡片
│   ├── umami.js        Umami 統計：站點總瀏覽量 + 每篇文章瀏覽量
│   ├── s2t.js          繁簡轉換（含 <title>、語言選單）
│   └── whour.worker.js 訪客卡片用的 Cloudflare Worker（GET /whour）
├── build.mjs           複製 src/*.js → ../../assets/js/
├── wrangler.toml       Worker 部署設定
└── package.json
```

## 建置

```bash
cd projects/foot
npm run build     # 或 node build.mjs
npm run dev       # watch
```

產物為 `blog/assets/js/{foot,umami,s2t}.js`，已提交進倉庫，因此沒有 Node 的環境
也能直接 `hugo`。建置流程另外會跑一次（`scripts/prebuild.sh`），避免原始碼與產物漂移。

## 頁面契約

| 產生端 | 標記 | 消費端 |
| --- | --- | --- |
| `extend-footer.html` | `#foot-config`（JSON） | `foot.js` |
| `extend-footer.html` | `#htmer_time`、`#api-data`、`[data-site-total]` | `foot.js`、`umami.js` |
| `extend-head.html` | `#umami-config`（JSON）、`window.__s2tCfg` | `umami.js`、`s2t.js` |
| `meta/views.html` | `[data-views='["/a/","/zh-sg/a/"]']` | `umami.js` |

所有設定讀 `config/_default/params.toml` 的 `[footApi]`、`[umamiStats]`、`[s2t]`。

## Umami 官方 Cloud API 重點

站點已從自架實例（`umami.yu.ac.cn`）切到 <https://cloud.umami.is>，`umami.js`
一次同時支援兩種部署，差別只在 `[umamiStats]` 的 `baseUrl` / `region` / `apiPath`：

| 部署 | baseUrl | apiPath |
| --- | --- | --- |
| Umami Cloud | `https://cloud.umami.is` | 由 `region` 推導成 `/analytics/<region>/api`（`us`、`eu` 實測都通） |
| 自架 v3 | 自己的域名 | `/api` |

Cloud 的分享與統計端點都在 region 前綴底下（`/analytics/us/api/share/<id>`、
`/analytics/us/api/websites/<uuid>/stats`），`https://cloud.umami.is/api/...`
不是 API（會回應用程式 HTML）。Cloud 對這幾個 API 回 `access-control-allow-origin: *`，
所以瀏覽器可直連，不需要 Worker 中轉。

要填的值：`[umamiAnalytics] websiteid`（Cloud 的 Website ID）與 `[umamiStats] shareId`
（分享連結 `/share/<id>` 的 id）。填完先用
`node scripts/umami-check.mjs <shareId> [--region us|eu]` 驗證。

Umami 從 v3 起有兩處與舊寫法不相容，這裡都處理了：

1. **分享 token 需要兩個標頭**：`x-umami-share-token: <token>` 加上
   `x-umami-share-context: 1`，少了後者會被 `checkAuth()` 判成
   「Share token used outside share context」而回 401。
2. **`url=` 參數已移除**，改用 `path=`，且值支援運算子前綴：
   `path=eq./a/,/zh-sg/a/`（`eq.` 是預設，可省略）。

另外追蹤器仍在 `/script.js`，站點統計端點仍是
`/api/websites/{id}/stats` 與 `/api/websites/{id}/metrics`；
`compare` 只接受 `prev` / `yoy`，傳 `compare=false` 會 400。

`umami.js` 的取數策略：

- 分享 token 存 `sessionStorage`（預設 30 分鐘），重複瀏覽不再請求。
- 單一瀏覽量元素 → 一次 `/stats`（多語路徑以逗號合併成一次查詢）。
- 一頁多個元素（列表頁）→ 一次 `/metrics?type=path&limit=N` 拿到整張對照表。
- 每個請求 5 秒逾時，失敗顯示 `—`，不會留下永久轉圈的骨架。

## 邊緣 API（訪客卡片）

```bash
cd projects/foot
npx wrangler deploy        # 先改 wrangler.toml 的 routes
```

`GET /whour` 回傳 `{ connectionInfo, cfInfo, headers, utcTime }`，全部取自當前請求，
不落地儲存；`MASK_IP=true`（預設）會遮掉 IP 尾段。前端只顯示摘要，其餘收在
`<details>` 裡。

對應設定：`params.toml` → `[footApi] whour`。
