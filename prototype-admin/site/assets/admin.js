/* blackcoffee network admin prototype: every admin page.
   Needs core.js (window.BCN) and admin-data.js (window.BCN_DATA). Made-up data; nothing is saved. */
(function () {
  'use strict';
  var B = window.BCN, D = window.BCN_DATA, Q = B.Q;
  var esc = B.esc, inr = B.inr, kfmt = B.kfmt, byId = B.byId, $ = B.$, $$ = B.$$, note = B.note, sum = B.sum, pill = B.pill, av = B.av, bar = B.bar, ig = B.ig, LOGO = B.LOGO;

  /* ---------- derived numbers ---------- */
  function brandOf(c) { return byId(D.brands, c.brand); }
  function creator(id) { return byId(D.creators, id); }
  function camp(id) { return byId(D.campaigns, id); }
  function briefById(id) { var r; D.campaigns.forEach(function (c) { c.briefs.forEach(function (b) { if (b.id === id) r = { c: c, b: b }; }); }); return r; }
  function accepted(br) { return br.deals.filter(function (d) { return d.state === 'accepted'; }); }
  function stats(c) {
    var s = { videos: 0, placed: 0, approved: 0, committed: 0, pending: 0, creators: {}, offers: 0, countered: 0 };
    c.briefs.forEach(function (b) {
      s.videos += b.videos;
      b.deals.forEach(function (d) {
        if (d.state === 'accepted') { s.placed += d.videos; s.committed += d.videos * d.fee; s.creators[d.c] = 1; if (d.step === 4) s.approved += d.videos; }
        if (d.state === 'offered' || d.state === 'countered') { s.offers++; s.pending += d.videos; }
        if (d.state === 'countered') s.countered++;
      });
    });
    s.nCreators = Object.keys(s.creators).length;
    var pays = D.payments.filter(function (p) { return p.camp === c.id; });
    s.paid = pays.filter(function (p) { return p.state === 'paid'; }).length;
    s.paidAmt = sum(pays.filter(function (p) { return p.state === 'paid'; }), function (p) { return p.amount; });
    s.unpaid = s.nCreators - s.paid;
    return s;
  }
  // One row per creator per campaign: every brief they're on, one agreement, one invoice.
  function people(c) {
    var map = {}, order = [];
    c.briefs.forEach(function (b) {
      b.deals.forEach(function (d) {
        if (!map[d.c]) { map[d.c] = { c: d.c, lines: [], total: 0, videos: 0, approved: 0, offers: 0 }; order.push(d.c); }
        var m = map[d.c];
        m.lines.push({ b: b, d: d });
        if (d.state === 'accepted') { m.total += d.videos * d.fee; m.videos += d.videos; if (d.step === 4) m.approved += d.videos; } else m.offers++;
      });
    });
    return order.map(function (id) { var m = map[id]; m.pay = D.payments.filter(function (p) { return p.camp === c.id && p.c === id; })[0]; return m; });
  }
  var PHASE = { requested: ['accent', 'Requested'], casting: ['info', 'Finding creators'], production: ['warn', 'In production'], payments: ['warn', 'Paying creators'], completed: ['ok', 'Completed'] };
  function phasePill(p) { return pill(PHASE[p][0], PHASE[p][1]); }
  function unit(b, n) { var f = b.format.split(' ')[0]; return n === 1 ? f : f + 's'; }
  function dealCell(d, b) { return B.deal(d.videos, d.fee, unit(b, d.videos)); }

  /* ---------- frame ---------- */
  var openOffers = sum(D.campaigns, function (c) { return stats(c).countered; });
  B.config({
    portal: 'Admin', home: 'home.html', theme: 'dark', search: true,
    me: { name: 'Dhruv Rijwani', short: 'Dhruv', role: 'Owner' },
    nav: [
      { id: 'home', label: 'Home', href: 'home.html' },
      { id: 'todo', label: 'To do', href: 'todo.html', n: D.todo.length },
      { id: 'campaigns', label: 'Campaigns', href: 'campaigns.html', n: openOffers || null },
      { id: 'creators', label: 'Creators', href: 'creators.html', n: D.applications.length },
      { id: 'brands', label: 'Brands', href: 'brands.html', n: 3 },
      { id: 'payments', label: 'Payments', href: 'payments.html', n: 2 }
    ],
    tabbar: ['home', 'todo', 'campaigns', 'creators', 'payments'],
    foot: [{ id: 'system', label: 'Toasts and emails', href: 'system.html' }, { id: 'settings', label: 'Settings', href: '#', toast: 'settings' }],
    section: { home: 'home', todo: 'todo', campaigns: 'campaigns', campaign: 'campaigns', brief: 'campaigns', 'new-campaign': 'campaigns', creators: 'creators', creator: 'creators', brands: 'brands', brand: 'brands', payments: 'payments', system: 'system' }
  });
  B.canned({
    search: ['info', 'Search', 'Type a name, @handle, brand or campaign. Opens with the / key.'],
    settings: ['info', 'Settings', 'Account, team, lists and system health. Unchanged in this round.'],
    logout: ['info', 'Logged out', 'See you soon, Dhruv.'],
    approve: ['ok', 'Approved', 'Set-up email sent. They can log in once they set a password.', 'Undo'],
    reject: ['ok', 'Rejected', 'They get a short, polite email. No reason is shared.', 'Undo'],
    remind: ['ok', 'Reminder sent', 'By email and in their portal.'],
    paid: ['ok', 'Marked as paid', 'The creator gets a payment email with the UTR.', 'Undo'],
    returned: ['ok', 'Invoice sent back', 'The creator sees your reason and can send a corrected one.'],
    saved: ['ok', 'Changes saved'],
    draft: ['ok', 'Saved as a draft', 'Only BCN can see it. Nothing was sent.'],
    live: ['ok', 'Campaign is live', 'Offers sent to 3 creators. The open brief is on Find work.'],
    offers: ['ok', 'Offers sent', 'Each creator gets an email and has 48 hours to answer.', 'Undo'],
    added: ['ok', '2 creators added', 'Set their videos and fee, then send the offers.'],
    pass: ['ok', 'Passed', 'They stay on the roster. Nothing is sent.', 'Undo'],
    counter: ['ok', 'Counter-offer sent', 'Meher can accept or decline. She can’t counter again.'],
    accept: ['ok', 'Fee agreed', 'Meher is on the brief at ₹15,000. Her agreement goes out next.'],
    script: ['ok', 'Script shared', 'Aisha gets an email and sees it on her campaign page.'],
    convert: ['ok', 'Brand created', 'Saffron Trail Teas is in Brands. Send them a login when you are ready.'],
    activate: ['ok', 'Brand activated', 'Pebble Kids got an email to set a password.'],
    contacted: ['ok', 'Marked as contacted'],
    sent: ['ok', 'Sent'],
    csv: ['ok', 'CSV downloaded', 'Exactly the rows you filtered, with invoice numbers, PAN and UTR.'],
    complete_blocked: ['bad', 'Can’t complete yet', 'Approve every video and pay every creator first.'],
    error: ['bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.']
  });

  /* =====================================================================
     HOME: a calm start. Three things first, then how the work is going.
     ===================================================================== */
  function pageHome() {
    var late = D.todo.filter(function (t) { return t.late; }).length;
    var first = [D.todo[4], D.todo[0], { kind: 'invoice', label: 'To pay', t: '2 invoices to check, ₹28,000', m: 'Diwali home edit · Meher Arora and Tara Menon', age: 'Oldest 2 days', act: 'Check and pay', href: 'payments.html' }];
    var KCOL = { negotiation: 'var(--accent)', video: 'var(--bad)', invoice: 'var(--ok)' };
    var focus = first.map(function (t, i) {
      return '<a class="fcard' + (i === 0 ? ' fcard--hot' : '') + '" href="' + t.href + '"><span class="fcard__k"><i class="dotk" style="background:' + (KCOL[t.kind] || 'var(--text-3)') + '"></i>' + esc(t.label) + '</span><b class="fcard__t">' + esc(t.t) + '</b><span class="fcard__m">' + esc(t.m) + '</span><span class="fcard__f"><span class="age' + (t.late ? ' age--late' : '') + '">' + esc(t.age) + '</span><span class="btn btn--sm' + (i === 0 ? ' btn--primary' : '') + '">' + esc(t.act) + '</span></span></a>';
    }).join('');
    var live = D.campaigns.filter(function (c) { return ['casting', 'production', 'payments'].indexOf(c.phase) > -1; });
    var NEXT = { 'kora-winter': 'Next: Meher’s counter-offer · Kabir’s video to review', 'brew-summer': 'Next: pick 2 more from 18 applicants', 'hearth-diwali': 'Next: 2 invoices to pay · 3 still to come', 'vayu-run': 'Next: ship to 2 creators · 1 agreement to check' };
    var camps = live.map(function (c) {
      var s = stats(c), b = brandOf(c);
      return '<a class="ccard" href="campaign.html?c=' + c.id + '"><div class="ccard__top"><div class="who">' + av(b.name, 'av--b av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + esc(b.name) + '</div></div></div>' + phasePill(c.phase) + '</div>' +
        '<div class="ccard__meter"><span>Videos</span>' + bar(s.approved, s.videos) + '<b>' + s.approved + '/' + s.videos + '</b></div>' +
        '<div class="ccard__meter"><span>Paid</span>' + bar(s.paid, s.nCreators || 1, true) + '<b>' + s.paid + '/' + s.nCreators + '</b></div>' +
        '<div class="ccard__next">' + esc(NEXT[c.id]) + '</div></a>';
    }).join('');
    var week = [['Sat', 14, ['<a href="brief.html?b=b1">Ishita’s video, 2 days late</a>'], true], ['Sun', 15, []], ['Mon', 16, ['<a href="brief.html?b=b1#neg-c3">Meher’s counter-offer ends</a>', '3 videos due · Run club stories']], ['Tue', 17, ['<a href="brief.html?b=b3">Aditya’s offer ends</a>']], ['Wed', 18, []], ['Thu', 19, ['Script due to Aisha · Morning routine']], ['Fri', 20, ['Cold brew picks go to Bombay Brew']]];
    var agenda = week.map(function (d) {
      return '<div class="agenda__d' + (d[3] ? ' is-today' : '') + '"><div class="agenda__day">' + d[0] + '<b>' + d[1] + '</b></div><div>' + (d[2].length ? d[2].map(function (x) { return '<div class="agenda__i">' + x + '</div>'; }).join('') : '<div class="agenda__none">Nothing due</div>') + '</div></div>';
    }).join('');
    B.frame(
      '<div class="hello"' + note(1) + '><div><p class="eyebrow">Saturday 14 November</p><h1 class="hello__t">Good morning, Dhruv</h1><p class="sub mt-xs">' + D.todo.length + ' things are waiting on BCN, ' + late + ' of them overdue. Start with these three.</p></div>' +
        '<div class="head__actions"><a class="btn" href="todo.html">Open To do</a><a class="btn btn--primary" href="new-campaign.html">New campaign</a></div></div>' +
      '<div class="sechead"><h2 class="h2">Needs you first</h2><a href="todo.html">All ' + D.todo.length + ' in To do →</a></div>' +
      '<div class="focus"' + note(2) + '>' + focus + '</div>' +
      '<div class="home-grid mt"><section>' +
        '<div class="sechead"><h2 class="h2">Live campaigns<span class="n">' + live.length + '</span></h2><a href="campaigns.html">All campaigns →</a></div>' +
        '<div class="grid-2"' + note(3) + '>' + camps + '</div>' +
        '<div class="sechead"><h2 class="h2">Paid to creators, this financial year</h2><a href="payments.html?tab=reports">Reports →</a></div>' +
        '<div class="card card--pad"' + note(5) + '><div class="money-row"><div><div class="stat__k">To pay now</div><div class="stat__v" style="color:var(--accent-ink)">' + inr(28000) + '</div></div><div><div class="stat__k">Invoices still to come</div><div class="stat__v">' + inr(45000) + '</div></div><div><div class="stat__k">Paid since April</div><div class="stat__v">' + inr(sum(D.months, function (m) { return m[1]; })) + '</div></div></div>' +
          B.columns('home-chart', D.months, { h: 170, label: 'Paid to creators per month, April to November', labelLast: false }) + '</div>' +
      '</section><aside>' +
        '<div class="sechead"><h2 class="h2">This week</h2></div>' +
        '<div class="card card--pad"' + note(4) + '><div class="agenda">' + agenda + '</div></div>' +
        '<div class="sechead"><h2 class="h2">Coming in</h2></div>' +
        '<div class="bignums"' + note(6) + '><a href="creators.html"><b>6</b><span>Creator applications</span></a><a href="brands.html?tab=leads"><b>3</b><span>Leads, 2 new</span></a><a href="brief.html?b=b1#neg-c3"><b>1</b><span>Counter-offer</span></a><a href="brands.html"><b>1</b><span>Brand to activate</span></a></div>' +
      '</aside></div>');
  }

  /* =====================================================================
     TO DO: everything waiting on BCN, in one list
     ===================================================================== */
  var KIND_GROUP = { application: 'Applications', lead: 'Leads', request: 'Brands', brand: 'Brands', casting: 'Casting', negotiation: 'Casting', agreement: 'Agreements and shipping', ship: 'Agreements and shipping', review: 'Scripts and videos', video: 'Scripts and videos', script: 'Scripts and videos', invoice: 'Invoices', message: 'Messages' };
  function pageTodo() {
    var groups = {}; D.todo.forEach(function (t) { var g = KIND_GROUP[t.kind]; groups[g] = (groups[g] || 0) + 1; });
    var late = D.todo.filter(function (t) { return t.late; }).length;
    var chips = '<button class="chip" type="button" data-filter="all" aria-pressed="true">All<span class="n">' + D.todo.length + '</span></button>' +
      Object.keys(groups).map(function (g) { return '<button class="chip" type="button" data-filter="' + g + '" aria-pressed="false">' + g + '<span class="n">' + groups[g] + '</span></button>'; }).join('');
    var rows = D.todo.map(function (t) {
      return '<a class="row row--todo" href="' + t.href + '" data-group="' + KIND_GROUP[t.kind] + '" data-who="' + t.who + '"' + (t.kind === 'negotiation' ? note(4) : '') + '>' +
        '<span class="kind hide-m">' + esc(t.label) + '</span>' +
        '<div class="row__main"><div class="row__t">' + esc(t.t) + '</div><div class="row__m">' + esc(t.m) + '</div></div>' +
        '<span class="hide-m">' + av(t.who, 'av--sm') + '</span>' +
        '<span class="age' + (t.late ? ' age--late' : '') + '">' + esc(t.age) + '</span>' +
        '<span class="row__end"><span class="btn btn--sm">' + esc(t.act) + '</span></span></a>';
    }).join('');
    B.frame(
      B.head({ title: 'To do', sub: D.todo.length + ' things waiting on BCN, oldest first. ' + late + ' are overdue. Each one has one button that deals with it.', note: 1 }) +
      '<div class="filters"' + note(2) + '><div class="chips">' + chips + '</div><div class="filters__end"><select class="select" id="who"><option value="">Everyone</option><option>Dhruv</option><option>Nupur</option></select></div></div>' +
      '<div class="list" style="--cols:130px minmax(0,1fr) 30px 90px auto"' + note(3) + '>' + rows + '</div>' +
      '<p class="xs faint mt-s">The team also gets this list as one email at 9:00 each morning, instead of an email per event.</p>');
    var f = 'all', who = '';
    function apply() { $$('.row--todo').forEach(function (r) { r.style.display = (f === 'all' || r.getAttribute('data-group') === f) && (!who || r.getAttribute('data-who') === who) ? '' : 'none'; }); }
    $$('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () { f = b.getAttribute('data-filter'); $$('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); apply(); });
    });
    $('#who').addEventListener('change', function (e) { who = e.target.value; apply(); });
  }

  /* =====================================================================
     CAMPAIGNS
     ===================================================================== */
  function pageCampaigns() {
    var tab = Q.get('tab') || 'live';
    var isLive = function (c) { return ['casting', 'production', 'payments'].indexOf(c.phase) > -1; };
    var sets = { live: D.campaigns.filter(isLive), requested: D.campaigns.filter(function (c) { return c.phase === 'requested'; }), completed: D.campaigns.filter(function (c) { return c.phase === 'completed'; }), all: D.campaigns };
    var list = sets[tab] || sets.live;
    var NEXT = { 'kora-winter': '1 counter-offer · 1 video late', 'brew-summer': 'Pick 2 more · 1 offer out', 'hearth-diwali': '2 invoices to pay', 'vayu-run': 'Ship to 2 · 1 agreement', 'nimbu-snack': 'Completed 30 Oct', 'brew-festive': 'Set it up' };
    var rows = list.map(function (c) {
      var b = brandOf(c), s = stats(c);
      return '<a class="row" href="campaign.html?c=' + c.id + '">' +
        '<div class="row__main who">' + av(b.name, 'av--b') + '<div style="min-width:0"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + esc(b.name) + ' · ' + B.plural(c.briefs.length, 'brief') + (c.owner ? ' · ' + c.owner : '') + '</div></div></div>' +
        '<span class="row__side">' + phasePill(c.phase) + '</span>' +
        '<div class="cell hide-m">' + bar(s.approved, s.videos) + '<div class="xs faint mt-xs">' + s.approved + ' of ' + s.videos + ' videos approved</div></div>' +
        '<div class="cell hide-m">' + bar(s.paid, s.nCreators || 1, true) + '<div class="xs faint mt-xs">' + s.paid + ' of ' + s.nCreators + ' creators paid</div></div>' +
        '<div class="cell small muted"><span class="cell-k">Next:</span>' + esc(NEXT[c.id]) + '</div></a>';
    }).join('');
    B.frame(
      B.head({ title: 'Campaigns', sub: 'Every brand’s campaigns. A campaign is complete once every video is approved and every creator is paid.', actions: '<a class="btn btn--primary" href="new-campaign.html">New campaign</a>' }) +
      B.tabs([['live', 'Live', '?tab=live', sets.live.length], ['requested', 'Requested by brands', '?tab=requested', sets.requested.length], ['completed', 'Completed', '?tab=completed', sets.completed.length], ['all', 'All', '?tab=all', sets.all.length]], tab, 1) +
      '<div class="filters"' + note(2) + '><input class="input input--search" type="search" placeholder="Search campaigns or brands"><select class="select"><option>All brands</option>' + D.brands.map(function (b) { return '<option>' + esc(b.name) + '</option>'; }).join('') + '</select><select class="select"><option>Anyone at BCN</option><option>Dhruv</option><option>Nupur</option></select></div>' +
      '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.6fr) 150px minmax(0,1fr) minmax(0,1fr) minmax(0,1.1fr)"><div class="lhead"><span>Campaign</span><span>Stage</span><span>Videos</span><span>Payments</span><span>Next</span></div>' + (rows || '<div class="empty">Nothing here.</div>') +
      B.pager(list.length, 1, 10) + '</div>');
  }

  /* =====================================================================
     CAMPAIGN
     ===================================================================== */
  function stageBar(c, s) {
    var order = ['casting', 'production', 'invoices', 'completed'];
    var labels = { casting: ['Creators', s.placed + ' of ' + s.videos + ' videos placed'], production: ['Videos', s.approved + ' of ' + s.videos + ' approved'], invoices: ['Invoices and payment', s.paid + ' of ' + s.nCreators + ' paid'], completed: ['Completed', c.completed || 'When everyone is paid'] };
    var at = { requested: -1, casting: 0, production: 1, payments: 2, completed: 4 }[c.phase];
    return '<ol class="stage" style="--n:4"' + note(2) + '>' + order.map(function (st, i) {
      return '<li class="' + (i < at ? 'done' : i === at ? 'now' : '') + '">' + labels[st][0] + '<small>' + labels[st][1] + '</small></li>';
    }).join('') + '</ol>';
  }
  function gate(c, s) {
    if (c.phase === 'completed') return '<div class="gate"' + note(3) + '><div><b>Completed on ' + c.completed + '</b><div class="gate__list">' + B.check(true, s.videos + ' videos approved') + B.check(true, s.nCreators + ' creators paid') + '</div></div><a class="btn" href="#" data-toast="saved">Download summary</a></div>';
    if (c.phase === 'requested') return '<div class="gate"' + note(3) + ' style="border-color:var(--accent);border-style:solid"><div><b>' + esc(brandOf(c).name) + ' asked for this on ' + c.requested + '</b><p class="small muted mt-xs">“' + esc(c.ask) + '”</p></div><div class="head__actions"><a class="btn" href="#" data-toast="sent">Reply with a question</a><a class="btn btn--primary" href="new-campaign.html?from=' + c.id + '">Set it up</a></div></div>';
    var left = [];
    var vLeft = s.videos - s.approved;
    left.push(B.check(!vLeft, vLeft ? vLeft + ' videos still to approve' : 'All videos approved'));
    left.push(B.check(!s.offers, s.offers ? B.plural(s.offers, 'offer') + ' not settled' : 'Every offer settled'));
    left.push(B.check(!s.unpaid, s.unpaid ? s.unpaid + ' of ' + s.nCreators + ' creators still to pay' : 'Everyone paid'));
    return '<div class="gate"' + note(3) + '><div><b>Not ready to complete</b><div class="gate__list" style="gap:8px 22px">' + left.join('') + '</div></div><button class="btn" type="button" data-toast="complete_blocked">Mark completed</button></div>';
  }
  function payState(p, m) {
    if (!p) return m && m.offers && !m.total ? pill('', 'Offer out') : pill('', m && m.approved < m.videos ? (m.videos - m.approved) + ' video' + (m.videos - m.approved > 1 ? 's' : '') + ' to go' : 'Not yet');
    return { working: pill('', p.left), waiting: p.missing ? pill('bad', 'No bank details') : pill('warn', 'Can invoice now'), to_pay: pill('accent', 'Invoice to check'), returned: pill('bad', 'Sent back'), paid: pill('ok', 'Paid ' + p.paid) }[p.state];
  }
  function pageCampaign() {
    var c = camp(Q.get('c') || 'kora-winter') || D.campaigns[0];
    var b = brandOf(c), s = stats(c), tab = Q.get('tab') || 'overview', base = 'campaign.html?c=' + c.id + '&tab=';
    var ppl = people(c), body = '';

    function briefRows() {
      return c.briefs.map(function (br) {
        var acc = accepted(br), placed = sum(acc, function (d) { return d.videos; }), cost = sum(acc, function (d) { return d.videos * d.fee; });
        var cnt = br.deals.filter(function (d) { return d.state === 'countered'; }).length;
        return '<a class="row" href="brief.html?b=' + br.id + '"><div class="row__main"><div class="row__t">' + esc(br.title) + '</div><div class="row__m">' + B.platforms(br.platforms) + ' ' + esc(br.format) + ' · ' + (br.mode === 'open' ? 'Open to apply' : 'Picked by BCN') + (br.negotiable ? '' : ' · fixed fee') + '</div></div>' +
          '<div class="cell hide-m">' + bar(placed, br.videos, true) + '<div class="xs faint mt-xs">' + placed + ' of ' + br.videos + ' videos placed</div></div>' +
          '<span class="cell small"><span class="cell-k">Committed</span>' + (cost ? inr(cost) : '<span class="faint">None yet</span>') + '</span>' +
          '<span class="cell">' + (cnt ? pill('accent', B.plural(cnt, 'counter-offer')) : '<span class="small muted"><span class="cell-k">Due</span>Due ' + esc(br.due) + '</span>') + '</span></a>';
      }).join('');
    }
    var briefCols = '--cols:minmax(0,1.5fr) minmax(0,1fr) 120px 150px';
    var briefHead = '<div class="lhead"><span>Brief</span><span>Creators</span><span>Committed</span><span></span></div>';

    if (tab === 'overview') {
      body = (c.phase === 'requested' ? '' : '<div class="stats"' + note(4) + '>' +
          '<div class="stat"><div class="stat__k">Videos approved</div><div class="stat__v">' + s.approved + ' <small>/ ' + s.videos + '</small></div><div class="stat__d">' + s.placed + ' placed with creators</div></div>' +
          '<div class="stat"><div class="stat__k">Creators</div><div class="stat__v">' + s.nCreators + '</div><div class="stat__d">' + (s.offers ? B.plural(s.offers, 'offer') + ' still open' : 'across ' + B.plural(c.briefs.length, 'brief')) + '</div></div>' +
          '<div class="stat"><div class="stat__k">Committed to creators</div><div class="stat__v">' + inr(s.committed) + '</div><div class="stat__d">of ' + inr(c.budget) + ' budget · brand pays ' + inr(c.brandFee) + '</div></div>' +
          '<div class="stat"><div class="stat__k">Paid</div><div class="stat__v">' + inr(s.paidAmt) + '</div><div class="stat__d">' + s.paid + ' of ' + s.nCreators + ' creators</div></div></div>') +
        '<div class="sechead"><h2 class="h2">Briefs<span class="n">' + c.briefs.length + '</span></h2><a href="new-campaign.html#brief">Add a brief</a></div>' +
        '<div class="list"' + note(5) + ' style="' + briefCols + '">' + briefHead + briefRows() + '</div>';
      if (c.id === 'kora-winter') {
        var next = [['c3', 'Night serum unboxing', 'Asked for ₹7,500 a Reel instead of ₹6,000', 'Respond', 'brief.html?b=b1#neg-c3', true], ['c7', 'Night serum unboxing', 'Video 2 days late', 'Message', 'brief.html?b=b1'], ['c2', 'Night serum unboxing', 'Video to review', 'Review', 'brief.html?b=b1'], ['c1', 'Morning routine', 'Waiting for the script from BCN', 'Share script', 'brief.html?b=b2']];
        body += '<div class="sechead"><h2 class="h2">Next up</h2></div><div class="list" style="--cols:minmax(0,1.2fr) minmax(0,1.3fr) auto">' + next.map(function (n) {
          var cr = creator(n[0]);
          return '<a class="row" href="' + n[4] + '"><div class="row__main who">' + av(cr.name, 'av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(cr.name) + '</div><div class="row__m">' + esc(n[1]) + '</div></div></div><span class="cell small ' + (n[3] === 'Message' ? 'age--late' : 'muted') + '">' + esc(n[2]) + '</span><span class="row__end"><span class="btn btn--sm' + (n[5] ? ' btn--primary' : '') + '">' + esc(n[3]) + '</span></span></a>';
        }).join('') + '</div>';
      }
    }
    if (tab === 'briefs') {
      body = '<div class="list" style="' + briefCols + '">' + briefHead + briefRows() + '</div><div class="mt-s"><a class="add" href="new-campaign.html#brief">Add a brief</a></div>';
    }
    if (tab === 'creators') {
      body = '<p class="small muted" style="margin-bottom:14px">One row per creator, across every brief they’re on. They sign one agreement and send one invoice for the whole campaign.</p>' +
        '<div class="list"' + note(6) + ' style="--cols:minmax(0,1.15fr) minmax(0,1.6fr) 110px 130px 90px">' +
        '<div class="lhead"><span>Creator</span><span>Their part</span><span>Agreement</span><span>Videos</span><span class="r">Total</span></div>' +
        ppl.map(function (m) {
          var cr = creator(m.c);
          return '<div class="row row--click" data-href="creator.html?id=' + m.c + '"><div class="row__main who">' + av(cr.name) + '<div style="min-width:0"><div class="row__t">' + esc(cr.name) + '</div><div class="row__m">' + ig(cr.ig, cr.followers) + '</div></div></div>' +
            '<div class="cell">' + m.lines.map(function (l) { return '<div class="small"><span class="muted">' + esc(l.b.title) + ':</span> ' + (l.d.state === 'accepted' ? dealCell(l.d, l.b) : l.d.state === 'countered' ? '<span style="color:var(--accent-ink);font-weight:600">asked ' + inr(l.d.ask * l.d.videos) + '</span>' : '<span class="faint">offer sent</span>') + '</div>'; }).join('') + '</div>' +
            '<span class="cell"><span class="cell-k">Agreement</span>' + (m.total ? (m.c === 'c7' ? pill('warn', 'Sent 3 Nov') : pill('ok', 'Signed')) : pill('', 'After the offer')) + '</span>' +
            '<span class="cell small"><span class="cell-k">Videos</span>' + (m.videos ? m.approved + ' of ' + m.videos + ' approved' : '—') + '</span>' +
            '<span class="cell money cell--r"><span class="cell-k">Total</span>' + (m.total ? inr(m.total) : '—') + '</span></div>';
        }).join('') + '</div>';
    }
    if (tab === 'payments') {
      body = '<p class="small muted" style="margin-bottom:14px">One invoice per creator for the whole campaign. A creator can invoice once all their videos are approved and their profile has PAN, address and bank details.</p><div class="list"' + note(7) + ' style="--cols:minmax(0,1.1fr) minmax(0,1.5fr) 100px 170px 130px"><div class="lhead"><span>Creator</span><span>For</span><span class="r">Amount</span><span>Status</span><span></span></div>' +
        (ppl.filter(function (m) { return m.total; }).map(function (m) {
          var cr = creator(m.c), p = m.pay;
          var act = !p ? '' : { to_pay: '<a class="btn btn--sm btn--primary" href="payments.html#pay' + (m.c === 'c3' ? 0 : 1) + '">Check and pay</a>', waiting: '<button class="btn btn--sm" data-toast="remind">Remind</button>', paid: '<a class="btn btn--sm btn--ghost" href="payments.html?tab=paid">Invoice</a>', returned: '', working: '' }[p.state];
          return '<div class="row"><div class="row__main who">' + av(cr.name, 'av--sm') + '<div class="row__t">' + esc(cr.name) + '</div></div><span class="cell small muted">' + m.lines.filter(function (l) { return l.d.state === 'accepted'; }).map(function (l) { return l.d.videos + ' ' + unit(l.b, l.d.videos) + ', ' + esc(l.b.title); }).join('<br>') + '</span><span class="cell money cell--r">' + inr(m.total) + '</span><span class="cell">' + payState(p, m) + '</span><span class="row__end">' + (act || '') + '</span></div>';
        }).join('') || '<div class="empty">Nothing to pay yet.</div>') + '</div>';
    }
    if (tab === 'messages') {
      body = '<div class="grid2" style="grid-template-columns:300px minmax(0,1fr)"><div class="list"' + note(8) + '>' +
        '<div class="row row--click" style="background:var(--panel-2)"><div class="row__main"><div class="row__t">' + esc(b.name) + ' (brand)</div><div class="row__m">Riya: Can we add one more creator?</div></div></div>' +
        '<div class="row row--click"><div class="row__main"><div class="row__t">Kabir Sethi</div><div class="row__m">You: Looks great, sending to Kora today.</div></div></div>' +
        '<div class="row row--click"><div class="row__main"><div class="row__t">Ishita Bose</div><div class="row__m">You: Any update on the video?</div></div></div>' +
        '</div><div class="card card--pad"><div class="split" style="margin-bottom:16px"><b>' + esc(b.name) + '</b><span class="xs faint">Only BCN and the brand see this</span></div><div class="thread">' +
        '<div class="msg">The first videos look lovely. Can we add one more creator to the serum brief, ideally from Delhi?<small>Riya Mehta · Today 10:42</small></div>' +
        '<div class="msg msg--us">Yes. Two Delhi creators fit. I’ll add them to the brief for you to approve by Monday.<small>Dhruv · Today 11:05</small></div>' +
        '</div><div class="mt"><textarea class="textarea" placeholder="Write to ' + esc(b.person) + '"></textarea><div class="split mt-s"><span class="xs faint">They get an email and see it in their portal.</span><button class="btn btn--primary" data-toast="sent" data-wait>Send</button></div></div></div></div>';
    }
    if (tab === 'activity') {
      var ev = [['Today', 'Kabir Sethi sent his video for Night serum unboxing'], ['13 Nov', 'Meher Arora asked for ₹7,500 a Reel instead of ₹6,000'], ['13 Nov', 'Sara Pillai’s two videos approved by Kora'], ['12 Nov', 'Aisha Khan’s two videos approved by Kora'], ['7 Nov', 'Aisha Khan agreed to ₹7,000 a Reel after one counter-offer'], ['6 Nov', 'Offers sent to 6 creators'], ['2 Nov', 'Campaign created by Nupur and made live']];
      body = '<div class="card card--pad"><div class="timeline">' + ev.map(function (e) { return '<div class="tl"><time>' + e[0] + '</time><div>' + esc(e[1]) + '</div></div>'; }).join('') + '</div></div>';
    }
    B.frame(
      B.head({ back: ['Campaigns', 'campaigns.html'], note: 1, title: esc(c.name),
        sub: '<a class="link" href="brand.html?b=' + b.id + '">' + esc(b.name) + '</a>' + (c.owner ? ' · run by ' + c.owner : '') + (c.started ? ' · ' + c.started + ' to ' + c.ends : ''),
        actions: c.phase === 'requested' ? '' : '<a class="btn" href="' + base + 'messages">Message brand</a><a class="btn btn--primary" href="new-campaign.html#brief">Add a brief</a>' }) +
      (c.phase === 'requested' ? '' : stageBar(c, s)) + gate(c, s) +
      B.tabs([['overview', 'Overview', base + 'overview'], ['briefs', 'Briefs', base + 'briefs', c.briefs.length], ['creators', 'Creators', base + 'creators', s.nCreators + (s.offers ? s.offers : 0)], ['payments', 'Payments', base + 'payments'], ['messages', 'Messages', base + 'messages', c.id === 'kora-winter' ? 3 : null], ['activity', 'Activity', base + 'activity']], tab) +
      body);
  }

  /* =====================================================================
     BRIEF: who's on it, at what fee, and the offers still open
     ===================================================================== */
  function negDrawer(c, br, d) {
    var cr = creator(d.c), first = d.thread[0], ask = d.thread[d.thread.length - 1];
    var others = accepted(br).map(function (x) { return x.videos + ' at ' + inr(x.fee); }).join(', ');
    var s = stats(c);
    return B.drawerNav('Back to ' + br.title, '<span class="pos">Answer by ' + esc(d.expires) + '</span>') +
      '<div class="drawer__head"><div class="who">' + av(cr.name, 'av--lg') + '<div><div class="h1" style="font-size:24px">' + esc(cr.name) + '</div><div class="mt-xs">' + ig(cr.ig, cr.followers, cr.verified) + '</div><div class="small muted mt-xs">' + esc(br.title) + ' · ' + d.videos + ' ' + unit(br, d.videos) + '</div></div></div></div>' +
      '<div class="drawer__body">' +
        '<div class="dsec"' + note(7) + '><div class="dsec__t">The offer so far</div><div class="thread">' + d.thread.map(function (t) {
          var us = t[0] === 'bcn';
          return '<div class="offer' + (us ? '' : ' offer--them') + '"><div class="offer__k"><span>' + (us ? 'BCN offered' : esc(cr.name.split(' ')[0]) + ' asked for') + '</span><span>' + t[4] + '</span></div><div class="offer__v">' + inr(t[1] * t[2]) + ' <small>' + t[1] + ' × ' + inr(t[2]) + '</small></div>' + (t[3] ? '<div class="offer__n">“' + esc(t[3]) + '”</div>' : '') + '</div>';
        }).join('') + '</div></div>' +
        '<div class="dsec"' + note(8) + '><div class="dsec__t">To help you decide</div><dl class="kv"><dt>Brief fee</dt><dd>' + inr(br.fee) + ' a ' + unit(br, 1) + '</dd><dt>Her usual fee</dt><dd>₹8,000 – ₹15,000 a video (from her application)</dd><dt>Others on this brief</dt><dd>' + esc(others) + '</dd><dt>Campaign budget</dt><dd>' + inr(c.budget - s.committed) + ' left of ' + inr(c.budget) + '</dd></dl></div>' +
        '<div class="dsec"' + note(9) + '><div class="dsec__t">Your answer</div><div class="choice">' +
          '<label><input type="radio" name="ans" value="accept"><div><b>Accept ' + inr(ask[1] * ask[2]) + '</b><span>' + ask[1] + ' × ' + inr(ask[2]) + '. Her agreement goes out next.</span></div></label>' +
          '<label><input type="radio" name="ans" value="counter" checked><div style="flex:1"><b>Counter-offer</b><span>Meet her somewhere in between.</span><div class="more"><div class="form-grid"><div class="field"><label class="label">Fee per Reel</label><span class="prefix"><span>₹</span><input class="input" value="7,000"></span></div><div class="field"><label class="label">Total</label><input class="input" value="₹14,000" disabled></div></div><div class="field"><label class="label">Note to her <i>(optional)</i></label><textarea class="textarea" style="min-height:64px">Two looks is great. We can do ₹7,000 a Reel; subtitles in English are enough.</textarea></div><label class="small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" class="checkbox" checked> Final offer: she can accept or decline, not counter again</label></div></div></label>' +
          '<label><input type="radio" name="ans" value="keep"><div><b>Keep ' + inr(first[1] * first[2]) + ', no more negotiation</b><span>The first offer stands as final. She accepts or declines.</span></div></label>' +
          '<label><input type="radio" name="ans" value="withdraw"><div><b>Withdraw the offer</b><span>She gets a polite note. The 2 Reels go back to placing.</span></div></label>' +
        '</div></div></div>' +
      '<div class="drawer__foot"><button class="btn" data-close>Not now</button><button class="btn btn--primary" data-toast="counter" data-wait data-close-after>Send answer</button></div>';
  }
  function pickDrawer(br) {
    var pool = D.creators.filter(function (x) { return x.cats.indexOf('Beauty & skincare') > -1 || x.id === 'c13' || x.id === 'c17'; }).slice(0, 8);
    return B.drawerNav('Back to ' + br.title, '<span class="pos">Roster · Beauty & skincare</span>') +
      '<div class="drawer__head"><div><div class="h1" style="font-size:24px">Add creators</div><div class="small muted mt-xs">Pick from the roster. You set each one’s videos and fee before the offers go.</div></div></div>' +
      '<div class="drawer__body"' + note(10) + '><div class="filters" style="margin-top:14px"><input class="input" style="flex:1;min-width:0" type="search" placeholder="Name or @handle"><select class="select"><option>Beauty & skincare</option><option>Any category</option></select><button class="chip" type="button" aria-pressed="true" data-press>Verified</button></div>' +
        '<div class="list" style="--cols:28px minmax(0,1fr) 110px;box-shadow:none">' + pool.map(function (x, i) {
          return '<label class="row" style="cursor:pointer"><input type="checkbox" class="checkbox"' + (i === 1 || i === 4 ? ' checked' : '') + '><div class="row__main"><div class="row__t">' + esc(x.name) + '</div><div class="row__m">' + ig(x.ig, x.followers, x.verified) + ' · ' + esc(x.city) + '</div></div><span class="cell small muted cell--r">' + ['₹5–8K', '₹8–15K', '₹8–15K', '₹15–25K', '₹5–8K', '₹8–15K', '₹8–15K', '₹5–8K'][i] + '</span></label>';
        }).join('') + '</div><p class="xs faint mt-s">Usual fee per video, from their application. Already on this brief: hidden.</p></div>' +
      '<div class="drawer__foot"><button class="btn" data-close>Cancel</button><button class="btn btn--primary" data-toast="added" data-close-after>Add 2 creators</button></div>';
  }
  function reviewDrawer(br, d) {
    var cr = creator(d.c);
    return B.drawerNav('Back to ' + br.title) +
      '<div class="drawer__head"><div><div class="xs faint">' + esc(br.title) + '</div><div class="h1" style="font-size:24px">' + esc(cr.name) + '’s video</div></div></div>' +
      '<div class="drawer__body"><div class="dsec"><div class="sample" style="aspect-ratio:9/16;max-width:240px;margin:0 auto">' + LOGO.drive + '<span>0:38 · sent today</span></div></div>' +
      '<div class="dsec"><div class="dsec__t">Your notes (the creator sees these)</div><textarea class="textarea" placeholder="What to change, if anything"></textarea></div>' +
      '<div class="dsec"><div class="dsec__t">Next</div><p class="small muted">Approving sends it to the brand. Once they approve it, it counts towards the campaign.</p></div></div>' +
      '<div class="drawer__foot"><button class="btn" data-toast="sent" data-close-after>Ask for changes</button><button class="btn btn--primary" data-toast="sent" data-wait data-close-after>Approve, send to brand</button></div>';
  }
  function pageBrief() {
    var f = briefById(Q.get('b') || 'b1'), c = f.c, br = f.b, b = brandOf(c);
    var tab = Q.get('tab') || 'creators', base = 'brief.html?b=' + br.id + '&tab=';
    var acc = accepted(br), placed = sum(acc, function (d) { return d.videos; }), cost = sum(acc, function (d) { return d.videos * d.fee; });
    var open = br.deals.filter(function (d) { return d.state === 'offered' || d.state === 'countered'; });
    var body = '';
    if (tab === 'creators') {
      body = '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.25fr) minmax(0,1fr) minmax(0,1.15fr) auto"><div class="lhead"><span>Creator</span><span>Deal</span><span>Where it is</span><span></span></div>' +
        br.deals.map(function (d) {
          var cr = creator(d.c), where, act = '';
          if (d.state === 'countered') { where = pill('accent', 'Asked ' + inr(d.ask) + ' a ' + unit(br, 1)) + '<div class="xs faint mt-xs">Answer by ' + esc(d.expires) + '</div>'; act = '<button class="btn btn--sm btn--primary" data-neg="' + d.c + '">Respond</button>'; }
          else if (d.state === 'offered') { where = pill('info', 'Offer sent') + '<div class="xs faint mt-xs">Waiting on them · ends ' + esc(d.expires) + '</div>'; act = '<button class="btn btn--sm" data-toast="remind">Remind</button>'; }
          else {
            var steps = ''; for (var i = 0; i < 5; i++) steps += '<i class="' + (i < d.step || d.step === 4 ? 'd' : i === d.step ? 'c' : '') + '"></i>';
            where = '<div class="steps" title="' + D.BRIEF_STEPS.join(' → ') + '">' + steps + '</div><div class="xs mt-xs ' + (d.late ? 'age--late' : 'faint') + '">' + esc(d.note || D.BRIEF_STEPS[d.step]) + '</div>';
            if (d.act) act = '<button class="btn btn--sm' + (d.act.indexOf('Review') === 0 ? ' btn--primary' : '') + '" ' + (d.act.indexOf('Review') === 0 ? 'data-review="' + d.c + '"' : d.act === 'Share script' ? 'data-toast="script" data-wait' : 'data-toast="sent"') + '>' + esc(d.act) + '</button>';
          }
          return '<div class="row"' + (d.state === 'countered' ? note(4) + ' style="background:var(--accent-wash)"' : '') + '><div class="row__main who">' + av(cr.name) + '<div style="min-width:0"><a class="row__t" href="creator.html?id=' + cr.id + '" style="display:block">' + esc(cr.name) + '</a><div class="row__m">' + ig(cr.ig, cr.followers) + '</div></div></div>' +
            '<span class="cell small">' + (d.state === 'accepted' ? dealCell(d, br) : '<span class="muted">' + dealCell(d, br) + '</span>') + '</span>' +
            '<div class="cell">' + where + '</div><span class="row__end">' + act + '</span></div>';
        }).join('') + '</div>' +
        '<p class="xs faint mt-s">Steps per creator: ' + D.BRIEF_STEPS.join(' → ') + '. BCN writes and shares the script. Agreement and payment are per campaign, on the campaign page.</p>';
    }
    if (tab === 'applied') {
      var page = +(Q.get('p') || 1), per = 10;
      var pool = D.creators.slice(10, 10 + (br.applied || 12));
      var shown = pool.slice((page - 1) * per, page * per);
      var asks = { 0: [11000, 'I shoot in two cafés and edit with captions. ₹11,000 covers a second location.'], 3: [10000, 'My Reels average 40K views; my usual fee is ₹10,000.'] };
      body = '<div class="filters"><input class="input input--search" type="search" placeholder="Search applicants"><select class="select"><option>Best match first</option><option>Most followers</option><option>Lowest ask first</option><option>Applied first</option></select><button class="chip" type="button" aria-pressed="true" data-press>Verified only</button></div>' +
        '<div class="list"' + note(5) + ' style="--cols:minmax(0,1.2fr) minmax(0,1.4fr) 80px auto"><div class="lhead"><span>Creator</span><span>Their answer to ' + inr(br.fee) + ' a Reel</span><span>Applied</span><span></span></div>' +
        shown.map(function (cr, i) {
          var a = asks[i];
          return '<div class="row"><div class="row__main who">' + av(cr.name) + '<div style="min-width:0"><a class="row__t" href="creator.html?id=' + cr.id + '" style="display:block">' + esc(cr.name) + '</a><div class="row__m">' + ig(cr.ig, cr.followers, cr.verified) + '</div></div></div>' +
            '<div class="cell">' + (a ? pill('accent', 'Asks ' + inr(a[0])) + '<div class="xs faint mt-xs" style="white-space:normal">“' + esc(a[1]) + '”</div>' : '<span class="small muted">Accepts ' + inr(br.fee) + '</span>') + '</div>' +
            '<span class="cell age"><span class="cell-k">Applied</span>' + ['Today', 'Today', '1 day', '1 day', '2 days'][i % 5] + '</span>' +
            '<span class="row__end row__end--wide"><button class="btn btn--sm btn--ghost" data-toast="pass">Pass</button><button class="btn btn--sm btn--primary" data-toast="offers">' + (a ? 'Answer' : 'Pick') + '</button></span></div>';
        }).join('') + B.pager(pool.length, page, per) + '</div>';
    }
    if (tab === 'brief') {
      body = '<div class="card card--pad"' + note(6) + '><dl class="facts">' +
        '<div class="fact"><dt>What to make</dt><dd>' + B.platforms(br.platforms) + ' ' + esc(br.format) + '</dd></div>' +
        '<div class="fact"><dt>Videos needed</dt><dd>' + br.videos + ', across creators</dd></div>' +
        '<div class="fact"><dt>Fee per video</dt><dd class="money">' + inr(br.fee) + ' <span class="faint" style="font-weight:400">to start</span></dd></div>' +
        '<div class="fact"><dt>Fee negotiable</dt><dd>' + (br.negotiable ? 'Yes, creators can counter' : 'No, accept or decline') + '</dd></div>' +
        '<div class="fact"><dt>Videos due</dt><dd>' + esc(br.due) + '</dd></div>' +
        '<div class="fact"><dt>Product</dt><dd>' + esc(br.product) + ', shipped by BCN</dd></div>' +
        '</dl><div class="dsec" style="margin-top:18px"><div class="dsec__t">The brief</div><p class="muted" style="max-width:62ch">Unbox the night serum on camera, show the texture on the back of your hand, and say in your own words how your skin felt the next morning. Under 45 seconds.</p></div>' +
        '<div class="dsec"><div class="dsec__t">Script</div><p class="small muted">Written by BCN, shared with each creator once the brand approves them. <a class="link" href="#" data-toast="script" data-wait>Share the script</a></p></div>' +
        '<div class="dsec"><div class="dsec__t">References</div><div class="contact"><a href="#">' + LOGO.instagram + ' instagram.com/reel/C9x…</a><a href="#">' + LOGO.drive + ' Brand guidelines.pdf</a></div></div></div>';
    }
    B.frame(
      B.head({ back: [c.name, 'campaign.html?c=' + c.id], note: 1, title: esc(br.title),
        sub: esc(b.name) + ' · ' + B.platforms(br.platforms) + ' ' + esc(br.format) + ' · ' + (br.mode === 'open' ? 'open to apply' : 'picked by BCN') + ' · ' + inr(br.fee) + ' a video to start' + (br.negotiable ? ', negotiable' : ', fixed') + ' · due ' + esc(br.due),
        actions: '<a class="btn" href="' + base + 'brief">Edit brief</a>' + (br.mode === 'open' ? '<button class="btn" data-toast="saved">Close applications</button>' : '') + '<button class="btn btn--primary" data-pick>Add creators</button>' }) +
      '<div class="stats"' + note(2) + '><div class="stat"><div class="stat__k">Videos placed</div><div class="stat__v">' + placed + ' <small>/ ' + br.videos + '</small></div><div class="stat__d">' + (br.videos - placed > 0 ? (br.videos - placed) + ' still to place' : 'All placed') + '</div></div>' +
        '<div class="stat"><div class="stat__k">Committed</div><div class="stat__v">' + inr(cost) + '</div><div class="stat__d">' + B.plural(acc.length, 'creator') + ' agreed</div></div>' +
        '<div class="stat' + (open.length ? ' stat--alert' : '') + '"><div class="stat__k">Offers open</div><div class="stat__v">' + open.length + '</div><div class="stat__d">' + (open.filter(function (d) { return d.state === 'countered'; }).length ? '1 counter-offer to answer' : 'Waiting on creators') + '</div></div>' +
        '<div class="stat"><div class="stat__k">Approved</div><div class="stat__v">' + sum(acc.filter(function (d) { return d.step === 4; }), function (d) { return d.videos; }) + ' <small>/ ' + placed + '</small></div><div class="stat__d">videos</div></div></div>' +
      B.tabs([['creators', 'Creators', base + 'creators', br.deals.length], ['applied', 'Applied', base + 'applied', br.applied || 12], ['brief', 'Brief', base + 'brief']], tab) + body);

    $$('[data-neg]').forEach(function (bt) { bt.addEventListener('click', function () { B.openDrawer(negDrawer(c, br, br.deals.filter(function (d) { return d.c === bt.getAttribute('data-neg'); })[0])); }); });
    $$('[data-review]').forEach(function (bt) { bt.addEventListener('click', function () { B.openDrawer(reviewDrawer(br, br.deals.filter(function (d) { return d.c === bt.getAttribute('data-review'); })[0])); }); });
    $$('[data-pick]').forEach(function (bt) { bt.addEventListener('click', function () { B.openDrawer(pickDrawer(br)); }); });
    var h = location.hash.slice(1);
    if (h.indexOf('neg-') === 0) { var d = br.deals.filter(function (x) { return x.c === h.slice(4); })[0]; if (d) B.openDrawer(negDrawer(c, br, d)); }
    if (h === 'pick') B.openDrawer(pickDrawer(br));
  }

  /* =====================================================================
     NEW CAMPAIGN: the campaign, then its briefs. Each creator gets their own deal.
     ===================================================================== */
  function pageNewCampaign() {
    var opt = function (t, on) { return '<button type="button" class="option" aria-pressed="' + (on ? 'true' : 'false') + '">' + t + '</button>'; };
    var deals = [['c13', 3, 8000], ['c17', 2, 10000], ['c9', 1, 9000]];
    var dealRows = deals.map(function (d) {
      var cr = creator(d[0]);
      return '<div class="row" data-deal><div class="row__main who">' + av(cr.name, 'av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(cr.name) + '</div><div class="row__m">' + ig(cr.ig) + '</div></div></div>' +
        '<span class="cell"><span class="cell-k">Videos</span><span class="stepper"><button type="button" aria-label="Fewer">−</button><span>' + d[1] + '</span><button type="button" aria-label="More">+</button></span></span>' +
        '<span class="cell"><span class="prefix"><span>₹</span><input class="input input--money" data-fee value="' + d[2].toLocaleString('en-IN') + '" aria-label="Fee per video"></span></span>' +
        '<span class="cell money cell--r" data-total>' + inr(d[1] * d[2]) + '</span><span class="row__end"><button class="btn btn--sm btn--ghost" type="button" data-toast="saved" aria-label="Remove">Remove</button></span></div>';
    }).join('');
    B.frame(
      B.head({ back: ['Campaigns', 'campaigns.html'], title: 'New campaign', sub: 'First the campaign: one brand, one budget, one deadline. Then its briefs: one per kind of video. Each creator on a brief gets their own offer.' }) +
      '<div class="grid2 grid2--wide"><div>' +
        '<section class="card formsec"' + note(1) + '><h2 class="formsec__t"><span class="stepn">1</span>The campaign</h2><p class="formsec__s">What the brand is buying, and who at BCN runs it.</p>' +
          '<div class="form-grid"><div class="field"><label class="label">Brand</label><select class="select"><option>Kora Skincare</option>' + D.brands.slice(1).map(function (b) { return '<option>' + esc(b.name) + '</option>'; }).join('') + '<option>Add a new brand…</option></select></div>' +
          '<div class="field"><label class="label">Campaign name</label><input class="input" value="Spring hydration drop"><div class="hint">The brand and creators see this.</div></div>' +
          '<div class="field"><label class="label">Run by</label><select class="select"><option>Nupur</option><option>Dhruv</option></select></div>' +
          '<div class="field"><label class="label">Videos needed by</label><input class="input" type="text" value="20 Dec 2026"></div></div>' +
          '<div class="form-grid"' + note(2) + '><div class="field"><label class="label">Budget for creators <i>(BCN only)</i></label><span class="prefix"><span>₹</span><input class="input" value="2,00,000"></span><div class="hint">The most all creator fees can add up to.</div></div>' +
          '<div class="field"><label class="label">Brand pays BCN <i>(BCN only, optional)</i></label><span class="prefix"><span>₹</span><input class="input" value="3,00,000"></span><div class="hint">So the campaign shows its margin.</div></div></div>' +
        '</section>' +
        '<section class="card formsec" id="brief"' + note(3) + '><h2 class="formsec__t"><span class="stepn">2</span>Brief: Hydration gel, 7-day diary</h2><p class="formsec__s">One kind of video. Need a different video (other product, other format)? Add another brief. Need different fees or video counts per creator? That’s set per creator, below.</p>' +
          '<div class="field"><label class="label">Brief title</label><input class="input" value="Hydration gel, 7-day diary"></div>' +
          '<div class="field"><label class="label">Format</label><div class="options">' + opt('Reel', true) + opt('Story') + opt('Short') + opt('Long video') + opt('Static post') + '</div></div>' +
          '<div class="field"><label class="label">Where it goes</label><div class="options">' + opt(LOGO.instagram + ' Instagram', true) + opt(LOGO.youtube + ' YouTube') + opt(LOGO.meta + ' Meta ads (the brand runs them)') + '</div></div>' +
          '<div class="field"><label class="label">How creators join</label><div class="tiles"' + note(4) + '><button type="button" class="tile" data-group="join" data-join="pick" aria-pressed="true"><b>BCN picks</b><span>You choose creators from the roster and send each one an offer: their number of videos, their fee.</span></button><button type="button" class="tile" data-group="join" data-join="open" aria-pressed="false"><b>Open to apply</b><span>Shown on Find work to matching creators at a fee you set. They apply, or suggest a fee with a reason. You pick.</span></button></div></div>' +
          '<div data-show="pick"' + note(5) + '><div class="split mb-s"><label class="label" style="margin:0">Creators and their offers</label><button type="button" class="btn btn--sm" data-pick>Pick from roster</button></div>' +
            '<div class="list" id="deals" style="--cols:minmax(0,1.3fr) 110px 120px 90px auto;box-shadow:none"><div class="lhead"><span>Creator</span><span>Videos</span><span>Fee per video</span><span class="r">Total</span><span></span></div>' + dealRows + '</div>' +
            '<div class="hint">Different creators, different counts and fees, on one brief. Each sees only their own offer. They have 48 hours to answer.</div></div>' +
          '<div data-show="open" hidden' + note(6) + '><div class="form-grid--3 form-grid"><div class="field"><label class="label">Videos needed</label><input class="input" value="5"></div><div class="field"><label class="label">Fee per video</label><span class="prefix"><span>₹</span><input class="input" value="7,000"></span></div><div class="field"><label class="label">Shown to</label><select class="select"><option>Beauty & skincare</option></select></div></div></div>' +
          '<div class="switchrow"><div><b>Creators can suggest a different fee</b><span>With a reason. You accept, counter, or keep your fee as final.</span></div><button type="button" class="toggle" aria-pressed="true" aria-label="Negotiable"></button></div>' +
          '<div class="form-grid mt-s"><div class="field"><label class="label">Product to ship</label><input class="input" value="Hydration gel, 50 ml"></div><div class="field"><label class="label">Videos due</label><input class="input" value="12 Dec 2026"></div></div>' +
          '<div class="field"><label class="label">The brief <i>(creators see this)</i></label><textarea class="textarea">Use the gel every morning for a week and film a short diary. Show the texture, say how your skin feels. Under 45 seconds.</textarea></div>' +
        '</section>' +
        '<button type="button" class="add" data-toast="saved">Add another brief</button>' +
      '</div>' +
      '<aside class="sticky"><div class="card card--pad"' + note(7) + '><div class="h2">Summary</div>' +
        '<dl class="kv small mt-s" style="grid-template-columns:minmax(0,1fr) auto"><dt>Budget for creators</dt><dd class="money">₹2,00,000</dd><dt>Offers on this brief</dt><dd class="money" id="sum-offers">' + inr(53000) + '</dd><dt>Left to spend</dt><dd class="money" id="sum-left">' + inr(147000) + '</dd><dt>Margin if all agree</dt><dd class="money" id="sum-margin">' + inr(247000) + '</dd></dl>' +
        '<div class="divider"></div><div class="h2" style="font-size:13.5px">When you make it live</div><ul class="small muted" style="padding-left:18px;margin:10px 0 16px;display:grid;gap:8px"><li>Kora sees the campaign in their portal.</li><li>3 creators get an offer by email, with 48 hours to answer.</li><li>Nothing is committed until a creator accepts.</li></ul>' +
        '<button class="btn btn--primary btn--block" data-toast="live" data-wait data-go="campaign.html">Make live and send offers</button><button class="btn btn--ghost btn--block mt-s" data-toast="draft">Save as draft</button></div></aside></div>');

    function recalc() {
      var tot = 0;
      $$('[data-deal]').forEach(function (r) {
        var v = +r.querySelector('.stepper span').textContent, f = +r.querySelector('[data-fee]').value.replace(/[^0-9]/g, '') || 0;
        r.querySelector('[data-total]').textContent = inr(v * f); tot += v * f;
      });
      $('#sum-offers').textContent = inr(tot); $('#sum-left').textContent = inr(200000 - tot); $('#sum-margin').textContent = inr(300000 - tot);
    }
    $('#deals').addEventListener('step', recalc);
    $('#deals').addEventListener('input', recalc);
    $$('[data-join]').forEach(function (t) { t.addEventListener('click', function () { var j = t.getAttribute('data-join'); $$('[data-show]').forEach(function (s) { s.hidden = s.getAttribute('data-show') !== j; }); if (window.PROTO) PROTO.refresh(); }); });
    $$('[data-pick]').forEach(function (bt) { bt.addEventListener('click', function () { B.openDrawer(pickDrawer({ title: 'the brief' })); }); });
    if (Q.get('join') === 'open') $('[data-join="open"]').click();
  }

  /* =====================================================================
     CREATORS: applications and roster
     ===================================================================== */
  function appDrawer(a) {
    var i = D.applications.indexOf(a), n = D.applications.length;
    var prev = D.applications[(i - 1 + n) % n], next = D.applications[(i + 1) % n];
    return B.drawerNav('Back to applications', '<span class="pos"' + note(8) + '>' + (i + 1) + ' of ' + n + ' <button class="btn btn--sm btn--ghost" data-app-go="' + prev.id + '" aria-label="Previous applicant">‹ Prev</button><button class="btn btn--sm btn--ghost" data-app-go="' + next.id + '" aria-label="Next applicant">Next ›</button></span>') +
      '<div class="drawer__head"><div class="who">' + av(a.name, 'av--lg') + '<div><div class="h1" style="font-size:24px">' + esc(a.name) + '</div><div class="small muted">' + esc(a.city) + ' · ' + esc(a.gender) + ' · ' + esc(a.age_group) + '</div><div class="mt-xs">' + ig(a.ig, a.followers, a.verified) + '</div></div></div></div>' +
      '<div class="drawer__body">' +
        '<div class="dsec"' + note(5) + '><div class="dsec__t">Instagram' + (a.verified ? ', read from Instagram' : ', as typed by them') + '</div>' +
          (a.verified ? '<div class="igstats"><div><b>' + kfmt(a.followers) + '</b><span>Followers</span></div><div><b>' + kfmt(Math.round(a.followers * 2.7)) + '</b><span>Reach, 28 days</span></div><div><b>4.1%</b><span>Engagement</span></div><div><b>' + kfmt(Math.round(a.followers * 0.31)) + '</b><span>Avg views</span></div></div><p class="xs faint mt-s">Audience: 71% women · 62% aged 18 to 34 · top cities Mumbai, Pune, Delhi</p>' : '<p class="small muted">Not verified. Followers: ' + kfmt(a.followers) + ' (typed in). They can verify once approved.</p>') +
        '</div>' +
        '<div class="dsec"' + note(6) + '><div class="dsec__t">What they make</div><div class="tags">' + a.cats.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div><div class="small muted mt-s">Speaks ' + a.langs.join(', ') + '</div><p class="mt-s">' + esc(a.bio) + '</p></div>' +
        '<div class="dsec"><div class="dsec__t">Sample work</div><div class="samples">' + a.samples.map(function (s) { return '<a class="sample" href="#" target="_blank">' + LOGO[s[0]] + '<span>' + esc(s[1]) + '</span></a>'; }).join('') + '</div></div>' +
        '<div class="dsec"><div class="dsec__t">How they shoot</div><dl class="kv"><dt>Where</dt><dd>' + esc(a.setup) + '</dd><dt>Kit</dt><dd>' + esc(a.kit) + '</dd><dt>Turnaround</dt><dd>' + esc(a.turnaround) + '</dd><dt>Usual fee</dt><dd>' + esc(a.rate) + ' a video</dd></dl></div>' +
        '<div class="dsec"><div class="dsec__t">Contact</div>' + B.contact({ email: a.email, phone: a.phone }) + '</div>' +
        '<div class="dsec"><div class="dsec__t">Application</div><dl class="kv"><dt>Sent</dt><dd>' + esc(a.submitted) + ' (' + esc(a.age).toLowerCase() + ')</dd><dt>Heard about us</dt><dd>' + esc(a.referred) + '</dd></dl></div>' +
      '</div>' +
      '<div class="drawer__foot"' + note(7) + '><button class="btn btn--danger" data-toast="reject" data-close-after>Reject</button><a class="btn" href="#" data-toast="saved">Edit</a><button class="btn btn--primary" data-toast="approve" data-wait data-close-after>Approve</button></div>';
  }
  var STEPS_F = [0, 1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
  function pageCreators() {
    var tab = Q.get('tab') || 'applications';
    var body = '';
    if (tab === 'applications') {
      body = '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.3fr) minmax(0,1.3fr) 90px auto"><div class="lhead"><span>Applicant</span><span>Instagram</span><span>Waiting</span><span></span></div>' +
        D.applications.map(function (a) {
          return '<div class="row row--click" data-app="' + a.id + '"><div class="row__main who">' + av(a.name) + '<div style="min-width:0"><div class="row__t">' + esc(a.name) + '</div><div class="row__m">' + esc(a.city) + ' · ' + esc(a.cats[0]) + (a.cats.length > 1 ? ' +' + (a.cats.length - 1) : '') + '</div></div></div>' +
            '<span class="cell">' + ig(a.ig, a.followers, a.verified) + '</span>' +
            '<span class="cell age' + (a.late ? ' age--late' : '') + '"><span class="cell-k">Waiting</span>' + esc(a.age) + '</span>' +
            '<span class="row__end row__end--wide"' + (a.id === 'a1' ? note(4) : '') + '><button class="btn btn--sm btn--ghost" data-open="' + a.id + '">Details</button><button class="btn btn--sm btn--danger" data-toast="reject">Reject</button><button class="btn btn--sm btn--primary" data-toast="approve" data-wait>Approve</button></span></div>';
        }).join('') + B.pager(D.applications.length, 1, 10) + '</div>' +
        '<p class="xs faint mt-s">Approve sends the set-up email after 6 seconds, so Undo really undoes it.</p>';
    } else {
      body = '<div class="filters"' + note(5) + '><input class="input input--search" id="q" type="search" placeholder="Name or @handle">' +
        '<select class="select" id="cat"><option value="">Any category</option>' + D.CATS.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<select class="select" id="city"><option value="">Any city</option>' + D.CITIES.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<select class="select" id="lang"><option value="">Any language</option>' + D.LANGS.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<div class="range"' + note(6) + '><span class="range__label">Followers <b id="flabel">Any</b></span><div class="range__track"><div class="range__fill" id="ffill"></div><input type="range" id="fmin" min="0" max="9" value="0" aria-label="Fewest followers"><input type="range" id="fmax" min="0" max="9" value="9" aria-label="Most followers"></div></div>' +
        '<button class="chip" type="button" id="ver" aria-pressed="false">Verified only</button></div>' +
        '<div class="list"' + note(7) + ' style="--cols:minmax(0,1.3fr) minmax(0,1.2fr) minmax(0,1fr) 90px 90px"><div class="lhead"><span>Creator</span><span>Instagram</span><span>Makes</span><span>Campaigns</span><span>Active</span></div><div class="list__body" id="rows"></div><div id="pg"></div></div>';
    }
    B.frame(
      B.head({ title: 'Creators', sub: tab === 'applications' ? 'New applications, oldest first. Open one for everything they sent.' : 'Everyone approved. Filter to find creators for a brief; your filters stay when you come back.', note: 1,
        actions: '<button class="btn" data-toast="saved">Import a list</button><button class="btn" data-toast="saved">Add a creator</button>' }) +
      B.tabs([['applications', 'Applications', '?tab=applications', D.applications.length], ['roster', 'Roster', '?tab=roster', D.creators.length]], tab, 2) + body);

    if (tab === 'applications') {
      var open = function (id) { var a = byId(D.applications, id); if (a) B.openDrawer(appDrawer(a)); };
      $$('[data-app]').forEach(function (r) { r.addEventListener('click', function (e) { if (e.target.closest('[data-toast]')) return; open(r.getAttribute('data-app')); }); });
      document.addEventListener('click', function (e) { var g = e.target.closest('[data-app-go]'); if (g) open(g.getAttribute('data-app-go')); });
      if (location.hash) open(location.hash.slice(1));
      return;
    }
    // Filters live in the address, so Back from a creator returns to the same page of the same search.
    var st = { page: +(Q.get('p') || 1), q: Q.get('q') || '', cat: Q.get('cat') || '', city: Q.get('city') || '', lang: Q.get('lang') || '', min: +(Q.get('min') || 0), max: +(Q.get('max') || 9), ver: Q.get('ver') === '1' };
    $('#q').value = st.q; $('#cat').value = st.cat; $('#city').value = st.city; $('#lang').value = st.lang; $('#fmin').value = st.min; $('#fmax').value = st.max; $('#ver').setAttribute('aria-pressed', String(st.ver));
    function label() { var a = STEPS_F[st.min], b = STEPS_F[st.max]; if (st.min === 0 && st.max === 9) return 'Any'; if (st.max === 9) return kfmt(a) + '+'; if (st.min === 0) return 'Up to ' + kfmt(b); return kfmt(a) + ' – ' + kfmt(b); }
    function draw() {
      var list = D.creators.filter(function (c) {
        return (!st.q || (c.name + ' ' + c.ig).toLowerCase().indexOf(st.q.toLowerCase()) > -1) && (!st.cat || c.cats.indexOf(st.cat) > -1) && (!st.city || c.city === st.city) && (!st.lang || c.langs.indexOf(st.lang) > -1) &&
          c.followers >= STEPS_F[st.min] && (st.max === 9 || c.followers <= STEPS_F[st.max]) && (!st.ver || c.verified);
      });
      var per = 10, pages = Math.max(1, Math.ceil(list.length / per)); if (st.page > pages) st.page = pages;
      $('#rows').innerHTML = list.slice((st.page - 1) * per, st.page * per).map(function (c) {
        return '<div class="row row--click" data-href="creator.html?id=' + c.id + '"><div class="row__main who">' + av(c.name) + '<div style="min-width:0"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + esc(c.city) + ' · ' + c.langs.join(', ') + '</div></div></div>' +
          '<span class="cell">' + ig(c.ig, c.followers, c.verified) + '</span><span class="cell small muted hide-m">' + c.cats.join(', ') + '</span><span class="cell small muted"><span class="cell-k">Campaigns</span>' + c.campaigns + '</span><span class="cell small faint hide-m">' + esc(c.lastActive) + '</span></div>';
      }).join('') || '<div class="empty">No creators match. Widen the followers range or clear a filter.</div>';
      $('#pg').innerHTML = B.pager(list.length, st.page, per);
      $('#flabel').textContent = label();
      $('#ffill').style.left = (st.min / 9 * 100) + '%'; $('#ffill').style.right = (100 - st.max / 9 * 100) + '%';
      $$('#pg [data-page]').forEach(function (b) { b.addEventListener('click', function () { st.page = +b.getAttribute('data-page'); draw(); }); });
      var p = new URLSearchParams({ tab: 'roster' }); ['q', 'cat', 'city', 'lang'].forEach(function (k) { if (st[k]) p.set(k, st[k]); }); if (st.min) p.set('min', st.min); if (st.max !== 9) p.set('max', st.max); if (st.ver) p.set('ver', '1'); if (st.page > 1) p.set('p', st.page);
      try { history.replaceState(null, '', '?' + p.toString() + location.hash); } catch (e) {}
      if (window.PROTO) PROTO.refresh();
    }
    $('#q').addEventListener('input', function (e) { st.q = e.target.value; st.page = 1; draw(); });
    ['cat', 'city', 'lang'].forEach(function (k) { $('#' + k).addEventListener('change', function (e) { st[k] = e.target.value; st.page = 1; draw(); }); });
    $('#fmin').addEventListener('input', function (e) { st.min = Math.min(+e.target.value, st.max - 1); e.target.value = st.min; st.page = 1; draw(); });
    $('#fmax').addEventListener('input', function (e) { st.max = Math.max(+e.target.value, st.min + 1); e.target.value = st.max; st.page = 1; draw(); });
    $('#ver').addEventListener('click', function (e) { st.ver = !st.ver; e.currentTarget.setAttribute('aria-pressed', String(st.ver)); st.page = 1; draw(); });
    draw();
  }

  /* =====================================================================
     CREATOR PROFILE
     ===================================================================== */
  function pageCreator() {
    var c = creator(Q.get('id') || 'c1') || D.creators[0];
    var tab = Q.get('tab') || 'profile', base = 'creator.html?id=' + c.id + '&tab=';
    var body = '';
    if (tab === 'profile') {
      body = '<div class="grid2"><div>' +
        '<section class="card card--pad"' + note(2) + '><div class="split" style="margin-bottom:12px"><div class="dsec__t" style="margin:0">Instagram</div><span class="xs faint">' + LOGO.meta + ' Read from Instagram, updated Monday</span></div>' +
          '<div class="igstats"><div><b>' + kfmt(c.followers) + '</b><span>Followers</span></div><div><b>' + kfmt(Math.round(c.followers * 2.4)) + '</b><span>Reach, 28 days</span></div><div><b>3.8%</b><span>Engagement</span></div><div><b>' + kfmt(Math.round(c.followers * 0.28)) + '</b><span>Avg views</span></div></div>' +
          '<div class="form-grid mt"><div><div class="xs faint">Audience</div><div class="small mt-xs">68% women · 32% men</div><div class="small">Mostly 18 to 34</div></div><div><div class="xs faint">Top cities</div><div class="small mt-xs">Mumbai 24% · Pune 11% · Delhi 9%</div></div></div></section>' +
        '<section class="card card--pad mt"><div class="dsec__t">Sample work</div><div class="samples">' + [['instagram', 'Reel · serum review'], ['instagram', 'Reel · for Kora'], ['youtube', 'Short · routine']].map(function (s) { return '<a class="sample" href="#">' + LOGO[s[0]] + '<span>' + s[1] + '</span></a>'; }).join('') + '</div></section>' +
        '</div><aside>' +
        '<section class="card card--pad"' + note(3) + '><div class="dsec__t">Details</div><dl class="kv small"><dt>Makes</dt><dd>' + c.cats.join(', ') + '</dd><dt>Languages</dt><dd>' + c.langs.join(', ') + '</dd><dt>Shoots</dt><dd>At home, natural light</dd><dt>Kit</dt><dd>iPhone 15, ring light</dd><dt>Turnaround</dt><dd>3 to 5 days</dd><dt>Usual fee</dt><dd>₹8,000 – ₹15,000 a video</dd><dt>Agreed with BCN</dt><dd>₹6,000 – ₹9,000 a video, last 3 deals</dd></dl></section>' +
        '<section class="card card--pad mt"><div class="dsec__t">Contact</div>' + B.contact({ email: c.name.toLowerCase().replace(' ', '.') + '@gmail.com', phone: '+91 98201 4' + c.id.slice(1).padStart(4, '0') }) + '</section>' +
        '<section class="card card--pad mt"' + note(4) + '><div class="dsec__t">Ready to be paid</div><div class="checks">' + B.check(true, 'Creator agreement signed, v3') + B.check(true, 'PAN and legal name') + B.check(true, 'Address') + B.check(true, 'Bank account, unchanged since March') + '</div><p class="xs faint mt-s">Bank and PAN details are visible to owners only, on Payments.</p></section>' +
        '</aside></div>';
    } else if (tab === 'deals') {
      body = '<div class="list"' + note(5) + ' style="--cols:minmax(0,1.4fr) minmax(0,1.2fr) minmax(0,1fr) 130px"><div class="lhead"><span>Campaign and brief</span><span>Deal</span><span>How it was agreed</span><span>Status</span></div>' + [['Winter glow launch', 'Night serum unboxing', 2, 7000, 'Countered once, from ₹6,000', ['ok', 'Approved']], ['Winter glow launch', 'Morning routine', 2, 9000, 'Accepted the offer', ['warn', 'In production']], ['Snack-time minis', 'Tiffin box hacks', 1, 10000, 'Accepted the offer', ['ok', 'Paid']]].map(function (r) {
        return '<a class="row" href="campaign.html?c=kora-winter"><div class="row__main"><div class="row__t">' + r[0] + '</div><div class="row__m">' + r[1] + '</div></div><span class="cell small">' + B.deal(r[2], r[3], r[2] === 1 ? 'Reel' : 'Reels') + '</span><span class="cell small muted">' + r[4] + '</span><span class="cell">' + pill(r[5][0], r[5][1]) + '</span></a>';
      }).join('') + '</div>';
    } else {
      body = '<div class="list" style="--cols:minmax(0,1.5fr) 110px minmax(0,1fr)"><div class="lhead"><span>Campaign</span><span class="r">Amount</span><span>Status</span></div><div class="row"><div class="row__main"><div class="row__t">Snack-time minis</div><div class="row__m">Invoice AK-009 · Nimbu Foods</div></div><span class="money cell--r">' + inr(10000) + '</span><span class="small muted">Paid 20 Oct · UTR 2290 1182 6630</span></div><div class="row"><div class="row__main"><div class="row__t">Winter glow launch</div><div class="row__m">Not invoiced yet · Kora Skincare</div></div><span class="money cell--r">' + inr(32000) + '</span><span class="small muted">2 videos still to make</span></div></div>';
    }
    B.frame(
      B.head({ back: ['Roster', 'creators.html?tab=roster'], note: 1,
        pre: '<div class="who" style="margin-bottom:14px">' + av(c.name, 'av--lg') + '<div>' + ig(c.ig, c.followers, c.verified) + '<div class="small muted mt-xs">' + esc(c.city) + ' · on BCN since ' + esc(c.joined) + '</div></div></div>',
        title: esc(c.name), actions: '<a class="btn" href="#" data-toast="saved">Edit</a><a class="btn" href="#" data-toast="sent">Message</a><a class="btn btn--primary" href="brief.html?b=b1#pick">Add to a brief</a>' }) +
      B.tabs([['profile', 'Profile', base + 'profile'], ['deals', 'Deals', base + 'deals', 3], ['payments', 'Payments', base + 'payments', 2]], tab) + body);
  }

  /* =====================================================================
     BRANDS and LEADS
     ===================================================================== */
  function leadDrawer(l) {
    return B.drawerNav('Back to leads', '<span class="pos">Received ' + esc(l.when) + '</span>') +
      '<div class="drawer__head"><div><div class="h1" style="font-size:24px">' + esc(l.company) + '</div><div class="small muted">' + esc(l.person) + '</div></div>' + (l.status ? pill('', 'Contacted') : pill('accent', 'New')) + '</div>' +
      '<div class="drawer__body"><div class="dsec"><div class="dsec__t">What they want</div><dl class="kv"><dt>Looking for</dt><dd>' + esc(l.want) + '</dd><dt>Budget</dt><dd>' + esc(l.budget) + '</dd></dl><p class="mt-s">“' + esc(l.message) + '”</p></div>' +
      '<div class="dsec"><div class="dsec__t">Contact</div>' + B.contact({ email: l.email, phone: l.phone, web: l.web }) + '</div>' +
      '<div class="dsec"><div class="dsec__t">Notes</div><textarea class="textarea" placeholder="Call notes, next step"></textarea></div></div>' +
      '<div class="drawer__foot"><button class="btn btn--ghost" data-toast="saved" data-close-after>Not a fit</button><button class="btn" data-toast="contacted">Mark contacted</button><button class="btn btn--primary" data-toast="convert" data-wait data-close-after>Make them a brand</button></div>';
  }
  function pageBrands() {
    var tab = Q.get('tab') || 'brands', body = '';
    var spent = { kora: 258000, brew: 39000, hearth: 28000, nimbu: 82000, vayu: 96000, pebble: 0 };
    if (tab === 'brands') {
      body = '<div class="filters"><input class="input input--search" type="search" placeholder="Search brands"><select class="select"><option>Any status</option><option>Active</option><option>Signed up, to activate</option></select></div>' +
        '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.3fr) minmax(0,1.3fr) 140px 110px 190px"><div class="lhead"><span>Brand</span><span>Contact</span><span>Campaigns</span><span class="r">Spent</span><span class="end">Status</span></div>' +
        D.brands.map(function (b) {
          var cs = D.campaigns.filter(function (c) { return c.brand === b.id; });
          var live = cs.filter(function (c) { return ['casting', 'production', 'payments'].indexOf(c.phase) > -1; }).length;
          var end = b.status === 'to_activate' ? pill('accent', 'Signed up') + '<button class="btn btn--sm btn--primary" data-toast="activate" data-wait>Activate</button>' : pill('ok', 'Active');
          return '<div class="row row--click" data-href="brand.html?b=' + b.id + '"><div class="row__main who">' + av(b.name, 'av--b') + '<div style="min-width:0"><div class="row__t">' + esc(b.name) + '</div><div class="row__m">' + esc(b.city) + ' · since ' + esc(b.since) + '</div></div></div>' +
            '<div class="cell hide-m"><div class="small">' + esc(b.person) + '</div><div class="xs faint">' + esc(b.email) + '</div></div>' +
            '<span class="cell small"><span class="cell-k">Campaigns</span>' + (cs.length ? (live ? live + ' live · ' : '') + cs.length + ' total' : '<span class="faint">None yet</span>') + '</span><span class="cell small money cell--r hide-m">' + inr(spent[b.id]) + '</span>' +
            '<span class="row__end">' + end + '</span></div>';
        }).join('') + B.pager(D.brands.length, 1, 10) + '</div>';
    } else {
      body = '<div class="list"' + note(4) + ' style="--cols:minmax(0,1.2fr) minmax(0,1.3fr) 130px 90px 110px"><div class="lhead"><span>Company</span><span>Wants</span><span>Budget</span><span>Received</span><span class="end">Status</span></div>' +
        D.leads.map(function (l) {
          return '<div class="row row--click" data-lead="' + l.id + '"><div class="row__main"><div class="row__t">' + esc(l.company) + '</div><div class="row__m">' + esc(l.person) + '</div></div><span class="cell small muted">' + esc(l.want) + '</span><span class="cell small"><span class="cell-k">Budget</span>' + esc(l.budget) + '</span><span class="cell age' + (l.late ? ' age--late' : '') + '">' + esc(l.age) + '</span><span class="row__end">' + (l.status ? pill('', 'Contacted') : pill('accent', 'New')) + '</span></div>';
        }).join('') + '</div><p class="xs faint mt-s">Leads come from the form on the brands page. New ones also show in To do.</p>';
    }
    B.frame(B.head({ title: 'Brands', sub: tab === 'brands' ? 'Brands with a login, and their campaigns.' : 'Enquiries from the website. Make one a brand when they say yes.', note: 1, actions: '<button class="btn btn--primary" data-toast="saved">Add a brand</button>' }) +
      B.tabs([['brands', 'Brands', '?tab=brands', D.brands.length], ['leads', 'Leads', '?tab=leads', D.leads.length]], tab, 2) + body);
    $$('[data-lead]').forEach(function (r) { r.addEventListener('click', function () { B.openDrawer(leadDrawer(byId(D.leads, r.getAttribute('data-lead')))); }); });
    var h = location.hash.slice(1); if (h && byId(D.leads, h)) B.openDrawer(leadDrawer(byId(D.leads, h)));
  }

  function pageBrand() {
    var b = byId(D.brands, Q.get('b') || 'kora') || D.brands[0];
    var cs = D.campaigns.filter(function (c) { return c.brand === b.id; });
    B.frame(
      B.head({ back: ['Brands', 'brands.html'], note: 1, pre: '<div style="margin-bottom:12px">' + av(b.name, 'av--lg av--b') + '</div>', title: esc(b.name), sub: esc(b.person) + ' · ' + esc(b.city) + ' · with BCN since ' + esc(b.since),
        actions: '<a class="btn" href="#" data-toast="saved">Edit</a><a class="btn btn--primary" href="new-campaign.html">New campaign</a>' }) +
      '<div class="stats"' + note(2) + '><div class="stat"><div class="stat__k">Live campaigns</div><div class="stat__v">' + cs.filter(function (c) { return c.phase !== 'completed' && c.phase !== 'requested'; }).length + '</div></div><div class="stat"><div class="stat__k">All campaigns</div><div class="stat__v">3</div></div><div class="stat"><div class="stat__k">Videos approved</div><div class="stat__v">26</div></div><div class="stat"><div class="stat__k">Spent with creators</div><div class="stat__v">' + inr(258000) + '</div></div></div>' +
      '<div class="grid2"><section><div class="sechead"><h2 class="h2">Campaigns</h2></div><div class="list"' + note(3) + ' style="--cols:minmax(0,1.5fr) 150px minmax(0,1fr)">' +
        cs.concat([{ id: 'nimbu-snack', name: 'Monsoon skin reset', phase: 'completed', done: '28 Aug' }]).map(function (c) {
          var s = c.briefs ? stats(c) : { approved: 8, videos: 8, paid: 8, nCreators: 8 };
          return '<a class="row" href="campaign.html?c=' + c.id + '"><div class="row__main"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + s.approved + ' of ' + s.videos + ' videos · ' + s.paid + ' of ' + s.nCreators + ' paid</div></div><span class="row__side">' + phasePill(c.phase) + '</span><div class="cell hide-m">' + bar(s.approved, s.videos) + '</div></a>';
        }).join('') +
      '</div></section><aside><div class="sechead"><h2 class="h2">Contact</h2></div><div class="card card--pad">' + B.contact(b) + '</div>' +
        '<div class="sechead"><h2 class="h2">Logins</h2></div><div class="card card--pad"' + note(4) + '><div class="split small"><span>' + esc(b.person) + '<br><span class="faint">' + esc(b.email) + '</span></span>' + pill('ok', 'Active') + '</div><div class="xs faint mt-s">Last logged in today</div><button class="btn btn--sm mt-s" data-toast="sent">Send a password reset</button></div></aside></div>');
  }

  /* =====================================================================
     PAYMENTS: check and pay, and see the money any day
     ===================================================================== */
  function invoicePaper(p) {
    var cr = creator(p.c), cp = camp(p.camp);
    var lines = []; cp.briefs.forEach(function (br) { br.deals.forEach(function (d) { if (d.c === p.c && d.state === 'accepted') lines.push([br.title + ' (' + cp.name + ')', d.videos, d.fee]); }); });
    return '<div class="paper"><div class="paper__top"><div><b>' + esc(cr.name) + '</b><br>' + esc(cr.city) + ', India<br><span class="faint">PAN</span> ' + esc(p.pan || 'ABCDE1234F') + '<br>' + esc(cr.name.toLowerCase().replace(' ', '.')) + '@gmail.com</div><div><div class="paper__title">INVOICE</div><div class="paper__no"># ' + esc(p.inv) + '</div></div></div>' +
      '<div class="paper__top" style="margin-top:14px"><div><span class="faint">Bill to</span><br><b>Blackcoffee Media LLP</b><br>Worli, Mumbai, Maharashtra 400030<br><span class="faint">GSTIN</span> 27AAWFB6934C1Z6</div><dl class="paper__meta"><dt>Date</dt><dd>' + esc(p.got) + ' 2026</dd><dt>Payment terms</dt><dd>Bank transfer</dd></dl></div>' +
      '<div class="paper__due"><span>Balance due</span><span>' + inr(p.amount) + '.00</span></div>' +
      '<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + lines.map(function (l) { return '<tr><td><b>' + esc(l[0]) + '</b></td><td class="r">' + l[1] + '</td><td class="r">' + inr(l[2]) + '</td><td class="r">' + inr(l[1] * l[2]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<dl class="paper__tot"><dt>Subtotal</dt><dd>' + inr(p.amount) + '</dd><dt>Tax (not GST registered)</dt><dd>₹0</dd><dt class="big">Total</dt><dd class="big">' + inr(p.amount) + '</dd></dl>' +
      '<div class="paper__foot"><div><b>Pay to</b><br>' + esc(p.bank || '') + '<br>Account holder: ' + esc(cr.name) + '</div><div>Made on blackcoffee network from the creator’s saved details. The creator confirmed it as a true invoice.</div></div></div>';
  }
  function payDrawer(p, i, n) {
    var cr = creator(p.c), cp = camp(p.camp);
    return B.drawerNav('Back to payments', '<span class="pos">' + (i + 1) + ' of ' + n + ' to pay</span>') +
      '<div class="drawer__head"><div><div class="xs faint">' + esc(cp.name) + ' · ' + esc(brandOf(cp).name) + '</div><div class="h1" style="font-size:24px">' + inr(p.amount) + ' to ' + esc(cr.name) + '</div></div></div>' +
      '<div class="drawer__body"><div class="dsec"' + note(6) + '><div class="split"><div class="dsec__t" style="margin:0">Invoice ' + esc(p.inv) + '</div><a class="link small" href="#">Download PDF</a></div><div class="mt-s">' + invoicePaper(p) + '</div></div>' +
      '<div class="dsec"' + note(7) + '><div class="dsec__t">Checked by the platform</div><div class="checks">' + B.check(true, 'Amount matches the agreed deals, ' + inr(p.amount)) + B.check(true, 'Every video approved by the brand') + B.check(true, 'PAN matches the creator’s profile') + B.check(true, 'Invoice number not used before by this creator') + (p.bankNew ? B.check('bad', '<b>Bank details changed on ' + esc(p.bankSince) + '.</b> Confirm with Tara by phone before paying.') : B.check(true, 'Bank details unchanged since ' + esc(p.bankSince))) + '</div></div>' +
      '<div class="dsec"' + note(8) + '><div class="dsec__t">Pay</div><div class="tiles"><button type="button" class="tile" aria-pressed="true" data-group="pm"><b>Bank transfer</b><span>Pay from the bank, then record it here.</span></button><button type="button" class="tile is-off" aria-pressed="false" disabled style="opacity:.55"><b>Payouts</b><span>Pay from here in one tap. Coming later.</span></button></div>' +
        '<dl class="kv mt"><dt>To (owners only)</dt><dd>' + esc(p.bank) + '</dd><dt>Account holder</dt><dd>' + esc(cr.name) + '</dd></dl>' +
        '<div class="form-grid mt"><div class="field"><label class="label">Paid on</label><input class="input" value="14 Nov 2026"></div><div class="field"><label class="label">UTR</label><input class="input" placeholder="e.g. 3341 0912 7781"></div></div><div class="hint" style="margin-top:-8px">The creator gets the UTR in their payment email.</div></div></div>' +
      '<div class="drawer__foot"><button class="btn" data-toast="returned" data-close-after>Send back</button><button class="btn btn--primary" data-toast="paid" data-wait data-close-after>Mark as paid</button></div>';
  }
  function pagePayments() {
    var tab = Q.get('tab') || 'to_pay';
    var st = function (s) { return D.payments.filter(function (p) { return s.indexOf(p.state) > -1; }); };
    var sets = { to_pay: st(['to_pay']), waiting: st(['waiting', 'returned', 'working']), paid: st(['paid']) };
    var amt = function (l) { return sum(l, function (p) { return p.amount; }); };
    var toPay = st(['to_pay']);
    var body = '';
    if (tab === 'reports') {
      var total = sum(D.months, function (m) { return m[1]; });
      body = '<div class="grid2 grid2--wide"><div class="card card--pad"' + note(9) + '><div class="split mb-s"><div><div class="h2">Paid to creators each month</div><div class="xs faint mt-xs">April to November 2026 · ' + inr(total) + ' in all</div></div><span class="xs faint">Hover a month for its total</span></div>' + B.columns('pay-chart', D.months, { h: 220, label: 'Paid to creators per month' }) + '</div>' +
        '<div class="card card--pad"><div class="h2">This financial year</div><dl class="kv small mt-s" style="grid-template-columns:minmax(0,1fr) auto"><dt>Paid to creators</dt><dd class="money">' + inr(total) + '</dd><dt>Invoices paid</dt><dd>59</dd><dt>Average per video</dt><dd>' + inr(9300) + '</dd><dt>Invoice in → paid</dt><dd>4.2 days on average</dd><dt>Waiting longest</dt><dd>Vikram Rao, 6 days to invoice</dd></dl><button class="btn btn--block mt" data-toast="csv">Download for the accountant (CSV)</button></div></div>' +
        '<div class="sechead"><h2 class="h2">By brand</h2><span class="xs faint">This financial year</span></div>' +
        '<div class="list"' + note(10) + ' style="--cols:minmax(0,1.4fr) 100px 100px 90px minmax(0,1fr) 110px"><div class="lhead"><span>Brand</span><span class="r">Campaigns</span><span class="r">Creators</span><span class="r">Videos</span><span>Share</span><span class="r">Paid</span></div>' +
        D.byBrand.map(function (r) { return '<div class="row"><div class="row__main who">' + av(r[0], 'av--b av--sm') + '<div class="row__t">' + esc(r[0]) + '</div></div><span class="cell small cell--r"><span class="cell-k">Campaigns</span>' + r[1] + '</span><span class="cell small cell--r"><span class="cell-k">Creators</span>' + r[2] + '</span><span class="cell small cell--r hide-m">' + r[3] + '</span><div class="cell hide-m">' + bar(r[4], 258000, true) + '</div><span class="cell money cell--r">' + inr(r[4]) + '</span></div>'; }).join('') + '</div>';
    } else {
      var list = sets[tab];
      var rows = list.map(function (p, i) {
        var cr = creator(p.c), cp = camp(p.camp);
        var status = { to_pay: '<span class="small">' + esc(p.inv) + '<span class="faint"> · in ' + esc(p.got) + '</span></span>' + (p.bankNew ? '<div class="xs" style="color:var(--bad);font-weight:600">Bank details changed ' + esc(p.bankSince.replace(' 2026', '')) + '</div>' : ''), returned: pill('bad', 'Sent back') + '<div class="xs faint mt-xs">' + esc(p.why) + '</div>', waiting: (p.missing ? pill('bad', 'Can’t invoice yet') + '<div class="xs faint mt-xs">Videos approved ' + esc(p.since) + ' · ' + esc(p.missing) + '</div>' : pill('warn', 'Can invoice now') + '<div class="xs faint mt-xs">Since ' + esc(p.since) + '</div>'), working: '<span class="small muted">' + esc(p.left) + '</span>', paid: '<span class="small muted">' + esc(p.paid) + ' · UTR ' + esc(p.utr) + '</span>' }[p.state];
        var act = { to_pay: '<button class="btn btn--sm btn--primary" data-pay="' + toPay.indexOf(p) + '">Check and pay</button>', returned: '<button class="btn btn--sm" data-toast="remind">Remind</button>', waiting: '<button class="btn btn--sm" data-toast="remind">Remind</button>', working: '', paid: '<a class="btn btn--sm btn--ghost" href="#">Invoice</a>' }[p.state];
        return '<div class="row"' + (p.state === 'returned' ? note(11) : '') + '><div class="row__main who">' + av(cr.name) + '<div style="min-width:0"><div class="row__t">' + esc(cr.name) + '</div><div class="row__m"><a href="campaign.html?c=' + cp.id + '&tab=payments">' + esc(cp.name) + '</a> · ' + esc(brandOf(cp).name) + '</div></div></div>' +
          '<span class="cell money cell--r">' + inr(p.amount) + '</span><div class="cell">' + status + '</div><span class="row__end">' + act + '</span></div>';
      }).join('');
      body = '<div class="list"' + note(5) + ' style="--cols:minmax(0,1.4fr) 100px minmax(0,1.3fr) 140px"><div class="lhead"><span>Creator and campaign</span><span class="r">Amount</span><span>' + { to_pay: 'Invoice', waiting: 'Where it is', paid: 'Paid' }[tab] + '</span><span></span></div>' + (rows || '<div class="empty">Nothing here for this period.</div>') + B.pager(list.length, 1, 10) + '</div>';
    }
    B.frame(
      B.head({ title: 'Payments', sub: 'One invoice per creator per campaign. Paid by bank transfer for now and recorded here with the UTR.', note: 1, actions: '<button class="btn" data-toast="csv">Download CSV</button>' }) +
      '<div class="filters"' + note(2) + '><select class="select"><option>This month</option><option>Last month</option><option>This quarter</option><option selected>This financial year</option><option>All time</option><option>Pick dates…</option></select><select class="select"><option>All brands</option>' + D.brands.map(function (b) { return '<option>' + esc(b.name) + '</option>'; }).join('') + '</select><select class="select"><option>All campaigns</option>' + D.campaigns.map(function (c) { return '<option>' + esc(c.name) + '</option>'; }).join('') + '</select><input class="input input--search" type="search" placeholder="Creator or invoice number"></div>' +
      '<div class="stats"' + note(3) + '><a class="stat stat--alert" href="?tab=to_pay"><div class="stat__k">To pay now</div><div class="stat__v">' + inr(amt(toPay)) + '</div><div class="stat__d">' + toPay.length + ' invoices to check</div></a><a class="stat" href="?tab=waiting"><div class="stat__k">Invoices still to come</div><div class="stat__v">' + inr(amt(st(['waiting']))) + '</div><div class="stat__d">' + st(['waiting']).filter(function (p) { return !p.missing; }).length + ' creators can invoice now</div></a><a class="stat" href="?tab=paid"><div class="stat__k">Paid in this period</div><div class="stat__v">' + inr(sum(D.months, function (m) { return m[1]; })) + '</div><div class="stat__d">59 invoices</div></a><a class="stat" href="?tab=reports"><div class="stat__k">Invoice in → paid</div><div class="stat__v">4.2 <small>days</small></div><div class="stat__d">on average</div></a></div>' +
      B.tabs([['to_pay', 'To pay', '?tab=to_pay', sets.to_pay.length], ['waiting', 'Waiting for invoice', '?tab=waiting', sets.waiting.length], ['paid', 'Paid', '?tab=paid', sets.paid.length], ['reports', 'Reports', '?tab=reports']], tab, 4) + body);
    $$('[data-pay]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-pay'); B.openDrawer(payDrawer(toPay[i], i, toPay.length)); }); });
    var m = location.hash.match(/^#pay(\d)/); if (m && toPay[+m[1]]) B.openDrawer(payDrawer(toPay[+m[1]], +m[1], toPay.length));
  }

  /* =====================================================================
     TOASTS AND EMAILS
     ===================================================================== */
  var EMAILS = [
    { to: 'Creator', when: 'BCN approves their application', subj: 'You’re in: set your password', html: B.email({ eyebrow: 'Application approved', title: 'Welcome to the network, Ananya', body: ['Your creator application is approved. Set a password to open your portal.'], button: 'Set my password', small: 'The link works once, for 24 hours. Expired? Use “Forgot password” on the login page.', steps: ['Sign the creator agreement.', 'Add your PAN, address and bank details, so you can be paid.', 'Answer offers from BCN, or apply on Find work.'] }) },
    { to: 'Creator', when: 'BCN sends them an offer', subj: 'An offer from Kora Skincare: ₹12,000', html: B.email({ eyebrow: 'New offer', title: 'Kora Skincare would like 2 Reels from you', body: ['For the Winter glow launch campaign. Answer by 16 Nov.'], facts: [['Brief', 'Night serum unboxing'], ['Videos', '2 Instagram Reels'], ['Fee', '₹6,000 each, ₹12,000 in all'], ['Videos due', '28 Nov'], ['Product', 'Shipped to you by BCN']], button: 'See the offer', small: 'You can accept, decline, or suggest a different fee with a reason.' }) },
    { to: 'Creator', when: 'BCN answers their counter-offer', subj: 'BCN answered: ₹14,000 final offer', html: B.email({ eyebrow: 'Final offer', title: 'We can do ₹7,000 a Reel', body: ['You asked for ₹7,500 a Reel. This is our final offer for Night serum unboxing.'], facts: [['Videos', '2 Instagram Reels'], ['Fee', '₹7,000 each, ₹14,000 in all'], ['Answer by', '16 Nov']], button: 'Accept', button2: 'Decline' }) },
    { to: 'Creator', when: 'BCN or the brand asks for changes', subj: 'Changes asked on your video', html: B.email({ eyebrow: 'Changes asked', title: 'A few changes on your video', body: ['BCN has notes on your Night serum unboxing video. They’re in your portal, next to the video.'], button: 'See the notes' }) },
    { to: 'Creator', when: 'All their videos in a campaign are approved', subj: 'You can invoice for Winter glow launch', html: B.email({ eyebrow: 'Ready to invoice', title: 'All your videos are approved', body: ['Your invoice for Winter glow launch is ready to check and send. It takes a minute.'], facts: [['Amount', '₹32,000'], ['For', '4 Reels across 2 briefs']], button: 'Check and send invoice' }) },
    { to: 'Creator', when: 'BCN marks their invoice paid', subj: 'Payment sent: ₹14,000', html: B.email({ eyebrow: 'Payment sent', title: '₹14,000 is on its way', body: ['We’ve paid your invoice for Diwali home edit.'], facts: [['Invoice', 'MA-014'], ['Paid on', '14 Nov 2026'], ['UTR', '3341 0912 7781'], ['To', 'HDFC ···· 4421']], small: 'Bank transfers can take up to a day to show. Not there by tomorrow? Write to us in your portal.' }) },
    { to: 'Brand', when: 'A video is ready for the brand', subj: 'A video is ready for you: Winter glow launch', html: B.email({ eyebrow: 'Ready for you', title: 'Kabir’s video is ready to review', body: ['BCN has checked it. Approve it, or say what to change.'], facts: [['Campaign', 'Winter glow launch'], ['Brief', 'Night serum unboxing'], ['Creator', 'Kabir Sethi']], button: 'Review the video' }) },
    { to: 'BCN team', when: 'Every morning, 9:00', subj: '18 things waiting on BCN today', html: B.email({ eyebrow: 'Saturday 14 November', title: '18 things are waiting on BCN', body: ['4 are overdue. The oldest: Ishita Bose’s video, 2 days late.'], facts: [['Counter-offers', '1'], ['Applications', '3'], ['Leads', '2'], ['Scripts and videos', '3'], ['Invoices', '2 (₹28,000)']], button: 'Open To do' }) }
  ];
  function pageSystem() {
    var toastRows = [
      ['Log in', 'ok', 'Welcome back, Dhruv', ''], ['Log out', 'info', 'Logged out', 'See you soon.'], ['Save any form', 'ok', 'Changes saved', ''],
      ['Approve a creator', 'ok', 'Approved', 'Set-up email sent.', 'Undo'], ['Send offers', 'ok', 'Offers sent', 'Each creator has 48 hours to answer.', 'Undo'], ['Mark a payment', 'ok', 'Marked as paid', 'The creator gets a payment email.', 'Undo'],
      ['Copy an email or link', 'ok', 'Copied', ''], ['Slow action', 'wait', 'Saving…', 'Turns into the result when done.'], ['Anything fails', 'bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.']
    ];
    B.frame(
      B.head({ title: 'Toasts and emails', sub: 'How the platform tells people something worked. Same words, same look, on every portal.', note: 1 }) +
      '<div class="sechead"><h2 class="h2">Toasts</h2><span class="xs faint">Bottom right on a computer, top on a phone. Try each one.</span></div>' +
      '<div class="toastwall"' + note(6) + '>' + [['ok', 'Welcome back, Dhruv', ''], ['ok', 'Approved', 'Set-up email sent to Ananya Rao.', 'Undo'], ['wait', 'Saving…', ''], ['bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.'], ['ok', 'Marked as paid', '₹14,000 to Meher Arora. She gets a payment email.', 'Undo'], ['info', 'Logged out', 'See you soon.']].map(function (t) {
        return '<div class="toast toast--' + t[0] + '" style="animation:none"><span class="toast__mark">' + (B.MARK[t[0]] || '') + '</span><div><div class="toast__t">' + t[1] + '</div>' + (t[2] ? '<div class="toast__m">' + t[2] + '</div>' : '') + '</div>' + (t[3] ? '<span class="toast__a">' + t[3] + '</span>' : '<span></span>') + '</div>';
      }).join('') + '</div>' +
      '<div class="list"' + note(2) + ' style="--cols:170px minmax(0,1fr) auto">' + toastRows.map(function (r, i) {
        return '<div class="row"><span class="small muted">' + r[0] + '</span><div class="row__main"><div class="row__t">' + r[2] + '</div><div class="row__m">' + (r[3] || '—') + (r[4] ? ' · with “' + r[4] + '”' : '') + '</div></div><span class="row__end"><button class="btn btn--sm" data-try="' + i + '">Show it</button></span></div>';
      }).join('') + '</div>' +
      '<div class="sechead"><h2 class="h2">Emails</h2><span class="xs faint">Light, so they read well in Gmail on any phone. One template for all.</span></div>' +
      '<div class="chips" style="margin-bottom:12px"' + note(3) + '>' + EMAILS.map(function (e, i) { return '<button class="chip" type="button" data-email="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + e.to + ': ' + e.when.replace(/^BCN /, '') + '</button>'; }).join('') + '</div>' +
      '<div class="grid2" style="grid-template-columns:minmax(0,1fr) 300px"><div class="card" style="overflow:hidden"><div class="small" style="padding:12px 16px;border-bottom:1px solid var(--line)"><span class="faint">Subject</span> <b id="esubj"></b></div><iframe id="eframe" title="Email preview" style="display:block;width:100%;height:720px;border:0;background:#f3efe9"></iframe></div>' +
      '<aside><div class="card card--pad"' + note(4) + '><div class="dsec__t">Every email</div><dl class="kv small" style="grid-template-columns:80px minmax(0,1fr)">' + EMAILS.map(function (e) { return '<dt>' + e.to + '</dt><dd>' + e.when + '</dd>'; }).join('') + '</dl><p class="xs faint mt">Plus: application received, rejected, agreement to sign, product shipped, script shared, invoice sent back, offer reminder, brand welcome, lead received. All on the same template.</p></div>' +
      '<div class="card card--pad mt"' + note(5) + '><div class="dsec__t">Links, the same way everywhere</div><div class="contact">' + ig('ananya.makes', 24500, true) + '<span>' + B.yt('ananya', 3200) + '</span><span><a href="#">ananya.rao@gmail.com</a><button class="copy" data-copy="ananya.rao@gmail.com">Copy</button></span><span><a href="#">+91 98201 33456</a> <a href="#">' + LOGO.whatsapp + ' WhatsApp</a></span><a href="#">koraskin.in ↗</a><a href="#">' + LOGO.drive + ' Brand guidelines.pdf</a></div></div></aside></div>');

    $$('[data-try]').forEach(function (b) { b.addEventListener('click', function () { var r = toastRows[+b.getAttribute('data-try')]; if (r[1] === 'wait') B.working('Saving…', 'Changes saved'); else B.toast(r[1], r[2], r[3], r[4]); }); });
    function show(i) { $('#eframe').srcdoc = EMAILS[i].html; $('#esubj').textContent = EMAILS[i].subj; $$('[data-email]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-email') === i)); }); }
    $$('[data-email]').forEach(function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-email')); }); });
    show(+(Q.get('email') || 0));
  }

  /* Build labels, keyed by each section's note pin. */
  B.build({
    home: { 1: ['custom', 'Greeting and one line of status'], 2: ['custom', 'Top three from the To do list'], 3: ['app', 'campaign_stats view'], 4: ['custom', 'Due dates from deals and offers'], 5: ['custom', 'Monthly totals from payments'], 6: ['native', 'Existing counts'] },
    todo: { 1: ['custom', 'One queue from every source'], 2: ['custom', 'Filter by kind and by person'], 3: ['custom', 'Adds applications, leads, sign-ups, requests, offers'], 4: ['app', 'Offers and counter-offers'] },
    campaigns: { 1: ['app', 'campaigns table'], 2: ['custom', 'Search and filters in the database'], 3: ['app', 'campaign_stats view, paged'] },
    campaign: { 2: ['app', 'Stage from campaign_stats'], 3: ['app', 'Completion rule in the database'], 4: ['app', 'campaign_stats view'], 5: ['native', 'Briefs, now inside a campaign'], 6: ['app', 'Deals grouped by creator'], 7: ['app', 'One invoice per creator per campaign'], 8: ['native', 'Existing threads, grouped by campaign'] },
    brief: { 2: ['app', 'Totals from deals'], 3: ['app', 'Deals: videos and fee per creator'], 4: ['app', 'Offers table'], 5: ['custom', 'Applicants with suggested fees'], 6: ['native', 'Today’s brief fields, plus negotiable'], 7: ['app', 'Offer history'], 8: ['custom', 'Context for the decision'], 9: ['app', 'Accept, counter, final, withdraw'], 10: ['custom', 'Roster picker in a panel'] },
    'new-campaign': { 1: ['app', 'campaigns table'], 2: ['app', 'Budget and brand fee, BCN only'], 3: ['native', 'Today’s brief form, shorter'], 4: ['custom', 'Two ways to cast'], 5: ['app', 'Deals per creator'], 6: ['native', 'Today’s open brief'], 7: ['custom', 'Live summary'] },
    creators: function () { return Q.get('tab') === 'roster' ? { 5: ['custom', 'Filters in the address and the database'], 6: ['custom', 'Two-handle slider'], 7: ['custom', 'Paged in the database'] } : { 3: ['native', 'Today’s list, fewer columns'], 4: ['custom', 'Approve with undo'], 5: ['native', 'InstagramStats'], 6: ['custom', 'Details panel'], 7: ['native', 'Existing actions'], 8: ['custom', 'Back, previous and next'] }; },
    creator: { 2: ['native', 'InstagramStats'], 3: ['native', 'Today’s fields'], 4: ['custom', 'Payment readiness'], 5: ['app', 'Deals history'] },
    brands: { 3: ['native', 'Brand list plus campaign totals'], 4: ['native', 'Leads, moved here'] },
    brand: { 2: ['app', 'campaign_stats view'], 3: ['app', 'campaigns table'], 4: ['native', 'Existing reset link'] },
    payments: { 2: ['custom', 'Period, brand, campaign filters'], 3: ['custom', 'Totals for the period'], 4: ['app', 'Invoice states'], 5: ['app', 'Invoices table, paged'], 6: ['app', 'Invoice made by the platform'], 7: ['custom', 'Automatic checks'], 8: ['app', 'Payment method, ready for payouts'], 9: ['custom', 'Monthly chart'], 10: ['custom', 'Totals by brand'], 11: ['app', 'Sent back, with a reason'] },
    system: { 6: ['custom', 'Restyled sileo toasts'], 2: ['custom', 'Toasts on every change'], 3: ['custom', 'lib/emails/layout.ts'], 5: ['custom', 'One handle and contact component'] }
  });

  B.run({ home: pageHome, todo: pageTodo, campaigns: pageCampaigns, campaign: pageCampaign, brief: pageBrief, 'new-campaign': pageNewCampaign, creators: pageCreators, creator: pageCreator, brands: pageBrands, brand: pageBrand, payments: pagePayments, system: pageSystem });
})();
