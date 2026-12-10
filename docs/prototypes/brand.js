/* BCN Brand prototype. Desktop first, works on a phone. Sample data only. No amounts anywhere. */
(function () {
  const { $, $$, esc, chip, tc, toast, fmt, fmtY } = K;
  const app = $('#app');
  const D = (y, m, d) => new Date(y, m - 1, d);
  const CONFIRMS = ['Brands get an email when an approval is waiting and when new videos are ready.'];
  const P = {
    sana: { name: 'Sana Khan', city: 'Hyderabad', followers: 47900, eng: '4.4%', langs: 'తెలుగు, English', niche: 'Fashion, skincare', work: ['Winter skin routine', 'Haul under 2000'] },
    ishaan: { name: 'Ishaan Gill', city: 'Chandigarh', followers: 38700, eng: '6.0%', langs: 'ਪੰਜਾਬੀ, हिंदी', niche: 'Food, home cooking', work: ['Pantry tour', 'Five minute dinners'] },
    tara: { name: 'Tara Bose', city: 'Kolkata', followers: 22400, eng: '5.5%', langs: 'বাংলা, English', niche: 'Beauty, DIY', work: ['Hair mask test', 'Lip product swatches'] },
    karthik: { name: 'Karthik R', city: 'Bengaluru', followers: 91000, eng: '3.1%', langs: 'ಕನ್ನಡ, English', niche: 'Tech, grooming', work: ['Desk setup', 'Trimmer test'] },
    aanya: { name: 'Aanya Mehta', city: 'Mumbai', followers: 84200, eng: '4.1%', langs: 'हिंदी, English', niche: 'Skincare, lifestyle', work: ['Sunscreen routine reel', 'Monsoon skin story'] },
    rohan: { name: 'Rohan Iyer', city: 'Chennai', followers: 52300, eng: '3.6%', langs: 'தமிழ், English', niche: 'Gadgets, grooming', work: ['Beard oil review'] },
    meera: { name: 'Meera Joshi', city: 'Pune', followers: 31800, eng: '5.2%', langs: 'मराठी, हिंदी', niche: 'Beauty, home', work: ['Night routine'] },
    farhan: { name: 'Farhan Qureshi', city: 'Delhi', followers: 120500, eng: '2.9%', langs: 'اردو, हिंदी', niche: 'Food, travel', work: ['Old Delhi food walk'] },
  };
  let B, ui = { apTab: 'creators', paused: false };
  function seed() {
    B = {
      name: 'Kora Skin', contact: 'Isha Kapoor',
      campaigns: [
        { id: 'bc1', name: 'Winter Glow Launch', status: 'live', final: D(2027, 1, 20), msgs: [{ who: 'BCN', text: 'Hi Isha, shortlist for the unboxing reels is ready for your approval.' }], briefs: [
          { id: 'bb1', name: '5 unboxing reels', need: 5, creators: [
            { id: 'aanya', step: 'Video with BCN for review', wait: 'BCN', due: D(2027, 1, 13), vid: 'review' },
            { id: 'rohan', step: 'Script waiting for your approval', wait: 'You', due: D(2026, 12, 23), script: 'pending' },
            { id: 'meera', step: 'Offer sent, waiting for the creator', wait: 'Creator', due: D(2026, 12, 18) },
            { id: 'farhan', step: 'Agreement being signed', wait: 'Creator', due: D(2026, 12, 16) },
          ] },
          { id: 'bb2', name: '3 get ready with me videos', need: 3, creators: [
            { id: 'karthik', step: 'Video approved', wait: 'Nobody', due: null, vid: 'ok', link: 'drive.example/karthik-grwm' },
            { id: 'tara', step: 'Video approved', wait: 'Nobody', due: null, vid: 'ok', link: 'drive.example/tara-grwm' },
          ] },
        ] },
        { id: 'bc2', name: 'Diwali Gifting', status: 'closed', final: D(2026, 11, 8), msgs: [], briefs: [
          { id: 'bb3', name: '4 gift box reels', need: 2, creators: [
            { id: 'tara', step: 'Video approved', wait: 'Nobody', due: null, vid: 'ok', link: 'drive.example/tara-giftbox' },
            { id: 'sana', step: 'Video approved', wait: 'Nobody', due: null, vid: 'ok', link: 'drive.example/sana-giftbox' },
          ] },
        ] },
      ],
      /* creators BCN wants the brand to approve (no amounts, ever) */
      approvals: [
        { id: 'ap1', camp: 'Winter Glow Launch', brief: '5 unboxing reels', creator: 'tara', kind: 'Invited by BCN', state: 'pending' },
        { id: 'ap2', camp: 'Winter Glow Launch', brief: '5 unboxing reels', creator: 'karthik', kind: 'Invited by BCN', state: 'pending' },
        { id: 'ap3', camp: 'Winter Glow Launch', brief: '5 unboxing reels', creator: 'sana', kind: 'Shortlisted from applications', state: 'pending' },
        { id: 'ap4', camp: 'Winter Glow Launch', brief: '5 unboxing reels', creator: 'ishaan', kind: 'Shortlisted from applications', state: 'pending' },
      ],
      scripts: [
        { id: 'sc1', camp: 'Winter Glow Launch', brief: '5 unboxing reels', creator: 'rohan', state: 'pending', text: 'Open on the pack in your hand.\nShow the texture on the back of your hand.\nOne honest line about the smell.\nEnd with where your skin feels it first.\nNo before and after claims.' },
      ],
      comments: [{ id: 'cm1', video: 'karthik-bc1', text: 'Love the morning light in this one.', state: 'With BCN' }],
      requests: [{ id: 'rq1', text: 'Spring serum launch in March, around 10 creators, same style as Winter Glow.', on: '15 Dec', status: 'Received by BCN' }],
    };
  }
  seed();

  const stat = (c) => {
    if (c.status === 'closed') return { step: 'Delivered and closed', wait: 'Nobody', due: undefined, btn: 'View', cls: 'ok' };
    const all = c.briefs.flatMap((b) => b.creators);
    const needMe = B.approvals.filter((a) => a.camp === c.name && a.state === 'pending').length + B.scripts.filter((s) => s.camp === c.name && s.state === 'pending').length;
    const vids = all.filter((x) => x.vid === 'ok').length;
    const total = c.briefs.reduce((a, b) => a + b.need, 0);
    if (ui.paused && c.id === 'bc1') return { step: 'Paused by BCN, dates frozen', wait: 'BCN', due: undefined, btn: 'Open', cls: 'warn' };
    if (vids === total && total) return { step: 'Delivered: all videos approved', wait: 'Nobody', due: undefined, btn: 'See videos', cls: 'ok' };
    if (needMe) return { step: K.plural(needMe, 'approval') + ' waiting for you', wait: 'You', due: c.final, btn: 'Review', cls: 'warn' };
    return { step: vids + ' of ' + total + ' videos approved', wait: 'BCN and creators', due: c.final, btn: 'Open', cls: '' };
  };
  const pending = () => B.approvals.filter((a) => a.state === 'pending').length + B.scripts.filter((s) => s.state === 'pending').length;
  const NAMES = { campaigns: 'Campaigns', approvals: 'Approvals', videos: 'Videos', settings: 'Settings' };
  function crumbList(key) {
    if (cur && cur.path === '/campaigns/:id') { const c = B.campaigns.find((x) => x.id === curP.id); return [['Campaigns', '#/'], [c ? c.name : 'Campaign']]; }
    return [[NAMES[key] || 'BCN']];
  }
  function shell(key, inner, notes) {
    const nav = [{ key: 'campaigns', label: 'Campaigns', href: '#/' }, { key: 'approvals', label: 'Approvals', href: '#/approvals', count: pending() }, { key: 'videos', label: 'Videos', href: '#/videos' }, { key: 'settings', label: 'Settings', href: '#/settings' }];
    app.innerHTML = '<div class="shell' + K.sideState() + '"><aside class="side"><div class="logo"><b>BCN</b><small>Brand</small></div><nav class="nav" aria-label="Main">' + K.nav(nav, key) + '</nav><div class="side-foot"><div><strong>' + esc(B.name) + '</strong><br>' + esc(B.contact) + '</div><a href="#/signin">Sign out</a></div></aside><div class="content"><header class="top">' + K.menuIcon() + K.sideToggle() + K.crumbs(crumbList(key)) + '<span class="grow"></span>' + K.themeBtn() + '<button class="btn sm" data-act="request">Request a campaign</button></header><main class="page" id="view">' + inner + '</main></div></div>';
    K.setNotes(notes);
  }
  const head = (t, sub, right) => '<div class="page-head"><div class="spread"><h1>' + esc(t) + '</h1><div class="cluster">' + (right || '') + '</div></div>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div>';
  const waitChip = (w) => String(w).split(' and ').map((x) => '<span class="chip ' + (x === 'You' ? 'accent' : x === 'Nobody' ? 'ok' : 'lock') + '">' + esc(x) + '</span>').join(' ');
  const row = (o) => '<div class="row ' + (o.click ? 'click' : '') + '" ' + (o.attrs || '') + '><div class="who"><strong>' + esc(o.title) + '</strong><span>' + (o.sub || '') + '</span></div><div class="c-step"><span class="cell-l">Step</span>' + o.step + '</div><div class="c-wait"><span class="cell-l">Waiting on</span>' + waitChip(o.wait) + '</div><div class="c-due"><span class="cell-l">Due</span>' + (o.due === undefined ? '' : K.due(o.due)) + '</div><div class="act">' + (o.btn || '') + '</div></div>';
  const headRow = (first) => '<div class="row head"><div>' + (first || 'Name') + '</div><div>Current step</div><div>Waiting on</div><div>Due</div><div></div></div>';

  /* ---------- Campaigns ---------- */
  function viewCampaigns() {
    let h = head('Campaigns', 'Everything BCN is running for ' + esc(B.name) + '.');
    if (!B.campaigns.length) h += '<div class="card empty"><h3>No campaigns yet</h3><p>Tell BCN what you need and the team will set it up.</p><button class="btn" data-act="request">Request a campaign</button></div>';
    else h += '<div class="card flush">' + headRow('Campaign') + B.campaigns.map((c) => { const s = stat(c); return row({ title: c.name, sub: K.plural(c.briefs.length, 'brief'), step: esc(s.step), wait: s.wait, due: s.due, click: true, attrs: 'data-act="goto" data-href="#/campaigns/' + c.id + '"', btn: '<a class="btn sm ' + (s.cls === 'warn' ? '' : 'quiet') + '" href="#/campaigns/' + c.id + '">' + s.btn + '</a>' }); }).join('') + '</div>';
    if (B.requests.length) h += '<div class="card flush"><div class="card-head"><h3>Your requests to BCN</h3></div>' + B.requests.map((r) => '<div class="row cols-3"><div class="who"><strong>' + esc(r.text.length > 70 ? r.text.slice(0, 70) + '...' : r.text) + '</strong><span>Sent ' + esc(r.on) + '</span></div><div class="c-step">' + chip(r.status, 'info') + '</div><div class="act"></div></div>').join('') + '</div>';
    shell('campaigns', h, [
      'Campaigns with progress. Brands do not write briefs: "Request a campaign" is one text box that reaches BCN as an enquiry.',
      'Every row shows the current step, who it waits on, the due date and one main button.',
      'No amount, fee, budget or margin is shown anywhere in this panel.',
      'Brand accounts are created by BCN only. There is no public brand sign-up.',
    ]);
  }
  function viewCampaign(id) {
    const c = B.campaigns.find((x) => x.id === id);
    if (!c) { location.hash = '#/'; return; }
    const s = stat(c);
    const all = c.briefs.flatMap((b) => b.creators);
    const vids = all.filter((x) => x.vid === 'ok').length, total = c.briefs.reduce((a, b) => a + b.need, 0);
    let h = '<a class="back" href="#/">Back to campaigns</a><div class="page-head"><div class="spread"><div><h1>' + esc(c.name) + '</h1><p class="muted">Final delivery ' + fmtY(c.final) + '</p></div><div class="cluster">' + (ui.paused && c.id === 'bc1' ? chip('Paused', 'warn') : c.status === 'closed' ? chip('Closed', 'lock') : chip('Live', 'ok')) + (vids === total && total ? chip('Delivered', 'ok') : '') + '</div></div></div>';
    if (ui.paused && c.id === 'bc1') h += '<div class="banner warn"><span>BCN has paused this campaign. Every due date is frozen until it resumes. You have been told by email.</span></div>';
    if (vids === total && total) h += '<div class="banner ok"><span><strong>Delivered.</strong> Every video is approved by BCN and ready for you.</span><a class="btn sm" href="#/videos">See videos</a></div>';
    h += '<div class="card"><div class="spread"><div class="small muted">' + vids + ' of ' + total + ' videos approved</div></div><div class="progress" style="margin-top:8px"><i style="width:' + Math.round((vids / total) * 100) + '%"></i></div></div>';
    c.briefs.forEach((b) => {
      h += '<div class="card flush"><div class="card-head"><div><h3>' + esc(b.name) + '</h3><div class="small muted">' + b.creators.length + ' of ' + b.need + ' creators chosen</div></div>' + K.slotsBar(b.need, b.creators.length, false) + '</div>' + (b.creators.length ? headRow('Creator') + b.creators.map((x) => { const p = P[x.id]; return row({ title: p.name, sub: esc(p.city) + ', ' + p.followers.toLocaleString('en-IN') + ' followers', step: esc(x.step), wait: x.wait, due: x.due === null ? undefined : x.due, btn: x.script === 'pending' ? '<a class="btn sm" href="#/approvals?t=scripts">Review script</a>' : x.vid === 'ok' ? '<a class="btn sm quiet" href="#/videos">View video</a>' : '' }); }).join('') : '<div class="empty"><p>BCN is still choosing creators for this brief.</p></div>') + '</div>';
    });
    h += '<div class="card stack-s"><h3>Messages with BCN</h3><div class="thread">' + (c.msgs.map((m) => '<div class="msg ' + (m.who === 'You' ? 'me' : '') + '"><small>' + esc(m.who) + '</small>' + esc(m.text) + '</div>').join('') || '<div class="small faint">No messages yet.</div>') + '</div><div class="cluster" style="flex-wrap:nowrap"><input type="text" id="cmsg" placeholder="Write to BCN" aria-label="Message"><button class="btn" data-act="cmsg" data-id="' + c.id + '">Send</button></div></div>';
    shell('campaigns', h, ['One page per campaign. A campaign with one brief shows just that brief with no extra level.', 'Progress is by step only. The brand never sees what creators are paid.', 'When all videos are approved the brand sees "Delivered". BCN closes the campaign only when every creator is paid or dropped.', 'Pause: everyone is told and every due date freezes.']);
  }

  /* ---------- Approvals ---------- */
  function viewApprovals(q) {
    if (q && q.t === 'scripts') ui.apTab = 'scripts';
    const nC = B.approvals.filter((a) => a.state === 'pending').length, nS = B.scripts.filter((s) => s.state === 'pending').length;
    let h = head('Approvals', 'Creators BCN would like to work with, and scripts, when you asked to approve them.') + '<div class="tabs" role="tablist"><button role="tab" aria-selected="' + (ui.apTab === 'creators') + '" data-act="aptab" data-k="creators">Creators<span class="count">' + nC + '</span></button><button role="tab" aria-selected="' + (ui.apTab === 'scripts') + '" data-act="aptab" data-k="scripts">Scripts<span class="count">' + nS + '</span></button></div>';
    if (ui.apTab === 'creators') {
      const pend = B.approvals.filter((a) => a.state === 'pending');
      h += pend.length ? '<div class="note">One sheet for every invited and shortlisted creator. Approve or reject each one. If you reject, say why so BCN can suggest someone else. Offers go out only after you approve.</div><div class="compare">' + pend.map((a) => { const p = P[a.creator]; return '<div class="card"><div class="person"><span class="avatar">' + K.initials(p.name) + '</span><div><strong>' + esc(p.name) + '</strong><div class="small muted">' + esc(p.city) + '</div></div></div>' + chip(a.kind, 'info') + '<dl class="kv" style="grid-template-columns:90px 1fr"><dt>Followers</dt><dd>' + p.followers.toLocaleString('en-IN') + '</dd><dt>Engagement</dt><dd>' + esc(p.eng) + '</dd><dt>Languages</dt><dd>' + p.langs + '</dd><dt>Niche</dt><dd>' + esc(p.niche) + '</dd></dl><div class="label">Their work</div><ul class="small">' + p.work.map((w) => '<li><a href="#/approvals" data-act="toast" data-m="Opens their reel.">' + esc(w) + '</a></li>').join('') + '</ul><div class="small faint">' + esc(a.camp) + ' / ' + esc(a.brief) + '</div><div class="cluster"><button class="btn grow" data-act="ap-yes" data-id="' + a.id + '">Approve</button><button class="btn danger" data-act="ap-no" data-id="' + a.id + '">Reject</button></div></div>'; }).join('') + '</div><div class="cluster"><button class="btn quiet" data-act="ap-all">Approve all ' + pend.length + '</button></div>' : '<div class="card empty"><h3>Nothing to approve</h3><p>When BCN shortlists or invites creators for you, they appear here.</p></div>';
      const done = B.approvals.filter((a) => a.state !== 'pending');
      if (done.length) h += '<div class="card flush"><div class="card-head"><h3>Answered</h3></div>' + done.map((a) => '<div class="row cols-3"><div class="who"><strong>' + esc(P[a.creator].name) + '</strong><span>' + esc(a.camp) + '</span></div><div class="c-step">' + chip(a.state === 'approved' ? 'Approved' : 'Rejected', a.state === 'approved' ? 'ok' : 'bad') + (a.reason ? ' <span class="small muted">' + esc(a.reason) + '</span>' : '') + '</div><div class="act"></div></div>').join('') + '</div>';
    } else {
      const pend = B.scripts.filter((s) => s.state === 'pending');
      h += pend.length ? pend.map((s) => '<div class="card stack"><div class="spread"><div><h3>Script for ' + esc(P[s.creator].name) + '</h3><div class="small muted">' + esc(s.camp) + ' / ' + esc(s.brief) + '</div></div>' + chip('Waiting for you', 'accent') + '</div><div class="card" style="white-space:pre-line">' + esc(s.text) + '</div><div class="note lock">The creator sees this script only after you approve it.</div><div class="cluster"><button class="btn" data-act="sc-yes" data-id="' + s.id + '">Approve script</button><button class="btn quiet" data-act="sc-no" data-id="' + s.id + '">Ask for changes</button></div></div>').join('') : '<div class="card empty"><h3>No scripts to approve</h3><p>When a script is ready and you asked to approve scripts, it appears here.</p></div>';
      const done = B.scripts.filter((s) => s.state !== 'pending');
      if (done.length) h += '<div class="card flush"><div class="card-head"><h3>Answered</h3></div>' + done.map((s) => '<div class="row cols-3"><div class="who"><strong>' + esc(P[s.creator].name) + '</strong><span>' + esc(s.camp) + '</span></div><div class="c-step">' + chip(s.state === 'approved' ? 'Approved' : 'Changes asked', s.state === 'approved' ? 'ok' : 'warn') + '</div><div class="act"></div></div>').join('') + '</div>';
    }
    shell('approvals', h, ['Approvals are only for what you switched on: creators (one sheet) and scripts.', 'The sheet shows invited and shortlisted creators with no amounts. Reject needs a reason. Offers are confirmed after this step.', 'Brand approval of creators and scripts is optional per brief. Brands never approve a video.', 'BCN emails you when an approval is waiting. ' + tc(4)]);
  }

  /* ---------- Videos ---------- */
  function viewVideos() {
    const items = [];
    B.campaigns.forEach((c) => c.briefs.forEach((b) => b.creators.forEach((x) => { if (x.vid === 'ok') items.push({ c, b, x, key: x.id + '-' + c.id }); })));
    let h = head('Videos', 'Approved videos. Comments go to BCN, who decides what reaches the creator.');
    if (!items.length) h += '<div class="card empty"><h3>No videos yet</h3><p>Videos appear here once BCN has approved them. You get an email when new ones are ready.</p></div>';
    else B.campaigns.forEach((c) => { const its = items.filter((i) => i.c === c); if (!its.length) return; h += '<div class="card flush"><div class="card-head"><div><h3>' + esc(c.name) + '</h3></div>' + (c.status === 'closed' ? chip('Delivered', 'ok') : '') + '</div>' + its.map((i) => { const p = P[i.x.id]; const cs = B.comments.filter((m) => m.video === i.key); return '<div style="padding:16px;border-bottom:1px solid var(--line)" class="stack-s"><div class="spread"><div class="person"><span class="avatar">' + K.initials(p.name) + '</span><div><strong>' + esc(p.name) + '</strong><div class="small muted">' + esc(i.b.name) + '</div></div></div><a class="btn sm quiet" href="#/videos" data-act="toast" data-m="Opens the video link.">Open video</a></div><div class="vid"><div class="thumb">Link</div><div class="small">' + esc(i.x.link) + '</div></div>' + cs.map((m) => '<div class="msg me"><small>You, ' + esc(m.state) + '</small>' + esc(m.text) + '</div>').join('') + '<div class="cluster" style="flex-wrap:nowrap"><input type="text" id="cm-' + i.key + '" placeholder="Add a comment for BCN" aria-label="Comment on ' + esc(p.name) + '\'s video"><button class="btn sm" data-act="comment" data-k="' + i.key + '">Send to BCN</button></div></div>'; }).join('') + '</div>'; });
    shell('videos', h, ['The brand sees approved videos and comments, and never approves a video.', 'A comment goes to BCN. BCN decides what reaches the creator, and may ignore it or open a revision. The brand is told what happened.', 'Replaces the old Approved videos page. Video file hosting is out of scope, pasted links stay.']);
  }

  /* ---------- Settings, auth ---------- */
  function viewSettings() {
    shell('settings', head('Settings') + '<div class="card stack" style="max-width:520px"><h3>Your account</h3><dl class="kv"><dt>Company</dt><dd>' + esc(B.name) + '</dd><dt>Contact</dt><dd>' + esc(B.contact) + '</dd><dt>Email</dt><dd>isha@koraskin.example</dd></dl><div class="hint">To change company details, ask BCN.</div></div><div class="card stack" style="max-width:520px"><h3>Password</h3><div class="field"><label for="np">New password</label><input type="password" id="np" autocomplete="new-password"><span class="hint">At least 10 characters.</span></div><button class="btn" data-act="pw">Change password</button></div>', ['Password change only, as today. Company details are edited by BCN.', 'There is no deactivate for brands.']);
  }
  function viewSignin() {
    app.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px"><div class="card stack" style="width:min(420px,100%)"><div class="logo">BCN<small>Brand</small></div><div class="field"><label for="e">Email</label><input type="email" id="e" value="isha@koraskin.example"></div><div class="field"><label for="p">Password</label><input type="password" id="p" value="password123"></div><button class="btn lg block" id="go">Sign in</button><a href="#/forgot">Forgot password</a><p class="small muted">Brand accounts are created by BCN. Need an account? Contact BCN from our website.</p></div></div>';
    $('#go').onclick = () => (location.hash = '#/');
    K.setNotes(['No "create an account" for brands. The old public brand sign-up is removed.', 'First access comes from an emailed link BCN sends after creating the account.']);
  }
  function viewForgot() {
    app.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px"><div class="card stack" id="fc" style="width:min(420px,100%)"><div class="logo">BCN<small>Reset password</small></div><div class="field"><label for="e">Email</label><input type="email" id="e"></div><button class="btn lg block" id="go">Send reset link</button><a href="#/signin">Back to sign in</a></div></div>';
    $('#go').onclick = () => { $('#fc').innerHTML = '<h2>Check your email</h2><p class="muted">If an account exists for that address, a reset link is on its way.</p><a href="#/signin">Back to sign in</a>'; };
    K.setNotes(['Forgot password works for creators, brands and staff.']);
  }
  function viewWelcome() {
    app.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px"><div class="card stack" style="width:min(420px,100%)"><div class="logo">BCN<small>Brand</small></div><h1>Welcome, Isha</h1><p class="muted">BCN has set up Kora Skin for you. Choose a password to get in.</p><div class="field"><label for="p1">Password</label><input type="password" id="p1"><span class="hint">At least 10 characters.</span><span class="err" hidden>Use at least 10 characters.</span></div><button class="btn lg block" id="go">Continue</button></div></div>';
    $('#go').onclick = () => { if ($('#p1').value.length < 10) { $('#p1').parentElement.querySelector('.err').hidden = false; return; } location.hash = '#/'; };
    K.setNotes(['What a new brand sees from the link in BCN\'s email, after admin creates the account.']);
  }

  /* ---------- actions ---------- */
  const A_ = K.acts;
  A_.toast = (t) => toast(t.dataset.m);
  A_.goto = (t, e) => { if (e.target.closest('a,button')) return; location.hash = t.dataset.href; };
  A_.aptab = (t) => { ui.apTab = t.dataset.k; viewRoute(); };
  A_.request = () => {
    K.modal({ title: 'Request a campaign', body: '<p class="muted">Tell BCN what you need in your own words. The team writes the brief with you.</p><div class="field"><label for="rq">What do you need?</label><textarea id="rq" rows="5" placeholder="For example: 8 creators for our March launch, mostly skincare."></textarea><span class="err" hidden>Write a few words first.</span></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="rq-go">Send to BCN</button>' });
    $('#rq-go').onclick = () => { const v = $('#rq').value.trim(); if (v.length < 5) { $('#rq').parentElement.querySelector('.err').hidden = false; return; } B.requests.unshift({ id: 'rq' + Date.now(), text: v, on: fmt(K.TODAY), status: 'Received by BCN' }); K.closeAll(); toast('Sent. It appears in BCN\'s enquiries and they will get back to you.'); viewRoute(); };
  };
  A_['ap-yes'] = (t) => { const a = B.approvals.find((x) => x.id === t.dataset.id); a.state = 'approved'; toast(P[a.creator].name + ' approved. BCN sends the offer next.'); viewRoute(); };
  A_['ap-all'] = () => { B.approvals.forEach((a) => { if (a.state === 'pending') a.state = 'approved'; }); toast('All approved. BCN sends the offers next.'); viewRoute(); };
  A_['ap-no'] = (t) => K.confirm({ title: 'Reject this creator', text: 'BCN will suggest someone else.', reason: 'Why not?', ok: 'Reject', danger: true, onOk: (r) => { const a = B.approvals.find((x) => x.id === t.dataset.id); a.state = 'rejected'; a.reason = r; toast('Rejected. BCN will send a new suggestion.'); viewRoute(); } });
  A_['sc-yes'] = (t) => { const s = B.scripts.find((x) => x.id === t.dataset.id); s.state = 'approved'; toast('Approved. The creator can now see the script.'); viewRoute(); };
  A_['sc-no'] = (t) => K.confirm({ title: 'Ask for changes', reason: 'What should change?', ok: 'Send to BCN', onOk: () => { B.scripts.find((x) => x.id === t.dataset.id).state = 'changes'; toast('Sent to BCN, who will rewrite it.'); viewRoute(); } });
  A_.comment = (t) => { const k = t.dataset.k; const v = $('#cm-' + k).value.trim(); if (!v) return; B.comments.push({ id: 'cm' + Date.now(), video: k, text: v, state: 'With BCN' }); toast('Sent to BCN. They decide what reaches the creator.'); viewRoute(); };
  A_.cmsg = (t) => { const c = B.campaigns.find((x) => x.id === t.dataset.id); const v = $('#cmsg').value.trim(); if (!v) return; c.msgs.push({ who: 'You', text: v }); viewRoute(); };
  A_.pw = () => { if ($('#np').value.length < 10) { toast('Use at least 10 characters.'); return; } toast('Password changed.'); };

  const routes = [{ path: '/', f: viewCampaigns }, { path: '/campaigns/:id', f: (p) => viewCampaign(p.id) }, { path: '/approvals', f: (p, q) => viewApprovals(q) }, { path: '/videos', f: viewVideos }, { path: '/settings', f: viewSettings }, { path: '/signin', f: viewSignin }, { path: '/forgot', f: viewForgot }, { path: '/welcome', f: viewWelcome }];
  let cur = null, curP = {};
  function viewRoute() { if (cur) { const q = Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || '')); cur.f(curP, q); } }
  K.menuBtn();
  K.watch();
  K.demo({
    title: 'Brand prototype',
    confirms: CONFIRMS,
    sections: [
      { title: 'Make things happen', items: [
        { label: 'BCN pauses the campaign', run: () => { ui.paused = !ui.paused; toast(ui.paused ? 'Paused. Dates frozen.' : 'Resumed.'); viewRoute(); } },
        { label: 'New videos approved by BCN', run: () => { const b = B.campaigns[0].briefs[0]; const x = b.creators.find((c) => c.id === 'aanya'); x.vid = 'ok'; x.step = 'Video approved'; x.wait = 'Nobody'; x.due = null; x.link = 'drive.example/aanya-unboxing'; toast('A new video is ready. The brand gets an email.'); viewRoute(); } },
        { label: 'All videos approved (Delivered)', run: () => { B.campaigns[0].briefs.forEach((b) => { b.creators.forEach((x) => { x.vid = 'ok'; x.step = 'Video approved'; x.wait = 'Nobody'; x.due = null; x.link = x.link || 'drive.example/' + x.id; }); b.need = b.creators.length; }); toast('Every video approved.'); viewRoute(); } },
        { label: 'Empty states', run: () => { B.campaigns = []; B.approvals = []; B.scripts = []; B.requests = []; toast('Emptied.'); viewRoute(); } },
        { label: 'Reset', run: () => { seed(); ui.paused = false; toast('Sample data restored.'); viewRoute(); } },
      ] },
      { title: 'Other screens', items: [{ label: 'Sign in', run: () => (location.hash = '#/signin') }, { label: 'First access from BCN email', run: () => (location.hash = '#/welcome') }, { label: 'Forgot password', run: () => (location.hash = '#/forgot') }] },
    ],
  });
  K.start(routes, (r, p) => { cur = r; curP = p; viewRoute(); });
})();
