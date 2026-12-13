/*! GENERATED FILE — edit projects/foot/src/ and run `npm run build` in projects/foot. */
/*!
 * umami.js — Umami (v3 API) stats client for dahi.icu
 *
 * Replaces the old inline bootstrap in extend-head.html plus the per-span
 * fan-out in extend-head-uncached.html.
 *
 * Design goals
 *   - one request per page load in the common case (metrics map) instead of
 *     1 + 2·N
 *   - cached values paint synchronously from sessionStorage, so a second view
 *     of the same page costs zero requests
 *   - every request has a timeout; a dead instance degrades to "—" instead of
 *     leaving pulsing placeholders forever
 *
 * Markup contract (emitted by layouts/partials/meta/views.html + extend-footer.html)
 *   <span data-views='["/posts/a/","/zh-sg/posts/a/"]'>…</span>
 *   <span data-site-total>…</span>
 *
 * Umami v3 API notes (see projects/foot/README.md)
 *   GET {base}/api/share/{slug}                     -> { websiteId, token, parameters }
 *   GET {base}/api/websites/{id}/stats?startAt&endAt[&path=eq.a,b]
 *       headers: x-umami-share-token, x-umami-share-context: 1
 *   GET {base}/api/websites/{id}/metrics?type=path&limit=N&startAt&endAt
 *   `compare` only accepts prev|yoy in v3 (compare=false is a 400), `url=` is gone.
 */
(function (w, d) {
  'use strict';

  var cfgEl = d.getElementById('umami-config');
  if (!cfgEl) return;

  var cfg = null;
  try {
    cfg = JSON.parse(cfgEl.textContent);
  } catch (e) {
    return;
  }
  if (!cfg || !cfg.enable || !cfg.baseUrl || !cfg.shareId) return;

  var V3 = String(cfg.apiVersion || 'v3') !== 'v2';
  var API = cfg.baseUrl.replace(/\/+$/, '') + (cfg.apiPath || '/api');
  var TIMEOUT = cfg.timeout || 5000;
  var TTL = cfg.cacheTtl == null ? 600 : cfg.cacheTtl;
  var SHARE_TTL = cfg.shareTtl == null ? 1800 : cfg.shareTtl;
  var PREFIX = 'umami:' + (cfg.apiVersion || 'v3') + ':';

  /* ---------------------------------------------------------------- storage */

  var store = (function () {
    var mem = {};
    var ok = true;
    try {
      w.sessionStorage.setItem(PREFIX + 'probe', '1');
      w.sessionStorage.removeItem(PREFIX + 'probe');
    } catch (e) {
      ok = false;
    }

    return {
      get: function (key) {
        try {
          var raw = ok ? w.sessionStorage.getItem(PREFIX + key) : mem[key];
          if (!raw) return null;
          var box = JSON.parse(raw);
          if (!box || box.expires < Date.now()) return null;
          return box.value;
        } catch (e) {
          return null;
        }
      },
      set: function (key, value, ttl) {
        try {
          var raw = JSON.stringify({ value: value, expires: Date.now() + ttl * 1000 });
          if (ok) w.sessionStorage.setItem(PREFIX + key, raw);
          else mem[key] = raw;
        } catch (e) {
          /* quota / private mode: keep going without the cache */
        }
      },
    };
  })();

  /* ------------------------------------------------------------------ fetch */

  function api(path, headers) {
    var opts = { credentials: 'omit', cache: 'no-store', headers: headers || {} };
    var ctrl = typeof w.AbortController === 'function' ? new w.AbortController() : null;

    if (ctrl) opts.signal = ctrl.signal;

    var timer = ctrl
      ? w.setTimeout(function () {
          ctrl.abort();
        }, TIMEOUT)
      : null;

    return w.fetch(API + path, opts).then(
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

  /* ------------------------------------------------------------- share token */

  var sharePromise = null;

  function share() {
    if (sharePromise) return sharePromise;

    var cached = store.get('share');
    if (cached && cached.token && cached.websiteId) {
      sharePromise = Promise.resolve(cached);
      return sharePromise;
    }

    sharePromise = api('/share/' + encodeURIComponent(cfg.shareId)).then(
      function (data) {
        if (!data || !data.token) throw new Error('share: no token');
        var info = { websiteId: data.websiteId || data.shareId, token: data.token };
        store.set('share', info, SHARE_TTL);
        return info;
      },
      function (err) {
        sharePromise = null;
        throw err;
      },
    );

    return sharePromise;
  }

  function authHeaders(info) {
    var headers = { 'x-umami-share-token': info.token };
    if (V3) headers['x-umami-share-context'] = '1';
    return headers;
  }

  function baseQuery() {
    // startAt=0 + endAt=now is the all-time range; a single endAt is computed
    // per call so the cache key stays coarse on purpose.
    return 'startAt=0&endAt=' + Date.now();
  }

  function pathQuery(paths) {
    var clean = paths.filter(function (p) {
      return typeof p === 'string' && p.length && p.indexOf(',') === -1;
    });
    if (!clean.length) return '';

    var joined = clean.join(',');
    return V3
      ? '&path=eq.' + encodeURIComponent(joined)
      : '&url=' + encodeURIComponent(joined);
  }

  /* ------------------------------------------------------------------- calls */

  var totalPromise = null;

  function statsTotal(info) {
    var cached = store.get('total');
    if (cached != null) return Promise.resolve(cached);
    if (totalPromise) return totalPromise;

    totalPromise = api(
      '/websites/' + info.websiteId + '/stats?' + baseQuery(),
      authHeaders(info),
    ).then(
      function (data) {
        var value = count(data, 'pageviews');
        store.set('total', value, TTL);
        return value;
      },
      function (err) {
        totalPromise = null; // let a later run retry
        throw err;
      },
    );

    return totalPromise;
  }

  /**
   * Pageview count from a /stats response.
   * v3 returns flat numbers ({ pageviews: 494, visitors: 111, … });
   * v2 wrapped every metric as { value, prev }. Support both.
   */
  function count(data, key) {
    if (!data) return 0;

    var field = data[key];
    if (typeof field === 'number') return field;
    if (field && typeof field.value === 'number') return field.value;
    return 0;
  }

  function statsPaths(info, paths) {
    var cached = store.get('paths') || {};
    var missing = [];
    var sum = 0;

    paths.forEach(function (p) {
      if (cached[p] != null) sum += cached[p];
      else missing.push(p);
    });

    if (!missing.length) return Promise.resolve(sum);

    var query = pathQuery(missing);
    if (!query) return Promise.resolve(sum);

    return api(
      '/websites/' + info.websiteId + '/stats?' + baseQuery() + query,
      authHeaders(info),
    ).then(function (data) {
      var value = count(data, 'pageviews');
      // The response is the sum over all requested paths: only safe to cache
      // when exactly one path was asked for.
      if (missing.length === 1) {
        cached[missing[0]] = value;
        store.set('paths', cached, TTL);
      }
      return sum + value;
    });
  }

  var mapPromise = null;

  function pathMap(info) {
    if (mapPromise) return mapPromise;

    var cached = store.get('map');
    if (cached) {
      mapPromise = Promise.resolve(cached);
      return mapPromise;
    }

    var limit = cfg.mapLimit || 500;
    mapPromise = api(
      '/websites/' +
        info.websiteId +
        '/metrics?type=path&limit=' +
        limit +
        '&' +
        baseQuery(),
      authHeaders(info),
    ).then(
      function (rows) {
        var map = {};
        (rows || []).forEach(function (row) {
          if (row && typeof row.x === 'string') map[row.x] = row.y || 0;
        });
        store.set('map', map, TTL);
        return map;
      },
      function (err) {
        mapPromise = null;
        throw err;
      },
    );

    return mapPromise;
  }

  /* ------------------------------------------------------------------- paint */

  var PLACEHOLDER = [
    'animate-pulse',
    'text-transparent',
    'bg-neutral-300',
    'dark:bg-neutral-400',
    'inline-block',
    'max-h-3',
    'rounded-full',
    '-mt-[2px]',
    'mt-[-2px]',
    'align-middle',
    'select-none',
  ];

  function fmt(value) {
    var n = Number(value) || 0;
    try {
      return n.toLocaleString(cfg.locale || d.documentElement.lang || undefined);
    } catch (e) {
      return String(n);
    }
  }

  function settle(node, text, state) {
    PLACEHOLDER.forEach(function (cls) {
      node.classList.remove(cls);
    });
    node.textContent = text;
    node.setAttribute('data-state', state);
    stopObservingIfSettled();
  }

  function readPaths(node) {
    var raw = node.getAttribute('data-views');
    if (!raw) return [];

    try {
      var list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) {
      /* fall through */
    }

    return raw.split(',');
  }

  function pendingNodes(selector) {
    var all = d.querySelectorAll(selector);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (!all[i].getAttribute('data-state')) out.push(all[i]);
    }
    return out;
  }

  /* -------------------------------------------------------------------- boot */

  function paintViews(nodes, info) {
    var unresolved = [];

    // Pass 1: everything already cached paints immediately, no network.
    var cachedMap = store.get('map');
    var cachedPaths = store.get('paths') || {};

    nodes.forEach(function (node) {
      var paths = readPaths(node);
      if (!paths.length) {
        settle(node, '—', 'error');
        return;
      }

      var total = 0;
      var known = 0;

      paths.forEach(function (p) {
        if (cachedMap && cachedMap[p] != null) {
          total += cachedMap[p];
          known++;
        } else if (cachedPaths[p] != null) {
          total += cachedPaths[p];
          known++;
        }
      });

      if (known === paths.length) {
        settle(node, fmt(total), 'done');
      } else {
        node.setAttribute('data-state', 'loading');
        unresolved.push({ node: node, paths: paths });
      }
    });

    if (!unresolved.length) return;

    if (unresolved.length === 1) {
      // One card/page: a single exact stats call beats the whole map.
      var only = unresolved[0];
      statsPaths(info, only.paths).then(
        function (value) {
          settle(only.node, fmt(value), 'done');
        },
        function () {
          settle(only.node, '—', 'error');
        },
      );
      return;
    }

    pathMap(info).then(
      function (map) {
        var rest = [];

        unresolved.forEach(function (item) {
          var total = 0;
          var known = 0;

          item.paths.forEach(function (p) {
            if (map[p] != null) {
              total += map[p];
              known++;
            }
          });

          if (known === item.paths.length) settle(item.node, fmt(total), 'done');
          else rest.push(item);
        });

        // Paths outside the top-N map (new posts, thin share scopes): exact
        // lookups, bounded by roughly one page of cards.
        rest.slice(0, 16).forEach(function (item) {
          statsPaths(info, item.paths).then(
            function (value) {
              settle(item.node, fmt(value), 'done');
            },
            function () {
              settle(item.node, '—', 'error');
            },
          );
        });

        rest.slice(16).forEach(function (item) {
          settle(item.node, '—', 'error');
        });
      },
      function () {
        unresolved.forEach(function (item) {
          settle(item.node, '—', 'error');
        });
      },
    );
  }

  function paintTotal(nodes, info) {
    statsTotal(info).then(
      function (value) {
        nodes.forEach(function (node) {
          settle(node, fmt(value), 'done');
        });
      },
      function () {
        nodes.forEach(function (node) {
          settle(node, '—', 'error');
        });
      },
    );
  }

  function run() {
    var views = pendingNodes('[data-views]');
    var totals = pendingNodes('[data-site-total]');
    if (!views.length && !totals.length) {
      stopObservingIfSettled();
      return;
    }

    share().then(
      function (info) {
        if (views.length) paintViews(views, info);
        if (totals.length) paintTotal(totals, info);
      },
      function () {
        views.concat(totals).forEach(function (node) {
          settle(node, '—', 'error');
        });
        stopObservingIfSettled();
      },
    );
  }

  /* The page keeps mutating (ads, GTM, search); once every counter is settled
     there is nothing left to watch, so drop the observer instead of rescanning
     the DOM on every unrelated change. */
  var observer = null;

  function stopObservingIfSettled() {
    if (!observer) return;

    var all = d.querySelectorAll('[data-views], [data-site-total]');
    for (var i = 0; i < all.length; i++) {
      var state = all[i].getAttribute('data-state');
      if (state !== 'done' && state !== 'error') return;
    }

    observer.disconnect();
    observer = null;
  }

  function schedule() {
    var queued = false;
    return function () {
      if (queued) return;
      queued = true;
      w.setTimeout(function () {
        queued = false;
        run();
      }, 120);
    };
  }

  var kick = schedule();

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', kick);
  else kick();

  // Content can arrive after load (search, is-land style blocks); stay cheap.
  if (d.body && typeof w.MutationObserver === 'function') {
    observer = new w.MutationObserver(kick);
    observer.observe(d.body, { subtree: true, childList: true });
  }

  w.__umami = { refresh: run, statsPaths: statsPaths, statsTotal: statsTotal };
})(window, document);
