/* blackcoffee network prototype core: the pieces every portal shares.
   Helpers, platform logos, the frame (sidebar on a computer, tab bar on a phone),
   toasts, the details panel, paging, back links, a column chart and build labels.
   A portal script calls BCN.frame({...}) with its own navigation, then renders its pages. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var PAGE = document.body.getAttribute('data-page');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function kfmt(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K' : String(n); }
  function lakh(n) { return n >= 1e5 ? '₹' + (n / 1e5).toFixed(n % 1e5 ? 2 : 0).replace(/0$/, '').replace(/\.$/, '') + ' L' : inr(n); }
  function initials(name) { return name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function note(n) { return n ? ' data-note="' + n + '"' : ''; }
  function sum(list, f) { return list.reduce(function (s, x) { return s + (f ? f(x) : x); }, 0); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  /* ---------- platform logos: the only pictograms in the product ---------- */
  var LOGO = {
    instagram: '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="igg" cx="28%" cy="105%" r="140%"><stop offset="0" stop-color="#ffd776"/><stop offset=".25" stop-color="#f3a253"/><stop offset=".5" stop-color="#e1306c"/><stop offset=".75" stop-color="#c13584"/><stop offset="1" stop-color="#5851db"/></radialGradient></defs><rect width="24" height="24" rx="6.5" fill="url(#igg)"/><rect x="5.2" y="5.2" width="13.6" height="13.6" rx="4.2" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.1" cy="7.9" r="1" fill="#fff"/></svg>',
    youtube: '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#ff0033"/><path d="M10 8.7v6.6l5.7-3.3z" fill="#fff"/></svg>',
    whatsapp: '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#25d366" d="M12 1.8A10.2 10.2 0 0 0 3.2 17.2L1.8 22.2l5.1-1.3A10.2 10.2 0 1 0 12 1.8z"/><path fill="#fff" d="M8.7 6.9c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.2.3 0 .6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.2.1.4.2.4.3.1.1.1.8-.2 1.5-.3.7-1.6 1.4-2.2 1.4-.6.1-1.2.3-4-.8-3.3-1.3-5.4-4.7-5.6-4.9-.2-.2-1.3-1.8-1.3-3.4 0-1.6.8-2.4 1.1-2.7z"/></svg>',
    drive: '<svg class="logo" viewBox="0 0 87.3 78" aria-hidden="true"><path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/><path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47"/><path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/><path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/><path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/><path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/></svg>',
    meta: '<svg class="logo" viewBox="0 0 36 24" aria-hidden="true" style="width:22px"><path fill="none" stroke="#0a7cff" stroke-width="3.6" stroke-linecap="round" d="M4.5 15.5c0-5.2 2.4-9.5 5.6-9.5 4.6 0 8 12.6 12.8 12.6 2.6 0 4.1-2.3 4.1-5.4 0-4.4-2.4-7.2-4.6-7.2-4.6 0-8 12.6-12.6 12.6-3.2 0-5.3-.9-5.3-3.1z"/></svg>',
    gmail: '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M2 7.2v11.3C2 19.3 2.7 20 3.5 20H7v-8.6z"/><path fill="#34a853" d="M17 20h3.5c.8 0 1.5-.7 1.5-1.5V7.2L17 11.4z"/><path fill="#fbbc04" d="M17 5v6.4l5-4.2V5.8c0-1.7-2-2.7-3.3-1.6z"/><path fill="#ea4335" d="M7 11.4V5l5 3.9L17 5v6.4l-5 3.8z"/><path fill="#c5221f" d="M2 5.8v1.4l5 4.2V5L5.3 4.2C4 3.1 2 4.1 2 5.8z"/></svg>'
  };
  var MARK = {
    ok: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3 5 8.6l4.6-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bad: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 3.5l5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 5.4v3.2M6 3.4v.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  /* One way to show a handle, everywhere: logo, @handle, followers, opens Instagram. */
  function ig(handle, followers, verified) {
    return '<a class="handle" href="https://instagram.com/' + esc(handle) + '" target="_blank" rel="noopener noreferrer" title="Open @' + esc(handle) + ' on Instagram">' + LOGO.instagram +
      '<span class="handle__at">@' + esc(handle) + '</span>' + (followers != null ? '<span class="handle__f">' + kfmt(followers) + '</span>' : '') + '</a>' +
      (verified ? ' <span class="verified" title="Numbers read from Instagram, not typed in">Verified</span>' : '');
  }
  function yt(handle, subs) {
    return '<a class="handle" href="https://youtube.com/@' + esc(handle) + '" target="_blank" rel="noopener noreferrer">' + LOGO.youtube + '<span class="handle__at">@' + esc(handle) + '</span>' + (subs != null ? '<span class="handle__f">' + kfmt(subs) + '</span>' : '') + '</a>';
  }
  function platforms(list) { return list.map(function (p) { return LOGO[p]; }).join(' '); }
  function pill(tone, text) { return '<span class="pill' + (tone ? ' pill--' + tone : '') + '">' + esc(text) + '</span>'; }
  function av(name, cls) { return '<span class="av' + (cls ? ' ' + cls : '') + '">' + esc(initials(name)) + '</span>'; }
  function bar(done, of, accent) { var w = of ? Math.round(done / of * 100) : 0; return '<div class="bar' + (accent ? ' bar--accent' : '') + '"><i style="width:' + w + '%"></i></div>'; }
  function check(ok, text, fix) { return '<div class="check' + (ok === true ? ' ok' : ok === 'bad' ? ' bad' : '') + '"><span>' + text + '</span>' + (fix && ok !== true ? fix : '') + '</div>'; }
  function contact(o) {
    var wa = o.phone ? o.phone.replace(/[^0-9]/g, '') : '';
    return '<div class="contact">' +
      (o.email ? '<span><a href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a><button class="copy" type="button" data-copy="' + esc(o.email) + '">Copy</button></span>' : '') +
      (o.phone ? '<span><a href="tel:' + esc(o.phone.replace(/\s/g, '')) + '">' + esc(o.phone) + '</a><a href="https://wa.me/' + wa + '" target="_blank" rel="noopener" title="Message on WhatsApp">' + LOGO.whatsapp + ' WhatsApp</a></span>' : '') +
      (o.web ? '<a href="https://' + esc(o.web) + '" target="_blank" rel="noopener">' + esc(o.web) + ' ↗</a>' : '') +
      (o.ig ? ig(o.ig) : '') +
      '</div>';
  }
  function deal(videos, fee, unit) { return '<span class="deal"><b>' + videos + '</b> ' + esc(unit || (videos === 1 ? 'video' : 'videos')) + '<span class="x">×</span>' + inr(fee) + '<span class="x">=</span><b>' + inr(videos * fee) + '</b></span>'; }

  /* ---------- frame ---------- */
  var CFG = {};
  function frame(content, opts) {
    opts = opts || {};
    var active = CFG.section ? CFG.section[PAGE] || PAGE : PAGE;
    function link(n, cls) { return '<a href="' + n.href + '"' + (active === n.id ? ' aria-current="page"' : '') + (n.toast ? ' data-toast="' + n.toast + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '><span>' + n.label + '</span>' + (n.n ? '<span class="n">' + n.n + '</span>' : '') + '</a>'; }
    var tabs = CFG.nav.filter(function (n) { return CFG.tabbar.indexOf(n.id) > -1; });
    var tab = tabs.map(function (n) { return '<a href="' + n.href + '"' + (active === n.id ? ' aria-current="page"' : '') + '>' + (n.short || n.label) + (n.n && n.id !== active ? '<span class="dot">' + n.n + '</span>' : '') + '</a>'; }).join('');
    var more = CFG.nav.filter(function (n) { return CFG.tabbar.indexOf(n.id) < 0; }).concat(CFG.foot || []);
    if (CFG.theme) document.documentElement.setAttribute('data-theme', CFG.theme);
    document.body.insertAdjacentHTML('afterbegin',
      '<aside class="side" data-note-key="nav">' +
        '<a class="word" href="' + CFG.home + '">blackcoffee <b>network</b><small>' + CFG.portal + '</small></a>' +
        (CFG.search ? '<button class="search" type="button" data-toast="search"><span>Search</span><kbd>/</kbd></button>' : '') +
        '<nav class="nav" aria-label="' + CFG.portal + '">' + CFG.nav.map(function (n) { return link(n); }).join('') + '</nav>' +
        '<div class="side__foot nav">' + (CFG.foot || []).map(function (n) { return link(n); }).join('') +
          '<div class="me">' + av(CFG.me.name, 'av--sm') + '<div><b>' + esc(CFG.me.short || CFG.me.name) + '</b><span>' + esc(CFG.me.role) + '</span></div><button type="button" data-toast="logout">Log out</button></div>' +
        '</div>' +
      '</aside>' +
      '<header class="top"><a class="word" href="' + CFG.home + '">blackcoffee <b>network</b></a><div class="top__right">' + (CFG.search ? '<button class="iconbtn" type="button" data-toast="search">Search</button>' : '') + '<button class="iconbtn" type="button" data-sheet>Menu</button></div></header>' +
      '<main class="main"><div class="wrap' + (opts.narrow ? ' wrap--narrow' : '') + '" id="wrap">' + content + '</div></main>' +
      '<nav class="tabbar" aria-label="' + CFG.portal + '" data-note-key="tabbar" style="--tabs:' + tabs.length + '">' + tab + '</nav>' +
      '<div class="toasts" id="toasts" aria-live="polite"></div>' +
      '<div class="scrim" data-close></div><aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Details"></aside>' +
      '<div class="sheet" role="dialog" aria-label="Menu"><div class="sheet__grip"></div>' + more.map(function (n) { return '<a href="' + n.href + '"' + (n.toast ? ' data-toast="' + n.toast + '"' : '') + '><span>' + n.label + '</span>' + (n.n ? '<span class="pill pill--accent pill--plain">' + n.n + '</span>' : '') + '</a>'; }).join('') +
        '<button type="button" data-toast="logout">Log out<span class="faint">' + esc(CFG.me.name) + '</span></button></div>');
  }

  /* ---------- toasts ---------- */
  var CANNED = {};
  function toast(kind, t, m, action) {
    var box = $('#toasts'); if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast toast--' + kind;
    el.innerHTML = '<span class="toast__mark">' + (MARK[kind] || '') + '</span><div><div class="toast__t">' + esc(t) + '</div>' + (m ? '<div class="toast__m">' + esc(m) + '</div>' : '') + '</div>' +
      (action ? '<button type="button" class="toast__a">' + esc(action) + '</button>' : '<span></span>');
    box.appendChild(el);
    var b = el.querySelector('.toast__a');
    if (b) b.addEventListener('click', function () { el.remove(); toast('info', 'Undone', 'Back to how it was.'); });
    if (kind === 'wait') return el;
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }, action ? 6000 : 3800);
    return el;
  }
  function working(t, done, m, action) {
    var el = toast('wait', t);
    setTimeout(function () { el.remove(); toast('ok', done, m, action); }, 1000);
  }
  function fire(key) {
    var k = CANNED[key]; if (!k) return;
    toast(k[0], k[1], k[2], k[3]);
  }

  /* ---------- drawer and sheet ---------- */
  var drawerHooks = [];
  function openDrawer(html) {
    $('#drawer').innerHTML = html; document.body.classList.add('is-open');
    $('#drawer').scrollTop = 0; var b = $('.drawer__body'); if (b) b.scrollTop = 0;
    drawerHooks.forEach(function (f) { f($('#drawer')); });
    if (window.PROTO) PROTO.refresh();
  }
  function closeDrawer() { document.body.classList.remove('is-open', 'is-sheet'); }
  function drawerNav(backLabel, pos) {
    return '<div class="drawer__nav"><button class="back" type="button" data-close><i>←</i> ' + esc(backLabel) + '</button>' + (pos || '') + '</div>';
  }

  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]');
    if (c) { e.preventDefault(); try { navigator.clipboard.writeText(c.getAttribute('data-copy')); } catch (er) {} toast('ok', 'Copied', c.getAttribute('data-copy')); return; }
    var s = e.target.closest('[data-sheet]');
    if (s) { document.body.classList.add('is-sheet'); return; }
    var t = e.target.closest('[data-toast]');
    if (t) {
      e.preventDefault();
      var k = CANNED[t.getAttribute('data-toast')];
      if (k && t.hasAttribute('data-wait')) working('Saving…', k[1], k[2], k[3]);
      else if (k) toast(k[0], k[1], k[2], k[3]);
      if (t.hasAttribute('data-close-after')) closeDrawer();
      if (t.getAttribute('data-go')) { var go = t.getAttribute('data-go'); setTimeout(function () { location.href = go; }, 1300); }
      return;
    }
    if (e.target.closest('[data-close]')) { closeDrawer(); return; }
    var bk = e.target.closest('[data-back]');
    if (bk) {
      // Back keeps the list as you left it (filters, page) when you came from it.
      var ref = document.referrer && document.referrer.indexOf(location.origin === 'null' ? 'file:' : location.origin) === 0;
      if (ref && history.length > 1) { e.preventDefault(); history.back(); }
      return;
    }
    var r = e.target.closest('[data-href]');
    if (r && !e.target.closest('a, button, input, select, textarea, label')) location.href = r.getAttribute('data-href');
    var opt = e.target.closest('.option, .tile, .toggle, [data-press]');
    if (opt && !opt.hasAttribute('data-group')) opt.setAttribute('aria-pressed', opt.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    else if (opt) {
      $$('[data-group="' + opt.getAttribute('data-group') + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === opt)); });
    }
    var st = e.target.closest('.stepper button');
    if (st) { var span = st.parentNode.querySelector('span'); var v = Math.max(1, Math.min(9, +span.textContent + (st.textContent.trim() === '+' ? 1 : -1))); span.textContent = v; st.parentNode.dispatchEvent(new CustomEvent('step', { bubbles: true, detail: v })); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- pagination ---------- */
  function pager(total, page, per) {
    var pages = Math.max(1, Math.ceil(total / per)), from = total ? (page - 1) * per + 1 : 0, to = Math.min(total, page * per);
    var nums = ''; for (var i = 1; i <= pages; i++) nums += '<button type="button" class="pn" data-page="' + i + '"' + (i === page ? ' aria-current="page"' : '') + '>' + i + '</button>';
    return '<div class="pager"><span>' + from + '–' + to + ' of ' + total + '</span><div class="pager__btns"><button type="button" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>‹ Prev</button>' + nums + '<button type="button" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>Next ›</button></div></div>';
  }

  /* ---------- page head ---------- */
  function back(label, href) { return '<a class="back" href="' + href + '" data-back><i>←</i> ' + esc(label) + '</a>'; }
  function head(o) {
    return (o.back ? '<div>' + back(o.back[0], o.back[1]) + '</div>' : '') +
      (o.crumbs ? '<nav class="crumbs" aria-label="Breadcrumb">' + o.crumbs.map(function (c, i) { return (i ? '<span>' : '') + '<a href="' + c[1] + '">' + esc(c[0]) + '</a>' + (i ? '</span>' : ''); }).join(' ') + '</nav>' : '') +
      '<div class="head"' + note(o.note) + '><div>' + (o.pre || '') + '<h1 class="h1">' + o.title + '</h1>' + (o.sub ? '<p class="sub">' + o.sub + '</p>' : '') + '</div>' +
      (o.actions ? '<div class="head__actions">' + o.actions + '</div>' : '') + '</div>';
  }
  function tabs(list, current, n) {
    return '<nav class="tabs"' + note(n) + '>' + list.map(function (t) {
      return '<a href="' + t[2] + '"' + (t[0] === current ? ' aria-current="page"' : '') + '>' + t[1] + (t[3] != null ? '<span class="n">' + t[3] + '</span>' : '') + '</a>';
    }).join('') + '</nav>';
  }

  /* ---------- a single-series column chart with hover values ----------
     One series, so no legend: the heading names it. Values on hover; the table under it carries every number. */
  function columns(id, data, opts) {
    opts = opts || {};
    var W = 640, H = opts.h || 200, padL = 44, padB = 26, padT = 18, max = Math.max.apply(null, data.map(function (d) { return d[1]; })) || 1;
    var step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step; if (top / step < 3) { step /= 2; top = Math.ceil(max / step) * step; }
    var bw = (W - padL) / data.length, cw = Math.min(24, bw * 0.55), y = function (v) { return padT + (H - padB - padT) * (1 - v / top); };
    var grid = ''; for (var v = 0; v <= top; v += step) grid += '<line x1="' + padL + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (padL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (!v ? 0 : top >= 1e5 ? +(v / 1e5).toFixed(1) + 'L' : top >= 1e3 ? v / 1e3 + 'K' : v) + '</text>';
    var bars = data.map(function (d, i) {
      var x = padL + i * bw + (bw - cw) / 2, h = Math.max(0, y(0) - y(d[1])), r = Math.min(4, h);
      var path = h ? 'M' + x + ',' + y(0) + 'V' + (y(d[1]) + r) + 'q0,-' + r + ' ' + r + ',-' + r + 'H' + (x + cw - r) + 'q' + r + ',0 ' + r + ',' + r + 'V' + y(0) + 'Z' : '';
      return '<g data-i="' + i + '"><rect class="hit" x="' + (padL + i * bw) + '" y="' + padT + '" width="' + bw + '" height="' + (H - padB - padT) + '"/><path class="colm" d="' + path + '"/>' +
        (opts.labelLast && i === data.length - 1 ? '<text class="val" x="' + (x + cw / 2) + '" y="' + (y(d[1]) - 6) + '" text-anchor="middle">' + (opts.fmt || inr)(d[1]) + '</text>' : '') +
        '<text class="axis-x" x="' + (x + cw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" style="fill:var(--text-3);font:500 11px var(--sans)">' + d[0] + '</text></g>';
    }).join('');
    setTimeout(function () {
      var root = document.getElementById(id); if (!root) return;
      var tip = root.querySelector('.tip');
      $$('g[data-i]', root).forEach(function (g) {
        g.addEventListener('mousemove', function (e) {
          var d = data[+g.getAttribute('data-i')], rb = root.getBoundingClientRect(), pb = g.querySelector('.colm').getBoundingClientRect();
          tip.innerHTML = '<b>' + (opts.fmt || inr)(d[1]) + '</b>' + d[0] + (d[2] ? ' · ' + d[2] : '');
          tip.style.left = (pb.left - rb.left + pb.width / 2) + 'px'; tip.style.top = (pb.top - rb.top) + 'px'; tip.classList.add('on');
        });
        g.addEventListener('mouseleave', function () { tip.classList.remove('on'); });
      });
    });
    return '<div class="chart" id="' + id + '"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || '') + '"><g class="grid axis">' + grid + '</g>' + bars + '</svg><div class="tip"></div></div>';
  }

  /* ---------- build labels, keyed by note number per page ---------- */
  var BUILD = {};
  function labelBuild(root) {
    var map = BUILD[PAGE]; if (typeof map === 'function') map = map(); if (!map) return;
    $$('[data-note]', root).forEach(function (el) {
      var b = map[el.getAttribute('data-note')]; if (!b || el.hasAttribute('data-build')) return;
      el.setAttribute('data-build', b[0]); el.setAttribute('data-build-label', b[1]);
    });
  }
  drawerHooks.push(labelBuild);

  function run(pages) {
    (pages[PAGE] || pages[Object.keys(pages)[0]])();
    labelBuild(document);
    if (window.PROTO) PROTO.refresh();
  }

  /* ---------- the one email template (light, for any inbox) ---------- */
  function email(o) {
    var steps = o.steps ? '<table role="presentation" width="100%" style="margin:22px 0 0;border-top:1px solid #ece4d9"><tr><td style="padding-top:18px;font-size:13px;color:#7a6e63;font-weight:700;letter-spacing:.05em;text-transform:uppercase">What happens next</td></tr>' + o.steps.map(function (s, i) { return '<tr><td style="padding:10px 0 0;font-size:15px;line-height:1.5;color:#3b322b"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#f3e3d3;color:#9a4a12;font-size:12px;font-weight:700;text-align:center;line-height:22px;margin-right:10px">' + (i + 1) + '</span>' + s + '</td></tr>'; }).join('') + '</table>' : '';
    var facts = o.facts ? '<table role="presentation" width="100%" style="margin:18px 0 4px;background:#faf6f0;border-radius:10px">' + o.facts.map(function (f) { return '<tr><td style="padding:9px 14px;font-size:13px;color:#7a6e63;width:40%">' + f[0] + '</td><td style="padding:9px 14px;font-size:14px;color:#1b1512;font-weight:600">' + f[1] + '</td></tr>'; }).join('') + '</table>' : '';
    var btns = o.button ? '<a href="#" style="display:inline-block;margin-top:12px;background:#1b1512;color:#f6efe6;padding:13px 22px;border-radius:10px;font-size:15px;font-weight:600;text-decoration:none">' + o.button + '</a>' + (o.button2 ? ' <a href="#" style="display:inline-block;margin:12px 0 0 6px;color:#1b1512;padding:12px 18px;border:1px solid #d9cfc3;border-radius:10px;font-size:15px;font-weight:600;text-decoration:none">' + o.button2 + '</a>' : '') : '';
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f3efe9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b1512">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">' +
      '<table role="presentation" width="100%" style="max-width:560px" cellpadding="0" cellspacing="0">' +
      '<tr><td style="padding:0 6px 16px;font-family:Georgia,\'Times New Roman\',serif;font-size:19px;color:#1b1512">blackcoffee <span style="color:#c2560f">network</span></td></tr>' +
      '<tr><td style="background:#ffffff;border:1px solid #e9e0d4;border-radius:16px;padding:30px 30px 28px">' +
        '<div style="font-size:12px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#b4530a;margin:0 0 10px">' + o.eyebrow + '</div>' +
        '<h1 style="font-family:Georgia,\'Times New Roman\',serif;font-weight:400;font-size:28px;line-height:1.15;margin:0 0 14px;color:#1b1512">' + o.title + '</h1>' +
        o.body.map(function (p) { return '<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3b322b">' + p + '</p>'; }).join('') + facts + btns +
        (o.small ? '<p style="margin:14px 0 0;font-size:13px;color:#8a7f74">' + o.small + '</p>' : '') + steps +
      '</td></tr>' +
      '<tr><td style="padding:18px 6px 0;font-size:12px;line-height:1.6;color:#8a7f74">blackcoffee network, by Blackcoffee Media LLP, Mumbai<br>Replies to this email aren’t read. Write to us in your portal, or at <a href="#" style="color:#8a7f74">brew@blackcoffee.media</a></td></tr>' +
      '</table></td></tr></table></body></html>';
  }

  window.BCN = {
    Q: Q, PAGE: PAGE, esc: esc, inr: inr, kfmt: kfmt, lakh: lakh, initials: initials, byId: byId, $: $, $$: $$, note: note, sum: sum, plural: plural,
    LOGO: LOGO, MARK: MARK, ig: ig, yt: yt, platforms: platforms, pill: pill, av: av, bar: bar, check: check, contact: contact, deal: deal,
    frame: frame, toast: toast, working: working, fire: fire, openDrawer: openDrawer, closeDrawer: closeDrawer, drawerNav: drawerNav, drawerHooks: drawerHooks,
    pager: pager, back: back, email: email, head: head, tabs: tabs, columns: columns, labelBuild: labelBuild, run: run,
    config: function (c) { CFG = c; },
    canned: function (c) { for (var k in c) CANNED[k] = c[k]; },
    build: function (b) { for (var k in b) BUILD[k] = b[k]; }
  };
})();
