/*! GENERATED FILE — edit projects/foot/src/ and run `npm run build` in projects/foot. */
/*!
 * s2t.js — client-side 繁體 ⇄ 简体 conversion for dahi.icu
 *
 * The site ships one authored (traditional) copy of every page per language
 * directory; /zh-sg/ pages are byte-identical under the hood and get converted
 * here. Rules:
 *
 *   1. The URL is the source of truth. /zh-sg/…  → simplified, everything else
 *      → traditional. A stored preference never overrides the URL.
 *   2. Switching language prefers a real navigation to the counterpart URL
 *      (link[rel=alternate][hreflang]) so the language menu and the footer
 *      toggle can never disagree. In-place conversion is the fallback for pages
 *      without a counterpart.
 *   3. <title>, og:title, twitter:title and title/alt/aria-label attributes are
 *      converted too — the tab used to stay traditional on /zh-sg/ pages.
 *   4. Nodes marked [data-s2t-skip] (language menu, toggle labels) are never
 *      converted, so 繁體/简体 always read correctly.
 */
(function (w, d) {
  'use strict';

  var HANT = 'hant';
  var HANS = 'hans';

  var cfg = w.__s2tCfg || {};
  var langHant = String(cfg.hantLang || 'zh-TW');
  var langHans = String(cfg.hansLang || 'zh-SG');
  var prefix = String(cfg.hansPrefix || 'zh-sg');

  var html = d.documentElement;
  var pageLang = new RegExp('^/' + prefix + '(/|$)', 'i').test(w.location.pathname)
    ? HANS
    : HANT;

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, PRE: 1, CODE: 1, KBD: 1, SAMP: 1, SVG: 1 };
  var SKIP_ATTR = 'data-s2t-skip';
  var ATTRS = ['title', 'alt', 'aria-label', 'placeholder'];

  var ctx = {
    maps: null,
    mode: pageLang,
    pref: null,
    title: null,
    metaTitle: {},
    busyTimer: null,
  };

  var textOriginal = typeof w.WeakMap === 'function' ? new w.WeakMap() : null;
  var attrOriginal = typeof w.WeakMap === 'function' ? new w.WeakMap() : null;

  /* ---------------------------------------------------------------- storage */

  function readPref() {
    try {
      var raw = w.localStorage.getItem('__s2t');
      if (raw) {
        var mode = JSON.parse(raw).mode;
        if (mode === HANT || mode === HANS) return mode;
      }
    } catch (e) {
      /* private mode */
    }
    return null;
  }

  function writePref(mode) {
    try {
      w.localStorage.setItem('__s2t', JSON.stringify({ mode: mode }));
    } catch (e) {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------- conversion */

  function convertString(text, map) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += map[ch] || ch;
    }
    return out;
  }

  function skipped(el) {
    if (SKIP_TAGS[el.nodeName]) return true;
    if (el.id === 's2t-toggle') return true;
    if (el.classList && el.classList.contains('notranslate')) return true;
    return el.hasAttribute && el.hasAttribute(SKIP_ATTR);
  }

  function convertAttrs(el, map) {
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute(name)) continue;

      var store = attrOriginal && attrOriginal.get(el);
      if (!store) {
        store = {};
        if (attrOriginal) attrOriginal.set(el, store);
      }

      if (store[name] == null) store[name] = el.getAttribute(name);
      var next = convertString(store[name], map);
      if (next !== store[name]) el.setAttribute(name, next);
    }
  }

  function convertTree(root, map) {
    var stack = [root];

    while (stack.length) {
      var el = stack.pop();

      if (el.nodeType === 3) {
        var parent = el.parentNode;
        if (!parent || parent.nodeType !== 1 || skipped(parent)) continue;

        var source = textOriginal && textOriginal.has(el) ? textOriginal.get(el) : el.nodeValue;
        if (textOriginal && !textOriginal.has(el)) textOriginal.set(el, source);

        var next = convertString(source, map);
        if (next !== el.nodeValue) el.nodeValue = next;
        continue;
      }

      if (el.nodeType !== 1) continue;

      if (el !== root && skipped(el)) continue;
      convertAttrs(el, map);

      var childNode = el.firstChild;
      while (childNode) {
        stack.push(childNode);
        childNode = childNode.nextSibling;
      }
    }
  }

  function convertHead(map) {
    if (ctx.title == null) ctx.title = d.title;

    var nextTitle = convertString(ctx.title, map);
    if (nextTitle !== d.title) d.title = nextTitle;

    var selectors = [
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
      'meta[property="og:site_name"]',
    ];

    selectors.forEach(function (sel) {
      var meta = d.querySelector(sel);
      if (!meta) return;
      if (ctx.metaTitle[sel] == null) ctx.metaTitle[sel] = meta.getAttribute('content') || '';
      var next = convertString(ctx.metaTitle[sel], map);
      if (next !== meta.getAttribute('content')) meta.setAttribute('content', next);
    });
  }

  /* ------------------------------------------------------------------ apply */

  function unbusy() {
    html.classList.remove('s2t-busy');
    if (ctx.busyTimer) {
      w.clearTimeout(ctx.busyTimer);
      ctx.busyTimer = null;
    }
  }

  function apply(mode) {
    ctx.mode = mode;

    if (!ctx.maps || !d.body) {
      unbusy();
      refreshIndicator();
      return;
    }

    var map = mode === HANS ? ctx.maps.t2s : ctx.maps.s2t;

    if (map) {
      convertTree(d.body, map);
      convertHead(map);
    }

    unbusy();
    refreshIndicator();
  }

  /* ------------------------------------------------------------- indicator */

  function refreshIndicator() {
    var nodes = d.querySelectorAll('#s2t-toggle [data-s2t]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var active = el.getAttribute('data-s2t') === ctx.mode;
      el.classList.toggle('font-semibold', active);
      el.classList.toggle('text-primary-500', active);
      el.setAttribute('aria-current', active ? 'true' : 'false');
    }
  }

  function counterpartHref(mode) {
    var want = (mode === HANS ? langHans : langHant).toLowerCase();
    var links = d.querySelectorAll('link[rel="alternate"][hreflang]');

    for (var i = 0; i < links.length; i++) {
      var lang = (links[i].getAttribute('hreflang') || '').toLowerCase();
      if (lang !== want) continue;

      // The theme emits absolute URLs from baseURL, which would jump from a
      // preview deploy to production. Keep the reader on the current origin.
      try {
        var target = new URL(links[i].href, w.location.href);
        if (target.origin !== w.location.origin) return target.pathname + target.search + target.hash;
        return target.href;
      } catch (e) {
        return links[i].href;
      }
    }

    return null;
  }

  function pick(mode) {
    if (mode !== HANT && mode !== HANS) return;
    if (mode === ctx.mode) return;

    ctx.pref = mode;
    writePref(mode);

    var href = counterpartHref(mode);
    if (href && href !== w.location.href) {
      w.location.href = href;
      return;
    }

    // No translated twin for this page: convert in place.
    apply(mode);

    if (d.body) {
      d.documentElement.lang = mode === HANS ? langHans : langHant;
      html.setAttribute('data-s2t-mode', mode);
    }
  }

  /* ------------------------------------------------------------------- boot */

  function bindToggle() {
    var nodes = d.querySelectorAll('#s2t-toggle [data-s2t]');

    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        if (!el.hasAttribute('aria-label')) {
          el.setAttribute('aria-label', el.textContent.trim());
        }

        el.addEventListener('click', function () {
          pick(el.getAttribute('data-s2t'));
        });

        el.addEventListener('keydown', function (event) {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          pick(el.getAttribute('data-s2t'));
        });
      })(nodes[i]);
    }

    refreshIndicator();
  }

  function init(maps) {
    ctx.maps = maps;
    if (maps) w.__s2tMaps = maps;

    // The URL decides the initial mode; only fall back to the stored preference
    // on pages that have no counterpart for it.
    ctx.pref = readPref();
    var mode = pageLang;

    if (ctx.pref && ctx.pref !== pageLang && !counterpartHref(ctx.pref)) mode = ctx.pref;

    if (d.body) {
      apply(mode);
      bindToggle();
    } else {
      d.addEventListener('DOMContentLoaded', function () {
        apply(mode);
        bindToggle();
      });
    }
  }

  /* Maps: built once, cached in memory for the lifetime of the document. */
  var url = w.__s2tUrl || '/translate-owo.txt';

  if (pageLang === HANS) {
    // Only /zh-sg/ pages need to paint after conversion; everything else paints
    // immediately and converts in place (a no-op there).
    html.classList.add('s2t-busy');
    ctx.busyTimer = w.setTimeout(unbusy, 2500);
  }

  w.fetch(url, { credentials: 'omit', cache: 'force-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    })
    .then(function (text) {
      var s2t = {};
      var t2s = {};
      var lines = text.split('\n');

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (!line) continue;

        var comma = line.indexOf(',');
        if (comma < 1) continue;

        var trad = line.slice(0, comma).trim();
        var simp = line.slice(comma + 1).trim();

        if (trad && simp && trad !== simp) {
          s2t[simp] = trad;
          t2s[trad] = simp;
        }
      }

      init({ s2t: s2t, t2s: t2s });
    })
    .catch(function (err) {
      unbusy();
      if (w.console && console.warn) console.warn('[s2t] map unavailable:', err);
      init(null);
    });

  w.__s2t = {
    get mode() {
      return ctx.mode;
    },
    get pageLang() {
      return pageLang;
    },
    set: pick,
    toggle: function () {
      pick(ctx.mode === HANT ? HANS : HANT);
    },
    reapply: function () {
      apply(ctx.mode);
    },
  };
})(window, document);
