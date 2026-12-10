/* Small helpers shared by the three prototypes. No framework, no build step. */
(function () {
  const K = (window.K = {});
  K.$ = (s, r) => (r || document).querySelector(s);
  K.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  K.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  K.inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
  K.initials = (n) => String(n).split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  K.plural = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');


  /* ----- icons: lucide paths, drawn inline, used sparingly ----- */
  const IC = {
    todo: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    campaigns: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    creators: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    brands: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    payments: '<path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    offers: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    find: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
    work: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    earnings: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    profile: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    approvals: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    videos: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
    sort: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    cal: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  };
  K.icon = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>';

  /* ----- theme: light and dark, remembered, no flash (the inline script in each page sets it before paint) ----- */
  K.theme = () => document.documentElement.getAttribute('data-theme') || 'light';
  K.setTheme = (t, quiet) => {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('bcn-theme', t); } catch (e) { /* storage may be blocked */ }
    if (!quiet && window.parent !== window) window.parent.postMessage({ bcnTheme: t }, '*');
  };
  K.themeBtn = (cls) => '<button class="icon-btn hv ' + (cls || '') + '" data-act="theme" aria-label="Switch between light and dark" data-tip="Light or dark">' + K.icon('sun', 'sun') + K.icon('moon', 'moon') + '</button>';
  window.addEventListener('message', (e) => { if (e.data && e.data.bcnTheme) K.setTheme(e.data.bcnTheme, true); });

  /* ----- dates: the prototype pretends today is 17 Dec 2026 ----- */
  K.TODAY = new Date(2026, 11, 17);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  K.fmt = (d) => d.getDate() + ' ' + MON[d.getMonth()];
  K.fmtY = (d) => d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
  K.addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  K.addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
  K.daysFrom = (d) => Math.round((d - K.TODAY) / 86400000);
  /* A due date as a small cell: red when late, amber when within 2 days. */
  K.due = (d) => {
    if (!d) return '<span class="due faint">No date</span>';
    const n = K.daysFrom(d);
    const cls = n < 0 ? 'late' : n <= 2 ? 'soon' : '';
    const txt = n < 0 ? K.fmt(d) + ' (' + -n + 'd late)' : n === 0 ? 'Today' : K.fmt(d);
    return '<span class="due ' + cls + '">' + txt + '</span>';
  };
  /* Dates for every step, worked back from the final delivery date. */
  K.plan = (finalDate) => ({
    agreement: K.addDays(finalDate, -35),
    prep: K.addDays(finalDate, -28),
    video: K.addDays(finalDate, -12),
    review: K.addDays(finalDate, -7),
    final: finalDate,
  });

  /* ----- chips ----- */
  K.chip = (text, tone) => '<span class="chip ' + (tone || '') + '">' + K.esc(text) + '</span>';
  K.tc = (n, tip) => '<span class="tc" title="' + K.esc(tip || 'Proposed in the brief, not yet confirmed') + '" data-confirm-n="' + n + '">To confirm</span>';

  /* ----- toast ----- */
  K.toast = (msg) => {
    let box = K.$('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('leaving'); setTimeout(() => t.remove(), 200); }, 3200);
  };

  /* ----- overlays ----- */
  const leave = (s) => { if (s.classList.contains('leaving')) return; s.classList.add('leaving'); setTimeout(() => s.remove(), 190); };
  K.closeTop = () => { const s = K.$$('.scrim:not(.leaving)'); if (s.length) leave(s[s.length - 1]); };
  K.closeAll = () => K.$$('.scrim').forEach((s) => s.remove());
  K.overlay = (html, cls, onClose) => {
    const s = document.createElement('div');
    s.className = 'scrim ' + (cls || '');
    s.innerHTML = html;
    s.addEventListener('mousedown', (e) => { if (e.target === s) { leave(s); onClose && onClose(); } });
    document.body.appendChild(s);
    return s;
  };
  /* A side panel (bottom sheet on a phone). Returns its element. */
  K.panel = (o) => {
    const s = K.overlay(
      '<div class="panel ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-label="' + K.esc(o.title) + '">' +
        '<div class="panel-head"><div class="grow">' + (o.head || '<h2>' + K.esc(o.title) + '</h2>') + '</div><button class="close" data-act="close" aria-label="Close">&times;</button></div>' +
        '<div class="panel-body">' + o.body + '</div>' + (o.foot ? '<div class="panel-foot">' + o.foot + '</div>' : '') + '</div>',
      '', o.onClose);
    return s;
  };
  K.modal = (o) => {
    const s = K.overlay(
      '<div class="modal" role="dialog" aria-label="' + K.esc(o.title) + '">' +
        '<div class="panel-head"><h2>' + K.esc(o.title) + '</h2><button class="close hv" data-act="close" aria-label="Close">' + K.icon('x') + '</button></div>' +
        '<div class="panel-body">' + o.body + '</div>' + (o.foot ? '<div class="panel-foot">' + o.foot + '</div>' : '') + '</div>',
      '', o.onClose);
    return s;
  };
  /* Ask for a reason or a yes before a serious action. */
  K.confirm = (o) => {
    const id = 'cf' + Math.random().toString(36).slice(2, 7);
    const s = K.modal({
      title: o.title,
      body: (o.text ? '<p class="muted">' + o.text + '</p>' : '') + (o.reason ? '<div class="field"><label for="' + id + '">' + K.esc(o.reason) + '</label><textarea id="' + id + '" required></textarea><span class="err" hidden>Add a reason first.</span></div>' : '') + (o.extra || ''),
      foot: '<button class="btn quiet" data-act="close">' + K.esc(o.cancel || 'Cancel') + '</button><button class="btn ' + (o.danger ? 'solid-danger' : '') + '" data-ok>' + K.esc(o.ok || 'Confirm') + '</button>',
    });
    K.$('[data-ok]', s).addEventListener('click', () => {
      let val = '';
      if (o.reason) {
        const ta = K.$('textarea', s);
        val = ta.value.trim();
        if (!val) { K.$('.err', s).hidden = false; ta.focus(); return; }
      }
      const r = o.onOk && o.onOk(val, s);
      if (r !== false) leave(s);
    });
    return s;
  };

  /* ----- click routing: any element with data-act ----- */
  K.acts = { close: () => K.closeTop() };
  document.addEventListener('click', (e) => {
    const m = K.$$('.menu').filter((x) => !x.parentElement.contains(e.target));
    m.forEach((x) => x.remove());
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const f = K.acts[t.dataset.act];
    if (f) { if (!t.matches('input,select,textarea')) e.preventDefault(); f(t, e); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') K.closeTop(); });
  /* A small menu opened from a button. items: [{label, act, arg, disabled, why, danger}] */
  K.menu = (btn, items) => {
    const old = K.$('.menu', btn.parentElement);
    if (old) { old.remove(); return; }
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = items.map((i, n) => '<button data-menu="' + n + '" class="' + (i.danger ? 'danger' : '') + '" ' + (i.disabled ? 'disabled' : '') + '>' + K.esc(i.label) + '</button>' + (i.disabled && i.why ? '<span class="why">' + K.esc(i.why) + '</span>' : '')).join('');
    btn.parentElement.classList.add('kebab');
    btn.parentElement.appendChild(m);
    m.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('[data-menu]');
      if (!b || b.disabled) return;
      m.remove();
      items[+b.dataset.menu].run();
    });
  };

  /* ----- hash router: '#/campaigns/:id' ----- */
  /* Skeleton first, then the screen: the generic page skeleton stands in for the data. */
  K.skeleton = () => '<div class="skel" aria-busy="true" aria-label="Loading"><div class="sk h"></div><div class="sk t" style="width:60%"></div><div class="card"><div class="sk r"></div><div class="sk r" style="opacity:.7"></div><div class="sk r" style="opacity:.5"></div><div class="sk r" style="opacity:.35"></div></div></div>';
  K.start = (routes, render) => {
    let first = true, tm = 0;
    const go = () => {
      const hash = (location.hash || '#/').slice(1) || '/';
      const parts = hash.split('?')[0].split('/').filter(Boolean);
      for (const r of routes) {
        const rp = r.path.split('/').filter(Boolean);
        if (rp.length !== parts.length) continue;
        const params = {};
        let ok = true;
        rp.forEach((seg, i) => { if (seg[0] === ':') params[seg.slice(1)] = decodeURIComponent(parts[i]); else if (seg !== parts[i]) ok = false; });
        if (ok) {
          K.closeAll();
          clearTimeout(tm);
          const draw = () => { render(r, params); window.scrollTo(0, 0); document.body.classList.add('route-in'); setTimeout(() => document.body.classList.remove('route-in'), 600); };
          const app = K.$('#app');
          const shellUp = app && K.$('.shell', app) && !first;
          if (shellUp && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const pg = K.$('.page', app);
            if (pg) pg.innerHTML = K.skeleton();
            tm = setTimeout(draw, 140);
          } else draw();
          first = false;
          return;
        }
      }
      location.hash = '#/';
    };
    window.addEventListener('hashchange', go);
    go();
    return go;
  };

  /* ----- demo controls and notes ----- */
  K.demo = (o) => {
    document.body.classList.add('has-demo');
    const fab = document.createElement('button');
    fab.className = 'demo-fab';
    fab.textContent = 'Prototype controls';
    fab.setAttribute('aria-expanded', 'false');
    document.body.appendChild(fab);
    let box = null;
    const build = () => {
      box = document.createElement('div');
      box.className = 'demo';
      box.innerHTML =
        '<div><h4>' + K.esc(o.title) + '</h4><p class="small muted">Prototype date: ' + K.fmtY(K.TODAY) + '. Nothing here is saved or sent.</p></div>' +
        (o.sections || []).map((sec) => '<div><h4>' + K.esc(sec.title) + '</h4><div class="cluster">' + sec.items.map((it, i) => '<button class="btn quiet sm" data-demo="' + sec.title + '|' + i + '">' + K.esc(it.label) + '</button>').join('') + '</div></div>').join('') +
        '<div><h4>About this screen</h4><ul class="n" id="demo-notes"></ul></div>' +
        '<div><h4>To confirm</h4><ul class="n" id="demo-confirm">' + (o.confirms || []).map((c, i) => '<li class="c"><strong>' + (i + 1) + '.</strong> ' + K.esc(c) + '</li>').join('') + '</ul><label class="check small" style="margin-top:8px"><input type="checkbox" id="demo-tc" checked> Show the To confirm tags</label></div>';
      document.body.appendChild(box);
      K.fillNotes();
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-demo]');
        if (!b) return;
        const [t, i] = b.dataset.demo.split('|');
        o.sections.find((s) => s.title === t).items[+i].run();
      });
      K.$('#demo-tc', box).addEventListener('change', (e) => document.body.classList.toggle('no-confirm', !e.target.checked));
    };
    const toggle = () => {
      if (box) { box.remove(); box = null; fab.setAttribute('aria-expanded', 'false'); } else { build(); fab.setAttribute('aria-expanded', 'true'); }
    };
    fab.addEventListener('click', toggle);
    /* Inside the presentation shell the button lives in the shell, so it never covers the screen. */
    if (window.parent !== window) fab.hidden = true;
    window.addEventListener('message', (e) => { if (e.data === 'bcn-toggle-controls') toggle(); });
    K.demoBox = () => box;
  };
  K.notes = [];
  K.setNotes = (arr) => { K.notes = arr || []; K.fillNotes(); };
  K.fillNotes = () => {
    const ul = K.$('#demo-notes');
    if (ul) ul.innerHTML = K.notes.length ? K.notes.map((n) => '<li>' + n + '</li>').join('') : '<li class="faint">No notes for this screen.</li>';
  };

  /* Shared nav helpers */
  K.nav = (items, current) => items.map((i) => '<a class="hv" href="' + i.href + '" data-tip="' + K.esc(i.label) + '" ' + (current === i.key ? 'aria-current="page"' : '') + '>' + K.icon(i.key) + '<span class="lbl">' + K.esc(i.label) + '</span>' + (i.count ? '<span class="count">' + i.count + '</span>' : '') + '</a>').join('');
  K.menuBtn = () => {
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="menu"]')) document.body.classList.toggle('nav-open');
      else if (document.body.classList.contains('nav-open') && !e.target.closest('.side')) document.body.classList.remove('nav-open');
    });
    window.addEventListener('hashchange', () => document.body.classList.remove('nav-open'));
  };
  K.slotsBar = (need, filled, open) => {
    let h = '<div class="slots" aria-label="' + filled + ' of ' + need + ' slots filled">';
    for (let i = 0; i < need; i++) h += '<span class="slot ' + (i < filled ? 'f' : open ? 'o' : '') + '">' + (i + 1) + '</span>';
    return h + '</div>';
  };
  /* Money for a brief and a creator: three lines at most. */
  K.lines = (b, ov) => {
    const l = Object.assign({}, b.lines, ov || {});
    const out = [];
    const vids = b.videos || 1;
    if (l.content) out.push({ label: 'Content fee', sub: K.plural(vids, 'video') + ' at ' + K.inr(l.content), amt: l.content * vids });
    if (l.ads) out.push({ label: 'Ad rights', sub: l.adsMonths + ' ' + (l.adsMonths === 1 ? 'month' : 'months'), amt: l.ads });
    if (l.posting) out.push({ label: 'Posting on your page', sub: 'One post', amt: l.posting });
    return { lines: out, total: out.reduce((a, x) => a + x.amt, 0) };
  };
  K.breakdown = (b, ov, opts) => {
    const r = K.lines(b, ov);
    return '<div class="break">' + r.lines.map((x) => '<div><span>' + K.esc(x.label) + (x.sub ? ' <span class="sub">' + K.esc(x.sub) + '</span>' : '') + '</span><span>' + K.inr(x.amt) + '</span></div>').join('') + '<div class="total"><span>' + K.esc((opts && opts.totalLabel) || 'Total') + '</span><span>' + K.inr(r.total) + '</span></div></div>';
  };

  /* ----- crumbs: set by a screen, drawn by the top bar ----- */
  K.crumbs = (list) => '<nav class="crumbs" aria-label="Breadcrumb">' + list.map((c, i) => (i ? K.icon('chev') : '') + (c[1] ? '<a href="' + c[1] + '" class="' + (i < list.length - 2 ? 'mid' : '') + '">' + K.esc(c[0]) + '</a>' : '<span class="here">' + K.esc(c[0]) + '</span>')).join('') + '</nav>';

  /* ----- enhance: runs after every render. Tab indicator, sortable and filterable tables, progress, counts, date pickers ----- */
  const prevInd = {}, prevCount = {};
  const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  K.enhance = (root) => {
    root = root || document;
    /* tabs: a single underline that slides between tabs (transform only) */
    K.$$('.tabs', root).forEach((t, n) => {
      const act = K.$('[aria-selected="true"],[aria-current="page"]', t);
      if (!act || K.$('.ind', t)) return;
      const ind = document.createElement('i');
      ind.className = 'ind';
      t.appendChild(ind);
      const key = location.hash.split('?')[0] + '#' + n;
      const set = (x, w) => { ind.style.transform = 'translateX(' + x + 'px) scaleX(' + w + ')'; };
      const x = act.offsetLeft, w = act.offsetWidth;
      const pv = prevInd[key];
      if (pv && !REDUCED()) { ind.style.transition = 'none'; set(pv.x, pv.w); void ind.offsetWidth; ind.style.transition = ''; }
      requestAnimationFrame(() => set(x, w));
      prevInd[key] = { x, w };
    });
    /* progress bars: width becomes scaleX so the change is a transform */
    K.$$('.progress > i', root).forEach((i, n) => {
      if (i.dataset.v) return;
      const m = /width:\s*([\d.]+)%/.exec(i.getAttribute('style') || '');
      if (!m) return;
      i.dataset.v = m[1];
      i.style.width = '100%';
      i.style.transform = 'scaleX(0)';
      requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transform = 'scaleX(' + m[1] / 100 + ')'; }));
    });
    /* counts: a small bump when the number changed */
    K.$$('.nav .count, .tabbar .count', root).forEach((c) => {
      const key = c.parentElement.getAttribute('href');
      if (key in prevCount && prevCount[key] !== c.textContent) c.classList.add('bump');
      prevCount[key] = c.textContent;
    });
    /* data table: sortable columns, quick filter, row index for the enter stagger */
    K.$$('.card.flush, .list', root).forEach((list) => {
      const head = K.$(':scope > .row.head', list);
      const rows = K.$$(':scope > .row:not(.head)', list);
      rows.forEach((r, i) => r.style.setProperty('--i', Math.min(i, 10)));
      if (!head || head.dataset.on || document.body.classList.contains('creator') || K.$(':scope > .group-title', list)) return;
      head.dataset.on = '1';
      K.$$(':scope > div', head).forEach((cell, ci) => {
        if (!cell.textContent.trim() || ci === head.children.length - 1 && !/Name|Creator|Brand|Campaign|Video|Person/.test(cell.textContent)) return;
        cell.dataset.sort = ci;
        cell.setAttribute('role', 'button'); cell.tabIndex = 0;
        cell.insertAdjacentHTML('beforeend', K.icon('sort'));
        const run = () => {
          const dir = cell.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
          K.$$('[data-sort]', head).forEach((c) => c.removeAttribute('aria-sort'));
          cell.setAttribute('aria-sort', dir);
          const rs = K.$$(':scope > .row:not(.head)', list);
          const val = (r) => (r.children[ci] ? r.children[ci].textContent.trim().toLowerCase() : '');
          rs.sort((a, b) => val(a).localeCompare(val(b), undefined, { numeric: true }) * (dir === 'ascending' ? 1 : -1)).forEach((r) => list.insertBefore(r, K.$(':scope > .pager', list)));
        };
        cell.addEventListener('click', run);
        cell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
      });
      if (rows.length >= 5 && document.body.classList.contains('admin')) {
        const f = document.createElement('div');
        f.className = 'tbl-filter';
        f.innerHTML = '<input type="text" placeholder="Filter this list" aria-label="Filter this list"><span class="n"></span>';
        const inp = K.$('input', f), n = K.$('.n', f);
        inp.addEventListener('input', () => {
          const q = inp.value.trim().toLowerCase();
          let shown = 0;
          K.$$(':scope > .row:not(.head)', list).forEach((r) => { const hit = !q || r.textContent.toLowerCase().includes(q); r.hidden = !hit; if (hit) shown++; });
          n.textContent = q ? shown + ' of ' + rows.length : '';
        });
        list.insertBefore(f, head);
      }
    });
    /* date pickers: a popover calendar in place of the native control */
    K.$$('input[type="date"]', root).forEach((inp) => {
      const wrap = document.createElement('div');
      wrap.className = 'dp';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'dp-btn';
      const show = () => { const d = inp.value ? new Date(inp.value + 'T00:00') : null; btn.innerHTML = '<span>' + (d ? K.fmtY(d) : 'Pick a date') + '</span>' + K.icon('cal'); btn.classList.toggle('empty-v', !d); };
      inp.type = 'hidden';
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(btn); wrap.appendChild(inp);
      show();
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const open = K.$('.cal', wrap);
        if (open) { open.remove(); return; }
        let d0 = inp.value ? new Date(inp.value + 'T00:00') : K.TODAY;
        let y = d0.getFullYear(), m = d0.getMonth();
        const cal = document.createElement('div');
        cal.className = 'cal';
        const draw = () => {
          const first = new Date(y, m, 1), start = -((first.getDay() + 6) % 7), cells = [];
          for (let i = 0; i < 42; i++) cells.push(new Date(y, m, 1 + start + i));
          cal.innerHTML = '<div class="cal-head"><button type="button" class="icon-btn hv" data-cm="-1" aria-label="Previous month">' + K.icon('chev').replace('<svg class="i ', '<svg style="transform:rotate(180deg)" class="i ') + '</button><span>' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m] + ' ' + y + '</span><button type="button" class="icon-btn hv" data-cm="1" aria-label="Next month">' + K.icon('chev') + '</button></div><div class="cal-grid">' + ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => '<span class="dow">' + x + '</span>').join('') + cells.map((c) => { const v = c.getFullYear() + '-' + String(c.getMonth() + 1).padStart(2, '0') + '-' + String(c.getDate()).padStart(2, '0'); return '<button type="button" data-d="' + v + '" class="' + (c.getMonth() !== m ? 'out ' : '') + (v === inp.value ? 'sel ' : '') + (c.getTime() === K.TODAY.getTime() ? 'today' : '') + '">' + c.getDate() + '</button>'; }).join('') + '</div>';
        };
        draw();
        cal.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const nb = ev.target.closest('[data-cm]'), db = ev.target.closest('[data-d]');
          if (nb) { m += +nb.dataset.cm; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }
          if (db) { inp.value = db.dataset.d; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); show(); cal.remove(); }
        });
        wrap.appendChild(cal);
      });
    });
    /* sign-in and other screens without the shell still get a theme switch */
    const hasShell = !!K.$('.shell');
    const fab = K.$('.theme-fab');
    if (!hasShell && !fab) document.body.insertAdjacentHTML('beforeend', K.themeBtn('theme-fab'));
    if (hasShell && fab) fab.remove();
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('.dp')) K.$$('.cal').forEach((c) => c.remove()); });
  K.acts.theme = () => K.setTheme(K.theme() === 'dark' ? 'light' : 'dark');
  K.acts.side = () => { const sh = K.$('.shell'); if (!sh) return; sh.classList.toggle('collapsed'); try { localStorage.setItem('bcn-side', sh.classList.contains('collapsed') ? '1' : ''); } catch (e) { /* ignore */ } };
  K.sideState = () => { try { return localStorage.getItem('bcn-side') ? ' collapsed' : ''; } catch (e) { return ''; } };
  K.watch = () => {
    let q = 0;
    const run = (n) => { cancelAnimationFrame(q); q = requestAnimationFrame(() => K.enhance(n)); };
    const app = K.$('#app');
    if (app) new MutationObserver(() => run(app)).observe(app, { childList: true });
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList.contains('scrim')) requestAnimationFrame(() => K.enhance(n)); }))).observe(document.body, { childList: true });
    K.enhance();
  };
  /* The top bar pieces every panel shares */
  K.topTools = (extra) => '<span class="grow"></span>' + (extra || '') + K.themeBtn();
  K.sideToggle = () => '<button class="icon-btn hv side-toggle" data-act="side" aria-label="Collapse the sidebar" data-tip="Collapse the sidebar">' + K.icon('panel') + '</button>';
  K.menuIcon = () => '<button class="icon-btn hv menu-btn" data-act="menu" aria-label="Menu">' + K.icon('menu') + '</button>';
})();
