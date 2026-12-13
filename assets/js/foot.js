/*! GENERATED FILE — edit projects/foot/src/ and run `npm run build` in projects/foot. */
/*!
 * foot.js — footer widgets for dahi.icu
 *
 * Reads its whole configuration from the JSON block emitted by
 * layouts/partials/extend-footer.html (#foot-config), so the markup stays
 * static and the script stays cacheable.
 *
 * Widgets
 *   1. #htmer_time  — site uptime counter (one interval, paused while hidden)
 *   2. #api-data    — visitor card from the edge API (src/whour.worker.js)
 *   3. #site-stats  — owned by umami.js (rendered from [data-site-total])
 */
(function (w, d) {
  'use strict';

  /* ------------------------------------------------------------------- i18n */

  var I18N = {
    'zh-tw': {
      uptime: function (days, hours, mins, secs) {
        return days + ' 天 ' + hours + ' 時 ' + mins + ' 分 ' + secs + ' 秒';
      },
      loading: '少女祈禱中…',
      unavailable: '訪客資訊暫時不可用',
      visitor: '你的造訪',
      unknown: '未知位置',
      details: '更多連線細節',
      protocol: '協定',
      tls: 'TLS',
      rtt: 'TCP RTT',
      timezone: '時區',
      ip: '來源 IP',
      ua: '瀏覽器',
      utc: 'UTC 時間',
    },
    'zh-cn': {
      uptime: function (days, hours, mins, secs) {
        return days + ' 天 ' + hours + ' 时 ' + mins + ' 分 ' + secs + ' 秒';
      },
      loading: '少女祈祷中…',
      unavailable: '访客信息暂时不可用',
      visitor: '你的本次访问',
      unknown: '未知位置',
      details: '更多连接细节',
      protocol: '协议',
      tls: 'TLS',
      rtt: 'TCP RTT',
      timezone: '时区',
      ip: '来源 IP',
      ua: '浏览器',
      utc: 'UTC 时间',
    },
    en: {
      uptime: function (days, hours, mins, secs) {
        return days + 'd ' + hours + 'h ' + mins + 'm ' + secs + 's';
      },
      loading: 'Loading…',
      unavailable: 'Visitor info is unavailable right now',
      visitor: 'This visit',
      unknown: 'Unknown location',
      details: 'Connection details',
      protocol: 'Protocol',
      tls: 'TLS',
      rtt: 'TCP RTT',
      timezone: 'Timezone',
      ip: 'Client IP',
      ua: 'User agent',
      utc: 'UTC time',
    },
    ja: {
      uptime: function (days, hours, mins, secs) {
        return days + '日 ' + hours + '時間 ' + mins + '分 ' + secs + '秒';
      },
      loading: '読み込み中…',
      unavailable: '訪問者情報を取得できません',
      visitor: '今回のアクセス',
      unknown: '不明な位置',
      details: '接続の詳細',
      protocol: 'プロトコル',
      tls: 'TLS',
      rtt: 'TCP RTT',
      timezone: 'タイムゾーン',
      ip: 'クライアント IP',
      ua: 'ユーザーエージェント',
      utc: 'UTC 時刻',
    },
  };

  /* ------------------------------------------------------------------ setup */

  var cfgEl = d.getElementById('foot-config');
  if (!cfgEl) return;

  var cfg = null;
  try {
    cfg = JSON.parse(cfgEl.textContent);
  } catch (e) {
    return;
  }
  if (!cfg) return;

  var lang = String(cfg.lang || d.documentElement.lang || 'zh-TW').toLowerCase();
  var LANG_ALIAS = {
    'zh-sg': 'zh-cn',
    'zh-hans': 'zh-cn',
    'zh-cn': 'zh-cn',
    'zh-tw': 'zh-tw',
    'zh-hant': 'zh-tw',
    'zh-hk': 'zh-tw',
  };
  var dict =
    I18N[lang] || I18N[LANG_ALIAS[lang]] || I18N[lang.split('-')[0]] || I18N['zh-tw'];

  /* ------------------------------------------------------------------ utils */

  function fetchJson(url, ms) {
    var opts = { credentials: 'omit', mode: 'cors', cache: 'no-store' };
    var ctrl = null;

    if (typeof w.AbortController === 'function') {
      ctrl = new w.AbortController();
      opts.signal = ctrl.signal;
    }

    var timer = ctrl
      ? w.setTimeout(function () {
          ctrl.abort();
        }, ms || 5000)
      : null;

    return w.fetch(url, opts).then(
      function (r) {
        if (timer) w.clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      },
      function (err) {
        if (timer) w.clearTimeout(timer);
        throw err;
      },
    );
  }

  function el(tag, cls, text) {
    var node = d.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function pick(obj, keys) {
    if (!obj) return '';
    for (var i = 0; i < keys.length; i++) {
      var v = obj[keys[i]];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return '';
  }

  /* ------------------------------------------------------------- 1. uptime */

  var uptimeEl = d.getElementById('htmer_time');
  var startTs = Date.parse(cfg.start || '');

  if (uptimeEl && !isNaN(startTs)) {
    var lastText = '';
    var interval = null;

    var tick = function () {
      var secs = Math.max(0, Math.floor((Date.now() - startTs) / 1000));
      var text = dict.uptime(
        Math.floor(secs / 86400),
        Math.floor((secs % 86400) / 3600),
        Math.floor((secs % 3600) / 60),
        secs % 60,
      );

      if (text !== lastText) {
        uptimeEl.textContent = text;
        lastText = text;
      }
    };

    var start = function () {
      if (interval) return;
      tick();
      interval = w.setInterval(tick, 1000);
    };

    var stop = function () {
      if (!interval) return;
      w.clearInterval(interval);
      interval = null;
    };

    start();
    d.addEventListener('visibilitychange', function () {
      if (d.hidden) stop();
      else start();
    });
  }

  /* ------------------------------------------------- 2. visitor card (API) */

  var apiEl = d.getElementById('api-data');

  if (apiEl && cfg.whour) {
    apiEl.textContent = dict.loading;

    fetchJson(cfg.whour, cfg.timeout || 5000).then(
      function (data) {
        apiEl.textContent = '';
        renderVisitor(apiEl, data, dict);
      },
      function () {
        apiEl.textContent = dict.unavailable;
      },
    );
  }

  function renderVisitor(mount, data, t) {
    var cf = data.cfInfo || data.cf || {};
    var headers = data.headers || {};

    var bits = [
      pick(cf, ['country', 'countryName', 'continent']),
      pick(cf, ['colo']),
      pick(cf, ['asOrganization', 'asn']),
    ].filter(Boolean);

    // Layout uses inline styles on purpose: Blowfish ships a pre-compiled
    // Tailwind bundle, so utilities the theme never uses do not exist.
    var line = el('span', 'font-semibold', t.visitor + ' ');
    line.appendChild(el('span', null, bits.length ? bits.join(' · ') : t.unknown));
    mount.appendChild(line);

    var proto = '';
    if (String(cf.isQUIC) === 'true') proto = 'HTTP/3';
    else if (String(cf.isHTTP2) === 'true') proto = 'HTTP/2';

    var rows = [
      [t.protocol, proto],
      [t.tls, [pick(cf, ['tlsVersion']), pick(cf, ['tlsCipher'])].filter(Boolean).join(' · ')],
      [t.rtt, pick(cf, ['clientTcpRtt']) !== '' ? pick(cf, ['clientTcpRtt']) + ' ms' : ''],
      [t.timezone, pick(cf, ['timezone'])],
      [t.ip, pick(headers, ['cf-connecting-ip'])],
      [t.ua, pick(headers, ['user-agent'])],
      [t.utc, data.utcTime || ''],
    ].filter(function (row) {
      return row[1] !== '' && row[1] != null;
    });

    if (!rows.length) return;

    var box = d.createElement('details');
    box.style.marginTop = '0.15rem';

    var summary = d.createElement('summary');
    summary.style.cursor = 'pointer';
    summary.style.opacity = '0.7';
    summary.textContent = t.details;
    box.appendChild(summary);

    var list = d.createElement('div');
    list.style.display = 'grid';
    list.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    list.style.columnGap = '0.75rem';
    list.style.fontSize = '11px';
    list.style.lineHeight = '1.1rem';
    list.style.wordBreak = 'break-all';

    rows.forEach(function (row) {
      var wrap = d.createElement('div');
      var key = d.createElement('span');
      key.style.opacity = '0.6';
      key.textContent = row[0] + '：';
      wrap.appendChild(key);
      wrap.appendChild(d.createTextNode(row[1]));
      list.appendChild(wrap);
    });

    box.appendChild(list);
    mount.appendChild(box);
  }
})(window, document);
