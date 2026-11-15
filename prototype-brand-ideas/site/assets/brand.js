/* blackcoffee network brand prototype: what a brand sees and does.
   Needs core.js (window.BCN) and brand-data.js (window.BCN_BRAND). Made-up data; nothing is saved.
   A brand sees campaigns, briefs, who is working and their profiles, and it reviews videos.
   It never sees a fee, a budget or BCN's margin. */
(function () {
  'use strict';
  var B = window.BCN, D = window.BCN_BRAND, Q = B.Q, me = D.me;
  var esc = B.esc, $ = B.$, $$ = B.$$, note = B.note, pill = B.pill, av = B.av, LOGO = B.LOGO;

  function theme() { try { return localStorage.getItem('bcn-theme') || 'light'; } catch (e) { return 'light'; } }

  /* ---------- numbers, worked out from the data ---------- */
  function people(c) { var l = []; c.briefs.forEach(function (b) { b.people.forEach(function (p) { l.push({ p: p, b: b }); }); }); return l; }
  function stats(c) {
    var all = people(c), ids = {};
    all.forEach(function (x) { if (x.p.state === 'working') ids[x.p.c] = 1; });
    return {
      wanted: c.briefs.reduce(function (s, b) { return s + b.need * b.per; }, 0),
      approved: all.filter(function (x) { return x.p.video && x.p.video.st === 'approved'; }).length,
      creators: Object.keys(ids).length,
      toApprove: all.filter(function (x) { return x.p.state === 'approval'; }).length,
      toReview: all.filter(function (x) { return x.p.video && x.p.video.st === 'review'; }).length
    };
  }
  function totals() {
    var t = { toApprove: 0, toReview: 0 };
    Object.keys(D.campaigns).forEach(function (k) { var s = stats(D.campaigns[k]); t.toApprove += s.toApprove; t.toReview += s.toReview; });
    return t;
  }
  var T = totals();

  B.config({
    portal: 'Brand', home: 'campaigns.html', theme: theme(), search: false,
    me: { name: me.name, short: me.name, role: me.brand },
    nav: [
      { id: 'campaigns', label: 'Campaigns', href: 'campaigns.html' },
      { id: 'approvals', label: 'Approvals', href: 'approvals.html', n: T.toApprove + T.toReview },
      { id: 'settings', label: 'Settings', href: 'settings.html' }
    ],
    tabbar: ['campaigns', 'approvals', 'settings'],
    foot: [{ id: 'emails', label: 'Toasts and emails', href: 'emails.html' }],
    section: { wrapup: 'campaigns', timeline: 'approvals', emailapprove: 'approvals', team: 'settings', campaigns: 'campaigns', campaign: 'campaigns', brief: 'campaigns', request: 'campaigns', approvals: 'approvals', settings: 'settings', emails: 'emails' }
  });
  B.canned({
    logout: ['info', 'Logged out', 'See you soon, Ishaan.'],
    login: ['ok', 'Welcome back, Ishaan'],
    saved: ['ok', 'Changes saved'],
    pw: ['ok', 'Password changed', 'Use it next time you log in.'],
    approved: ['ok', 'Creator approved', 'BCN will start the brief with them and email you when the video is ready.', 'Undo'],
    declined: ['ok', 'Creator declined', 'BCN will suggest someone else. The creator isn’t told why.', 'Undo'],
    video_ok: ['ok', 'Video approved', 'BCN is told and the creator is paid by BCN. Nothing else for you to do.', 'Undo'],
    changes: ['ok', 'Changes sent', 'BCN passes your note to the creator and sends the new video back to you.'],
    comment: ['ok', 'Comment added', 'BCN sees it straight away.'],
    sent_req: ['ok', 'Request sent', 'BCN reviews it and replies here. You’ll get an email either way.'],
    copied: ['ok', 'Copied'],
    error: ['bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.']
  });

  /* ---------- small pieces ---------- */
  function C(id) { return D.creators[id]; }
  var VIDEO = {
    none: ['', 'Not started'], making: ['', 'Being made'], bcn: ['info', 'BCN is checking'],
    review: ['accent', 'Ready for your review'], changes: ['warn', 'Changes asked'], approved: ['ok', 'Approved']
  };
  function vpill(st) { var v = VIDEO[st] || VIDEO.none; return pill(v[0], v[1]); }
  function personState(p) {
    if (p.state === 'approval') return pill('accent', 'Needs your approval');
    return pill('info', 'Working');
  }
  function statusPill(s) { return { live: pill('info', 'In progress'), requested: pill('warn', 'With BCN'), done: pill('ok', 'Done'), draft: pill('', 'Draft') }[s]; }
  function progress(done, of) { return of ? '<div class="vprog">' + B.bar(done, of, true) + '<span class="small muted">' + done + ' of ' + of + ' videos</span></div>' : '<span class="small muted">No videos yet</span>'; }
  function crumbs(c, b) { return b ? ['Campaigns', 'campaigns.html'] : ['Campaigns', 'campaigns.html']; }

  /* ---------- the creator's profile, as a brand sees it ---------- */
  function profileDrawer(cid, ctx) {
    var c = C(cid), ask = ctx && ctx.ask;
    return B.drawerNav(ctx && ctx.back ? ctx.back : 'Back', '<span class="pos">Creator profile</span>') +
      '<div class="drawer__head"><div class="who">' + av(c.name, 'av--lg') + '<div><div class="h1" style="font-size:24px">' + esc(c.name) + '</div><div class="mt-xs">' + B.ig(c.ig, c.followers, true) + '</div><div class="small muted mt-xs">' + esc(c.city) + ' · ' + c.langs.join(', ') + '</div></div></div></div>' +
      '<div class="drawer__body">' +
        (ctx && ctx.brief ? '<div class="dsec"><div class="dsec__t">Suggested for</div><p class="muted"><b>' + esc(ctx.brief) + '</b>' + (ctx.sent ? ' · sent to you ' + esc(ctx.sent) : '') + '</p></div>' : '') +
        '<div class="dsec"><div class="dsec__t">Why BCN suggests them</div><p class="muted">' + esc(c.why) + '</p></div>' +
        '<div class="dsec"><div class="dsec__t">Numbers from Instagram</div><div class="igstats"><div><b>' + B.kfmt(c.followers) + '</b><span>Followers</span></div><div><b>' + c.reach + '</b><span>Reach, 28 days</span></div><div><b>' + c.er + '</b><span>Engagement</span></div><div><b>' + c.views + '</b><span>Avg views</span></div></div><p class="xs faint mt-s">' + LOGO.meta + ' Read from Instagram, updated every Monday</p></div>' +
        '<div class="dsec"><div class="dsec__t">What they make</div><div class="tags">' + c.cats.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div><div class="samples mt">' + c.samples.map(function (s) { return '<a class="sample" href="#">' + LOGO[s[0]] + '<span>' + esc(s[1]) + '</span></a>'; }).join('') + '</div></div>' +
        (ask ? '<div class="dsec"><div class="field"><label class="label">A note for BCN <i>(optional)</i></label><input class="input" placeholder="Anything BCN should know"></div></div>' : '') +
      '</div>' +
      (ask ? '<div class="drawer__foot"><button class="btn" data-toast="declined" data-wait data-close-after>Decline</button><button class="btn btn--primary" data-toast="approved" data-wait data-close-after>Approve ' + esc(c.name.split(' ')[0]) + '</button></div>' : '<div class="drawer__foot"><button class="btn" data-close>Close</button></div>');
  }

  /* ---------- a video, to watch and comment on ---------- */
  function videoDrawer(x, bt) {
    var p = x.p || x, v = p.video, c = C(p.c);
    var thread = (v.thread || []).map(function (m) { return '<div class="msg' + (m.mine ? ' msg--us' : '') + '">' + esc(m.text) + '<small>' + esc(m.who) + ' · ' + esc(m.when) + '</small></div>'; }).join('') || '<p class="xs faint">No comments yet.</p>';
    var act = v.st === 'review'
      ? '<div class="drawer__foot"><button class="btn" data-close>Later</button><button class="btn" data-toast="changes" data-wait data-close-after>Ask for changes</button><button class="btn btn--primary" data-toast="video_ok" data-wait data-close-after>Approve video</button></div>'
      : '<div class="drawer__foot"><button class="btn" data-close>Close</button></div>';
    return B.drawerNav('Back', '<span class="pos">' + esc(bt) + '</span>') +
      '<div class="drawer__head"><div class="who">' + av(c.name, 'av--lg') + '<div><div class="xs faint">' + esc(bt) + '</div><div class="h1" style="font-size:24px">' + esc(c.name) + '’s video</div><div class="mt-xs">' + vpill(v.st) + '</div></div></div></div>' +
      '<div class="drawer__body">' +
        '<div class="dsec"' + note(2) + '><div class="dsec__t">The video</div><div class="slot"><div class="slot__h"><b>' + LOGO.drive + ' ' + esc(v.link || 'drive.google.com/file/d/…') + '</b><a class="link small" href="#">Open video</a></div><div class="small muted mt-xs">Sent ' + esc(v.when || '') + '. ' + (v.st === 'review' ? 'BCN has already checked it.' : '') + '</div></div></div>' +
        '<div class="dsec"' + note(3) + '><div class="dsec__t">Comments</div><div class="thread">' + thread + '</div>' +
          (v.st === 'review' || v.st === 'changes' ? '<div class="field mt"><label class="label">' + (v.st === 'review' ? 'Your comment' : 'Add a comment') + ' <i>(BCN sends it to the creator)</i></label><textarea class="textarea" style="min-height:84px" placeholder="E.g. Show the logo for two seconds at the end."></textarea><div class="btns mt-xs"><button class="btn btn--sm" data-toast="comment">Add comment</button></div></div>' : '') +
        '</div>' +
      '</div>' + act;
  }

  /* =====================================================================
     CAMPAIGNS
     ===================================================================== */
  function pageCampaigns() {
    var empty = Q.get('v') === 'empty', body;
    if (empty) {
      body = '<div class="card card--pad empty" style="max-width:560px"><div class="h3">No campaigns yet</div><p class="muted mt-xs">When BCN sets up a campaign for you it shows here. Or tell us what you need and BCN takes it from there.</p><div class="btns mt"><a class="btn btn--primary" href="request.html">Request a campaign</a></div></div>';
    } else {
      var keys = ['run', 'winter', 'monsoon'];
      body = (T.toApprove + T.toReview ? '<div class="hero-next"' + note(2) + '><div><div class="eyebrow">Needs you</div><div class="hero-next__t">' + B.plural(T.toApprove, 'creator') + ' to approve and ' + B.plural(T.toReview, 'video') + ' to review</div><div class="hero-next__m">BCN waits for you on these. Nothing else needs you today.</div></div><a class="btn btn--lg" href="approvals.html">Open Approvals</a></div>' : '') +
        '<div class="list mt"' + note(1) + ' style="--cols:minmax(0,1.5fr) 190px 130px 90px"><div class="lhead"><span>Campaign</span><span>Videos approved</span><span>Status</span><span class="r">Due</span></div>' +
        keys.map(function (k) {
          var c = D.campaigns[k], s = stats(c);
          return '<a class="row" href="campaign.html?c=' + k + '"><div class="row__main"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + B.plural(c.briefs.length, 'brief') + (s.creators ? ' · ' + B.plural(s.creators, 'creator') + ' working' : '') + (s.toApprove + s.toReview ? ' · <b style="color:var(--accent-ink)">' + (s.toApprove + s.toReview) + ' need you</b>' : '') + '</div></div><span class="cell">' + (c.status === 'requested' ? '<span class="small muted">BCN is finding creators</span>' : progress(s.approved, s.wanted)) + '</span><span class="cell">' + statusPill(c.status) + '</span><span class="cell cell--r small muted">' + esc(c.due) + '</span></a>';
        }).join('') + '</div>';
    }
    B.frame(B.head({ title: 'Campaigns', sub: 'Every campaign BCN runs for ' + esc(me.brand) + '. Open one to see its briefs, who is working on them and their videos.', note: 1, actions: '<a class="btn btn--primary" href="request.html"' + note(3) + '>Request a campaign</a>' }) + body);
  }

  /* =====================================================================
     CAMPAIGN: its briefs
     ===================================================================== */
  function pageCampaign() {
    var c = D.campaigns[Q.get('c') || 'run'], s = stats(c), requested = c.status === 'requested';
    var stage = requested ? 0 : c.status === 'done' ? 3 : s.approved >= s.wanted && s.wanted ? 3 : s.creators ? 2 : 1;
    var stages = '<ol class="stage" style="--n:4"' + note(1) + '>' + [['Requested', c.requestedBy === 'You' ? 'You asked, ' + c.started : 'BCN set it up, ' + c.started], ['Creators', s.creators ? s.creators + ' confirmed' : 'BCN is choosing'], ['Videos', s.approved + ' of ' + s.wanted + ' approved'], ['Done', c.status === 'done' ? 'Finished' : 'When every video is approved']].map(function (x, i) { return '<li class="' + (i < stage ? 'done' : i === stage ? 'now' : '') + '">' + x[0] + '<small>' + esc(x[1]) + '</small></li>'; }).join('') + '</ol>';
    var cards = c.briefs.map(function (b, i) {
      var working = b.people.filter(function (p) { return p.state === 'working'; }), approve = b.people.filter(function (p) { return p.state === 'approval'; });
      var done = b.people.filter(function (p) { return p.video && p.video.st === 'approved'; }).length, want = b.need * b.per;
      var needs = approve.length + b.people.filter(function (p) { return p.video && p.video.st === 'review'; }).length;
      return '<a class="card card--pad briefcard' + (i ? ' mt' : '') + '" href="brief.html?c=' + c.id + '&b=' + b.id + '"' + (i === 0 ? note(2) : '') + '><div class="split"><div><div class="h3">' + esc(b.title) + '</div><div class="small muted mt-xs">' + B.platforms(b.platforms) + ' ' + b.per + ' ' + esc(b.format) + (b.per > 1 ? 's' : '') + ' each · ' + b.need + ' creators · due ' + esc(b.due) + '</div></div>' + (needs ? pill('accent', needs + ' need you') : requested ? pill('warn', 'With BCN') : '') + '</div>' +
        (b.people.length ? '<div class="split mt"><div class="avs">' + b.people.map(function (p) { return av(C(p.c).name, 'av--sm' + (p.state === 'approval' ? ' av--dim' : '')); }).join('') + '<span class="small muted" style="margin-left:8px">' + (working.length ? working.length + ' working' : '') + (approve.length ? (working.length ? ' · ' : '') + approve.length + ' waiting for you' : '') + '</span></div>' + progress(done, want) + '</div>' : '<p class="small muted mt">BCN is reviewing this brief and choosing ' + b.need + ' creators. You’ll get an email when there’s someone to look at.</p>') + '</a>';
    }).join('');
    B.frame(B.head({ back: ['Campaigns', 'campaigns.html'], title: esc(c.name), sub: B.plural(c.briefs.length, 'brief') + ' · due ' + esc(c.due) + ' · ' + statusPill(c.status).replace(/<[^>]+>/g, ''), note: 3 }) + stages +
      '<div class="grid2"><div><div class="sechead"><h2 class="h2">Briefs</h2></div>' + cards + '</div>' +
      '<aside><div class="card card--pad side-card"><div class="dsec__t">About this campaign</div><dl class="kv small"><dt>Started</dt><dd>' + esc(c.started) + '</dd><dt>Videos due</dt><dd>' + esc(c.due) + '</dd><dt>Set up by</dt><dd>' + esc(c.requestedBy) + '</dd></dl></div>' +
      '<div class="card card--pad side-card"' + note(4) + '><div class="dsec__t">Message BCN</div><div class="thread"><div class="msg">Rohan and Kabir are waiting for your OK. Both have run similar briefs.<small>BCN · 13 Nov</small></div></div><div class="linkrow"><input class="input" placeholder="Write to BCN"><button class="btn" data-toast="saved">Send</button></div></div></aside></div>');
  }

  /* =====================================================================
     BRIEF: creators, videos, details
     ===================================================================== */
  function pageBrief() {
    var c = D.campaigns[Q.get('c') || 'run'], b = c.briefs.filter(function (x) { return x.id === (Q.get('b') || 'b1'); })[0] || c.briefs[0], tab = Q.get('tab') || 'creators', body = '';
    var vids = b.people.filter(function (p) { return p.state === 'working'; });
    var base = '?c=' + c.id + '&b=' + b.id;
    if (tab === 'creators') {
      body = b.people.length ? '<div class="stack"' + note(2) + '>' + b.people.map(function (p) {
        var cr = C(p.c);
        return '<div class="card card--pad"><div class="split"><div class="who">' + av(cr.name) + '<div><div class="h3" style="font-size:18px">' + esc(cr.name) + '</div><div class="small muted mt-xs">' + B.ig(cr.ig, cr.followers, true) + ' · ' + esc(cr.city) + '</div></div></div><div class="btns">' + personState(p) + '<button class="btn btn--sm" data-prof="' + p.c + '" data-state="' + p.state + '">' + (p.state === 'approval' ? 'Review' : 'Profile') + '</button></div></div>' +
          (p.state === 'approval' ? '<p class="small muted mt">BCN suggests ' + esc(cr.name.split(' ')[0]) + ' for this brief' + (p.sent ? ' (sent ' + esc(p.sent) + ')' : '') + '. Approve to start, or decline and BCN suggests someone else.</p>' : p.sentBy ? '<p class="small muted mt">' + esc(p.sentBy) + '.</p>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="card card--pad empty"><div class="h3">No creators yet</div><p class="muted mt-xs">BCN is choosing ' + b.need + ' creators for this brief. You’ll get an email when there’s someone to look at.</p></div>';
    } else if (tab === 'videos') {
      body = vids.length ? '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.3fr) 190px 120px"><div class="lhead"><span>Creator</span><span>Video</span><span class="r"></span></div>' + vids.map(function (p) {
        var cr = C(p.c), st = p.video ? p.video.st : 'none', can = st === 'review' || st === 'approved' || st === 'changes';
        return '<div class="row"><div class="row__main who">' + av(cr.name, 'av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(cr.name) + '</div><div class="row__m">' + (p.video && p.video.when ? esc(p.video.when) : 'Not sent yet') + '</div></div></div><span class="cell">' + vpill(st) + '</span><span class="cell cell--r">' + (can ? '<button class="btn btn--sm' + (st === 'review' ? ' btn--primary' : '') + '" data-vid="' + p.c + '">' + (st === 'review' ? 'Review' : 'Open') + '</button>' : '') + '</span></div>';
      }).join('') + '</div><p class="xs faint mt-s">You see a video once BCN has checked it. Until then it shows as “BCN is checking” or “Being made”.</p>' : '<div class="card card--pad empty"><div class="h3">No videos yet</div><p class="muted mt-xs">Videos show here once creators have been approved and have filmed.</p></div>';
    } else {
      body = '<div class="card card--pad" style="max-width:720px"' + note(4) + '><dl class="kv"><dt>What we’re making</dt><dd>' + esc(b.text) + '</dd><dt>Format</dt><dd>' + B.platforms(b.platforms) + ' ' + b.per + ' ' + esc(b.format) + (b.per > 1 ? 's' : '') + ' per creator</dd><dt>Creators</dt><dd>' + b.need + '</dd><dt>Videos due</dt><dd>' + esc(b.due) + '</dd><dt>Product</dt><dd>' + esc(b.product) + '</dd></dl></div>';
    }
    B.frame(B.head({ back: [c.name, 'campaign.html?c=' + c.id], title: esc(b.title), sub: c.name + ' · ' + B.plural(b.need, 'creator') + ' · due ' + esc(b.due), note: 1 }) +
      B.tabs([['creators', 'Creators', base + '&tab=creators', b.people.length], ['videos', 'Videos', base + '&tab=videos', vids.length], ['details', 'The brief', base + '&tab=details']], tab) + body);
    // Pins for the tabs not open, so every note has a place on whichever tab is showing.
    var tl = $$('.tabs a'); if (tl.length === 3) { if (tab !== 'videos') tl[1].setAttribute('data-note', '3'); if (tab !== 'details') tl[2].setAttribute('data-note', '4'); }
    $$('[data-prof]').forEach(function (x) { x.addEventListener('click', function () { var p = b.people.filter(function (q) { return q.c === x.getAttribute('data-prof'); })[0]; B.openDrawer(profileDrawer(p.c, { back: 'Back to ' + b.title, ask: p.state === 'approval', brief: b.title, sent: p.sent })); }); });
    $$('[data-vid]').forEach(function (x) { x.addEventListener('click', function () { var p = b.people.filter(function (q) { return q.c === x.getAttribute('data-vid'); })[0]; B.openDrawer(videoDrawer(p, b.title)); }); });
    var h = location.hash.slice(1);
    if (h && h.indexOf('v-') === 0) { var pv = b.people.filter(function (q) { return q.c === h.slice(2); })[0]; if (pv && pv.video) B.openDrawer(videoDrawer(pv, b.title)); }
    if (h && h.indexOf('p-') === 0) { var pp = b.people.filter(function (q) { return q.c === h.slice(2); })[0]; if (pp) B.openDrawer(profileDrawer(pp.c, { back: 'Back to ' + b.title, ask: pp.state === 'approval', brief: b.title, sent: pp.sent })); }
  }

  /* =====================================================================
     APPROVALS: what BCN is waiting on
     ===================================================================== */
  function pageApprovals() {
    var c = D.campaigns.run, cr = [], vd = [];
    people(c).forEach(function (x) { if (x.p.state === 'approval') cr.push(x); if (x.p.video && x.p.video.st === 'review') vd.push(x); });
    var creatorRows = cr.map(function (x, i) {
      var k = C(x.p.c);
      return '<div class="row" ' + (i === 0 ? note(2) : '') + '><div class="row__main who">' + av(k.name) + '<div style="min-width:0"><div class="row__t">' + esc(k.name) + '</div><div class="row__m">' + B.ig(k.ig, k.followers, true) + ' · for ' + esc(x.b.title) + '</div></div></div><span class="cell small muted">Sent ' + esc(x.p.sent) + '</span><span class="cell cell--r"><button class="btn btn--primary btn--sm" data-prof="' + x.p.c + '" data-b="' + x.b.id + '">Review</button></span></div>';
    }).join('');
    var videoRows = vd.map(function (x, i) {
      var k = C(x.p.c);
      return '<div class="row" ' + (i === 0 ? note(3) : '') + '><div class="row__main who">' + av(k.name) + '<div style="min-width:0"><div class="row__t">' + esc(k.name) + '’s video</div><div class="row__m">' + esc(x.b.title) + ' · ' + esc(x.p.video.when) + '</div></div></div><span class="cell small muted">BCN has checked it</span><span class="cell cell--r"><button class="btn btn--primary btn--sm" data-vid="' + x.p.c + '" data-b="' + x.b.id + '">Review</button></span></div>';
    }).join('');
    B.frame(B.head({ title: 'Approvals', sub: 'The few things BCN waits on you for: creators BCN suggests, and videos to review.', note: 1 }) +
      '<div class="sechead"><h2 class="h2">Creators to approve<span class="n">' + cr.length + '</span></h2><span class="xs faint">BCN only asks when it wants your say</span></div><div class="list" style="--cols:minmax(0,1.4fr) 120px 110px">' + (creatorRows || '<div class="row"><span class="small muted">Nobody waiting for your approval.</span></div>') + '</div>' +
      '<div class="sechead"><h2 class="h2">Videos to review<span class="n">' + vd.length + '</span></h2></div><div class="list" style="--cols:minmax(0,1.4fr) 140px 110px">' + (videoRows || '<div class="row"><span class="small muted">No videos waiting.</span></div>') + '</div>');
    function brief(id) { return c.briefs.filter(function (b) { return b.id === id; })[0]; }
    $$('[data-prof]').forEach(function (x) { x.addEventListener('click', function () { var b = brief(x.getAttribute('data-b')), p = b.people.filter(function (q) { return q.c === x.getAttribute('data-prof'); })[0]; B.openDrawer(profileDrawer(p.c, { back: 'Back to Approvals', ask: true, brief: b.title, sent: p.sent })); }); });
    $$('[data-vid]').forEach(function (x) { x.addEventListener('click', function () { var b = brief(x.getAttribute('data-b')), p = b.people.filter(function (q) { return q.c === x.getAttribute('data-vid'); })[0]; B.openDrawer(videoDrawer(p, b.title)); }); });
    var h = location.hash.slice(1);
    if (h === 'creator') $('[data-prof]') && $('[data-prof]').click();
    if (h === 'video') $('[data-vid]') && $('[data-vid]').click();
  }

  /* =====================================================================
     REQUEST A CAMPAIGN
     ===================================================================== */
  function pageRequest() {
    if (Q.get('v') === 'sent') {
      B.frame(B.head({ back: ['Campaigns', 'campaigns.html'], title: 'Request sent', sub: 'Thanks, Ishaan. BCN has your request.', note: 4 }) +
        '<div class="card card--pad" style="max-width:640px"><ol class="nextlist"><li><b>BCN reads it.</b> We may write back with a question.</li><li><b>BCN chooses creators.</b> Sometimes we ask you to approve them first.</li><li><b>You follow it here.</b> The campaign shows under Campaigns as “With BCN” until it starts.</li></ol><div class="btns mt"><a class="btn btn--primary" href="campaigns.html">Back to campaigns</a></div></div>', { narrow: true });
      return;
    }
    var opt = function (t, on) { return '<button type="button" class="option" aria-pressed="' + (on ? 'true' : 'false') + '">' + t + '</button>'; };
    var step = function (id, v) { return '<div class="stepper" id="' + id + '"><button type="button" aria-label="Fewer">−</button><span>' + v + '</span><button type="button" aria-label="More">+</button></div>'; };
    B.frame(B.head({ back: ['Campaigns', 'campaigns.html'], title: 'Request a campaign', sub: 'Tell BCN what you need. BCN reviews it, may ask questions, and chooses the creators.', note: 1 }) +
      '<div class="card card--pad" style="max-width:720px"><div class="field"><label class="label">Campaign name</label><input class="input" placeholder="E.g. Winter running kit"></div>' +
      '<div class="field"><label class="label">What do you need?</label><textarea class="textarea" style="min-height:110px" placeholder="What the campaign is for, who it’s aimed at, anything creators must say or show."></textarea></div>' +
      '<div class="form-grid"' + note(2) + '><div class="field"><label class="label">Creators you’d like</label>' + step('s1', 3) + '</div><div class="field"><label class="label">Videos from each</label>' + step('s2', 2) + '</div></div>' +
      '<p class="small muted" id="tot">6 videos in total (3 creators × 2 each)</p>' +
      '<div class="field mt"><label class="label">Platforms</label><div class="options">' + opt(LOGO.instagram + ' Instagram', true) + opt(LOGO.youtube + ' YouTube') + opt(LOGO.meta + ' Meta ads') + '</div></div>' +
      '<div class="field"><label class="label">Format</label><div class="options">' + opt('Reel', true) + opt('Short') + opt('Story') + opt('Photo') + '</div></div>' +
      '<div class="switchrow"><div><b>Creators need your product</b><span>BCN arranges the shipping.</span></div><button type="button" class="toggle" aria-pressed="true" aria-label="Product needed"></button></div>' +
      '<div class="field"><label class="label">References <i>(optional)</i></label><input class="input" placeholder="Paste a link to ads you like, or your product page"></div>' +
      '<div class="field"><label class="label">Videos needed by</label><input class="input" type="date" value="2026-12-20" style="max-width:220px"></div>' +
      '<p class="xs faint"' + note(3) + '>You don’t set creator fees. BCN agrees fees with each creator and sends you a quote for the campaign.</p>' +
      '<div class="btns mt"><button class="btn btn--primary" data-toast="sent_req" data-wait data-go="request.html?v=sent"' + note(4) + '>Send to BCN</button><a class="btn" href="campaigns.html">Cancel</a></div></div>', { narrow: true });
    function tot() { var a = +$('#s1 span').textContent, b = +$('#s2 span').textContent; $('#tot').textContent = a * b + ' videos in total (' + a + ' creators × ' + b + ' each)'; }
    $$('.stepper').forEach(function (s) { s.addEventListener('step', tot); });
  }

  /* =====================================================================
     SETTINGS
     ===================================================================== */
  function pageSettings() {
    var tg = function (on, label) { return '<button type="button" class="toggle" aria-pressed="' + on + '" aria-label="' + label + '"></button>'; };
    B.frame(B.head({ title: 'Settings', sub: 'Your login and the emails you get.', note: 1 }) +
      '<div class="grid2"><div><div class="card card--pad"><div class="dsec__t">Password</div><div class="field"><label class="label">New password</label><input class="input" type="password" placeholder="At least 8 characters"></div><button class="btn btn--primary" data-toast="pw" data-wait>Change password</button></div>' +
      '<div class="card card--pad mt"' + note(2) + '><div class="dsec__t">Emails</div>' +
        '<div class="switchrow"><div><b>Creators waiting for your approval</b><span>When BCN suggests someone.</span></div>' + tg(true, 'Creators to approve') + '</div>' +
        '<div class="switchrow"><div><b>Videos ready to review</b><span>When BCN has checked one.</span></div>' + tg(true, 'Videos to review') + '</div>' +
        '<div class="switchrow"><div><b>Campaign finished</b><span>When every video is approved.</span></div>' + tg(true, 'Campaign finished') + '</div>' +
        '<div class="switchrow" style="border:0"><div><b>Replies from BCN</b><span>Always on.</span></div>' + tg(true, 'Replies') + '</div></div></div>' +
      '<aside><div class="card card--pad side-card"' + note(3) + '><div class="dsec__t">Your account</div><dl class="kv small"><dt>Name</dt><dd>' + esc(me.name) + '</dd><dt>Brand</dt><dd>' + esc(me.brand) + '</dd><dt>Email</dt><dd>' + esc(me.email) + '</dd></dl><p class="xs faint mt-s">To change these, write to BCN. BCN adds and removes brands; there is no deactivate button here.</p><div class="btns mt"><button class="btn" data-toast="logout">Log out</button></div></div></aside></div>');
  }

  /* =====================================================================
     TOASTS AND EMAILS
     ===================================================================== */
  var EMAILS = [
    { when: 'Request received', subj: 'We’ve got your request: Winter running kit', html: B.email({ eyebrow: 'Request received', title: 'Thanks, Ishaan. We’re on it.', body: ['BCN has your request for Winter running kit. We’ll write back with a quote and the creators we suggest.'], facts: [['Campaign', 'Winter running kit'], ['Creators', '3, 2 Reels each'], ['Videos needed by', '20 Dec']], button: 'See your request' }) },
    { when: 'Creator to approve', subj: 'Rohan Desai for First 5K in Vayu: your approval', html: B.email({ eyebrow: 'Your approval', title: 'BCN suggests Rohan Desai', body: ['For First 5K in Vayu (Run club stories). He runs half marathons and his audience is mostly metro runners.'], facts: [['Instagram', '@rohan.runs · 21.4K'], ['City', 'Pune']], button: 'See his profile', small: 'Approve to start, or decline and BCN suggests someone else.' }) },
    { when: 'Video to review', subj: 'A video is ready: Gym bag essentials', html: B.email({ eyebrow: 'Video ready', title: 'Tanvi’s Short is ready for you', body: ['BCN has checked it. Watch it, then approve it or ask for changes.'], facts: [['Brief', 'Gym bag essentials'], ['Creator', 'Tanvi Shah']], button: 'Review the video' }) },
    { when: 'Campaign finished', subj: 'Run club stories is complete', html: B.email({ eyebrow: 'Campaign finished', title: 'Every video is approved', body: ['All 5 videos for Run club stories are approved. Thank you for the feedback.'], facts: [['Videos', '5 approved'], ['Creators', '4']], button: 'See the campaign' }) }
  ];
  function pageEmails() {
    var toasts = [['ok', 'Welcome back, Ishaan', ''], ['ok', 'Creator approved', 'BCN will start the brief with them.', 'Undo'], ['ok', 'Video approved', 'BCN is told.', 'Undo'], ['ok', 'Changes sent', 'BCN passes your note to the creator.'], ['ok', 'Request sent', 'BCN replies here.'], ['bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.'], ['wait', 'Saving…', ''], ['info', 'Logged out', 'See you soon.']];
    B.frame(B.head({ title: 'Toasts and emails', sub: 'What a brand sees and gets after every action. Same look as admin and creators.', note: 1 }) +
      '<div class="toastwall"' + note(2) + '>' + toasts.map(function (t) { return '<div class="toast toast--' + t[0] + '" style="animation:none"><span class="toast__mark">' + (B.MARK[t[0]] || '') + '</span><div><div class="toast__t">' + t[1] + '</div>' + (t[2] ? '<div class="toast__m">' + t[2] + '</div>' : '') + '</div>' + (t[3] ? '<span class="toast__a">' + t[3] + '</span>' : '<span></span>') + '</div>'; }).join('') + '</div>' +
      '<div class="sechead"><h2 class="h2">Every email a brand gets</h2><span class="xs faint">Only four, all to the point.</span></div>' +
      '<div class="chips" style="margin-bottom:12px"' + note(3) + '>' + EMAILS.map(function (e, i) { return '<button class="chip" type="button" data-email="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + e.when + '</button>'; }).join('') + '</div>' +
      '<div class="card" style="overflow:hidden;max-width:760px"><div class="small" style="padding:12px 16px;border-bottom:1px solid var(--line)"><span class="faint">Subject</span> <b id="esubj"></b></div><iframe id="eframe" title="Email preview" style="display:block;width:100%;height:600px;border:0;background:#f3efe9"></iframe></div>');
    function show(i) { $('#eframe').srcdoc = EMAILS[i].html; $('#esubj').textContent = EMAILS[i].subj; $$('[data-email]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-email') === i)); }); }
    $$('[data-email]').forEach(function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-email')); }); });
    show(+(Q.get('email') || 0));
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-themetoggle]')) return;
    var t = theme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('bcn-theme', t); } catch (er) {}
    document.documentElement.setAttribute('data-theme', t);
  });

  B.build({
    campaigns: { 1: ['native', 'Campaigns list (built 14 Nov)'], 2: ['custom', 'Needs-you strip'], 3: ['native', 'New brief form, renamed'] },
    campaign: { 1: ['app', 'Brand-facing stages'], 2: ['native', 'Brief card'], 3: ['native', 'Campaign page'], 4: ['native', 'Brief messages'] },
    brief: { 1: ['native', 'Brief page'], 2: ['native', 'Shortlist, brand view'], 3: ['native', 'Videos, brand view'], 4: ['native', 'Brief details, no money'] },
    approvals: { 1: ['native', 'Approvals'], 2: ['native', 'Creator approval'], 3: ['native', 'Video approval'] },
    request: { 1: ['native', 'Brief form'], 2: ['native', 'Creators and videos'], 3: ['custom', 'No fees shown'], 4: ['custom', 'Sent screen'] },
    settings: { 1: ['native', 'Settings'], 2: ['custom', 'Email choices'], 3: ['custom', 'No deactivate'] },
    emails: { 1: ['custom', 'Same template as the others'], 2: ['custom', 'Toasts'], 3: ['custom', 'Four emails'] }
  });

  window.BRAND_PAGES = { campaigns: pageCampaigns, campaign: pageCampaign, brief: pageBrief, approvals: pageApprovals, request: pageRequest, settings: pageSettings, emails: pageEmails };
  window.BRAND_THEME = theme;
})();
