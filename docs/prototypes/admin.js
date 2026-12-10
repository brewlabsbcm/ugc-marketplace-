/* BCN Admin prototype. Desktop first, works on a phone. Sample data only. */
(function () {
  const { $, $$, esc, inr, chip, tc, toast, fmt, fmtY } = K;
  const app = $('#app');
  const PAGE = 10;
  const ui = { campTab: {}, brief: {}, filter: 'live', mine: false, creatorsTab: 'applications', brandsTab: 'brands', payTab: 'topay', setTab: 'account', cpage: 1, xpage: 1, videoView: false, signed: true, auth: null };
  const EXTRA = ['Nikhil Rao', 'Zoya Ansari', 'Harsh Patel', 'Bhavna Shah', 'Arjun Das'];
  EXTRA.forEach((n, i) => A.POOL.push({ id: 'x' + i, name: n, city: ['Surat', 'Indore', 'Ahmedabad', 'Nagpur', 'Patna'][i], handle: '@' + n.split(' ')[0].toLowerCase(), followers: 12000 + i * 7300, eng: '4.0%', langs: ['हिंदी'], niche: 'Lifestyle', work: ['Sample reel'] }));

  const CONFIRMS = [
    'A Super Admin can reassign a campaign without the new owner accepting, if the owner is away or has left.',
    '"Create brand" from an enquiry fills the form from the enquiry.',
    'Creators get an email when their application is approved or rejected.',
    'Brands get an email when an approval is waiting and when new videos are ready.',
    'The old campaign budget field is removed.',
  ];

  /* ---------- layout ---------- */
  function navItems() {
    const todo = todoItems().length;
    const items = [{ key: 'todo', label: 'To-do', href: '#/', count: todo }, { key: 'campaigns', label: 'Campaigns', href: '#/campaigns' }];
    if (A.role !== 'finance' || true) items.push({ key: 'creators', label: 'Creators', href: '#/creators', count: A.role === 'finance' ? 0 : A.applications.filter((a) => a.status === 'applied').length });
    if (A.role !== 'finance') items.push({ key: 'brands', label: 'Brands', href: '#/brands', count: A.leads.filter((l) => l.status === 'new').length });
    if (A.can.pay()) items.push({ key: 'payments', label: 'Payments', href: '#/payments' });
    items.push({ key: 'settings', label: 'Settings', href: '#/settings' });
    return items;
  }
  const NAMES = { todo: 'To-do', campaigns: 'Campaigns', creators: 'Creators', brands: 'Brands', payments: 'Payments', settings: 'Settings' };
  function crumbList(key) {
    const root = [NAMES[key] || 'BCN'];
    if (cur && cur.path === '/campaigns/:id') { const c = A.camp(curParams.id); return [['Campaigns', '#/campaigns'], [c ? c.name : 'Campaign']]; }
    if (cur && cur.path === '/campaigns/new') return [['Campaigns', '#/campaigns'], ['New campaign']];
    return [root];
  }
  function shell(key, inner, notes) {
    app.innerHTML =
      '<div class="shell' + K.sideState() + '"><aside class="side"><div class="logo"><b>BCN</b><small>Admin</small></div><nav class="nav" aria-label="Main">' + K.nav(navItems(), key) + '</nav>' +
      '<div class="side-foot"><div><strong>' + esc(A.me()) + '</strong><br>' + esc(A.ROLES[A.role].label) + '</div><a href="#/signin">Sign out</a></div></aside>' +
      '<div class="content"><header class="top">' + K.menuIcon() + K.sideToggle() + K.crumbs(crumbList(key)) +
      '<span class="grow"></span><button class="search-btn" data-act="cmd" aria-label="Search and jump to">' + K.icon('search') + '<span>Search or jump to</span><kbd>Ctrl K</kbd></button>' + K.themeBtn() +
      '<span class="chip accent" data-tip="Switch roles in Prototype controls">' + esc(A.ROLES[A.role].label) + ': ' + esc(A.me()) + '</span></header>' +
      '<main class="page" id="view">' + inner + '</main></div></div>';
    K.setNotes(notes);
  }
  /* Command menu: Ctrl or Cmd + K, admin only */
  function openCmd() {
    if (K.$('.cmd')) return;
    const groups = [];
    groups.push(['Go to', navItems().map((i) => [i.label, i.href, i.key])]);
    const camps = A.visible().map((c) => [c.name, '#/campaigns/' + c.id, 'campaigns', c.brand]);
    if (camps.length) groups.push(['Campaigns', camps]);
    if (A.role !== 'finance') groups.push(['Brands', A.brands.map((b) => [b.name, '#/brands', 'brands'])]);
    groups.push(['Creators', A.POOL.map((p) => [p.name, '#/creators', 'creators', p.handle])]);
    const acts = [];
    if (A.can.create()) acts.push(['New campaign', '#/campaigns/new', 'plus']);
    acts.push(['Switch light or dark', 'act:theme', 'sun'], ['Collapse the sidebar', 'act:side', 'panel']);
    groups.push(['Actions', acts]);
    const s = K.overlay('<div class="cmd" role="dialog" aria-label="Command menu"><div class="cmd-in">' + K.icon('search') + '<input type="text" id="cmdq" placeholder="Search campaigns, creators, brands, or type a command" aria-label="Search" autocomplete="off"></div><div class="cmd-list" role="listbox"></div><div class="cmd-foot"><span>Up and down to move</span><span>Enter to open</span><span>Esc to close</span></div></div>', 'cmd-wrap');
    const list = K.$('.cmd-list', s), inp = K.$('#cmdq', s);
    let sel = 0, shown = [];
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      shown = [];
      let h = '';
      groups.forEach(([g, items]) => {
        const hits = items.filter((i) => !q || (i[0] + ' ' + (i[3] || '')).toLowerCase().includes(q)).slice(0, q ? 6 : g === 'Go to' || g === 'Actions' ? 8 : 3);
        if (!hits.length) return;
        h += '<div class="cmd-g">' + g + '</div>';
        hits.forEach((i) => { h += '<a class="cmd-i" role="option" data-i="' + shown.length + '" href="' + (i[1].startsWith('act:') ? '#' : i[1]) + '">' + K.icon(i[2]) + '<span>' + esc(i[0]) + '</span>' + (i[3] ? '<small>' + esc(i[3]) + '</small>' : '') + '</a>'; shown.push(i); });
      });
      list.innerHTML = h || '<div class="empty small">Nothing found for "' + esc(q) + '".</div>';
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      mark();
    };
    const mark = () => K.$$('.cmd-i', list).forEach((a, n) => { a.setAttribute('aria-selected', String(n === sel)); if (n === sel) a.scrollIntoView({ block: 'nearest' }); });
    const run = (i) => { const it = shown[i]; if (!it) return; K.closeTop(); if (it[1].startsWith('act:')) K.acts[it[1].slice(4)](); else location.hash = it[1]; };
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); mark(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
      if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    });
    list.addEventListener('click', (e) => { const a = e.target.closest('.cmd-i'); if (a) { e.preventDefault(); run(+a.dataset.i); } });
    list.addEventListener('mousemove', (e) => { const a = e.target.closest('.cmd-i'); if (a && +a.dataset.i !== sel) { sel = +a.dataset.i; mark(); } });
    draw();
    inp.focus();
  }
  K.acts.cmd = () => openCmd();
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && K.$('.shell')) { e.preventDefault(); openCmd(); } });
  const head = (title, sub, right) => '<div class="page-head"><div class="spread"><h1>' + esc(title) + '</h1><div class="cluster">' + (right || '') + '</div></div>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div>';
  const waitChip = (w) => String(w).split(' and ').map((x) => '<span class="chip ' + (x === 'BCN' ? 'accent' : x === 'Finance' ? 'info' : x === 'Nobody' ? 'ok' : 'lock') + '">' + esc(x) + '</span>').join(' ');
  /* One list row: who, current step, waiting on, due, one main button. */
  function rowHTML(o) {
    return '<div class="row ' + (o.click ? 'click' : '') + '" ' + (o.attrs || '') + '>' +
      '<div class="who"><strong>' + esc(o.title) + '</strong><span>' + (o.sub || '') + '</span></div>' +
      '<div class="c-step"><span class="cell-l">Step</span>' + (o.step || '') + '</div>' +
      '<div class="c-wait"><span class="cell-l">Waiting on</span>' + (o.wait ? waitChip(o.wait) : '') + '</div>' +
      '<div class="c-due"><span class="cell-l">Due</span>' + (o.due === undefined ? '' : K.due(o.due)) + '</div>' +
      '<div class="act">' + (o.btn || '') + '</div></div>';
  }
  const headRow = () => '<div class="row head"><div>Name</div><div>Current step</div><div>Waiting on</div><div>Due</div><div></div></div>';
  const btn = (label, act, data, cls) => '<button class="btn ' + (cls || '') + ' sm" data-act="' + act + '" ' + (data || '') + '>' + esc(label) + '</button>';

  /* ---------- To-do: only what needs this person ---------- */
  function todoItems() {
    const out = [];
    const me = A.me();
    A.campaigns.forEach((camp) => {
      if (camp.transfer && camp.transfer.to === me) out.push({ title: camp.name, sub: 'Ownership transfer from ' + camp.transfer.from, step: 'Transfer request', wait: 'BCN', due: K.addDays(K.TODAY, 3), btn: btn('Review', 'tr-review', 'data-c="' + camp.id + '"'), key: 'transfer' });
      if (camp.transfer && camp.transfer.from === me) out.push({ title: camp.name, sub: 'You asked ' + camp.transfer.to + ' to take over', step: 'Transfer waiting for ' + camp.transfer.to, wait: camp.transfer.to, due: null, btn: btn('Cancel request', 'tr-cancel', 'data-c="' + camp.id + '"', 'quiet'), key: 'transfer-out' });
      if (!A.can.run(camp) || camp.status !== 'live') return;
      if (camp.owner !== me) return;
      camp.briefs.forEach((b) => b.creators.forEach((c) => {
        const r = A.row(camp, b, c);
        if (r.act === 'shortlist') { if (!out.find((x) => x.key === 'apps' && x.b === b.id)) { const n = b.creators.filter((x) => x.applied && !x.sl).length; out.push({ title: K.plural(n, 'applicant') + ' to shortlist', sub: camp.name + ' / ' + b.name, step: 'Applied', wait: 'BCN', due: r.due, btn: btn('Shortlist', 'shortlist', 'data-c="' + camp.id + '" data-b="' + b.id + '"'), key: 'apps', b: b.id }); } return; }
        if (r.mineBCN && !r.dropped) out.push({ title: A.person(c.id).name, sub: camp.name + ' / ' + b.name, step: r.step, wait: 'BCN', due: r.due, btn: btn(r.btn, 'rowact', 'data-c="' + camp.id + '" data-b="' + b.id + '" data-p="' + c.id + '" data-a="' + r.act + '"'), key: 'work', camp: camp.id });
      }));
      (camp.brandMsgs || []).filter((m) => m.unread).forEach(() => out.push({ title: 'Message from ' + camp.brand, sub: camp.name + ': "' + camp.brandMsgs.filter((m) => m.unread)[0].text + '"', step: 'Brand message', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: '<a class="btn sm" href="#/campaigns/' + camp.id + '">Reply</a>', key: 'comment' }));
      A.videoComments.filter((v) => v.camp === camp.id && !v.done).forEach((v) => out.push({ title: 'Brand comment on ' + A.person(v.creator).name + "'s video", sub: camp.name + ': "' + v.text + '"', step: 'Brand comment', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: btn('Decide', 'vc', 'data-v="' + v.id + '"'), key: 'comment' }));
    });
    if (A.can.approveApps()) {
      A.applications.filter((a) => a.status === 'applied').forEach((a) => out.push({ title: a.name, sub: 'Creator application, ' + a.city + ', email verified', step: 'Application', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: btn('Review', 'app-open', 'data-id="' + a.id + '"'), key: 'app' }));
      A.leads.filter((l) => l.status === 'new').forEach((l) => out.push({ title: l.co, sub: l.kind + ': ' + l.name, step: 'New enquiry', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: btn('Open', 'lead-open', 'data-id="' + l.id + '"'), key: 'lead' }));
    }
    if (A.can.pay()) A.payments.filter((p) => p.status === 'to pay').forEach((p) => out.push({ title: A.person(p.creator).name, sub: p.camp + ', invoice ' + p.invoice + ', ' + inr(p.amount), step: 'Invoice to pay', wait: 'Finance', due: K.addDays(p.sent, 15), btn: btn('Record payment', 'pay-open', 'data-id="' + p.id + '"'), key: 'pay' }));
    return out;
  }
  A.videoComments = [{ id: 'v1', camp: 'c1', creator: 'aanya', text: 'Can the pack be in frame at the start?', done: false }];
  function viewTodo() {
    const items = todoItems();
    const groups = { 'Needs a reply or decision': items.filter((i) => ['app', 'lead', 'comment', 'transfer'].includes(i.key)), 'Campaign work': items.filter((i) => ['work', 'apps'].includes(i.key)), 'Money': items.filter((i) => i.key === 'pay'), 'Waiting on someone else': items.filter((i) => i.key === 'transfer-out') };
    let h = head('To-do', 'Only things that need you. Everything else is on the campaign pages.');
    if (!items.length) h += '<div class="card empty"><h3>Nothing needs you right now</h3><p>New applications, enquiries and creator work will show up here.</p><a class="btn quiet" href="#/campaigns">Go to campaigns</a></div>';
    else {
      h += '<div class="card flush">' + headRow();
      Object.keys(groups).forEach((g) => { if (groups[g].length) h += '<div class="group-title">' + g + ' (' + groups[g].length + ')</div>' + groups[g].map((i) => rowHTML(Object.assign({ click: false }, i))).join(''); });
      h += '</div>';
    }
    shell('todo', h, [
      'Every row shows the current step, who it is waiting on, the due date and one main button.',
      'Pending ownership transfers show here for both people. Until accepted nothing changes.',
      'Executors see only their own campaigns here. Finance + HR see only payments. Switch roles in Prototype controls.',
      'Replaces: Inbox (21 kinds of item), Home counts and the separate Leads page.',
    ]);
  }

  /* ---------- Campaigns list ---------- */
  function campRow(camp) {
    const p = A.progress(camp);
    const waiting = { BCN: 0, Creator: 0, Brand: 0, Finance: 0 };
    camp.briefs.forEach((b) => b.creators.forEach((c) => { if (!c.dropped) A.row(camp, b, c).items.forEach((i) => { if (waiting[i.wait] !== undefined) waiting[i.wait]++; }); }));
    const w = waiting.BCN ? 'BCN' : waiting.Finance ? 'Finance' : waiting.Brand ? 'Brand' : waiting.Creator ? 'Creator' : 'Nobody';
    const empty = camp.briefs.every((b) => !b.creators.length);
    const step = camp.status === 'completed' ? 'Closed' : camp.status === 'paused' ? 'Paused, dates frozen' : empty ? 'Fill slots' : p.ok + ' of ' + p.tot + ' videos approved';
    return rowHTML({ title: camp.name, sub: esc(camp.brand) + ', run by ' + esc(camp.owner) + (camp.transfer ? ' (transfer pending)' : ''), step, wait: camp.status === 'completed' ? 'Nobody' : w, due: camp.status === 'completed' ? undefined : camp.final, click: true, attrs: 'data-act="goto" data-href="#/campaigns/' + camp.id + '"', btn: '<a class="btn sm quiet" href="#/campaigns/' + camp.id + '">Open</a>' });
  }
  function viewCampaigns() {
    let list = A.visible();
    const tabs = [['live', 'Live'], ['paused', 'Paused'], ['completed', 'Completed'], ['all', 'All']];
    if (ui.mine) list = list.filter((c) => c.owner === A.me());
    const counts = Object.fromEntries(tabs.map(([k]) => [k, k === 'all' ? list.length : list.filter((c) => c.status === k).length]));
    const shown = ui.filter === 'all' ? list : list.filter((c) => c.status === ui.filter);
    const pages = Math.max(1, Math.ceil(shown.length / PAGE));
    const slice = shown.slice((ui.cpage - 1) * PAGE, ui.cpage * PAGE);
    let h = head('Campaigns', 'One page per campaign. Everything about a creator\'s work is managed there.', (A.can.create() ? '<a class="btn" href="#/campaigns/new">New campaign</a>' : ''));
    h += '<div class="spread"><div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" aria-selected="' + (ui.filter === k) + '" data-act="ctab" data-k="' + k + '">' + l + '<span class="count">' + counts[k] + '</span></button>').join('') + '</div>' +
      '<div class="cluster">' + (A.role === 'super' ? '<label class="check small"><input type="checkbox" data-chg="mine" ' + (ui.mine ? 'checked' : '') + '> Only mine</label>' : '') +
      '<div class="seg"><button aria-pressed="' + !ui.videoView + '" data-act="vv" data-v="0">Campaigns</button><button aria-pressed="' + ui.videoView + '" data-act="vv" data-v="1">Approved videos</button></div></div></div>';
    if (A.role === 'finance') h += '<div class="note lock">You can view every campaign but not change them.</div>';
    if (ui.videoView) h += videosLibrary(list);
    else if (!slice.length) h += '<div class="card empty"><h3>No ' + (ui.filter === 'all' ? '' : ui.filter + ' ') + 'campaigns</h3><p>' + (A.can.create() ? 'Start one for a brand and fill its slots.' : 'Nothing to show here.') + '</p>' + (A.can.create() ? '<a class="btn" href="#/campaigns/new">New campaign</a>' : '') + '</div>';
    else h += '<div class="card flush">' + headRow() + slice.map(campRow).join('') + pager('c', ui.cpage, pages, shown.length) + '</div>';
    shell('campaigns', h, [
      'Campaigns are the only place a creator\'s work is managed. The old Briefs and Videos pages are gone from the menu.',
      'Executors only see campaigns they own. Finance + HR see all, view only.',
      '"Approved videos" is the old Videos page, grouped by brand, now a view inside Campaigns.',
      'Ten rows per page.',
    ]);
  }
  function pager(k, page, pages, total) {
    if (total <= PAGE) return '';
    return '<div class="pager"><span>' + total + ' in total</span><div class="cluster"><button class="btn quiet sm" data-act="pg" data-k="' + k + '" data-d="-1" ' + (page <= 1 ? 'disabled' : '') + '>Previous</button><span>Page ' + page + ' of ' + pages + '</span><button class="btn quiet sm" data-act="pg" data-k="' + k + '" data-d="1" ' + (page >= pages ? 'disabled' : '') + '>Next</button></div></div>';
  }
  function videosLibrary(list) {
    const by = {};
    list.forEach((camp) => camp.briefs.forEach((b) => b.creators.forEach((c) => { if (c.vid.st === 'ok') (by[camp.brand] = by[camp.brand] || []).push({ camp, b, c }); })));
    const keys = Object.keys(by);
    if (!keys.length) return '<div class="card empty"><h3>No approved videos yet</h3><p>Videos appear here once BCN approves them.</p></div>';
    return keys.map((k) => '<div class="card flush"><div class="card-head"><h3>' + esc(k) + '</h3><span class="muted small">' + K.plural(by[k].length, 'video') + '</span></div>' + by[k].map((x) => '<div class="row cols-3"><div class="who"><strong>' + esc(A.person(x.c.id).name) + '</strong><span>' + esc(x.camp.name + ' / ' + x.b.name) + '</span></div><div class="c-step small muted">' + esc(x.c.vid.link || 'link.example/video') + '</div><div class="act"><a class="btn sm quiet" href="#/campaigns/' + x.camp.id + '">Open campaign</a></div></div>').join('') + '</div>').join('');
  }

  /* ---------- Campaign page ---------- */
  function viewCampaign(id) {
    const camp = A.camp(id);
    if (!camp || !A.visible().includes(camp)) { shell('campaigns', head('Not found', 'This campaign is not available to you.'), []); return; }
    const canRun = A.can.run(camp);
    const bid = ui.brief[id] || camp.briefs[0].id;
    const b = camp.briefs.find((x) => x.id === bid) || camp.briefs[0];
    const p = A.progress(camp);
    const blockers = A.closeBlockers(camp);
    const plan = K.plan(camp.final);
    let h = '<a class="back" href="#/campaigns">Back to campaigns</a>';
    h += '<div class="page-head"><div class="spread"><div><h1>' + esc(camp.name) + '</h1><p class="muted">' + esc(camp.brand) + ', run by ' + esc(camp.owner) + ', final delivery ' + fmtY(camp.final) + '</p></div><div class="cluster">' + chip(camp.status === 'live' ? 'Live' : camp.status === 'paused' ? 'Paused' : camp.status === 'completed' ? 'Closed' : 'Cancelled', camp.status === 'live' ? 'ok' : camp.status === 'paused' ? 'warn' : 'lock') +
      (p.tot && p.ok === p.tot ? chip('Delivered to brand', 'ok') : '') +
      (canRun ? '<div><button class="btn quiet" data-act="cmenu" data-c="' + id + '">Campaign actions</button></div>' : '') + '</div></div></div>';
    if (camp.status === 'paused') h += '<div class="banner warn"><span>Paused. The brand and creators have been told and every due date is frozen.</span>' + (canRun ? '<button class="btn sm" data-act="resume" data-c="' + id + '">Resume</button>' : '') + '</div>';
    if (camp.transfer) {
      const mine = camp.transfer.to === A.me();
      h += '<div class="banner info"><span>' + esc(camp.transfer.from) + ' asked ' + esc(camp.transfer.to) + ' to take over this campaign on ' + camp.transfer.on + '. Nothing changes until it is accepted.</span>' + (mine ? '<span class="cluster"><button class="btn sm" data-act="tr-accept" data-c="' + id + '">Accept</button><button class="btn sm quiet" data-act="tr-decline" data-c="' + id + '">Decline</button></span>' : camp.transfer.from === A.me() ? '<button class="btn sm quiet" data-act="tr-cancel" data-c="' + id + '">Cancel request</button>' : '') + '</div>';
    }
    if (!canRun && A.role === 'finance') h += '<div class="note lock">View only. Finance + HR cannot change campaigns.</div>';
    else if (!canRun) h += '<div class="note lock">View only. This campaign is owned by ' + esc(camp.owner) + '.</div>';
    h += '<div class="card"><div class="spread"><div><div class="label">Plan worked back from final delivery</div><div class="small muted">Agreement ' + fmt(plan.agreement) + ', product and script ' + fmt(plan.prep) + ', video ' + fmt(plan.video) + ', approved by ' + fmt(plan.review) + ', delivered ' + fmt(plan.final) + '</div></div><div style="min-width:180px"><div class="small muted">' + p.ok + ' of ' + p.tot + ' videos approved</div><div class="progress"><i style="width:' + p.pct + '%"></i></div></div></div></div>';
    /* brief tabs, hidden when there is only one brief so it does not feel like an extra level */
    if (camp.briefs.length > 1) h += '<div class="tabs" role="tablist">' + camp.briefs.map((x) => '<button role="tab" aria-selected="' + (x.id === b.id) + '" data-act="btab" data-c="' + id + '" data-b="' + x.id + '">' + esc(x.name) + '<span class="count">' + A.filled(x) + '/' + x.need + '</span></button>').join('') + '</div>';
    h += briefSection(camp, b, canRun);
    h += brandThread(camp, canRun);
    h += '<div class="card"><div class="spread"><div><h3>Close campaign</h3><p class="small muted">' + (camp.status === 'completed' ? 'Closed.' : blockers.length ? 'Locked: ' + blockers.join(' and ') + '.' : 'Every creator is paid or dropped and no offer is open.') + '</p></div>' + (canRun && camp.status !== 'completed' ? '<button class="btn ' + (blockers.length ? 'locked' : '') + '" data-act="close-camp" data-c="' + id + '" ' + (blockers.length ? 'aria-disabled="true"' : '') + '>Close campaign</button>' : '') + '</div></div>';
    shell('campaigns', h, [
      'One page per campaign. A campaign with one brief shows no brief tabs, so there is no extra level.',
      'One row per creator: step, who it waits on, due date, one button. Click a row to open that creator\'s work in a side panel.',
      'Close campaign is locked with the reason until every creator is paid or dropped and no offer is open.',
      'The old campaign budget field is gone. ' + tc(5),
      'Ownership transfer needs the other person to accept. Super Admin reassign without acceptance. ' + tc(1),
    ]);
  }
  function brandThread(camp, canRun) {
    camp.brandMsgs = camp.brandMsgs || [];
    const unread = camp.brandMsgs.some((m) => m.unread);
    let h = '<div class="card stack-s"><div class="spread"><h3>Messages with ' + esc(camp.brand) + '</h3>' + (unread ? chip('New message', 'accent') : '') + '</div><div class="thread">' + (camp.brandMsgs.map((m) => '<div class="msg ' + (m.me ? 'me' : '') + '"><small>' + esc(m.who) + '</small>' + esc(m.text) + '</div>').join('') || '<div class="small faint">No messages yet.</div>') + '</div>' + (canRun ? '<div class="cluster" style="flex-wrap:nowrap"><input type="text" id="bm" placeholder="Write to the brand" aria-label="Message to the brand"><button class="btn sm" data-act="bm-send" data-c="' + camp.id + '">Send</button></div>' : '') + '</div>';
    h += '<details class="card"><summary class="strong">Activity</summary><ul class="stack-s small" style="margin-top:12px"><li>' + fmt(K.TODAY) + ': you opened this page</li>' + (camp.status !== 'live' ? '<li>Status is now ' + esc(camp.status) + '</li>' : '') + '<li>' + fmt(K.addDays(K.TODAY, -9)) + ': campaign created by ' + esc(camp.owner) + '</li></ul></details>';
    return h;
  }
  function briefSection(camp, b, canRun) {
    const lines = K.lines(b);
    const filled = A.filled(b);
    const open = b.creators.filter((c) => c.applied && !c.sl && !c.dropped);
    const active = b.creators.filter((c) => !c.applied && !c.dropped && c.offer && !['expired', 'declined'].includes(c.offer.state));
    const dropped = b.creators.filter((c) => c.dropped);
    let h = '<div class="card"><div class="spread"><div class="stack-s"><h2>' + esc(b.name) + '</h2><div class="small muted">' + K.plural(b.videos, 'video') + ' per creator' + (b.product ? ', product sent' : ', no product') + '. ' + (b.brandCreators ? 'Brand approves creators. ' : '') + (b.brandScripts ? 'Brand approves scripts.' : '') + '</div></div>' + (canRun ? '<div class="cluster"><button class="btn quiet sm" data-act="edit-brief" data-c="' + camp.id + '" data-b="' + b.id + '">Edit brief</button></div>' : '') + '</div>' +
      '<div class="grid2" style="margin-top:16px"><div class="stack-s"><div class="label">Slots</div>' + K.slotsBar(b.need, filled, b.open) + '<div class="small muted">' + filled + ' of ' + b.need + ' filled' + (b.open ? ', open for creators to apply' : ', not open to apply') + '</div>' + (canRun ? '<div><button class="btn" data-act="fill" data-c="' + camp.id + '" data-b="' + b.id + '" ' + (filled >= b.need ? 'disabled' : '') + '>Fill slots</button>' + (filled >= b.need ? ' <span class="small muted">All slots are filled.</span>' : '') + '</div>' : '') + '</div>' +
      '<div class="stack-s"><div class="label">What the creator is paid</div>' + K.breakdown(b, null, { totalLabel: 'Total shown to creator' }) + '<div class="small" style="color:var(--danger)">Highest we can pay: <strong>' + inr(b.max) + '</strong> <span class="faint">(only BCN sees this)</span></div></div></div>' +
      '</div>';
    h += '<div class="card flush"><div class="card-head"><h3>Creators</h3><span class="small muted">' + active.length + ' in this brief' + (open.length ? ', ' + open.length + ' applied' : '') + '</span></div>';
    if (!active.length && !open.length) h += '<div class="empty"><h3>No creators yet</h3><p>Invite some creators and open the rest to apply. Both happen in Fill slots.</p>' + (canRun ? '<button class="btn" data-act="fill" data-c="' + camp.id + '" data-b="' + b.id + '">Fill slots</button>' : '') + '</div>';
    else {
      h += headRow();
      if (open.length) {
        h += '<div class="group-title">Applied, waiting for BCN (' + open.length + ')</div>';
        const r = { step: 'Applied', wait: 'BCN', due: K.addDays(K.TODAY, 2) };
        h += rowHTML({ title: K.plural(open.length, 'applicant'), sub: 'Compare work, followers and the total each asked for', step: 'Applied', wait: 'BCN', due: r.due, click: false, btn: canRun ? btn('Shortlist', 'shortlist', 'data-c="' + camp.id + '" data-b="' + b.id + '"') : '' });
      }
      h += active.map((c) => creatorRow(camp, b, c, canRun)).join('');
    }
    h += '</div>';
    if (dropped.length || (b.past && b.past.length)) {
      h += '<details class="card"><summary class="strong">Past (' + (dropped.length + b.past.length) + ')</summary><div class="stack-s" style="margin-top:12px">' +
        dropped.map((c) => '<div class="small"><strong>' + esc(A.person(c.id).name) + '</strong>: dropped on ' + esc(c.dropped.on) + '. ' + esc(c.dropped.why) + (c.dropped.pay ? ' Part payment ' + inr(c.dropped.pay) + '.' : ' No payment.') + (c.dropped.ret ? (c.dropped.retDone ? ' Product returned.' : ' Product to be returned. <button class="linkbtn" data-act="ret-done" data-c="' + camp.id + '" data-b="' + b.id + '" data-p="' + c.id + '">Mark returned</button>') : '') + '</div>').join('') +
        b.past.map((x) => '<div class="small"><strong>' + esc(A.person(x.id).name) + '</strong>: ' + esc(x.why) + ' (' + x.on + ')</div>').join('') + '</div></details>';
    }
    return h;
  }
  function creatorRow(camp, b, c, canRun) {
    const r = A.row(camp, b, c);
    const pp = A.person(c.id);
    const flag = c.ask && c.ask.total > b.max ? ' ' + chip('Above our maximum', 'bad') : '';
    return rowHTML({ title: pp.name, sub: esc(pp.handle) + ', ' + pp.followers.toLocaleString('en-IN') + ' followers' + flag, step: esc(r.step) + (r.paused ? ' ' + chip('Frozen', 'warn') : ''), wait: r.wait, due: r.paused ? undefined : r.due, click: true, attrs: 'data-act="open-creator" data-c="' + camp.id + '" data-b="' + b.id + '" data-p="' + c.id + '"',
      btn: r.btn ? (canRun || (r.act === 'pay' && A.can.pay()) ? btn(r.btn, 'rowact', 'data-c="' + camp.id + '" data-b="' + b.id + '" data-p="' + c.id + '" data-a="' + r.act + '"') : btn('Open', 'open-creator', 'data-c="' + camp.id + '" data-b="' + b.id + '" data-p="' + c.id + '"', 'quiet')) : '' });
  }

  /* ---------- Creator work panel ---------- */
  let ctx = null;
  function openCreator(campId, bId, pId) {
    const camp = A.camp(campId), b = camp.briefs.find((x) => x.id === bId), c = b.creators.find((x) => x.id === pId);
    ctx = { camp, b, c };
    K.closeAll();
    const pp = A.person(pId);
    const canRun = A.can.run(camp);
    const total = A.totalFor(b, c);
    const steps = stepsFor(camp, b, c, canRun);
    let body = '<div class="person"><span class="avatar lg">' + K.initials(pp.name) + '</span><div><strong>' + esc(pp.name) + '</strong><div class="small muted">' + esc(pp.handle) + ', ' + esc(pp.city) + ', ' + pp.followers.toLocaleString('en-IN') + ' followers, ' + esc(pp.eng) + ' engagement</div><div class="small muted">' + pp.langs.map(esc).join(', ') + '</div></div></div>';
    if (c.applied && !c.sl) body += '<div class="note">Applied. Open "Shortlist" on the campaign page to compare applicants.</div>';
    else {
      body += '<div class="stack-s"><div class="label">Agreed with this creator</div>' + K.breakdown(b, A.linesFor(b, c), { totalLabel: 'Total (private to this creator)' }) + '</div>';
      if (b.lines.ads) { const ex = A.adsExpiry(b, camp, c); body += '<div class="small muted">Ad rights run ' + b.lines.adsMonths + (b.lines.adsMonths === 1 ? ' month' : ' months') + ' from final approval, ending about <strong>' + fmtY(ex) + '</strong>. An extension is a new small agreement and payment.' + (canRun ? ' <button class="linkbtn" data-act="p-ext">Offer an extension</button>' : '') + '</div>'; }
      if (c.shift) body += '<div class="note warn">Due dates for this creator moved ' + c.shift + ' days.</div>';
      body += '<div class="steps">' + steps.map((s, i) => '<div class="step ' + s.state + '"><div class="dot">' + (s.state === 'done' ? 'OK' : i + 1) + '</div><div class="body"><div class="name">' + esc(s.name) + ' ' + s.chip + '</div>' + (s.why ? '<div class="why ' + (s.state === 'late' ? 'late' : '') + '">' + s.why + '</div>' : '') + (s.body || '') + '</div></div>').join('') + '</div>';
      body += '<div class="stack-s"><div class="label">Messages with ' + esc(pp.name.split(' ')[0]) + '</div><div class="thread">' + (c.msgs.length ? c.msgs.map((m) => '<div class="msg ' + (m.me ? 'me' : '') + '"><small>' + esc(m.who) + '</small>' + esc(m.text) + '</div>').join('') : '<div class="small faint">No messages yet.</div>') + '</div>' + (canRun ? '<div class="cluster" style="flex-wrap:nowrap"><input type="text" id="pm" placeholder="Write to the creator" aria-label="Message"><button class="btn sm" data-act="p-msg">Send</button></div>' : '') + '</div>';
    }
    const foot = canRun && !c.applied ? '<button class="btn quiet" data-act="p-shift">Extend due date</button><button class="btn danger" data-act="p-drop">Drop creator</button>' : '';
    K.panel({ title: pp.name, head: '<h2>' + esc(pp.name) + '</h2><div class="small muted">' + esc(camp.name) + ' / ' + esc(b.name) + '</div>', body, foot });
    K.setNotes([
      'This panel is the only place a creator\'s work is managed: offer, agreement, product, script, video, invoice and messages.',
      'A locked step says why it is locked.',
      'Executors see whether the creator is paid but never bank or PAN details.',
      'The highest we can pay is on the brief and never shown to creators or brands.',
    ]);
  }
  function sCard(state, cls, name, why, body, chipHtml) { return { state, name, why, body, chip: chipHtml || '' }; }
  function stepsFor(camp, b, c, canRun) {
    const p = K.plan(camp.final);
    const out = [];
    const late = (d) => d && K.daysFrom(d) < 0;
    const A_ = (label, act, cls) => (canRun ? '<button class="btn sm ' + (cls || '') + '" data-act="' + act + '">' + esc(label) + '</button>' : '');
    const o = c.offer;
    const bo = b.brandCreators ? c.brandOk : 'na';
    if (bo === 'pending') out.push(sCard('now', '', 'Brand approval', 'The brand has one sheet with every invited and shortlisted creator, with no amounts. Offers are confirmed after it approves.', '<div class="cluster">' + A_('Remind brand', 'p-remind', 'quiet') + '</div>', chip('Waiting on brand', 'lock')));
    else if (bo === 'rejected') out.push(sCard('now', '', 'Brand approval', 'The brand said no: "' + esc(c.brandReason || '') + '". Remove this creator and send the brand a new suggestion.', '<div class="cluster">' + A_('Remove and reopen slot', 'p-withdraw', 'quiet') + '</div>', chip('Waiting on BCN', 'accent')));
    else if (bo === 'approved') out.push(sCard('done', '', 'Brand approval', '', '', chip('Approved', 'ok')));
    /* 1 Offer */
    let s;
    if (bo === 'pending' || bo === 'rejected') s = sCard('locked', '', 'Offer', 'Locked until the brand approves this creator.', '', '');
    else if (o.state === 'accepted') s = sCard('done', '', 'Offer', '', '<div class="small muted">Accepted at ' + inr(A.totalFor(b, c)) + '.</div>', chip('Accepted', 'ok'));
    else if (o.state === 'sent') s = sCard('now', '', 'Offer', 'Sent. Waiting for the creator. It expires in ' + o.hrs + ' hours and the slot reopens.', '<div class="cluster">' + A_('Withdraw offer', 'p-withdraw', 'quiet') + '</div>', chip('Waiting on creator', 'lock'));
    else if (o.state === 'asked') {
      const flag = c.ask.total > b.max;
      s = sCard('now', '', 'Offer', 'The creator asked for a different total once. Accept it, make a final offer, or pass.', '<div class="stack-s"><div class="small"><strong>Asked for ' + inr(c.ask.total) + '</strong> instead of ' + inr(K.lines(b).total) + '.</div><div class="small muted">"' + esc(c.ask.reason) + '"</div>' + (flag ? '<div class="note bad">Above the highest we can pay (' + inr(b.max) + '). Only BCN sees this.</div>' : '') + '<div class="cluster">' + A_('Accept ' + inr(c.ask.total), 'p-accept') + A_('Make final offer', 'p-final', 'quiet') + A_('Pass', 'p-pass', 'danger') + '</div></div>', chip('Waiting on BCN', 'accent'));
    } else if (o.state === 'final') s = sCard('now', '', 'Offer', 'Final offer of ' + inr(c.total) + ' sent. The creator can accept or decline, nothing more.', '', chip('Waiting on creator', 'lock'));
    else s = sCard('now', '', 'Offer', 'Ready to send. The creator has 48 hours to answer.', '<div class="cluster">' + A_('Send offer', 'p-sendoffer') + '</div>', chip('Waiting on BCN', 'accent'));
    out.push(s);
    const offerOk = o.state === 'accepted';
    /* 2 Agreement */
    if (!offerOk) out.push(sCard('locked', '', 'Agreement', 'Locked until the offer is accepted.', '', ''));
    else if (c.agr === 'ok') out.push(sCard('done', '', 'Agreement', '', '<div class="small muted">Signed and checked.</div>', chip('Done', 'ok')));
    else if (c.agr === 'none') out.push(sCard('now', '', 'Agreement', 'Built from the accepted amounts. Nothing to retype.', '<div class="cluster">' + A_('Send agreement', 'p-sendagr') + '</div>', chip('Waiting on BCN', 'accent')));
    else if (c.agr === 'sent') out.push(sCard(late(p.agreement) ? 'late' : 'now', '', 'Agreement', late(p.agreement) ? 'Late. Was due ' + fmt(p.agreement) + '. Extend the date or drop the creator.' : 'Sent. Waiting for the creator to sign.', '<div class="cluster">' + A_('Remind', 'p-remind', 'quiet') + A_('Mark signed copy received', 'p-signed', 'quiet') + '</div>', chip('Waiting on creator', 'lock')));
    else out.push(sCard('now', '', 'Agreement', 'Signed copy received. Check it matches.', '<div class="cluster">' + A_('Mark as checked', 'p-checkagr') + A_('Ask for a new copy', 'p-newcopy', 'quiet') + '</div>', chip('Waiting on BCN', 'accent')));
    const agrOk = c.agr === 'ok';
    /* 3 Product */
    if (b.product) {
      if (!agrOk) out.push(sCard('locked', '', 'Product', 'Locked until the agreement is checked.', '', ''));
      else if (c.prod === 'delivered') out.push(sCard('done', '', 'Product', '', '<div class="small muted">Delivered.' + (b.productText ? ' ' + esc(b.productText) : '') + '</div>', chip('Delivered', 'ok')));
      else if (c.prod === 'toship') out.push(sCard('now', '', 'Product', 'Needs shipping. ' + esc(b.productText), '<div class="cluster">' + A_('Mark shipped', 'p-ship') + '</div>', chip('Waiting on BCN', 'accent')));
      else if (c.prod === 'shipped') out.push(sCard('now', '', 'Product', 'On the way' + (c.track ? ' (' + esc(c.track) + ')' : '') + '. Due dates move if it is late, lost or damaged.', '<div class="cluster">' + A_('Mark delivered', 'p-deliver') + A_('Late, lost or damaged', 'p-problem', 'quiet') + '</div>', chip('Waiting on courier', 'lock')));
      else out.push(sCard('now', '', 'Product', 'Marked ' + esc(c.problem || 'late') + '. Reship it and the due dates move.', '<div class="cluster">' + A_('Reship', 'p-reship') + '</div>', chip('Waiting on BCN', 'accent')));
    }
    /* 4 Script */
    if (!agrOk) out.push(sCard('locked', '', 'Script', 'Locked until the agreement is checked.', '', ''));
    else {
      const edit = '<div class="stack-s"><textarea id="scr" ' + (canRun && c.scr !== 'ready' ? '' : 'readonly') + ' rows="5">' + esc(c.script || b.notes) + '</textarea><div class="small faint">Started from the brief\'s notes. Edited here only.</div></div>';
      if (c.scr === 'ready') out.push(sCard('done', '', 'Script', '', edit.replace('</textarea>', '</textarea>') + '<div class="small muted">' + (b.brandScripts ? 'Approved by the brand. The creator can see it.' : 'The creator can see it.') + '</div>', chip('Ready', 'ok')));
      else if (c.scr === 'brand') out.push(sCard('now', '', 'Script', 'With the brand for approval. The creator cannot see it until the brand approves.', edit, chip('Waiting on brand', 'lock')));
      else out.push(sCard('now', '', 'Script', b.brandScripts ? 'The brand approves scripts, so the creator sees it only after that.' : '', edit + '<div class="cluster">' + A_('Save', 'p-savescr', 'quiet') + A_(b.brandScripts ? 'Send to brand' : 'Mark ready for creator', 'p-readyscr') + '</div>', chip('Waiting on BCN', 'accent')));
    }
    /* 5 Video */
    const vOpen = agrOk && (!b.product || c.prod === 'delivered') && c.scr === 'ready';
    if (!vOpen) {
      const miss = [];
      if (!agrOk) miss.push('the agreement to be checked');
      if (b.product && c.prod !== 'delivered') miss.push('the product to be delivered');
      if (c.scr !== 'ready') miss.push('the script to be ready');
      out.push(sCard('locked', '', 'Video', 'Locked. Needs ' + miss.join(', ') + '.', '', ''));
    } else if (c.vid.st === 'ok') out.push(sCard('done', '', 'Video', '', '<div class="vid"><div class="thumb">Link</div><div class="small">' + esc(c.vid.link || 'drive.example/video') + '</div></div>', chip('Approved', 'ok')));
    else if (c.vid.st === 'in') out.push(sCard(late(p.review) ? 'late' : 'now', '', 'Video', 'Submitted for review. Round ' + (c.vid.round + 1) + '. You can ask for changes up to 2 times.', '<div class="vid"><div class="thumb">Link</div><div class="small">' + esc(c.vid.link) + '</div></div><div class="cluster">' + A_('Approve', 'p-approve') + A_('Ask for changes', 'p-changes', 'quiet') + '</div>', chip('Waiting on BCN', 'accent')));
    else if (c.vid.st === 'changes') out.push(sCard('now', '', 'Video', 'Changes asked for (round ' + c.vid.round + ' of 2). Waiting for a new link.', '<div class="small muted">"' + esc(c.vid.note || '') + '"</div><div class="cluster">' + A_('Simulate new link from creator', 'p-resub', 'quiet') + '</div>', chip('Waiting on creator', 'lock')));
    else out.push(sCard(late(p.video) ? 'late' : 'now', '', 'Video', late(p.video) ? 'Late. Was due ' + fmt(p.video) + '. Extend the date or drop the creator.' : 'Due ' + fmt(p.video) + '. Reminder goes a day before.', '<div class="cluster">' + A_('Remind', 'p-remindv', 'quiet') + A_('Simulate video submitted', 'p-submitv', 'quiet') + '</div>', chip('Waiting on creator', 'lock')));
    /* 6 Invoice and payment */
    const vidDone = c.vid.st === 'ok';
    if (!vidDone) out.push(sCard('locked', '', 'Invoice and payment', 'Locked until all of this creator\'s videos are approved' + (c.bank ? '.' : ' and bank details exist.'), '', ''));
    else if (!c.bank) out.push(sCard('now', '', 'Invoice and payment', 'Locked. The creator has not added bank details yet.', '<div class="cluster">' + A_('Remind', 'p-remindb', 'quiet') + '</div>', chip('Waiting on creator', 'lock')));
    else if (c.inv === 'paid') out.push(sCard('done', '', 'Invoice and payment', '', '<div class="small muted">Paid' + (A.can.bank() && c.utr ? ', reference ' + esc(c.utr) : '') + '.</div>', chip('Paid', 'ok')));
    else if (c.inv === 'sent') out.push(sCard('now', '', 'Invoice and payment', 'Invoice received. Finance records the payment.', (A.can.pay() ? '<div class="cluster"><button class="btn sm" data-act="p-pay">Record payment</button><button class="btn sm quiet" data-act="p-return">Return invoice</button></div>' : '<div class="small muted">Payment status: not paid yet. Bank details are visible to Finance + HR and Super Admins only.</div>'), chip('Waiting on Finance', 'info')));
    else if (c.inv === 'returned') out.push(sCard('now', '', 'Invoice and payment', 'Returned to the creator to fix.', '', chip('Waiting on creator', 'lock')));
    else out.push(sCard('now', '', 'Invoice and payment', 'Ready. The invoice is built from the agreed amounts.', '<div class="cluster">' + A_('Simulate invoice sent by creator', 'p-sendinv', 'quiet') + '</div>', chip('Waiting on creator', 'lock')));
    if (A.can.bank() && (c.inv === 'sent' || c.inv === 'paid')) out[out.length - 1].body += '<dl class="kv" style="margin-top:8px"><dt>Bank account</dt><dd>HDFC ending 4821</dd><dt>PAN</dt><dd>ABxxxxx42K</dd></dl>';
    return out;
  }
  const refresh = () => { const { camp, b, c } = ctx; viewRoute(); openCreator(camp.id, b.id, c.id); };
  const refreshQuiet = () => { const { camp, b, c } = ctx; viewRoute(); openCreator(camp.id, b.id, c.id); };

  /* ---------- Fill slots and shortlist ---------- */
  function fillSlots(campId, bId) {
    const camp = A.camp(campId), b = camp.briefs.find((x) => x.id === bId);
    const used = new Set(b.creators.map((c) => c.id));
    const room = b.need - A.filled(b);
    const avail = A.POOL.filter((p) => !used.has(p.id));
    const base = K.lines(b).total;
    K.panel({ wide: true, title: 'Fill slots', head: '<h2>Fill slots: ' + esc(b.name) + '</h2><div class="small muted">' + room + ' slot' + (room === 1 ? '' : 's') + ' left. Invite some by name, open the rest to apply.</div>',
      body: '<div class="grid2"><div class="stack"><h3>1. Invite directly</h3><div class="small muted">Amounts here are private to each creator. Start from the brief (' + inr(base) + ').</div><input type="text" id="fs-q" placeholder="Search creators by name, city or language" aria-label="Search creators"><details class="small"><summary>Paste a list of handles</summary><textarea id="fs-paste" rows="3" placeholder="@aanya.glows&#10;@rohan.reviews" aria-label="Paste handles"></textarea><div class="hint">Matched to creators already on BCN. Unmatched ones are listed back to you.</div></details><div class="stack-s" id="fs-list" style="max-height:340px;overflow:auto">' +
        avail.map((p) => '<label class="opt"><input type="checkbox" name="inv" value="' + p.id + '"><span class="grow"><strong>' + esc(p.name) + '</strong><br><span class="small muted">' + esc(p.city) + ', ' + p.followers.toLocaleString('en-IN') + ' followers, ' + p.langs.join(', ') + '</span></span></label>').join('') + '</div>' +
        '<div class="field"><label for="fs-amt">Total offered to invited creators</label><input type="number" id="fs-amt" value="' + base + '" min="1"><span class="hint">Highest we can pay is ' + inr(b.max) + '. Same amount for everyone you tick, or edit each later.</span><span class="err" id="fs-err" hidden></span></div></div>' +
        '<div class="stack"><h3>2. Open the rest to apply</h3><label class="check"><input type="checkbox" id="fs-open" ' + (b.open ? 'checked' : '') + '><span><strong>Open to apply</strong><br><span class="small muted">The brief appears in Find work. Creators apply at the shown total ' + inr(base) + ' or ask for a different total once, with a reason.</span></span></label>' +
        '<div class="note" id="fs-sum"></div><div class="note lock">Offers are confirmed after the brand approves creators' + (b.brandCreators ? ' (this brief: on)' : ' (this brief: off, offers go straight out)') + '.</div></div></div>',
      foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="fs-go">Save slots</button>' });
    const sum = () => { const n = $$('input[name=inv]:checked').length; $('#fs-sum').textContent = n + ' invited, ' + Math.max(0, room - n) + ' left to fill by application.'; $('#fs-err').hidden = n <= room; $('#fs-err').textContent = 'You picked more creators than slots left (' + room + ').'; };
    document.addEventListener('change', function f(e) { if (!$('#fs-sum')) { document.removeEventListener('change', f); return; } if (e.target.name === 'inv') sum(); });
    sum();
    $('#fs-q').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); $$('#fs-list .opt').forEach((o) => (o.hidden = !o.textContent.toLowerCase().includes(q))); });
    $('#fs-go').addEventListener('click', () => {
      const ids = $$('input[name=inv]:checked').map((x) => x.value);
      const pasted = ($('#fs-paste').value || '').split(/[\n,]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
      const missing = [];
      pasted.forEach((h) => { const m = avail.find((p) => p.handle.toLowerCase() === (h[0] === '@' ? h : '@' + h)); if (m) { if (!ids.includes(m.id)) ids.push(m.id); } else missing.push(h); });
      if (missing.length) toast('Not on BCN yet: ' + missing.join(', ') + '. Invite them from Creators.');
      const amt = +$('#fs-amt').value;
      if (ids.length > room) { $('#fs-err').hidden = false; return; }
      ids.forEach((id) => b.creators.push({ id, applied: false, sl: true, brandOk: b.brandCreators ? 'pending' : 'na', offer: b.brandCreators ? { state: 'none' } : { state: 'sent', hrs: 48 }, agr: 'none', prod: b.product ? 'toship' : 'na', scr: 'draft', vid: { round: 0, st: 'none' }, inv: 'locked', bank: true, dropped: null, total: amt !== K.lines(b).total ? amt : null, msgs: [] }));
      b.open = $('#fs-open').checked;
      K.closeAll();
      toast(ids.length ? 'Saved. ' + (b.brandCreators ? 'Invited creators are with the brand for approval.' : 'Offers sent. Each creator has 48 hours.') : 'Saved. Slots are ' + (b.open ? 'open to apply.' : 'not open.'));
      viewRoute();
    });
  }
  function shortlist(campId, bId) {
    const camp = A.camp(campId), b = camp.briefs.find((x) => x.id === bId);
    const apps = b.creators.filter((c) => c.applied && !c.sl);
    const room = b.need - A.filled(b);
    K.panel({ wide: true, title: 'Shortlist', head: '<h2>Shortlist: ' + esc(b.name) + '</h2><div class="small muted">' + room + ' slot' + (room === 1 ? '' : 's') + ' to fill. Tick who you want. The rest are told the slot went elsewhere.</div>',
      body: '<div class="compare">' + apps.map((c) => { const p = A.person(c.id); const asked = c.ask ? c.ask.total : K.lines(b).total; const over = asked > b.max; return '<div class="card"><label class="check"><input type="checkbox" name="sl" value="' + c.id + '"><span class="strong">' + esc(p.name) + '</span></label><div class="small muted">' + esc(p.city) + ', ' + esc(p.handle) + '</div><dl class="kv" style="grid-template-columns:90px 1fr"><dt>Followers</dt><dd>' + p.followers.toLocaleString('en-IN') + '</dd><dt>Engagement</dt><dd>' + esc(p.eng) + '</dd><dt>Languages</dt><dd>' + p.langs.join(', ') + '</dd><dt>Niche</dt><dd>' + esc(p.niche) + '</dd><dt>Asked total</dt><dd><strong>' + inr(asked) + '</strong>' + (c.ask ? '' : ' (as shown)') + '</dd></dl>' + (over ? '<div class="note bad">Above our maximum of ' + inr(b.max) + '</div>' : '') + (c.ask ? '<div class="small muted">"' + esc(c.ask.reason) + '"</div>' : '') + '<div class="label">Their work</div><ul class="small">' + p.work.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul></div>'; }).join('') + '</div>',
      foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="sl-go">Shortlist selected</button>' });
    $('#sl-go').addEventListener('click', () => {
      const ids = $$('input[name=sl]:checked').map((x) => x.value);
      if (!ids.length) { toast('Tick at least one creator.'); return; }
      if (ids.length > room) { toast('Only ' + room + ' slot(s) left. Untick some.'); return; }
      apps.forEach((c) => {
        if (ids.includes(c.id)) { c.sl = true; c.applied = false; c.brandOk = b.brandCreators ? 'pending' : 'na'; c.offer = c.ask && !b.brandCreators ? { state: 'asked' } : b.brandCreators ? { state: 'none' } : { state: 'sent', hrs: 48 }; }
        else { b.creators.splice(b.creators.indexOf(c), 1); b.past.push({ id: c.id, why: 'Not shortlisted. Told the slot went elsewhere.', on: fmt(K.TODAY) }); }
      });
      K.closeAll();
      toast('Shortlisted. ' + (b.brandCreators ? 'The brand gets one sheet to approve creators.' : 'Offers go out now.'));
      viewRoute();
    });
  }

  /* ---------- Brief form (new campaign and edit) ---------- */
  function briefForm(i, b) {
    b = b || { name: '', need: 5, videos: 1, product: false, max: '', lines: { content: '', ads: '', adsMonths: 3, posting: '' }, brandCreators: false, brandScripts: false, notes: '', refs: [] };
    const L = b.lines || {};
    const n = 'b' + i + '_';
    return '<div class="card stack" data-brief="' + i + '"><div class="spread"><h2>Brief ' + (i + 1) + '</h2>' + (i > 0 ? '<button type="button" class="btn quiet sm" data-act="rm-brief" data-i="' + i + '">Remove this brief</button>' : '') + '</div>' +
      '<div class="field"><label for="' + n + 'name">What kind of work is this? <span class="faint">e.g. 5 unboxing reels</span></label><input type="text" id="' + n + 'name" name="' + n + 'name" value="' + esc(b.name) + '" required><span class="err" hidden></span></div>' +
      '<div class="grid3"><div class="field"><label for="' + n + 'need">Number of creators</label><input type="number" id="' + n + 'need" name="' + n + 'need" min="1" max="500" value="' + b.need + '"></div><div class="field"><label for="' + n + 'videos">Videos per creator</label><input type="number" id="' + n + 'videos" name="' + n + 'videos" min="1" max="20" value="' + b.videos + '"></div><div class="field"><label for="' + n + 'fmt">Content type</label><select id="' + n + 'fmt" name="' + n + 'fmt"><option>Reel</option><option>Story</option><option>Static post</option><option>YouTube Short</option><option>Long video</option></select></div></div>' +
      '<div class="field"><label>Platforms</label><div class="pills">' + ['Instagram', 'YouTube', 'TikTok'].map((x, k) => '<label class="pill-opt"><input type="checkbox" ' + (k === 0 ? 'checked' : '') + '>' + x + '</label>').join('') + '</div></div>' +
      '<div class="field"><label class="check"><input type="checkbox" name="' + n + 'product" ' + (b.product ? 'checked' : '') + ' data-chg="prod-toggle"><span><strong>Creators need the brand\'s product</strong><br><span class="hint">Product and script then run in parallel. The video unlocks when both are ready.</span></span></label><div class="grid3" data-prod ' + (b.product ? '' : 'hidden') + '><div class="field" style="grid-column:span 2"><label for="' + n + 'ptext">Product and units</label><input type="text" id="' + n + 'ptext" name="' + n + 'ptext" value="' + esc(b.productText || '') + '"></div><label class="check" style="align-self:end"><input type="checkbox" name="' + n + 'pret" ' + (b.productReturn ? 'checked' : '') + '>Return after the shoot</label></div></div>' +
      '<div class="stack-s"><div class="label">What the creator is paid <span class="faint">(three lines, tick the ones this job needs)</span></div>' +
      '<div class="money-line"><input type="checkbox" name="' + n + 'l1" checked disabled aria-label="Content fee"><div><strong>Content fee</strong><div class="hint">Per video</div></div><div class="amt"><input type="number" name="' + n + 'content" min="1" value="' + (L.content || '') + '" placeholder="Amount" aria-label="Content fee per video"></div></div>' +
      '<div class="money-line ' + (L.ads ? '' : 'off') + '"><input type="checkbox" name="' + n + 'l2" data-chg="line-toggle" ' + (L.ads ? 'checked' : '') + ' aria-label="Ad rights"><div><strong>Ad rights</strong><div class="hint">Brand may run it as an ad</div><select name="' + n + 'months" aria-label="Ad rights period">' + [1, 3, 6, 12].map((m) => '<option value="' + m + '" ' + ((L.adsMonths || 3) === m ? 'selected' : '') + '>' + m + (m === 1 ? ' month' : ' months') + '</option>').join('') + '</select></div><div class="amt"><input type="number" name="' + n + 'ads" min="1" value="' + (L.ads || '') + '" placeholder="Amount" ' + (L.ads ? '' : 'disabled') + ' aria-label="Ad rights amount"></div></div>' +
      '<div class="money-line ' + (L.posting ? '' : 'off') + '"><input type="checkbox" name="' + n + 'l3" data-chg="line-toggle" ' + (L.posting ? 'checked' : '') + ' aria-label="Posting"><div><strong>Posting</strong><div class="hint">On the creator\'s own page</div></div><div class="amt"><input type="number" name="' + n + 'posting" min="1" value="' + (L.posting || '') + '" placeholder="Amount" ' + (L.posting ? '' : 'disabled') + ' aria-label="Posting amount"></div></div></div>' +
      '<div class="field"><label for="' + n + 'max">Highest we can pay per creator</label><input type="number" id="' + n + 'max" name="' + n + 'max" min="1" value="' + (b.max || '') + '"><span class="hint">Only BCN sees this. Creators and brands never do. Requests above it are flagged.</span><span class="err" hidden></span></div>' +
      '<div class="stack-s"><div class="label">Brand approvals</div><label class="check"><input type="checkbox" name="' + n + 'bc" ' + (b.brandCreators ? 'checked' : '') + '><span>Brand approves creators before offers go out</span></label><label class="check"><input type="checkbox" name="' + n + 'bs" ' + (b.brandScripts ? 'checked' : '') + '><span>Brand approves each script before the creator sees it</span></label></div>' +
      '<div class="field"><label for="' + n + 'notes">Notes every script starts from</label><textarea id="' + n + 'notes" name="' + n + 'notes">' + esc(b.notes) + '</textarea></div>' +
      '<div class="field"><label for="' + n + 'refs">Reference links <span class="faint">one per line, up to five</span></label><textarea id="' + n + 'refs" name="' + n + 'refs" rows="2">' + esc((b.refs || []).join('\n')) + '</textarea></div></div>';
  }
  function readBrief(f, i) {
    const g = (k) => f.elements['b' + i + '_' + k];
    const num = (k) => +g(k).value || 0;
    const ads = g('l2').checked ? num('ads') : 0, posting = g('l3').checked ? num('posting') : 0;
    return { id: 'nb' + Date.now() + i, name: g('name').value.trim(), need: num('need') || 1, videos: num('videos') || 1, open: false, product: g('product').checked, productText: g('ptext').value, productReturn: g('pret').checked, max: num('max'), lines: { content: num('content'), ads, adsMonths: ads ? +g('months').value : 0, posting }, brandCreators: g('bc').checked, brandScripts: g('bs').checked, notes: g('notes').value, refs: g('refs').value.split('\n').map((x) => x.trim()).filter(Boolean), creators: [], past: [] };
  }
  function checkBrief(b, f, i) {
    let ok = true;
    const mark = (k, msg) => { const el = f.elements['b' + i + '_' + k]; const e = el.closest('.field').querySelector('.err'); if (msg) { e.textContent = msg; e.hidden = false; ok = false; } else e.hidden = true; };
    mark('name', b.name ? '' : 'Say what kind of work this is.');
    const total = K.lines(b).total;
    mark('max', !b.max ? 'Set the highest we can pay.' : b.max < total ? 'This is below what the creator is shown (' + inr(total) + ').' : '');
    if (!b.lines.content) { ok = false; toast('Set the content fee.'); }
    return ok;
  }
  let nBriefs = 1;
  function viewNewCampaign(q) {
    if (!A.can.create()) { shell('campaigns', head('New campaign', 'Finance + HR cannot create campaigns.'), []); return; }
    nBriefs = 1;
    const pre = q && q.brand ? A.brands.find((x) => x.id === q.brand) : null;
    let h = '<a class="back" href="#/campaigns">Back to campaigns</a>' + head('New campaign', 'One screen: campaign and its first brief. You will own it automatically.');
    h += '<form class="form" id="nc" novalidate><div class="card stack"><h2>Campaign</h2><div class="grid2"><div class="field"><label for="brand">Brand</label><select id="brand" name="brand">' + A.brands.map((x) => '<option value="' + x.id + '" ' + (pre && pre.id === x.id ? 'selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div><div class="field"><label for="cname">Campaign name</label><input type="text" id="cname" name="cname" required><span class="err" hidden></span></div></div>' +
      (pre ? '<div class="note">From the request by ' + esc(pre.name) + ': "Spring serum launch in March, around 10 creators, same style as Winter Glow."</div>' : '') +
      '<div class="grid2"><div class="field"><label for="final">Final delivery date</label><input type="date" id="final" name="final" value="2027-02-26"><span class="err" hidden></span></div><div class="field"><label>Owner</label><div class="chip accent" style="align-self:flex-start">' + esc(A.me()) + ' (you)</div><span class="hint">You own what you create. You can transfer it later and the other person must accept.</span></div></div>' +
      '<div class="note" id="plan"></div><div class="small faint">The old campaign budget field is removed. ' + tc(5) + '</div></div>' +
      '<div id="briefs">' + briefForm(0) + '</div><div class="cluster"><button type="button" class="btn quiet" data-act="add-brief">Add another brief</button></div>' +
      '<div class="cluster"><button class="btn lg" type="submit">Create campaign</button><a class="btn quiet lg" href="#/campaigns">Cancel</a></div></form>';
    shell('campaigns', h, [
      'Brand, campaign name, what is needed, number of videos, product or not, money lines, maximum, final delivery date and the two approval switches, all on one screen.',
      'There is no owner dropdown. Nobody can create a campaign for someone else.',
      'Money is three lines only: content fee, ad rights (1, 3, 6 or 12 months), posting. No brand price or margin anywhere.',
      'Due dates for every step are worked back from the final delivery date.',
    ]);
    const f = $('#nc');
    const upd = () => { const d = new Date(f.elements.final.value + 'T00:00:00'); if (isNaN(d)) return; const p = K.plan(d); $('#plan').innerHTML = '<strong>Due dates worked back from ' + fmtY(d) + ':</strong> agreement ' + fmt(p.agreement) + ', product and script ' + fmt(p.prep) + ', video ' + fmt(p.video) + ', approved by ' + fmt(p.review) + '.'; };
    f.addEventListener('input', upd); upd();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      const cn = f.elements.cname; const ce = cn.closest('.field').querySelector('.err');
      if (!cn.value.trim()) { ce.textContent = 'Give the campaign a name.'; ce.hidden = false; ok = false; } else ce.hidden = true;
      const fd = new Date(f.elements.final.value + 'T00:00:00'); const fe = f.elements.final.closest('.field').querySelector('.err');
      if (isNaN(fd) || fd <= K.TODAY) { fe.textContent = 'Pick a date after today.'; fe.hidden = false; ok = false; } else fe.hidden = true;
      const bs = [];
      for (let i = 0; i < nBriefs; i++) { const el = f.elements['b' + i + '_name']; if (!el) continue; const b = readBrief(f, i); if (!checkBrief(b, f, i)) ok = false; bs.push(b); }
      if (!ok) { toast('Fix the highlighted fields.'); return; }
      const camp = { id: 'c' + Date.now(), name: cn.value.trim(), brand: A.brands.find((x) => x.id === f.elements.brand.value).name, owner: A.me(), status: 'live', final: fd, transfer: null, briefs: bs };
      A.campaigns.unshift(camp);
      toast('Campaign created. You own it. Next, fill the slots.');
      location.hash = '#/campaigns/' + camp.id;
    });
  }

  /* ---------- Creators ---------- */
  function viewCreators() {
    const apps = A.applications.filter((a) => a.status === 'applied');
    const tabs = [['applications', 'Applications', apps.length], ['all', 'All creators', A.POOL.length]];
    let h = head('Creators', 'Creators apply on the public form and verify their email with a code first. BCN approves or rejects.', (A.can.approveApps() ? '<button class="btn" data-act="invite-creator">Invite a creator</button>' : ''));
    if (A.role === 'finance') tabs.shift();
    if (A.role === 'finance') ui.creatorsTab = 'all';
    h += '<div class="tabs" role="tablist">' + tabs.map(([k, l, n]) => '<button role="tab" aria-selected="' + (ui.creatorsTab === k) + '" data-act="crtab" data-k="' + k + '">' + l + '<span class="count">' + n + '</span></button>').join('') + '</div>';
    if (ui.creatorsTab === 'applications') {
      h += apps.length ? '<div class="card flush">' + headRow() + apps.map((a) => rowHTML({ title: a.name, sub: esc(a.city) + ', ' + esc(a.handle) + ', ' + a.followers.toLocaleString('en-IN') + ' followers' + (a.verified ? ' (verified)' : ''), step: 'Application', wait: 'BCN', due: K.addDays(K.TODAY, 1), click: true, attrs: 'data-act="app-open" data-id="' + a.id + '"', btn: btn('Review', 'app-open', 'data-id="' + a.id + '"') })).join('') + '</div>' : '<div class="card empty"><h3>No applications waiting</h3><p>New applications appear here and in your to-do.</p></div>';
    } else {
      const pages = Math.max(1, Math.ceil(A.POOL.length / PAGE));
      const slice = A.POOL.slice((ui.xpage - 1) * PAGE, ui.xpage * PAGE);
      h += '<div class="card flush"><div class="row head cols-4"><div>Name</div><div>Where and reach</div><div>Languages</div><div></div></div>' + slice.map((p) => '<div class="row cols-4 click" data-act="cr-open" data-id="' + p.id + '"><div class="who"><strong>' + esc(p.name) + '</strong><span>' + esc(p.handle) + '</span></div><div class="c-step small">' + esc(p.city) + ', ' + p.followers.toLocaleString('en-IN') + '</div><div class="c-wait small">' + p.langs.join(', ') + '</div><div class="act">' + btn('Open', 'cr-open', 'data-id="' + p.id + '"', 'quiet') + '</div></div>').join('') + pager('x', ui.xpage, pages, A.POOL.length) + '</div>';
    }
    shell('creators', h, [
      'Applications and All creators are the old Creators screen, split into two tabs.',
      'Approve or reject sends the creator an email. ' + tc(3),
      'Bank and PAN are visible to Super Admins and Finance + HR only. Executors never see them.',
      'Finance + HR have no Applications tab because they do not approve creators.',
    ]);
  }
  function openApp(id) {
    const a = A.applications.find((x) => x.id === id);
    K.panel({ title: a.name, head: '<h2>' + esc(a.name) + '</h2><div class="small muted">Applied ' + a.on + '. Email verified with a code.</div>',
      body: '<dl class="kv"><dt>City</dt><dd>' + esc(a.city) + '</dd><dt>Instagram</dt><dd>' + esc(a.handle) + ', ' + a.followers.toLocaleString('en-IN') + ' followers ' + (a.verified ? chip('Verified numbers', 'ok') : chip('Self-reported', 'warn')) + '</dd><dt>Languages</dt><dd>' + a.langs.join(', ') + '</dd><dt>Niche</dt><dd>' + esc(a.niche) + '</dd><dt>Sample work</dt><dd>' + a.work.map(esc).join('<br>') + '</dd></dl><div class="note">Approving or rejecting emails the creator. ' + tc(3) + '</div>',
      foot: A.can.approveApps() ? '<button class="btn danger" data-act="app-no" data-id="' + id + '">Reject</button><button class="btn" data-act="app-yes" data-id="' + id + '">Approve</button>' : '<span class="muted small">View only.</span>' });
  }
  function openCreatorProfile(id) {
    const p = A.person(id);
    K.panel({ title: p.name, head: '<h2>' + esc(p.name) + '</h2><div class="small muted">' + esc(p.city) + ', ' + esc(p.handle) + '</div>',
      body: '<dl class="kv"><dt>Followers</dt><dd>' + p.followers.toLocaleString('en-IN') + ' (engagement ' + esc(p.eng) + ')</dd><dt>Languages</dt><dd>' + p.langs.join(', ') + '</dd><dt>Niche</dt><dd>' + esc(p.niche) + '</dd><dt>Sample work</dt><dd>' + p.work.map(esc).join('<br>') + '</dd></dl>' +
        '<div class="stack-s"><div class="label">Past and current work</div>' + (A.campaigns.flatMap((c) => c.briefs.flatMap((b) => b.creators.filter((x) => x.id === id).map((x) => '<div class="small">' + esc(c.name) + ' / ' + esc(b.name) + ': ' + esc(A.row(c, b, x).step) + '</div>'))).join('') || '<div class="small faint">No work yet.</div>') + '</div>' +
        (A.can.bank() ? '<div class="stack-s"><div class="label">Bank and PAN</div><dl class="kv"><dt>Account name</dt><dd>' + esc(p.name) + '</dd><dt>Account</dt><dd>HDFC ending 4821</dd><dt>PAN</dt><dd>ABxxxxx42K</dd></dl></div>' : '<div class="note lock">Bank and PAN are hidden for your role. You can see whether a creator is paid on their work.</div>'),
      foot: A.can.approveApps() ? '<button class="btn quiet" data-act="toast" data-m="Opens the creator panel exactly as they see it, read only.">Preview as creator</button><button class="btn quiet" data-act="toast" data-m="Edit opens the profile form.">Edit profile</button>' : '' });
  }

  /* ---------- Brands and enquiries ---------- */
  function viewBrands() {
    const tabs = [['brands', 'Brands', A.brands.length], ['enquiries', 'Enquiries', A.leads.filter((l) => l.status !== 'closed').length]];
    let h = head('Brands', 'Brands cannot register. Only BCN creates a brand account.', '<button class="btn" data-act="new-brand">Create brand</button>');
    h += '<div class="tabs" role="tablist">' + tabs.map(([k, l, n]) => '<button role="tab" aria-selected="' + (ui.brandsTab === k) + '" data-act="brtab" data-k="' + k + '">' + l + '<span class="count">' + n + '</span></button>').join('') + '</div>';
    if (ui.brandsTab === 'brands') h += '<div class="card flush"><div class="row head cols-4"><div>Brand</div><div>Contact</div><div>Access</div><div></div></div>' + A.brands.map((b) => '<div class="row cols-4 click" data-act="br-open" data-id="' + b.id + '"><div class="who"><strong>' + esc(b.name) + '</strong><span>' + esc(b.site) + '</span></div><div class="c-step small">' + esc(b.contact) + '<br><span class="faint">' + esc(b.email) + '</span></div><div class="c-wait">' + chip(b.active ? 'Active' : 'Switched off', b.active ? 'ok' : 'lock') + '<div class="xs faint">' + esc(b.access) + '</div></div><div class="act">' + btn('Open', 'br-open', 'data-id="' + b.id + '"', 'quiet') + '</div></div>').join('') + '</div>';
    else h += '<div class="card flush">' + headRow() + A.leads.map((l) => rowHTML({ title: l.co, sub: esc(l.kind) + ': ' + esc(l.name), step: l.status === 'new' ? 'New enquiry' : l.status === 'contacted' ? 'Contacted' : 'Closed', wait: l.status === 'new' ? 'BCN' : l.status === 'contacted' ? 'Brand' : 'Nobody', due: l.status === 'closed' ? undefined : K.addDays(K.TODAY, l.status === 'new' ? 1 : 3), click: true, attrs: 'data-act="lead-open" data-id="' + l.id + '"', btn: btn(l.status === 'new' ? 'Open' : 'View', 'lead-open', 'data-id="' + l.id + '"', l.status === 'new' ? '' : 'quiet') })).join('') + '</div>';
    shell('brands', h, [
      'Enquiries live inside Brands. They come from the landing page contact form (also emailed to BCN) and from "Request a campaign" buttons in the brand panel.',
      'Create brand from an enquiry fills the form from the enquiry. ' + tc(2),
      'The public brand sign-up page is removed. Only admin creates a brand account, and the brand gets a link to set its password.',
    ]);
  }
  function openLead(id) {
    const l = A.leads.find((x) => x.id === id);
    const isBrand = !!l.brandId;
    K.panel({ title: l.co, head: '<h2>' + esc(l.co) + '</h2><div class="small muted">' + esc(l.kind) + ', ' + l.on + '</div>',
      body: '<dl class="kv"><dt>Contact</dt><dd>' + esc(l.name) + '</dd><dt>Email</dt><dd>' + esc(l.email) + '</dd>' + (l.phone ? '<dt>Phone</dt><dd>' + esc(l.phone) + '</dd>' : '') + '</dl><div class="card"><div class="label">Message</div><p>' + esc(l.msg) + '</p></div><div class="field"><label for="ls">Status</label><select id="ls" data-chg="lead-status" data-id="' + id + '"><option value="new" ' + (l.status === 'new' ? 'selected' : '') + '>New</option><option value="contacted" ' + (l.status === 'contacted' ? 'selected' : '') + '>Contacted</option><option value="closed" ' + (l.status === 'closed' ? 'selected' : '') + '>Closed</option></select></div>',
      foot: isBrand ? '<a class="btn" href="#/campaigns/new?brand=' + l.brandId + '" data-act="close">Start a campaign for this brand</a>' : '<button class="btn" data-act="lead-brand" data-id="' + id + '">Create brand from this enquiry</button> ' + tc(2) });
  }
  function brandForm(l) {
    return '<form class="form" id="bf" novalidate><div class="field"><label for="bn">Brand name</label><input type="text" id="bn" name="bn" value="' + esc(l ? l.co : '') + '" required></div><div class="grid2"><div class="field"><label for="bc">Contact name</label><input type="text" id="bc" name="bc" value="' + esc(l ? l.name : '') + '"></div><div class="field"><label for="be">Contact email</label><input type="email" id="be" name="be" value="' + esc(l ? l.email : '') + '" required></div></div><div class="grid2"><div class="field"><label for="bp">Phone</label><input type="tel" id="bp" name="bp" value="' + esc(l ? l.phone : '') + '"></div><div class="field"><label for="bw">Website</label><input type="url" id="bw" name="bw" placeholder="https://"></div></div><span class="err" id="bferr" hidden></span><div class="hint">The brand gets an email with a link to set its password. It never sees any amount.</div></form>';
  }
  function newBrand(l) {
    const s = K.panel({ title: 'Create brand', head: '<h2>Create brand</h2>' + (l ? '<div class="small muted">Filled from the enquiry. ' + tc(2) + '</div>' : ''), body: brandForm(l), foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="bf-go">Create and send access link</button>' });
    $('#bf-go').addEventListener('click', () => {
      const f = $('#bf'); const name = f.elements.bn.value.trim(), email = f.elements.be.value.trim();
      const er = $('#bferr');
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) { er.textContent = 'Add a brand name and a valid email.'; er.hidden = false; return; }
      A.brands.push({ id: 'br' + Date.now(), name, contact: f.elements.bc.value, email, phone: f.elements.bp.value, site: f.elements.bw.value || '-', active: true, access: 'Link sent, not opened' });
      if (l) l.status = 'closed';
      K.closeAll(); toast('Brand created. Access link sent to ' + email + '.'); ui.brandsTab = 'brands'; viewRoute();
    });
  }
  function openBrand(id) {
    const b = A.brands.find((x) => x.id === id);
    const camps = A.campaigns.filter((c) => c.brand === b.name);
    K.panel({ title: b.name, head: '<h2>' + esc(b.name) + '</h2><div class="small muted">' + esc(b.contact) + ', ' + esc(b.email) + '</div>',
      body: '<dl class="kv"><dt>Phone</dt><dd>' + esc(b.phone) + '</dd><dt>Website</dt><dd>' + esc(b.site) + '</dd><dt>Access</dt><dd>' + esc(b.access) + '</dd></dl><div class="stack-s"><div class="label">Campaigns</div>' + (camps.map((c) => '<a class="small" href="#/campaigns/' + c.id + '" data-act="close">' + esc(c.name) + '</a> ' + chip(c.status, c.status === 'live' ? 'ok' : 'lock')).join('<br>') || '<div class="small faint">No campaigns yet.</div>') + '</div>',
      foot: '<button class="btn quiet" data-act="toast" data-m="Access link sent.">Send access link again</button><button class="btn quiet" data-act="br-toggle" data-id="' + id + '">' + (b.active ? 'Switch off access' : 'Switch on access') + '</button><a class="btn" href="#/campaigns/new?brand=' + id + '" data-act="close">New campaign</a>' });
  }

  /* ---------- Payments ---------- */
  function viewPayments() {
    if (!A.can.pay()) { shell('payments', head('Payments', 'Your role cannot open payments.'), []); return; }
    const tabs = [['topay', 'To pay'], ['returned', 'Sent back'], ['paid', 'Paid'], ['reports', 'Reports']];
    const map = { topay: 'to pay', returned: 'returned', paid: 'paid' };
    let h = head('Payments', 'Bank details and PAN are visible to Finance + HR and Super Admins only.', '<a class="btn quiet" href="#/payments" data-act="toast" data-m="CSV downloaded. It has no PAN or bank details.">Download CSV</a>');
    h += '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" aria-selected="' + (ui.payTab === k) + '" data-act="ptab" data-k="' + k + '">' + l + '<span class="count">' + (k === 'reports' ? '' : A.payments.filter((p) => p.status === map[k]).length) + '</span></button>').join('') + '</div>';
    if (ui.payTab === 'reports') h += '<div class="grid3"><div class="card"><div class="label">Paid in December</div><h1>' + inr(9700) + '</h1></div><div class="card"><div class="label">Waiting to be paid</div><h1>' + inr(6500) + '</h1></div><div class="card"><div class="label">Sent back to creators</div><h1>' + inr(9700) + '</h1></div></div><div class="note lock">Reports show amounts paid to creators only. There is no brand billing in the platform.</div>';
    else {
      const rows = A.payments.filter((p) => p.status === map[ui.payTab]);
      h += rows.length ? '<div class="card flush">' + headRow() + rows.map((p) => rowHTML({ title: A.person(p.creator).name, sub: esc(p.camp) + ', ' + esc(p.invoice) + ', ' + inr(p.amount), step: p.status === 'to pay' ? 'Invoice to pay' : p.status === 'returned' ? 'Returned: ' + esc(p.note) : 'Paid ' + p.paidOn + ', ' + esc(p.utr), wait: p.status === 'to pay' ? 'Finance' : p.status === 'returned' ? 'Creator' : 'Nobody', due: p.status === 'paid' ? undefined : K.addDays(p.sent, 15), click: false, btn: p.status === 'to pay' ? btn('Record payment', 'pay-open', 'data-id="' + p.id + '"') : btn('View', 'pay-view', 'data-id="' + p.id + '"', 'quiet') })).join('') + '</div>' : '<div class="card empty"><h3>Nothing here</h3><p>Invoices appear here once a creator sends one.</p></div>';
    }
    shell('payments', h, ['One place to record or return a payment. Executors do not see this page.', 'Payment is due 15 days after the invoice.', 'Settlements for dropped or cancelled work are recorded here too, as a part payment.']);
  }
  function payModal(id) {
    const p = A.payments.find((x) => x.id === id);
    const pp = A.person(p.creator);
    K.modal({ title: 'Record payment', body: '<p><strong>' + esc(pp.name) + '</strong>, ' + esc(p.camp) + ', invoice ' + esc(p.invoice) + '</p><dl class="kv"><dt>Amount</dt><dd><strong>' + inr(p.amount) + '</strong></dd><dt>Bank</dt><dd>HDFC ending 4821</dd><dt>PAN</dt><dd>ABxxxxx42K</dd></dl><div class="field"><label for="utr">Bank reference (UTR)</label><input type="text" id="utr"><span class="err" hidden>Enter the reference.</span></div><div class="note">The amount must equal the invoice total.</div>', foot: '<button class="btn quiet" data-act="return-inv" data-id="' + id + '">Return invoice</button><button class="btn" id="pay-go">Mark paid</button>' });
    $('#pay-go').addEventListener('click', () => {
      const u = $('#utr').value.trim(); if (!u) { $('#utr').nextElementSibling.hidden = false; return; }
      p.status = 'paid'; p.utr = u; p.paidOn = fmt(K.TODAY);
      const br = A.briefOf(p.brief); if (br) { const c = br.b.creators.find((x) => x.id === p.creator); if (c) { c.inv = 'paid'; c.utr = u; } }
      K.closeAll(); toast('Marked paid. The creator is told.'); viewRoute();
    });
  }

  /* ---------- Settings ---------- */
  function viewSettings() {
    const tabs = [['account', 'Account']];
    if (A.can.team()) tabs.push(['team', 'Team']);
    tabs.push(['lists', 'Lists']);
    if (A.can.health()) tabs.push(['health', 'Platform health']);
    if (!tabs.find((t) => t[0] === ui.setTab)) ui.setTab = 'account';
    let h = head('Settings') + '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" aria-selected="' + (ui.setTab === k) + '" data-act="stab" data-k="' + k + '">' + l + '</button>').join('') + '</div>';
    if (ui.setTab === 'account') h += '<div class="card stack" style="max-width:520px"><h3>Your account</h3><dl class="kv"><dt>Name</dt><dd>' + esc(A.me()) + '</dd><dt>Role</dt><dd>' + esc(A.ROLES[A.role].label) + '</dd></dl><div class="field"><label for="np">New password</label><input type="password" id="np" autocomplete="new-password"><span class="hint">Passwords are stored hashed in the database. Sign-in uses your password and an emailed code.</span></div><button class="btn" data-act="toast" data-m="Password changed.">Change password</button></div>';
    if (ui.setTab === 'team') h += '<div class="card flush"><div class="card-head"><h3>Team</h3><button class="btn sm" data-act="invite-staff">Invite staff</button></div>' + A.team.map((m) => '<div class="row cols-4"><div class="who"><strong>' + esc(m.name) + '</strong><span>' + esc(m.email) + '</span></div><div class="c-step"><select aria-label="Role for ' + esc(m.name) + '" data-chg="role-change"><option ' + (m.role === 'Super Admin' ? 'selected' : '') + '>Super Admin</option><option ' + (m.role === 'Finance + HR' ? 'selected' : '') + '>Finance + HR</option><option ' + (m.role === 'Executor' ? 'selected' : '') + '>Executor</option></select></div><div class="c-wait">' + chip(m.state, m.state === 'Active' ? 'ok' : 'warn') + '</div><div class="act">' + (m.state === 'Invited' ? btn('Copy invite link', 'toast', 'data-m="Invite link copied."', 'quiet') : '') + '</div></div>').join('') + '</div><div class="card"><h3>What each role can do</h3><div class="stack-s small">' + roleTable() + '</div></div>';
    if (ui.setTab === 'lists') h += '<div class="grid2">' + Object.keys(A.lists).map((k) => '<div class="card stack-s"><h3>' + esc(k) + '</h3><div class="pills">' + A.lists[k].map((x) => '<span class="chip">' + esc(x) + '</span>').join('') + '</div><button class="btn quiet sm" data-act="toast" data-m="Add and reorder here.">Edit list</button></div>').join('') + '</div><div class="card stack-s"><h3>Creator languages</h3><div class="pills">' + ['हिंदी', 'English', 'தமிழ்', 'తెలుగు', 'मराठी', 'বাংলা', 'ગુજરાતી', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ಕನ್ನಡ', 'اردو', 'कोंकणी', 'ଓଡ଼ିଆ', 'অসমীয়া'].map((x) => '<span class="chip" ' + (x === 'اردو' ? 'dir="rtl"' : '') + '>' + x + '</span>').join('') + '</div><div class="hint">Each language is written in its own script, in Noto Sans.</div></div>';
    if (ui.setTab === 'health') h += healthHTML();
    shell('settings', h, ['Settings are shown only to the roles allowed: Team and Platform health are Super Admin only.', 'Staff join by invite link. Passwords are hashed in the database, none in environment variables.', 'Platform health is the old System health page, sample results only here.']);
  }
  function roleTable() {
    const rows = [['See campaigns', 'All', 'All, view only', 'Own only'], ['Create brands and campaigns', 'Yes', 'No', 'Yes'], ['Run campaigns, set fees and maximum, negotiate', 'Yes', 'No', 'Yes, own'], ['Drop a creator, cancel a campaign', 'Yes', 'No', 'Yes, own'], ['Approve creator applications', 'Yes', 'No', 'Yes'], ['See bank and PAN, record or return payments', 'Yes', 'Yes', 'No'], ['Platform and API health', 'Yes', 'No', 'No'], ['Add staff, change roles', 'Yes', 'No', 'No']];
    return '<div class="card flush rt"><div class="row head cols-eq"><div>Can they</div><div>Super Admin</div><div>Finance + HR</div><div>Executor</div></div>' + rows.map((r) => '<div class="row cols-eq"><div>' + r[0] + '</div><div>' + r[1] + '</div><div>' + r[2] + '</div><div>' + r[3] + '</div></div>').join('') + '</div>';
  }
  function healthHTML() {
    const g = [['Services', [['Database', 'ok', 'Reachable'], ['Email sending', 'ok', 'Last 7 days: 212 sent, 1 bounced'], ['Instagram connection', 'warn', 'Token refresh due in 3 days'], ['Storage', 'ok', 'Agreements and references']]], ['Data checks', [['Invoices match their payments', 'ok', 'No mismatches'], ['Creators with offers past 48 hours', 'ok', 'None']]], ['Security settings', [['Row level security on every table', 'ok', 'Checked'], ['Staff passwords stored hashed', 'ok', 'Checked']]], ['Platform', [['Daily offers job', 'ok', 'Ran today 00:30'], ['Weekly Instagram refresh', 'ok', 'Ran 14 Dec']]]];
    return '<div class="note lock">Sample results for the prototype.</div>' + g.map(([t, items]) => '<div class="card flush"><div class="card-head"><h3>' + t + '</h3></div>' + items.map((i) => '<div class="row cols-3"><div class="who"><strong>' + i[0] + '</strong></div><div class="c-step small muted">' + i[2] + '</div><div class="act">' + chip(i[1] === 'ok' ? 'OK' : 'Needs a look', i[1]) + '</div></div>').join('') + '</div>').join('');
  }

  /* ---------- Auth screens ---------- */
  function viewAuth(kind) {
    const steps = { signin: signIn, forgot: forgot, invite: invite };
    app.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px"><div class="card stack" style="width:min(420px,100%)"><div class="logo">BCN<small>Admin</small></div><div id="au"></div></div></div>';
    steps[kind]();
    K.setNotes(['Staff join by invite link, then sign in with password plus an emailed code.', 'Forgot password works for staff too.', 'Passwords are stored hashed in the database.']);
  }
  function signIn(step) {
    const au = $('#au');
    if (step === 'code') { au.innerHTML = '<h2>Enter the code</h2><p class="muted">We emailed a 6 digit code to your address.</p><div class="field"><input class="code-input" type="text" inputmode="numeric" maxlength="6" id="cd" aria-label="Code" placeholder="000000"><span class="err" hidden>Enter all 6 digits.</span></div><button class="btn lg block" id="go">Sign in</button><button class="linkbtn" id="back">Back</button>'; $('#go').onclick = () => { if ($('#cd').value.length < 6) { $('#cd').nextElementSibling.hidden = false; return; } location.hash = '#/'; }; $('#back').onclick = () => signIn(); return; }
    au.innerHTML = '<h2>Sign in</h2><div class="field"><label for="em">Email</label><input type="email" id="em" value="kirtan@bcn.example"></div><div class="field"><label for="pw">Password</label><input type="password" id="pw" value="password1"></div><button class="btn lg block" id="go">Continue</button><a href="#/forgot">Forgot password</a>';
    $('#go').onclick = () => signIn('code');
  }
  function forgot() { const au = $('#au'); au.innerHTML = '<h2>Reset your password</h2><div class="field"><label for="em">Email</label><input type="email" id="em"></div><button class="btn lg block" id="go">Send reset link</button><a href="#/signin">Back to sign in</a>'; $('#go').onclick = () => { au.innerHTML = '<h2>Check your email</h2><p class="muted">If that address belongs to the team, a reset link is on its way.</p><a href="#/signin">Back to sign in</a>'; }; }
  function invite() { const au = $('#au'); au.innerHTML = '<h2>Welcome to the team</h2><p class="muted">You were invited as Executor. Set a password to join.</p><div class="field"><label for="p1">Password</label><input type="password" id="p1"><span class="hint">At least 10 characters.</span></div><button class="btn lg block" id="go">Set password</button>'; $('#go').onclick = () => { if ($('#p1').value.length < 10) { toast('Use at least 10 characters.'); return; } location.hash = '#/signin'; toast('Password set. Sign in to continue.'); }; }

  /* ---------- actions ---------- */
  const A_ = K.acts;
  A_.goto = (t, e) => { if (e.target.closest('a,button')) return; location.hash = t.dataset.href; };
  A_.toast = (t) => toast(t.dataset.m);
  A_.ctab = (t) => { ui.filter = t.dataset.k; ui.cpage = 1; viewRoute(); };
    A_.vv = (t) => { ui.videoView = t.dataset.v === '1'; viewRoute(); };
  A_.pg = (t) => { const k = t.dataset.k; ui[k === 'c' ? 'cpage' : 'xpage'] += +t.dataset.d; viewRoute(); };
  A_.btab = (t) => { ui.brief[t.dataset.c] = t.dataset.b; viewRoute(); };
  A_.crtab = (t) => { ui.creatorsTab = t.dataset.k; viewRoute(); };
  A_.brtab = (t) => { ui.brandsTab = t.dataset.k; viewRoute(); };
  A_.ptab = (t) => { ui.payTab = t.dataset.k; viewRoute(); };
  A_.stab = (t) => { ui.setTab = t.dataset.k; viewRoute(); };
  A_['open-creator'] = (t, e) => { if (e.target.closest('button,a') && e.target.closest('[data-act="rowact"]')) return; openCreator(t.dataset.c, t.dataset.b, t.dataset.p); };
  A_.shortlist = (t) => shortlist(t.dataset.c, t.dataset.b);
  A_.fill = (t) => fillSlots(t.dataset.c, t.dataset.b);
  A_['app-open'] = (t, e) => { if (e.target.closest('button') && t.tagName !== 'BUTTON') return; openApp(t.dataset.id); };
  A_['app-yes'] = (t) => { const a = A.applications.find((x) => x.id === t.dataset.id); a.status = 'approved'; A.POOL.push({ id: a.id, name: a.name, city: a.city, handle: a.handle, followers: a.followers, eng: '4.0%', langs: a.langs, niche: a.niche, work: a.work }); K.closeAll(); toast('Approved. ' + a.name + ' is emailed a link to set a password.'); viewRoute(); };
  A_['app-no'] = (t) => K.confirm({ title: 'Reject application', text: 'The creator is emailed.', reason: 'Reason (kept for BCN, not sent)', ok: 'Reject', danger: true, onOk: () => { A.applications.find((x) => x.id === t.dataset.id).status = 'rejected'; K.closeAll(); toast('Rejected.'); viewRoute(); } });
  A_['cr-open'] = (t, e) => { if (e.target.closest('button') && !t.matches('button')) { openCreatorProfile(t.dataset.id); return; } openCreatorProfile(t.dataset.id); };
  A_['invite-creator'] = () => K.modal({ title: 'Invite a creator', body: '<div class="field"><label for="ie">Email</label><input type="email" id="ie"></div><div class="hint">They get a link to apply and skip the queue.</div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" data-act="toast-close" data-m="Invitation sent.">Send invite</button>' });
  A_['toast-close'] = (t) => { K.closeAll(); toast(t.dataset.m); };
  A_['lead-open'] = (t, e) => openLead(t.dataset.id);
  A_['lead-status'] = (t) => { A.leads.find((x) => x.id === t.dataset.id).status = t.value; toast('Status saved.'); };
  document.addEventListener('change', (e) => { const g = e.target.dataset && e.target.dataset.chg; if (g === 'lead-status') { A_['lead-status'](e.target); viewRoute(); } if (g === 'mine') { ui.mine = e.target.checked; viewRoute(); } if (g === 'line-toggle') { const ml = e.target.closest('.money-line'); ml.classList.toggle('off', !e.target.checked); const inp = ml.querySelector('input[type=number]'); inp.disabled = !e.target.checked; } if (g === 'prod-toggle') { e.target.closest('.field').querySelector('[data-prod]').hidden = !e.target.checked; } if (g === 'role-change') toast('Role changed.'); });
  A_['lead-brand'] = (t) => { const l = A.leads.find((x) => x.id === t.dataset.id); K.closeAll(); newBrand(l); };
  A_['new-brand'] = () => newBrand(null);
  A_['br-open'] = (t) => openBrand(t.dataset.id);
  A_['br-toggle'] = (t) => { const b = A.brands.find((x) => x.id === t.dataset.id); K.confirm({ title: b.active ? 'Switch off access' : 'Switch on access', text: b.active ? 'The brand can no longer sign in. Campaigns carry on.' : 'The brand can sign in again.', ok: 'Confirm', onOk: () => { b.active = !b.active; K.closeAll(); viewRoute(); toast('Saved.'); } }); };
  A_['pay-open'] = (t) => payModal(t.dataset.id);
  A_['pay-view'] = (t) => { const p = A.payments.find((x) => x.id === t.dataset.id); K.modal({ title: 'Invoice ' + p.invoice, body: '<p>' + esc(A.person(p.creator).name) + ', ' + esc(p.camp) + ', ' + inr(p.amount) + '</p><p class="muted">' + (p.status === 'paid' ? 'Paid ' + p.paidOn + ', reference ' + esc(p.utr) : esc(p.note || '')) + '</p>' }); };
  A_['return-inv'] = (t) => { const p = A.payments.find((x) => x.id === t.dataset.id); K.closeAll(); K.confirm({ title: 'Return invoice', text: 'The creator is told what to fix.', reason: 'What is wrong', ok: 'Return', onOk: (r) => { p.status = 'returned'; p.note = r; toast('Returned to the creator.'); viewRoute(); } }); };
  A_['invite-staff'] = () => K.modal({ title: 'Invite staff', body: '<div class="field"><label for="se">Email</label><input type="email" id="se"></div><div class="field"><label for="sr">Role</label><select id="sr"><option>Executor</option><option>Finance + HR</option><option>Super Admin</option></select></div><div class="hint">They get a link to set a password. Then they sign in with password plus an emailed code.</div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="si-go">Send invite</button>' }) && ($('#si-go').onclick = () => { const e = $('#se').value.trim(); if (!e) { toast('Add an email.'); return; } A.team.push({ name: e.split('@')[0], email: e, role: $('#sr').value, state: 'Invited' }); K.closeAll(); toast('Invite link sent.'); viewRoute(); });
  A_['add-brief'] = () => { const i = nBriefs++; $('#briefs').insertAdjacentHTML('beforeend', briefForm(i)); };
  A_['rm-brief'] = (t) => { t.closest('[data-brief]').remove(); };
  /* campaign actions */
  A_.cmenu = (t) => {
    const camp = A.camp(t.dataset.c); const bl = A.closeBlockers(camp);
    const items = [{ label: 'Transfer ownership', run: () => transfer(camp) }];
    if (A.role === 'super') items.push({ label: 'Reassign without acceptance (to confirm)', run: () => reassign(camp) });
    items.push(camp.status === 'paused' ? { label: 'Resume', run: () => resumeCamp(camp) } : { label: 'Pause campaign', disabled: camp.status !== 'live', why: 'Only a live campaign can be paused.', run: () => pauseCamp(camp) });
    if (camp.status === 'completed') items.push({ label: 'Reopen campaign', run: () => { camp.status = 'live'; toast('Reopened.'); viewRoute(); } });
    items.push({ label: 'Close campaign', disabled: !!bl.length || camp.status === 'completed', why: bl.length ? 'Locked: ' + bl.join(' and ') + '.' : 'Already closed.', run: () => closeCamp(camp) });
    items.push({ label: 'Cancel campaign', danger: true, disabled: camp.status === 'completed', why: 'A closed campaign cannot be cancelled.', run: () => cancelCamp(camp) });
    K.menu(t, items);
  };
  A_['close-camp'] = (t) => { const camp = A.camp(t.dataset.c); const bl = A.closeBlockers(camp); if (bl.length) { toast('Locked: ' + bl.join(' and ') + '.'); return; } closeCamp(camp); };
  A_.resume = (t) => resumeCamp(A.camp(t.dataset.c));
  function pauseCamp(camp) { K.confirm({ title: 'Pause campaign', text: 'The brand and every creator are told. All due dates freeze until you resume.', ok: 'Pause', onOk: () => { camp.status = 'paused'; toast('Paused. Everyone told, dates frozen.'); viewRoute(); } }); }
  function resumeCamp(camp) { camp.status = 'live'; toast('Resumed. Due dates move on from today.'); viewRoute(); }
  function closeCamp(camp) { K.confirm({ title: 'Close campaign', text: 'Every creator is paid or dropped and no offer is open.', ok: 'Close campaign', onOk: () => { camp.status = 'completed'; toast('Campaign closed.'); viewRoute(); } }); }
  function transfer(camp) {
    const others = A.team.filter((m) => m.name !== A.me() && m.state === 'Active' && m.role !== 'Finance + HR');
    K.modal({ title: 'Transfer ownership', body: '<p class="muted">They must accept. Until they do, nothing changes and you stay the owner.</p><div class="field"><label for="to">Send to</label><select id="to">' + others.map((m) => '<option>' + esc(m.name) + '</option>').join('') + '</select></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="tr-go">Send request</button>' });
    $('#tr-go').onclick = () => { camp.transfer = { from: camp.owner, to: $('#to').value, on: fmt(K.TODAY) }; K.closeAll(); toast('Request sent to ' + camp.transfer.to + '. It appears in both of your to-do lists.'); viewRoute(); };
  }
  function reassign(camp) { const others = A.team.filter((m) => m.name !== camp.owner && m.state === 'Active' && m.role !== 'Finance + HR'); K.modal({ title: 'Reassign campaign', body: '<div class="note" style="margin-bottom:12px">Use this only when the owner is away or has left. ' + tc(1) + '</div><div class="field"><label for="to">New owner</label><select id="to">' + others.map((m) => '<option>' + esc(m.name) + '</option>').join('') + '</select></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="ra-go">Reassign now</button>' }); $('#ra-go').onclick = () => { camp.owner = $('#to').value; camp.transfer = null; K.closeAll(); toast('Reassigned to ' + camp.owner + '. They are told.'); viewRoute(); }; }
  A_['ret-done'] = (t) => { const c = A.camp(t.dataset.c).briefs.find((x) => x.id === t.dataset.b).creators.find((x) => x.id === t.dataset.p); c.dropped.retDone = true; toast('Marked returned.'); viewRoute(); };
  A_['bm-send'] = (t) => { const c = A.camp(t.dataset.c); const v = $('#bm').value.trim(); if (!v) return; c.brandMsgs.push({ who: A.me(), text: v, me: true }); c.brandMsgs.forEach((m) => (m.unread = false)); toast('Sent. The brand is emailed.'); viewRoute(); };
  A_['tr-accept'] = (t) => { const c = A.camp(t.dataset.c); c.owner = c.transfer.to; c.transfer = null; toast('You now own ' + c.name + '. ' + 'The previous owner is told.'); viewRoute(); };
  A_['tr-decline'] = (t) => { const c = A.camp(t.dataset.c); c.transfer = null; toast('Declined. Nothing changed.'); viewRoute(); };
  A_['tr-cancel'] = A_['tr-decline'];
  A_['tr-review'] = (t) => { location.hash = '#/campaigns/' + t.dataset.c; };
  A_.vc = (t) => { const v = A.videoComments.find((x) => x.id === t.dataset.v); K.modal({ title: 'Brand comment', body: '<p class="muted">The brand never approves videos. You decide what reaches the creator.</p><div class="card"><p>"' + esc(v.text) + '"</p></div>', foot: '<button class="btn quiet" id="vc-ig">Ignore</button><button class="btn quiet" id="vc-rev">Open a paid revision</button><button class="btn" id="vc-pass">Pass to creator</button>' }); const done = (m) => { v.done = true; K.closeAll(); toast(m); viewRoute(); }; $('#vc-ig').onclick = () => done('Ignored. The brand is not told it was ignored.'); $('#vc-rev').onclick = () => done('Paid revision opened. Finance sees the extra amount.'); $('#vc-pass').onclick = () => done('Passed to the creator.'); };
  A_.rowact = (t, e) => {
    e.stopPropagation();
    const camp = A.camp(t.dataset.c), b = camp.briefs.find((x) => x.id === t.dataset.b), c = b.creators.find((x) => x.id === t.dataset.p), a = t.dataset.a;
    const nm = A.person(c.id).name.split(' ')[0];
    if (a === 'sendOffer') { c.offer = { state: 'sent', hrs: 48 }; toast('Offer sent to ' + nm + '. 48 hours to answer.'); viewRoute(); }
    else if (a === 'sendAgr') { c.agr = 'sent'; toast('Agreement sent to ' + nm + ', built from the agreed amounts.'); viewRoute(); }
    else if (a === 'remind' || a === 'remindAgr' || a === 'remindVid' || a === 'remindBank' || a === 'remindInv') toast('Reminder sent to ' + (a === 'remind' ? 'the brand.' : nm + '.'));
    else if (a === 'pay') { if (!A.can.pay()) { toast('Finance + HR records payments.'); return; } const p = A.payments.find((x) => x.creator === c.id && x.status === 'to pay'); if (p) payModal(p.id); else toast('Open the creator to record payment.'); }
    else if (a === 'shortlist') shortlist(camp.id, b.id);
    else openCreator(camp.id, b.id, c.id);
  };
  /* panel actions */
  const upd = (m) => { toast(m); refresh(); };
  A_['p-withdraw'] = () => K.confirm({ title: 'Withdraw offer', text: 'The creator is told. The slot reopens. Nobody is penalised.', ok: 'Withdraw', onOk: () => { const { b, c } = ctx; b.creators.splice(b.creators.indexOf(c), 1); b.past.push({ id: c.id, why: 'Offer withdrawn. Slot reopened.', on: fmt(K.TODAY) }); K.closeAll(); toast('Withdrawn. Slot reopened.'); viewRoute(); } });
  A_['p-accept'] = () => { const { b, c } = ctx; const go = () => { c.total = c.ask.total; c.offer = { state: 'accepted' }; upd('Accepted at ' + inr(c.total) + '. The agreement and invoice use this amount.'); }; if (c.ask.total > b.max) K.confirm({ title: 'Above our maximum', text: 'This is ' + inr(c.ask.total - b.max) + ' above the highest we can pay (' + inr(b.max) + '). Accept anyway?', ok: 'Accept anyway', onOk: () => { go(); } }); else go(); };
  A_['p-final'] = () => { const { b, c } = ctx; K.modal({ title: 'Final offer', body: '<p class="muted">The creator can accept or decline. They cannot ask again.</p><div class="field"><label for="fo">Total</label><input type="number" id="fo" value="' + K.lines(b).total + '"><span class="hint">Highest we can pay: ' + inr(b.max) + '</span></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="fo-go">Send final offer</button>' }); $('#fo-go').onclick = () => { c.total = +$('#fo').value; c.offer = { state: 'final' }; K.closeAll(); upd('Final offer sent. 48 hours to answer.'); }; };
  A_['p-pass'] = () => K.confirm({ title: 'Pass on this request', text: 'The creator is told politely. The slot stays open.', reason: 'Reason (kept for BCN)', ok: 'Pass', danger: true, onOk: () => { const { b, c } = ctx; b.creators.splice(b.creators.indexOf(c), 1); b.past.push({ id: c.id, why: 'BCN passed on the requested total.', on: fmt(K.TODAY) }); K.closeAll(); toast('Passed.'); viewRoute(); } });
  A_['p-sendoffer'] = () => { ctx.c.offer = { state: 'sent', hrs: 48 }; upd('Offer sent. 48 hours to answer.'); };
  A_['p-sendagr'] = () => { ctx.c.agr = 'sent'; upd('Agreement sent.'); };
  A_['p-remind'] = () => toast('Reminder sent.');
  A_['p-remindv'] = A_['p-remind']; A_['p-remindb'] = A_['p-remind'];
  A_['p-signed'] = () => { ctx.c.agr = 'signed'; upd('Signed copy recorded. Check it next.'); };
  A_['p-checkagr'] = () => { ctx.c.agr = 'ok'; upd('Agreement checked. Product and script can start together.'); };
  A_['p-newcopy'] = () => { ctx.c.agr = 'sent'; upd('Asked for a new signed copy.'); };
  A_['p-ship'] = () => { K.modal({ title: 'Mark shipped', body: '<div class="field"><label for="tk">Courier and tracking number</label><input type="text" id="tk" placeholder="e.g. Delhivery 8812345"></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="tk-go">Mark shipped</button>' }); $('#tk-go').onclick = () => { ctx.c.prod = 'shipped'; ctx.c.track = $('#tk').value; K.closeAll(); upd('Marked shipped. The creator is told.'); }; };
  A_['p-deliver'] = () => { ctx.c.prod = 'delivered'; upd('Marked delivered.'); };
  A_['p-problem'] = () => { K.modal({ title: 'Product problem', body: '<div class="field"><label for="pr">What happened</label><select id="pr"><option value="late">Late</option><option value="lost">Lost</option><option value="damaged">Damaged</option></select></div><div class="note">You reship, and this creator\'s due dates move by 7 days. Nobody is penalised.</div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="pr-go">Mark and continue</button>' }); $('#pr-go').onclick = () => { ctx.c.prod = 'problem'; ctx.c.problem = $('#pr').value; ctx.c.shift = (ctx.c.shift || 0) + 7; K.closeAll(); upd('Marked ' + ctx.c.problem + '. Due dates moved 7 days.'); }; };
  A_['p-reship'] = () => { ctx.c.prod = 'shipped'; upd('Reshipped.'); };
  A_['p-savescr'] = () => { ctx.c.script = $('#scr').value; toast('Script saved.'); };
  A_['p-readyscr'] = () => { const { b, c } = ctx; c.script = $('#scr').value; if (b.brandScripts) { c.scr = 'brand'; upd('Sent to the brand. The creator will see it after approval.'); } else { c.scr = 'ready'; upd('Script ready. The creator can see it.'); } };
  A_['p-approve'] = () => { ctx.c.vid.st = 'ok'; upd('Approved. The brand can now see the video.'); };
  A_['p-changes'] = () => { const { c } = ctx; if (c.vid.round >= 2) { K.modal({ title: 'Two rounds already used', body: '<p class="muted">The video is still not right. You decide.</p>', foot: '<button class="btn danger" id="lim-drop">Drop with part payment</button><button class="btn" id="lim-one">Allow one more round</button>' }); $('#lim-one').onclick = () => { c.vid.round = 2; c.vid.st = 'changes'; c.vid.note = 'One extra round allowed.'; c.vid.extra = true; K.closeAll(); upd('One more round allowed.'); }; $('#lim-drop').onclick = () => { K.closeAll(); A_['p-drop'](); }; return; } K.confirm({ title: 'Ask for changes', text: 'Round ' + (c.vid.round + 1) + ' of 2. The creator sees this note.', reason: 'What needs to change', ok: 'Send', onOk: (r) => { c.vid.round++; c.vid.st = 'changes'; c.vid.note = r; toast('Sent. Round ' + c.vid.round + ' of 2.'); refresh(); } }); };
  A_['p-resub'] = () => { ctx.c.vid.st = 'in'; ctx.c.vid.link = 'drive.example/new-cut'; upd('New link received.'); };
  A_['p-submitv'] = () => { ctx.c.vid.st = 'in'; ctx.c.vid.link = 'drive.example/first-cut'; upd('Video link received.'); };
  A_['p-sendinv'] = () => { ctx.c.inv = 'sent'; upd('Invoice received from the creator.'); };
  A_['p-pay'] = () => { const { camp, b, c } = ctx; let p = A.payments.find((x) => x.creator === c.id && x.brief === b.id && x.status === 'to pay'); if (!p) { p = { id: 'p' + Date.now(), creator: c.id, camp: camp.name, brief: b.id, amount: A.totalFor(b, c), sent: K.addDays(K.TODAY, -2), status: 'to pay', invoice: 'BCN-2026-0150' }; A.payments.push(p); } payModal(p.id); };
  A_['p-return'] = () => K.confirm({ title: 'Return invoice', reason: 'What is wrong', ok: 'Return', onOk: () => { ctx.c.inv = 'returned'; upd('Returned to the creator.'); } });
  A_['p-msg'] = () => { const v = $('#pm').value.trim(); if (!v) return; ctx.c.msgs.push({ who: A.me(), text: v, me: true }); refresh(); };
  A_['p-shift'] = () => { const { c } = ctx; K.modal({ title: 'Extend due date', body: '<div class="field"><label for="sh">Move this creator\'s due dates by</label><select id="sh"><option value="3">3 days</option><option value="7" selected>7 days</option><option value="14">14 days</option></select></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="sh-go">Extend</button>' }); $('#sh-go').onclick = () => { c.shift = (c.shift || 0) + +$('#sh').value; K.closeAll(); upd('Due dates moved.'); }; };
  A_['p-ext'] = () => K.modal({ title: 'Offer an ad rights extension', body: '<p class="muted">A new small agreement and payment. The creator accepts or declines.</p><div class="grid2"><div class="field"><label for="em">Months</label><select id="em"><option>1</option><option>3</option><option>6</option><option>12</option></select></div><div class="field"><label for="ea">Amount</label><input type="number" id="ea" value="3000"></div></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" data-act="toast-close" data-m="Extension offered. It becomes its own agreement and invoice.">Send</button>' });
  A_['p-drop'] = () => {
    const { b, c, camp } = ctx; const signed = c.agr === 'ok'; const shipped = b.product && ['shipped', 'delivered', 'problem'].includes(c.prod);
    K.confirm({ title: 'Drop ' + A.person(c.id).name, text: signed ? 'They already signed. No payment unless you set a part payment below. The slot reopens.' : 'They have not signed. No payment. The slot reopens.', reason: 'Reason', extra: '<div class="stack-s" style="margin-top:12px">' + (shipped ? '<label class="check"><input type="checkbox" id="dr-ret" checked> Product to be returned</label>' : '') + (signed ? '<div class="field"><label for="dr-pay">Part payment (leave 0 for none)</label><input type="number" id="dr-pay" value="0" min="0"></div>' : '') + '</div>', ok: 'Drop creator', danger: true,
      onOk: (r) => { c.dropped = { why: r, on: fmt(K.TODAY), pay: signed ? +($('#dr-pay') ? $('#dr-pay').value : 0) : 0, ret: !!($('#dr-ret') && $('#dr-ret').checked) }; K.closeAll(); toast('Dropped. Slot reopened.' + (c.dropped.pay ? ' Part payment goes to Finance.' : '')); viewRoute(); } });
  };
  function cancelCamp(camp) {
    const rows = [];
    camp.briefs.forEach((b) => b.creators.forEach((c) => { if (c.dropped || c.applied) return; const nm = A.person(c.id).name; const content = A.linesFor(b, c).content * b.videos; let kind, amt; if (c.vid.st === 'ok' || c.vid.st === 'in') { kind = 'Video sent: full content fee'; amt = content; } else if (c.agr === 'ok') { kind = 'Signed, no video: nothing or a small fee'; amt = 0; } else { kind = 'Not signed: nothing'; amt = 0; } rows.push({ nm, kind, amt, signed: c.agr === 'ok' }); }));
    K.confirm({ title: 'Cancel campaign', text: 'Settle each creator. Ad rights and posting are paid only if used. Everyone is told.', reason: 'Why is it cancelled', extra: '<div class="stack-s" style="margin-top:12px">' + (rows.map((r) => '<div class="field"><label>' + esc(r.nm) + ' <span class="faint">' + esc(r.kind) + '</span></label><input type="number" value="' + r.amt + '" min="0" aria-label="Settlement for ' + esc(r.nm) + '"></div>').join('') || '<div class="small faint">No creators to settle.</div>') + '</div>', ok: 'Cancel campaign', danger: true, onOk: () => { camp.status = 'cancelled'; toast('Cancelled. Settlements go to Finance.'); location.hash = '#/campaigns'; } });
  }
  A_['edit-brief'] = (t) => {
    const camp = A.camp(t.dataset.c), b = camp.briefs.find((x) => x.id === t.dataset.b);
    K.panel({ wide: true, title: 'Edit brief', body: '<form class="form" id="eb" novalidate>' + briefForm(0, b) + '</form>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="eb-go">Save brief</button>' });
    $('#eb-go').onclick = () => { const f = $('#eb'); const nb = readBrief(f, 0); if (!checkBrief(nb, f, 0)) { toast('Fix the highlighted fields.'); return; } Object.assign(b, nb, { id: b.id, creators: b.creators, past: b.past, open: b.open }); K.closeAll(); toast('Brief saved. Creators already agreed keep their amounts.'); viewRoute(); };
  };

  /* ---------- routing and prototype controls ---------- */
  const routes = [
    { path: '/', f: viewTodo }, { path: '/campaigns', f: viewCampaigns }, { path: '/campaigns/new', f: (p, q) => viewNewCampaign(q) }, { path: '/campaigns/:id', f: (p) => viewCampaign(p.id) },
    { path: '/creators', f: viewCreators }, { path: '/brands', f: viewBrands }, { path: '/payments', f: viewPayments }, { path: '/settings', f: viewSettings },
    { path: '/signin', f: () => viewAuth('signin') }, { path: '/forgot', f: () => viewAuth('forgot') }, { path: '/invite', f: () => viewAuth('invite') },
  ];
  let cur = null, curParams = {};
  function viewRoute() { if (cur) { const q = Object.fromEntries(new URLSearchParams((location.hash.split('?')[1]) || '')); cur.f(curParams, q); } }
  K.menuBtn();
  K.watch();
  K.demo({
    title: 'Admin prototype',
    confirms: CONFIRMS,
    sections: [
      { title: 'View as', items: Object.keys(A.ROLES).map((r) => ({ label: A.ROLES[r].label + ' (' + A.ROLES[r].who + ')', run: () => { A.role = r; location.hash = '#/'; viewRoute(); toast('Now viewing as ' + A.ROLES[r].label); } })) },
      { title: 'Make things happen', items: [
        { label: 'Brand approves invited creators', run: () => { let n = 0; A.campaigns.forEach((c) => c.briefs.forEach((b) => b.creators.forEach((x) => { if (x.brandOk === 'pending') { x.brandOk = 'approved'; n++; } }))); toast(n ? n + ' creator(s) approved by the brand. Send the offers.' : 'No creator is waiting on the brand.'); viewRoute(); } },
        { label: 'Brand rejects a creator', run: () => { let done = false; A.campaigns.forEach((c) => c.briefs.forEach((b) => b.creators.forEach((x) => { if (!done && x.brandOk === 'pending') { x.brandOk = 'rejected'; x.brandReason = 'We worked with a similar creator last month.'; done = true; } }))); toast(done ? 'The brand rejected a creator and gave a reason.' : 'No creator is waiting on the brand.'); viewRoute(); } },
        { label: 'Brand approves scripts', run: () => { let n = 0; A.campaigns.forEach((c) => c.briefs.forEach((b) => b.creators.forEach((x) => { if (x.scr === 'brand') { x.scr = 'ready'; n++; } }))); toast(n + ' script(s) approved by the brand.'); viewRoute(); } },
        { label: 'Offer unanswered 48 hours', run: () => { const b = A.camp('c1').briefs[0]; const x = b.creators.find((c) => c.offer.state === 'sent'); if (x) { b.creators.splice(b.creators.indexOf(x), 1); b.past.push({ id: x.id, why: 'Offer expired after 48 hours. Slot reopened.', on: fmt(K.TODAY) }); toast('Offer expired. Both sides told, slot reopened.'); viewRoute(); } else toast('No open offer to expire.'); } },
        { label: 'Creator asks for a different total', run: () => { const b = A.camp('c1').briefs[0]; const x = b.creators.find((c) => c.offer.state === 'sent'); if (x) { x.offer = { state: 'asked' }; x.ask = { total: 12500, reason: 'My last two reels were 12,500 each.' }; toast('Creator asked for 12,500.'); viewRoute(); } else toast('No open offer.'); } },
        { label: 'Brand comments on a video', run: () => { A.videoComments.push({ id: 'v' + Date.now(), camp: 'c1', creator: 'aanya', text: 'Please show the pack label clearly.', done: false }); toast('Brand comment arrived.'); viewRoute(); } },
        { label: 'New enquiry arrives', run: () => { A.leads.unshift({ id: 'l' + Date.now(), name: 'Dev Malhotra', co: 'Peak Protein', email: 'dev@peak.example', phone: '', msg: 'Need 8 creators for a protein bar launch.', on: 'Today', status: 'new', kind: 'Landing page' }); toast('Enquiry received and emailed to BCN.'); viewRoute(); } },
        { label: 'Reset sample data', run: () => location.reload() },
      ] },
      { title: 'Other screens', items: [{ label: 'Sign in', run: () => (location.hash = '#/signin') }, { label: 'Forgot password', run: () => (location.hash = '#/forgot') }, { label: 'Staff invite', run: () => (location.hash = '#/invite') }, { label: 'Empty campaign', run: () => { const c = A.camp('c3'); location.hash = '#/campaigns/c3'; } }] },
    ],
  });
  K.start(routes, (r, params) => { cur = r; curParams = params; viewRoute(); });
})();
