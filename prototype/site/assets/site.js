/* Behaviour for the prototype pages: icons, the multi-select dropdown, the
   phone drawer, toasts, and filters that write themselves into the URL.
   Illustrative only; the real build is React (see docs/plan.html). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Icons: lucide-react paths, the library the app already uses. */
  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 9M22 21a7 7 0 0 0-4-6.3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    store: '<path d="M3 9 4.5 4h15L21 9M3 9v11h18V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    pulse: '<path d="M22 12h-4l-3 8L9 4l-3 8H2"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>'
  };
  function icons(root) {
    $$('i[data-i]', root).forEach(function (el) {
      var svg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[el.getAttribute('data-i')] || '') + '</svg>';
      el.outerHTML = svg;
    });
  }
  icons();

  /* Toasts: the same shape sileo draws, for the prototype only. */
  function toast(title, desc, kind) {
    var old = $('.toast'); if (old) old.remove();
    var t = document.createElement('div');
    t.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
    t.setAttribute('role', 'status');
    t.innerHTML = '<i>' + (kind === 'error' ? '!' : '&#10003;') + '</i><div><b></b><span></span></div>';
    t.querySelector('b').textContent = title;
    t.querySelector('span').textContent = desc || '';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3600);
  }
  window.demoToast = toast;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-toast]');
    if (!b) return;
    e.preventDefault();
    b.setAttribute('aria-busy', 'true');
    setTimeout(function () {
      b.removeAttribute('aria-busy');
      toast(b.getAttribute('data-toast'), b.getAttribute('data-toast-desc'), b.getAttribute('data-toast-kind'));
    }, 450);
  });

  /* Drawer */
  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-drawer-open]');
    if (open) { $('#' + open.getAttribute('data-drawer-open')).classList.add('is-open'); return; }
    if (e.target.closest('[data-drawer-close]')) $$('.drawer.is-open').forEach(function (d) { d.classList.remove('is-open'); });
  });

  /* Multi-select dropdown:
     <div class="ms" data-ms data-placeholder="Pick categories" data-max="3"> <ul hidden><li data-v="x" data-sel>Label</li></ul></div> */
  function buildMs(ms) {
    var src = $('ul', ms);
    var opts = $$('li', src).map(function (li) { return { v: li.getAttribute('data-v'), l: li.innerHTML, sel: li.hasAttribute('data-sel'), cls: li.className }; });
    var max = parseInt(ms.getAttribute('data-max') || '0', 10);
    var single = ms.hasAttribute('data-single');
    src.remove();
    ms.insertAdjacentHTML('beforeend',
      '<div class="ms__trigger" role="combobox" tabindex="0" aria-haspopup="listbox" aria-expanded="false"></div>' +
      '<div class="ms__pop">' + (opts.length > 7 ? '<input class="input ms__search" placeholder="Search" aria-label="Search options">' : '') +
      '<div class="ms__list" role="listbox"' + (single ? '' : ' aria-multiselectable="true"') + '></div><div class="ms__foot"><span class="ms__count"></span><button type="button" class="link ms__done">Done</button></div></div>');
    var trig = $('.ms__trigger', ms), list = $('.ms__list', ms), search = $('.ms__search', ms);
    function render() {
      var chosen = opts.filter(function (o) { return o.sel; });
      trig.innerHTML = chosen.length ? chosen.map(function (o) { return '<span class="chip ' + o.cls + '">' + o.l + (single ? '' : '<button type="button" data-rm="' + o.v + '" aria-label="Remove">&times;</button>') + '</span>'; }).join('') : '<span class="ms__ph">' + (ms.getAttribute('data-placeholder') || 'Choose') + '</span>';
      var q = search ? search.value.toLowerCase() : '';
      list.innerHTML = opts.filter(function (o) { return !q || o.l.toLowerCase().indexOf(q) > -1; }).map(function (o) {
        return '<button type="button" class="ms__opt ' + o.cls + '" role="option" data-v="' + o.v + '" aria-selected="' + o.sel + '">' + (single ? '' : '<span class="ms__box"></span>') + o.l + '</button>';
      }).join('');
      $('.ms__count', ms).textContent = single ? '' : chosen.length + (max ? ' of ' + max : '') + ' selected';
    }
    ms.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-rm]');
      if (rm) { e.stopPropagation(); opts.forEach(function (o) { if (o.v === rm.getAttribute('data-rm')) o.sel = false; }); render(); return; }
      var opt = e.target.closest('.ms__opt');
      if (opt) {
        var o = opts.filter(function (x) { return x.v === opt.getAttribute('data-v'); })[0];
        if (single) { opts.forEach(function (x) { x.sel = false; }); o.sel = true; ms.classList.remove('is-open'); }
        else if (!o.sel && max && opts.filter(function (x) { return x.sel; }).length >= max) { toast('Up to ' + max, 'Remove one to pick another.', 'error'); return; }
        else o.sel = !o.sel;
        render(); return;
      }
      if (e.target.closest('.ms__done')) { ms.classList.remove('is-open'); trig.setAttribute('aria-expanded', 'false'); return; }
      if (e.target.closest('.ms__trigger')) { var open = !ms.classList.contains('is-open'); $$('.ms.is-open').forEach(function (x) { x.classList.remove('is-open'); }); ms.classList.toggle('is-open', open); trig.setAttribute('aria-expanded', String(open)); if (open && search) search.focus(); }
    });
    if (search) search.addEventListener('input', render);
    render();
  }
  $$('[data-ms]').forEach(buildMs);
  document.addEventListener('click', function (e) { if (!e.target.closest('.ms')) $$('.ms.is-open').forEach(function (x) { x.classList.remove('is-open'); }); });

  /* Filters that live in the URL: show the address so the point is visible. */
  var urlbar = $('[data-urlbar]');
  if (urlbar) {
    var form = $(urlbar.getAttribute('data-urlbar'));
    var base = urlbar.getAttribute('data-base');
    var sync = function () {
      var parts = $$('[data-param]', form).filter(function (el) { return el.value && el.value !== 'all'; }).map(function (el) { return el.getAttribute('data-param') + '=' + encodeURIComponent(el.value); });
      urlbar.querySelector('span').textContent = base + (parts.length ? '?' + parts.join('&') : '');
      var chips = $('[data-active]');
      if (chips) chips.innerHTML = parts.length ? 'Filtered by ' + $$('[data-param]', form).filter(function (el) { return el.value && el.value !== 'all'; }).map(function (el) { return '<span class="chip">' + (el.options ? el.options[el.selectedIndex].text : '“' + el.value + '”') + '<button type="button" data-clear="' + el.getAttribute('data-param') + '" aria-label="Clear">&times;</button></span>'; }).join(' ') + ' <button type="button" class="link" data-clear-all>Clear all</button>' : '';
    };
    form.addEventListener('input', sync);
    document.addEventListener('click', function (e) {
      var c = e.target.closest('[data-clear]');
      if (c) { var el = $('[data-param="' + c.getAttribute('data-clear') + '"]', form); el.value = el.options ? el.options[0].value : ''; sync(); }
      if (e.target.closest('[data-clear-all]')) { $$('[data-param]', form).forEach(function (el) { el.value = el.options ? el.options[0].value : ''; }); sync(); }
    });
    sync();
  }

  if (window.PROTO && window.PROTO.refresh) window.PROTO.refresh();
})();
