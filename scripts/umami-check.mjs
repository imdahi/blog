/**
 * Validate an Umami share link before wiring it into the site.
 *
 *   node scripts/umami-check.mjs <shareId>
 *   node scripts/umami-check.mjs <shareId> --region eu
 *   node scripts/umami-check.mjs <shareId> --base http://192.168.1.10:3000 --api-path /api
 *   node scripts/umami-check.mjs <shareId> --path /posts/foo/
 *
 * Prints the websiteId, the all-time pageviews and (with --path) that page's
 * count, using exactly the two headers the browser client sends:
 *   x-umami-share-token, x-umami-share-context: 1
 *
 * Nothing is written anywhere; this is a read-only probe.
 */
const args = process.argv.slice(2);
const shareId = args.find((a) => !a.startsWith('--'));

if (!shareId) {
  console.error('usage: node scripts/umami-check.mjs <shareId> [--region us|eu] [--base URL] [--api-path PATH] [--path PAGE]');
  process.exit(1);
}

function flag(name, fallback = '') {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1] || fallback;
}

const region = flag('region', 'us');
const base = flag('base', 'https://cloud.umami.is').replace(/\/+$/, '');
const apiPath = flag('api-path', region ? `/analytics/${region}/api` : '/api');
const pagePath = flag('path', '');
const API = base + apiPath;

const HINTS = {
  400: '参数不合法（v3 的 compare 只接受 prev/yoy，url= 已改成 path=）',
  401: '缺 x-umami-share-token / x-umami-share-context，或 token 不属于这个站点',
  403: '分享没开启对应区块（overview/breakdown 等）',
  404: '分享链接不存在：shareId 写错、分享已删除，或 region 选错',
};

async function get(path, headers = {}) {
  const res = await fetch(API + path, { headers, signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  let body;

  try {
    body = JSON.parse(text);
  } catch {
    body = text.slice(0, 200);
  }

  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} ${JSON.stringify(body)}`);
    err.hint = HINTS[res.status] || '';
    throw err;
  }

  return body;
}

const line = (label, value) => console.log(`${label.padEnd(14)} ${value}`);

// v3 returns flat numbers, v2 wrapped them as { value, prev }.
const num = (field) => (typeof field === 'number' ? field : field?.value ?? 0);

try {
  console.log(`api            ${API}\n`);

  const share = await get(`/share/${encodeURIComponent(shareId)}`);
  const websiteId = share.websiteId || share.shareId;

  line('websiteId', websiteId);
  line('shareType', share.shareType);
  line('parameters', JSON.stringify(share.parameters || {}));
  line('token', share.token ? `${share.token.slice(0, 12)}… (${share.token.length} chars)` : 'MISSING');

  const headers = { 'x-umami-share-token': share.token, 'x-umami-share-context': '1' };
  const range = `startAt=0&endAt=${Date.now()}`;

  const total = await get(`/websites/${websiteId}/stats?${range}`, headers);
  line('pageviews', num(total.pageviews));
  line('visitors', num(total.visitors));

  const metrics = await get(`/websites/${websiteId}/metrics?type=path&limit=5&${range}`, headers);
  console.log('\ntop paths');
  for (const row of metrics.slice(0, 5)) console.log(`  ${String(row.y).padStart(7)}  ${row.x}`);

  if (pagePath) {
    const p = encodeURIComponent(`eq.${pagePath}`);
    const one = await get(`/websites/${websiteId}/stats?${range}&path=${p}`, headers);
    console.log('');
    line('this path', `${num(one.pageviews)}  (${pagePath})`);
  }

  console.log('\nOK — 可以填进 config/_default/params.toml 了');
} catch (err) {
  console.error(`\nFAILED: ${err.message}`);
  if (err.hint) console.error(`hint: ${err.hint}`);
  process.exit(1);
}
