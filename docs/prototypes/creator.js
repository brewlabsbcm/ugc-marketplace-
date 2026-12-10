/* BCN Creator prototype. Mobile first, works on a desktop. Sample data only. */
(function () {
  const { $, $$, esc, inr, chip, tc, toast, fmt, fmtY } = K;
  const app = $('#app');
  const D = (y, m, d) => new Date(y, m - 1, d);
  const CONFIRMS = ['Creators get an email when their application is approved or rejected.', 'Ad rights show an expiry date, and an extension is a new small agreement and payment.'];

  const LANGS = ['हिंदी', 'English', 'தமிழ்', 'తెలుగు', 'मराठी', 'বাংলা', 'ગુજરાતી', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ಕನ್ನಡ', 'اردو', 'कोंकणी', 'ଓଡ଼ିଆ', 'অসমীয়া'];
  const C = {
    me: { name: 'Aanya Mehta', city: 'Mumbai', handle: '@aanya.glows', followers: 84200, verified: true, bio: 'Skincare and everyday routines. I film at home in natural light.', cats: ['Beauty and skincare', 'Lifestyle'], styles: ['Unboxing', 'Get ready with me'], langs: ['हिंदी', 'English'], samples: ['instagram.com/reel/sunscreen-routine', 'instagram.com/reel/monsoon-skin'], equipment: ['Smartphone (high FPS)', 'Ring light or softbox'], turnaround: '3 to 5 days' },
    bank: false, pan: '', addr: { line: '14 Palm Court, Linking Road', city: 'Mumbai', pin: '400050', phone: '98200 11122' },
    offers: [], opps: [], applied: [], jobs: [],
  };
  const BR = (content, ads, months, posting, videos) => ({ content, ads, adsMonths: months, posting, videos: videos || 1 });
  function seed() {
    C.bank = false;
    C.offers = [
      { id: 'o1', brand: 'Kora Skin', camp: 'Winter Glow Launch', brief: '5 unboxing reels', what: 'Show the Glow Serum on your skin in a short unboxing reel.', b: { videos: 1, lines: { content: 6000, ads: 4000, adsMonths: 3, posting: 1500 } }, product: true, hrs: 31, state: 'new', final: D(2027, 1, 20), notes: 'Open on the pack in your hand. Keep it honest.' },
      { id: 'o2', brand: 'Stride Co', camp: 'Monsoon Runners', brief: '6 first run reels', what: 'Your first run in the new shoes, two reels each.', b: { videos: 2, lines: { content: 7000, ads: 6000, adsMonths: 6, posting: 2000 } }, product: true, hrs: 12, state: 'final', total: 20000, final: D(2027, 2, 14) },
    ];
    C.opps = [
      { id: 'f1', brand: 'Sundar Foods', camp: 'Chai Mornings', brief: '4 morning routine reels', what: 'Your first ten minutes of the day, with our chai in it.', b: { videos: 1, lines: { content: 4000, ads: 0, adsMonths: 0, posting: 1000 } }, product: true, final: D(2027, 2, 5), langs: 'हिंदी or English', cat: 'Food and lifestyle', open: 3 },
      { id: 'f2', brand: 'Nuvo Home', camp: 'Tidy Shelves', brief: '5 storage reels', what: 'Show our storage boxes in your real home.', b: { videos: 1, lines: { content: 5500, ads: 2700, adsMonths: 6, posting: 0 } }, product: true, final: D(2027, 2, 12), langs: 'Any language', cat: 'Home and decor', open: 5 },
      { id: 'f3', brand: 'Kora Skin', camp: 'Winter Glow Launch', brief: '5 unboxing reels', what: 'One slot is still open.', b: { videos: 1, lines: { content: 6000, ads: 4000, adsMonths: 3, posting: 1500 } }, product: true, final: D(2027, 1, 20), langs: 'हिंदी or English', cat: 'Beauty and skincare', open: 1 },
    ];
    C.applied = [];
    C.jobs = [
      { id: 'j1', brand: 'Sundar Foods', camp: 'Pantry Staples Reels', brief: '3 pantry tour reels', b: { videos: 1, lines: { content: 4500, ads: 0, adsMonths: 0, posting: 1200 } }, total: 5700, product: true, brandScripts: false, final: D(2027, 1, 12), agr: 'todo', prod: 'toship', scr: 'wait', vid: { st: 'none', round: 0 }, inv: 'locked', due: { agr: D(2026, 12, 16), prep: D(2026, 12, 23), vid: D(2027, 1, 3), rev: D(2027, 1, 7) }, msgs: [{ who: 'BCN', text: 'Hi Aanya, the agreement is ready for you to sign.' }] },
      { id: 'j2', brand: 'Kora Skin', camp: 'Diwali Gifting', brief: '4 gift box reels', b: { videos: 1, lines: { content: 5500, ads: 3000, adsMonths: 1, posting: 1200 } }, total: 9700, product: true, brandScripts: false, final: D(2026, 11, 8), agr: 'ok', prod: 'delivered', scr: 'ready', vid: { st: 'ok', round: 1, link: 'drive.example/aanya-giftbox' }, inv: 'ready', due: {}, msgs: [] },
    ];
    C.jobs[1].adsEnd = D(2026, 12, 8);
  }
  seed();
  const tot = (b) => K.lines(b).total;
  const totalOf = (x) => x.total || K.lines(x.b).total;
  const mo = (n) => n + (n === 1 ? ' month' : ' months');

  /* ---------- layout ---------- */
  function navItems(key) {
    const openOffers = C.offers.filter((o) => o.state !== 'expired').length;
    const open = C.jobs.filter((j) => next(j).wait === 'You').length;
    return [{ key: 'offers', label: 'Offers', href: '#/', count: openOffers }, { key: 'find', label: 'Find work', href: '#/find' }, { key: 'work', label: 'My work', href: '#/work', count: open }, { key: 'earnings', label: 'Earnings', href: '#/earnings' }, { key: 'profile', label: 'Profile', href: '#/profile' }];
  }
  function shell(key, inner, notes, title) {
    const nav = navItems(key);
    const first = C.me.name.split(' ')[0];
    app.innerHTML = '<div class="shell' + K.sideState() + '"><aside class="side"><div class="logo"><b>BCN</b><small>Creator</small></div><nav class="nav" aria-label="Main">' + K.nav(nav, key) + '</nav><div class="side-foot"><div><strong>' + esc(C.me.name) + '</strong></div><a href="#/signin">Sign out</a></div></aside>' +
      '<div class="content"><header class="top"><div class="logo" style="flex-direction:row;align-items:baseline;gap:8px;padding:0;min-height:0"><b>BCN</b> <small>Creator</small></div>' + K.sideToggle() + '<span class="grow"></span>' + K.themeBtn() + '<span class="small muted">' + esc(first) + '</span></header><main class="page" id="view">' + inner + '</main></div></div><nav class="tabbar" aria-label="Main">' + K.nav(nav, key) + '</nav>';
    K.setNotes(notes);
  }
  const head = (t, sub) => '<div class="page-head"><h1>' + esc(t) + '</h1>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div>';
  const back = (href, label) => '<a class="back" href="' + href + '">' + esc(label || 'Back') + '</a>';
  const payBlock = (x) => '<div class="stack-s">' + K.breakdown(x.b, x.total ? Object.assign({}, x.b.lines, { content: Math.max(0, Math.round((x.total - (x.b.lines.ads || 0) - (x.b.lines.posting || 0)) / (x.b.videos || 1))) }) : null, { totalLabel: 'You will be paid' }) + (x.b.lines.ads ? '<div class="small muted">Ad rights last ' + mo(x.b.lines.adsMonths) + ' from the day your video is approved.</div>' : '') + '</div>';
  const btn = (label, act, data, cls) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '" ' + (data || '') + '>' + esc(label) + '</button>';
  const empty = (h, p, a) => '<div class="card empty"><h3>' + esc(h) + '</h3><p>' + p + '</p>' + (a || '') + '</div>';

  /* ---------- Offers ---------- */
  function viewOffers() {
    const list = C.offers;
    let h = head('Offers', 'Answer within 48 hours or the offer expires and the slot goes to someone else.');
    h += setupBanner();
    if (!list.length) h += empty('No offers right now', 'When BCN picks you for a job, the offer shows up here. Meanwhile, look for work you can apply to.', '<a class="btn" href="#/find">Find work</a>');
    else h += '<div class="stack">' + list.map(offerCard).join('') + '</div>';
    shell('offers', h, [
      'One total with the breakdown. No hidden amounts and never the brand\'s price or BCN\'s maximum.',
      'You can ask for a different total once, with a reason. BCN accepts, makes a final offer, or passes.',
      'A final offer can only be accepted or declined.',
      'An unanswered offer expires after 48 hours, both sides are told and the slot reopens.',
    ]);
  }
  function setupBanner() {
    if (C.bank) return '';
    return '<div class="banner warn"><span>Add your bank details and PAN before your first invoice. It takes two minutes.</span><a class="btn sm quiet" href="#/profile">Add now</a></div>';
  }
  function offerCard(o) {
    const late = o.hrs <= 12;
    let h = '<article class="card stack" aria-label="Offer from ' + esc(o.brand) + '"><div class="spread"><div><div class="small muted">' + esc(o.brand) + ' / ' + esc(o.camp) + '</div><h2>' + esc(o.brief) + '</h2></div>' + (o.state === 'expired' ? chip('Expired', 'lock') : o.state === 'asked' ? chip('Waiting on BCN', 'accent') : chip(o.hrs + ' hours left', late ? 'bad' : 'warn')) + '</div><p>' + esc(o.what) + '</p>' + payBlock(o) +
      '<div class="small muted">' + K.plural(o.b.videos, 'video') + ' each, final delivery ' + fmtY(o.final) + (o.product ? '. The brand sends you a product.' : '.') + '</div>';
    if (o.state === 'new') h += '<div class="stack-s">' + (o.askedOnce ? '<div class="note ok">BCN agreed to your total. Accept to confirm.</div>' : '') + btn('Accept ' + inr(totalOf(o)), 'accept', 'data-id="' + o.id + '"', 'lg block') + '<div class="cluster">' + (o.askedOnce ? '' : btn('Ask for a different total', 'ask', 'data-id="' + o.id + '"', 'quiet grow')) + btn('Decline', 'decline', 'data-id="' + o.id + '"', 'quiet') + '</div>' + (o.askedOnce ? '' : '<div class="hint">You can ask once.</div>') + '</div>';
    else if (o.state === 'asked') h += '<div class="note">You asked for ' + inr(o.ask) + '. "' + esc(o.reason) + '" BCN will accept, make a final offer or pass.</div>';
    else if (o.state === 'final') h += '<div class="note warn">This is BCN\'s final offer: ' + inr(o.total) + '. You can accept or decline.</div><div class="cluster">' + btn('Accept ' + inr(o.total), 'accept', 'data-id="' + o.id + '"', 'lg grow') + btn('Decline', 'decline', 'data-id="' + o.id + '"', 'quiet lg') + '</div>';
    else if (o.state === 'expired') h += '<div class="note lock">No answer in 48 hours, so this offer expired and the slot reopened. Nothing is held against you.</div><button class="btn quiet" data-act="dismiss" data-id="' + o.id + '">Remove</button>';
    return h + '</article>';
  }

  /* ---------- Find work ---------- */
  let findTab = 'open';
  function viewFind() {
    let h = head('Find work', 'Jobs open to apply. Apply at the shown total, or ask for a different one once.');
    h += '<div class="tabs" role="tablist"><button role="tab" aria-selected="' + (findTab === 'open') + '" data-act="ftab" data-k="open">Open now<span class="count">' + C.opps.length + '</span></button><button role="tab" aria-selected="' + (findTab === 'applied') + '" data-act="ftab" data-k="applied">I applied<span class="count">' + C.applied.length + '</span></button></div>';
    if (findTab === 'open') {
      h += C.opps.length ? '<div class="stack-s">' + C.opps.map((o) => '<a class="card" style="display:block;text-decoration:none;color:inherit" href="#/find/' + o.id + '"><div class="spread"><div><div class="small muted">' + esc(o.brand) + '</div><h3>' + esc(o.brief) + '</h3></div><div class="right"><div class="strong">' + inr(tot(o.b)) + '</div><div class="xs faint">total</div></div></div><div class="small muted" style="margin-top:8px">' + esc(o.what) + '</div><div class="cluster small" style="margin-top:8px">' + chip(o.open + ' ' + (o.open === 1 ? 'slot' : 'slots') + ' left', 'info') + chip('Delivery ' + fmt(o.final)) + '</div></a>').join('') + '</div>' : empty('Nothing open right now', 'New jobs appear here as soon as BCN opens them. You will get an email too.', '');
    } else {
      h += C.applied.length ? '<div class="stack-s">' + C.applied.map((o) => '<div class="card stack-s"><div class="spread"><div><div class="small muted">' + esc(o.brand) + '</div><h3>' + esc(o.brief) + '</h3></div>' + chip('Waiting on BCN', 'accent') + '</div><div class="small muted">You applied ' + (o.ask ? 'asking for ' + inr(o.ask) : 'at ' + inr(tot(o.b))) + '. BCN reviews applications together and gets back to you.</div></div>').join('') + '</div>' : empty('You have not applied yet', 'Open a job and apply. It shows up here while BCN decides.', '<button class="btn" data-act="ftab" data-k="open">See open work</button>');
    }
    shell('find', h, ['Replaces Opportunities. Open briefs only, with the total shown up front.', 'Applying at the shown total is one tap. A different total can be asked once, with a reason.', 'Empty states say what happens next.']);
  }
  function viewOpp(id) {
    const o = C.opps.find((x) => x.id === id) || C.applied.find((x) => x.id === id);
    if (!o) { location.hash = '#/find'; return; }
    const done = C.applied.find((x) => x.id === id);
    let h = back('#/find', 'Back to Find work') + '<div class="page-head"><div class="small muted">' + esc(o.brand) + ' / ' + esc(o.camp) + '</div><h1>' + esc(o.brief) + '</h1></div><p>' + esc(o.what) + '</p>' + payBlock(o) +
      '<div class="card"><dl class="kv"><dt>Videos</dt><dd>' + K.plural(o.b.videos, 'video') + ' each</dd><dt>Final delivery</dt><dd>' + fmtY(o.final) + '</dd><dt>Languages</dt><dd>' + esc(o.langs) + '</dd><dt>Product</dt><dd>' + (o.product ? 'The brand sends it to you. You keep it unless told otherwise.' : 'None needed') + '</dd><dt>Slots left</dt><dd>' + o.open + '</dd></dl></div>';
    if (done) h += '<div class="note ok">You applied. BCN reviews applications together and gets back to you.</div>';
    else h += '<div class="stack-s sticky-actions">' + btn('Apply at ' + inr(tot(o.b)), 'apply', 'data-id="' + o.id + '"', 'lg block') + btn('Ask for a different total', 'apply-ask', 'data-id="' + o.id + '"', 'quiet block') + '<div class="hint">You can ask once.</div></div>';
    shell('find', h, ['The brief\'s total is shown as one number with its breakdown.', 'The brand\'s price, margin and BCN\'s maximum are never shown here.']);
  }

  /* ---------- My work ---------- */
  function next(j) {
    const d = j.due;
    if (j.agr === 'todo') return { step: 'Sign the agreement', wait: 'You', due: d.agr, btn: 'Sign agreement' };
    if (j.agr === 'signed') return { step: 'BCN is checking your signed copy', wait: 'BCN', due: null, btn: 'View' };
    const pend = [];
    if (j.product) {
      if (j.prod === 'toship' && !j.addrOk) pend.push({ step: 'Confirm your delivery address', wait: 'You', due: d.prep });
      else if (j.prod === 'toship') pend.push({ step: 'Product being packed', wait: 'BCN', due: d.prep });
      else if (j.prod === 'shipped') pend.push({ step: 'Product on the way', wait: 'Courier', due: d.prep });
      else if (j.prod === 'problem') pend.push({ step: 'Product delayed, BCN is sending another', wait: 'BCN', due: d.prep });
    }
    if (j.scr !== 'ready' && j.vid.st === 'none') pend.push({ step: 'Script coming', wait: j.brandScripts ? 'BCN and brand' : 'BCN', due: d.prep });
    if (j.vid.st === 'none') {
      if (pend.length) { const you = pend.find((x) => x.wait === 'You'); return Object.assign({}, you || pend[0], { step: pend.map((x) => x.step).join(' and '), wait: Array.from(new Set(pend.map((x) => x.wait))).join(' and '), btn: you ? 'Add address' : 'See details', locked: true }); }
      return { step: 'Send your video', wait: 'You', due: d.vid, btn: 'Send video' };
    }
    if (j.vid.st === 'in') return { step: 'BCN is reviewing your video', wait: 'BCN', due: d.rev, btn: 'View' };
    if (j.vid.st === 'changes') return { step: 'Fix the video (round ' + j.vid.round + ' of 2)', wait: 'You', due: d.rev, btn: 'See changes' };
    if (j.inv === 'locked' || j.inv === 'ready') return !C.bank ? { step: 'Add bank details to send your invoice', wait: 'You', due: K.addDays(K.TODAY, 3), btn: 'Add bank details', bank: true } : { step: 'Send your invoice', wait: 'You', due: K.addDays(K.TODAY, 3), btn: 'Send invoice' };
    if (j.inv === 'returned') return { step: 'Invoice sent back: fix and resend', wait: 'You', due: K.addDays(K.TODAY, 2), btn: 'Fix invoice' };
    if (j.inv === 'sent') return { step: 'Invoice with BCN, payment within 15 days', wait: 'BCN', due: K.addDays(K.TODAY, 12), btn: 'View' };
    return { step: 'Paid', wait: 'Nobody', due: null, btn: 'View', done: true };
  }
  let workTab = 'now';
  function viewWork() {
    const now = C.jobs.filter((j) => !next(j).done), done = C.jobs.filter((j) => next(j).done);
    let h = head('My work', 'One next step for every job.') + setupBanner();
    h += '<div class="tabs" role="tablist"><button role="tab" aria-selected="' + (workTab === 'now') + '" data-act="wtab" data-k="now">In progress<span class="count">' + now.length + '</span></button><button role="tab" aria-selected="' + (workTab === 'done') + '" data-act="wtab" data-k="done">Finished<span class="count">' + done.length + '</span></button></div>';
    const list = workTab === 'now' ? now : done;
    h += list.length ? '<div class="stack-s">' + list.map(jobRow).join('') + '</div>' : empty(workTab === 'now' ? 'No jobs in progress' : 'Nothing finished yet', workTab === 'now' ? 'Accept an offer or apply for work to get started.' : 'Approved and paid jobs end up here, with your approved videos.', workTab === 'now' ? '<a class="btn" href="#/find">Find work</a>' : '');
    shell('work', h, [
      'Replaces My work, the separate Campaign page and Approved work. Each job has one page.',
      'Every row shows the current step, who it waits on, the due date and one main button.',
      'A late job turns red on its due date. BCN decides whether to extend or drop. Nothing is cancelled automatically.',
      'Finished tab holds the old Approved work list.',
    ]);
  }
  function jobRow(j) {
    const n = next(j);
    const late = n.due && K.daysFrom(n.due) < 0;
    return '<a class="card stack-s" style="display:block;text-decoration:none;color:inherit" href="#/work/' + j.id + '"><div class="spread" style="flex-wrap:nowrap"><div><div class="small muted">' + esc(j.brand) + ' / ' + esc(j.camp) + '</div><h3>' + esc(j.brief) + '</h3></div>' + (late ? chip('Late', 'bad') : n.wait === 'You' ? chip('Your turn', 'accent') : chip('Waiting', 'lock')) + '</div><div><span class="strong">' + esc(n.step) + '</span></div><div class="spread small"><span class="muted">Waiting on <strong>' + esc(n.wait) + '</strong></span>' + (n.due ? '<span>Due ' + K.due(n.due) + '</span>' : '') + '</div><span class="btn ' + (n.wait === 'You' ? '' : 'quiet') + ' block">' + esc(n.btn) + '</span></a>';
  }
  function viewJob(id) {
    const j = C.jobs.find((x) => x.id === id);
    if (!j) { location.hash = '#/work'; return; }
    const d = j.due, n = next(j);
    const late = (x) => x && K.daysFrom(x) < 0;
    let h = back('#/work', 'Back to My work') + '<div class="page-head"><div class="small muted">' + esc(j.brand) + ' / ' + esc(j.camp) + '</div><h1>' + esc(j.brief) + '</h1></div>';
    if (n.wait === 'You') h += '<div class="banner info"><span><strong>Your next step:</strong> ' + esc(n.step) + (n.due ? ', due ' + fmt(n.due) : '') + '</span></div>';
    const steps = [];
    const S = (state, name, why, body, chipHtml) => steps.push({ state, name, why, body, chipHtml });
    /* agreement */
    if (j.agr === 'ok') S('done', 'Agreement', '', '<div class="small muted">Signed and checked by BCN.</div>', chip('Done', 'ok'));
    else if (j.agr === 'signed') S('now', 'Agreement', 'BCN is checking your signed copy.', '', chip('Waiting on BCN', 'lock'));
    else S(late(d.agr) ? 'late' : 'now', 'Agreement', late(d.agr) ? 'This is late. It was due ' + fmt(d.agr) + '. BCN will get in touch.' : 'Built from the amounts you accepted. Due ' + fmt(d.agr) + '.', '<div class="stack-s"><div class="break"><div><span>Total in the agreement</span><span>' + inr(j.total) + '</span></div></div><div class="cluster">' + btn('Download agreement', 'dl-agr', '', 'quiet sm') + '</div><div class="field"><label for="sgn">Add your signed copy</label><input type="text" id="sgn" placeholder="Paste a link, or choose a file" aria-label="Signed copy link"></div><div class="cluster">' + btn('Send signed copy', 'sign', 'data-id="' + j.id + '"') + btn('Choose a file', 'file', '', 'quiet') + '</div></div>', chip('Your turn', 'accent'));
    const agrOk = j.agr === 'ok';
    /* product */
    if (j.product) {
      if (!agrOk) S('locked', 'Product', 'Unlocks after BCN checks your agreement.', '', '');
      else if (j.prod === 'delivered') S('done', 'Product', '', '<div class="small muted">Received.</div>', chip('Done', 'ok'));
      else if (j.prod === 'toship' && !j.addrOk) S('now', 'Product', 'Where should we send it?', '<div class="stack-s"><div class="card"><div class="small">' + esc(C.addr.line) + ', ' + esc(C.addr.city) + ' ' + esc(C.addr.pin) + '<br>' + esc(C.addr.phone) + '</div></div><div class="cluster">' + btn('Send to this address', 'addr-ok', 'data-id="' + j.id + '"') + '<a class="btn quiet" href="#/profile">Change address</a></div></div>', chip('Your turn', 'accent'));
      else if (j.prod === 'toship') S('now', 'Product', 'BCN is packing it. Address confirmed.', '', chip('Waiting on BCN', 'lock'));
      else if (j.prod === 'shipped') S('now', 'Product', 'On the way. If it is late, lost or damaged tell BCN and they will send another. Your due dates move.', '<div class="cluster">' + btn('It arrived', 'got', 'data-id="' + j.id + '"') + btn('There is a problem', 'prob', 'data-id="' + j.id + '"', 'quiet') + '</div>', chip('Waiting on courier', 'lock'));
      else S('now', 'Product', 'BCN is sending another one. Your due dates have moved by 7 days.', '', chip('Waiting on BCN', 'lock'));
    }
    /* script */
    if (!agrOk) S('locked', 'Script', 'Unlocks after BCN checks your agreement.', '', '');
    else if (j.scr === 'ready') S('done', 'Script', '', '<div class="card small" style="white-space:pre-line">Open on the pack in your hand. Show the texture on the back of your hand. One honest line about the smell. End with where your skin feels it first. No before and after claims.</div>', chip('Ready', 'ok'));
    else S('now', 'Script', j.brandScripts ? 'BCN is writing it and the brand approves it first. You will see it as soon as it is ready.' : 'BCN is writing it from the brief. You will see it as soon as it is ready.', '', chip('Waiting on BCN', 'lock'));
    /* video */
    const miss = [];
    if (!agrOk) miss.push('your agreement to be checked');
    if (j.product && j.prod !== 'delivered') miss.push('your product to arrive');
    if (j.scr !== 'ready') miss.push('your script to be ready');
    if (miss.length) S('locked', 'Video', 'Unlocks when ' + miss.join(' and ') + '.', '', '');
    else if (j.vid.st === 'ok') S('done', 'Video', '', '<div class="vid"><div class="thumb">Link</div><div class="small">' + esc(j.vid.link) + '</div></div>', chip('Approved', 'ok'));
    else if (j.vid.st === 'in') S('now', 'Video', 'BCN is reviewing it. Round ' + (j.vid.round + 1) + '.', '<div class="vid"><div class="thumb">Link</div><div class="small">' + esc(j.vid.link) + '</div></div>', chip('Waiting on BCN', 'lock'));
    else if (j.vid.st === 'changes') S('now', 'Video', 'BCN asked for changes (round ' + j.vid.round + ' of 2).', '<div class="note warn">"' + esc(j.vid.note) + '"</div><div class="field"><label for="vl">New link</label><input type="url" id="vl" placeholder="https://"><span class="err" hidden>Paste a full link starting with https://</span></div>' + btn('Send new video', 'vid', 'data-id="' + j.id + '"'), chip('Your turn', 'accent'));
    else S(late(d.vid) ? 'late' : 'now', 'Video', late(d.vid) ? 'This is late. It was due ' + fmt(d.vid) + '. BCN will get in touch.' : 'Due ' + fmt(d.vid) + '. We remind you a day before.', '<div class="field"><label for="vl">Paste the link to your video</label><input type="url" id="vl" placeholder="https://drive.google.com/..."><span class="err" hidden>Paste a full link starting with https://</span><span class="hint">Google Drive, YouTube, Vimeo or Instagram. Make sure BCN can open it.</span></div>' + btn('Send video', 'vid', 'data-id="' + j.id + '"'), chip('Your turn', 'accent'));
    /* invoice */
    if (j.vid.st !== 'ok') S('locked', 'Invoice and payment', 'Unlocks after all your videos are approved and your bank details are added.', '', '');
    else if (j.inv === 'paid') S('done', 'Invoice and payment', '', '<div class="small muted">Paid. Thank you.</div>', chip('Paid', 'ok'));
    else if (j.inv === 'sent') S('now', 'Invoice and payment', 'Sent. BCN pays within 15 days.', '', chip('Waiting on BCN', 'lock'));
    else if (!C.bank) S('now', 'Invoice and payment', 'Locked until you add your bank details and PAN.', '<a class="btn" href="#/profile">Add bank details</a>', chip('Your turn', 'accent'));
    else S('now', 'Invoice and payment', j.inv === 'returned' ? 'BCN sent this back: ' + esc(j.invNote || 'please check the details') + '.' : 'Your invoice is built from the agreed amounts. Nothing to retype.', btn('Review and send invoice', 'inv-open', 'data-id="' + j.id + '"'), chip('Your turn', 'accent'));
    h += '<div class="steps">' + steps.map((s, i) => '<div class="step ' + s.state + '"><div class="dot">' + (s.state === 'done' ? 'OK' : i + 1) + '</div><div class="body"><div class="name">' + esc(s.name) + ' ' + (s.chipHtml || '') + '</div>' + (s.why ? '<div class="why ' + (s.state === 'late' ? 'late' : '') + '">' + s.why + '</div>' : '') + (s.body || '') + '</div></div>').join('') + '</div>';
    h += '<div class="card stack-s"><h3>Your pay</h3>' + K.breakdown(j.b, Object.assign({}, j.b.lines, { content: Math.round((j.total - (j.b.lines.ads || 0) - (j.b.lines.posting || 0)) / (j.b.videos || 1)) }), { totalLabel: 'Total' }) + (j.b.lines.ads ? '<div class="small muted">Ad rights run ' + mo(j.b.lines.adsMonths) + ' from approval' + (j.adsEnd ? (K.daysFrom(j.adsEnd) < 0 ? ' and ended on ' + fmtY(j.adsEnd) + '. If the brand wants more time, BCN offers an extension: a new small agreement and a new payment.' : ', until ' + fmtY(j.adsEnd) + '.') : '.') + '</div>' : '') + '</div>';
    h += '<div class="card stack-s"><h3>Messages with BCN</h3><div class="thread">' + (j.msgs.map((m) => '<div class="msg ' + (m.who === 'You' ? 'me' : '') + '"><small>' + esc(m.who) + '</small>' + esc(m.text) + '</div>').join('') || '<div class="small faint">No messages yet.</div>') + '</div><div class="cluster" style="flex-wrap:nowrap"><input type="text" id="msg" placeholder="Write to BCN" aria-label="Message"><button class="btn" data-act="msg" data-id="' + j.id + '">Send</button></div></div>';
    h += '<div class="cluster"><button class="btn quiet danger" data-act="backout" data-id="' + j.id + '">I cannot do this job</button></div>';
    shell('work', h, [
      'One page per job: agreement, product, script, video, invoice and messages. Replaces the separate brief and campaign pages.',
      'A locked step says why it is locked, in plain words.',
      'The script is started from the brief notes by BCN and edited in one place only. You see it only when it is ready (after the brand approves, if that switch is on).',
      'The video unlocks when the script is ready and the product has arrived. BCN asks for changes at most 2 times.',
      'Backing out before signing reopens the slot. After signing, BCN decides: drop, product return, no payment.',
    ]);
  }

  /* ---------- Earnings ---------- */
  function viewEarnings() {
    const paid = C.jobs.filter((j) => j.inv === 'paid').reduce((a, j) => a + j.total, 0);
    const wait = C.jobs.filter((j) => j.inv === 'sent').reduce((a, j) => a + j.total, 0);
    const coming = C.jobs.filter((j) => !['sent', 'paid'].includes(j.inv)).reduce((a, j) => a + j.total, 0);
    let h = head('Earnings and invoices') + '<div class="grid3"><div class="card"><div class="small muted">Paid</div><h1>' + inr(paid) + '</h1></div><div class="card"><div class="small muted">Invoice with BCN</div><h1>' + inr(wait) + '</h1></div><div class="card"><div class="small muted">Still to earn</div><h1>' + inr(coming) + '</h1></div></div>' + setupBanner();
    h += '<div class="stack-s">' + (C.jobs.length ? C.jobs.map((j) => {
      const n = next(j);
      const st = j.inv === 'paid' ? ['Paid', 'ok'] : j.inv === 'sent' ? ['With BCN', 'info'] : j.inv === 'returned' ? ['Sent back', 'bad'] : j.vid.st !== 'ok' ? ['Locked', 'lock'] : !C.bank ? ['Needs bank details', 'warn'] : ['Ready to send', 'accent'];
      const why = j.vid.st !== 'ok' ? 'Unlocks after all your videos are approved.' : !C.bank && j.inv !== 'paid' && j.inv !== 'sent' ? 'Unlocks when you add bank details.' : '';
      return '<div class="card stack-s"><div class="spread"><div><div class="small muted">' + esc(j.brand) + ' / ' + esc(j.camp) + '</div><h3>' + esc(j.brief) + '</h3></div>' + chip(st[0], st[1]) + '</div><div class="spread"><strong>' + inr(j.total) + '</strong><span class="small muted">' + (j.inv === 'sent' ? 'Paid within 15 days' : '') + '</span></div>' + (why ? '<div class="why note lock">' + why + '</div>' : '') + '<div class="cluster">' + (j.inv === 'ready' || j.inv === 'locked' || j.inv === 'returned' ? (j.vid.st === 'ok' ? btn(C.bank ? 'Review and send invoice' : 'Add bank details', C.bank ? 'inv-open' : 'goto-bank', 'data-id="' + j.id + '" data-href="#/profile"', 'sm') : '') : btn('View invoice', 'inv-view', 'data-id="' + j.id + '"', 'quiet sm')) + '</div></div>';
    }).join('') : empty('No earnings yet', 'When you finish a job, its invoice shows here.', '<a class="btn" href="#/find">Find work</a>')) + '</div>';
    h += '<div class="card stack-s"><h3>Ad rights</h3>' + C.jobs.filter((j) => j.b.lines.ads).map((j) => '<div class="spread small"><span>' + esc(j.brand) + ', ' + esc(j.brief) + '</span><span>' + (j.adsEnd ? (K.daysFrom(j.adsEnd) < 0 ? 'Ended ' : 'Ends ') + fmtY(j.adsEnd) : 'Starts when approved') + '</span></div>').join('') + '<div class="hint">If a brand wants to keep running your video after this, BCN offers an extension. It is a new small agreement and a new payment.</div></div>';
    shell('earnings', h, ['Earnings, invoices and ad rights expiry in one place. Replaces the old Earnings and Invoices pages.', 'The invoice unlocks after all of a creator\'s videos are approved and bank details exist, and says why when locked.', 'Ad rights show an expiry date. An extension is a new small agreement and payment. ' + tc(2)]);
  }
  function invoiceDoc(j) {
    const l = Object.assign({}, j.b.lines, { content: Math.round((j.total - (j.b.lines.ads || 0) - (j.b.lines.posting || 0)) / (j.b.videos || 1)) });
    const rows = K.lines(j.b, l);
    return '<div style="background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--r-sm);padding:16px" class="stack-s"><div class="spread"><strong>Invoice BCN-2026-0150</strong><span class="small muted">' + fmtY(K.TODAY) + '</span></div><div class="small muted">From ' + esc(C.me.name) + ' to Blackcoffee Creator Network. PAN ' + (C.pan || 'ABxxxxx42K') + '</div>' + K.breakdown(j.b, l, { totalLabel: 'Total due' }) + '<div class="small muted">' + esc(j.camp) + ' / ' + esc(j.brief) + '. Built from the agreed amounts.</div></div>';
  }

  /* ---------- Profile ---------- */
  let profTab = 'profile';
  function viewProfile() {
    const m = C.me;
    const tabs = [['profile', 'Profile'], ['bank', 'Bank and tax'], ['address', 'Address'], ['insta', 'Instagram'], ['account', 'Account']];
    let h = head('Profile') + '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" aria-selected="' + (profTab === k) + '" data-act="ptab" data-k="' + k + '">' + l + '</button>').join('') + '</div>';
    if (profTab === 'profile') h += '<form class="card form" id="pf" novalidate><div class="field"><label for="bio">About you</label><textarea id="bio" maxlength="600">' + esc(m.bio) + '</textarea><span class="hint">600 characters at most.</span></div><div class="field"><label>Languages you shoot in</label><div class="pills">' + LANGS.map((l) => '<label class="pill-opt"><input type="checkbox" name="lang" value="' + l + '" ' + (m.langs.includes(l) ? 'checked' : '') + '><span ' + (l === 'اردو' ? 'dir="rtl"' : '') + '>' + l + '</span></label>').join('') + '</div></div><div class="field"><label>Content styles</label><div class="pills">' + ['Unboxing', 'Get ready with me', 'Review', 'Tutorial', 'Day in my life', 'Voiceover'].map((l) => '<label class="pill-opt"><input type="checkbox" ' + (m.styles.includes(l) ? 'checked' : '') + '>' + l + '</label>').join('') + '</div></div><div class="field"><label for="sl">Sample work <span class="faint">up to 3 links</span></label><textarea id="sl" rows="3">' + esc(m.samples.join('\n')) + '</textarea></div><button class="btn lg" type="submit">Save profile</button></form>';
    if (profTab === 'bank') h += '<form class="card form" id="bf" novalidate><p class="muted">Used only to pay you. Stored encrypted. BCN staff who are not in finance never see it.</p><div class="field"><label for="pan">PAN</label><input type="text" id="pan" value="' + esc(C.pan) + '" maxlength="10" autocapitalize="characters" placeholder="ABCDE1234F"><span class="err" hidden>PAN looks like ABCDE1234F.</span></div><div class="field"><label for="acn">Account holder name</label><input type="text" id="acn" value="' + esc(C.bank ? C.me.name : '') + '"></div><div class="grid2"><div class="field"><label for="acc">Account number</label><input type="text" id="acc" inputmode="numeric" value="' + (C.bank ? '000012344821' : '') + '"><span class="err" hidden>Enter the account number.</span></div><div class="field"><label for="ifsc">IFSC</label><input type="text" id="ifsc" value="' + (C.bank ? 'HDFC0000123' : '') + '" placeholder="HDFC0000123"><span class="err" hidden>IFSC looks like HDFC0000123.</span></div></div><button class="btn lg" type="submit">Save bank details</button></form>';
    if (profTab === 'address') h += '<form class="card form" id="af" novalidate><p class="muted">Where brands send products.</p><div class="field"><label for="al">Address</label><input type="text" id="al" value="' + esc(C.addr.line) + '"></div><div class="grid3"><div class="field"><label for="ac">City</label><input type="text" id="ac" value="' + esc(C.addr.city) + '"></div><div class="field"><label for="ap">PIN code</label><input type="text" id="ap" inputmode="numeric" value="' + esc(C.addr.pin) + '"><span class="err" hidden>6 digits.</span></div><div class="field"><label for="aph">Phone</label><input type="tel" id="aph" value="' + esc(C.addr.phone) + '"></div></div><button class="btn lg" type="submit">Save address</button></form>';
    if (profTab === 'insta') h += '<div class="card stack"><div class="spread"><div><strong>' + esc(m.handle) + '</strong><div class="small muted">' + m.followers.toLocaleString('en-IN') + ' followers</div></div>' + chip(m.verified ? 'Numbers verified' : 'Not verified', m.verified ? 'ok' : 'warn') + '</div><p class="muted">Connecting Instagram lets BCN and brands see real follower numbers. We only read public numbers.</p><div class="cluster">' + btn(m.verified ? 'Disconnect Instagram' : 'Connect Instagram', 'insta', '', m.verified ? 'quiet' : '') + '</div></div>';
    if (profTab === 'account') h += '<div class="card stack"><h3>Password</h3><div class="field"><label for="np">New password</label><input type="password" id="np" autocomplete="new-password"></div><button class="btn" data-act="toast" data-m="Password changed.">Change password</button></div><div class="card stack"><h3>Close my account</h3><p class="muted">You cannot close your account while you have open offers, jobs in progress or an unpaid invoice.</p><button class="btn danger" data-act="close-acc">Close my account</button></div>';
    shell('profile', h, ['Profile, bank and tax, address, Instagram verification and account settings, all under Profile.', 'Languages are shown in their own script (Noto Sans). Urdu reads right to left.', 'Closing an account is blocked while there is open work or an unpaid invoice, and says so.']);
    const pf = $('#pf'); if (pf) pf.addEventListener('submit', (e) => { e.preventDefault(); toast('Profile saved.'); });
    const bf = $('#bf'); if (bf) bf.addEventListener('submit', (e) => { e.preventDefault(); let ok = true; const chk = (id, re) => { const el = $(id); const bad = !re.test(el.value.trim().toUpperCase()); const er = el.nextElementSibling; if (er && er.classList.contains('err')) er.hidden = !bad; if (bad) ok = false; }; chk('#pan', /^[A-Z]{5}[0-9]{4}[A-Z]$/); chk('#acc', /^\d{9,18}$/); chk('#ifsc', /^[A-Z]{4}0[A-Z0-9]{6}$/); if (!ok) { toast('Fix the highlighted fields.'); return; } C.pan = $('#pan').value.toUpperCase(); C.bank = true; toast('Bank details saved. Your invoices are unlocked.'); viewRoute(); });
    const af = $('#af'); if (af) af.addEventListener('submit', (e) => { e.preventDefault(); const p = $('#ap'); if (!/^\d{6}$/.test(p.value)) { p.nextElementSibling.hidden = false; return; } C.addr = { line: $('#al').value, city: $('#ac').value, pin: p.value, phone: $('#aph').value }; toast('Address saved.'); });
  }

  /* ---------- Apply (public) ---------- */
  const ap = { step: 0, v: {} };
  function viewApply() {
    const steps = ['About you', 'Your content', 'Your profiles', 'Verify email'];
    const s = ap.step;
    let h = '<div style="max-width:560px;margin:0 auto;padding:16px" class="stack"><div class="logo">BCN<small>Become a creator</small></div><div class="progress"><i style="width:' + ((s + 1) / steps.length) * 100 + '%"></i></div><div class="small muted">Step ' + (s + 1) + ' of ' + steps.length + ': ' + steps[s] + '</div><form class="card form" id="apf" novalidate>';
    if (s === 0) h += '<div class="field"><label for="fn">Full name</label><input type="text" id="fn" value="' + esc(ap.v.fn || '') + '" autocomplete="name"><span class="err" hidden>Enter your full name.</span></div><div class="grid2"><div class="field"><label for="ct">City</label><input type="text" id="ct" value="' + esc(ap.v.ct || '') + '"><span class="err" hidden>City is required.</span></div><div class="field"><label for="ph">Phone</label><input type="tel" id="ph" value="' + esc(ap.v.ph || '') + '" autocomplete="tel"><span class="err" hidden>Enter a 10 digit mobile number.</span></div></div><div class="field"><label for="em">Email</label><input type="email" id="em" value="' + esc(ap.v.em || '') + '" autocomplete="email"><span class="err" hidden>That email does not look right.</span><span class="hint">We send a code here to confirm it is yours.</span></div><div class="grid2"><div class="field"><label for="gn">Gender</label><select id="gn"><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select></div><div class="field"><label for="ag">Age group</label><select id="ag"><option>18 to 24</option><option>25 to 34</option><option>35 to 44</option><option>45+</option></select></div></div>';
    if (s === 1) h += '<div class="field"><label>Categories</label><div class="pills">' + ['Beauty and skincare', 'Food and cooking', 'Home and decor', 'Fashion', 'Fitness', 'Tech and gadgets', 'Travel', 'Parenting'].map((c) => '<label class="pill-opt"><input type="checkbox" name="cat">' + c + '</label>').join('') + '</div><span class="err" hidden>Choose at least one.</span></div><div class="field"><label>Content styles</label><div class="pills">' + ['Unboxing', 'Get ready with me', 'Review', 'Tutorial', 'Day in my life', 'Voiceover'].map((c) => '<label class="pill-opt"><input type="checkbox" name="sty">' + c + '</label>').join('') + '</div><span class="err" hidden>Choose at least one.</span></div><div class="field"><label>Languages you shoot in</label><div class="pills">' + LANGS.map((l) => '<label class="pill-opt"><input type="checkbox" name="lng"><span ' + (l === 'اردو' ? 'dir="rtl"' : '') + '>' + l + '</span></label>').join('') + '</div><span class="err" hidden>Choose at least one.</span></div>';
    if (s === 2) h += '<div class="field"><label for="ig">Instagram handle</label><input type="text" id="ig" placeholder="@yourname" value="' + esc(ap.v.ig || '') + '"><span class="err" hidden>An Instagram handle is required.</span></div><div class="field"><label for="fl">Followers</label><input type="number" id="fl" value="' + esc(ap.v.fl || '') + '"></div><button type="button" class="btn quiet" data-act="toast" data-m="This opens Instagram to confirm your numbers.">Verify with Instagram</button><div class="field"><label for="sm">Links to your best work <span class="faint">up to 3, optional</span></label><textarea id="sm" rows="3" placeholder="https://"></textarea></div><div class="field"><label>Equipment you have</label><div class="pills">' + ['Smartphone (high FPS)', 'Lapel microphone', 'Ring light or softbox', 'Mirrorless or DSLR'].map((c) => '<label class="pill-opt"><input type="checkbox" name="eq">' + c + '</label>').join('') + '</div></div><div class="field"><label for="ta">How quickly can you deliver?</label><select id="ta"><option>48 hours</option><option>3 to 5 days</option><option>A week or more</option></select></div>';
    if (s === 3) h += '<p>We sent a 6 digit code to <strong>' + esc(ap.v.em || 'your email') + '</strong>. Enter it to finish.</p><div class="field"><input class="code-input" type="text" inputmode="numeric" maxlength="6" id="cd" placeholder="000000" aria-label="Code"><span class="err" hidden>That code is not right. Try again.</span><span class="hint">Prototype: the code is 123456.</span></div><button type="button" class="linkbtn" data-act="toast" data-m="New code sent.">Send a new code</button>';
    h += '<div class="cluster" style="margin-top:8px">' + (s > 0 ? '<button type="button" class="btn quiet lg" data-act="ap-back">Back</button>' : '<a class="btn quiet lg" href="#/signin">I already have an account</a>') + '<button class="btn lg grow" type="submit">' + (s === 3 ? 'Send my application' : 'Continue') + '</button></div></form></div>';
    app.innerHTML = h;
    K.setNotes(['Creators apply on the public form and confirm their email with a code before the account is created.', 'BCN then approves or rejects. Creators get an email either way. ' + tc(1), 'Languages are in native script, Noto Sans.']);
    $('#apf').addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = (sel, cond) => { const el = $(sel); const er = el.closest('.field').querySelector('.err'); if (er) er.hidden = !cond; return cond; };
      let ok = true;
      if (s === 0) { const r = [bad('#fn', $('#fn').value.trim().length < 2), bad('#ct', $('#ct').value.trim().length < 2), bad('#ph', !/^\d{10}$/.test($('#ph').value.replace(/\D/g, '').slice(-10)) || $('#ph').value.replace(/\D/g, '').length < 10), bad('#em', !/^\S+@\S+\.\S+$/.test($('#em').value.trim()))]; ok = !r.some(Boolean); if (ok) Object.assign(ap.v, { fn: $('#fn').value, ct: $('#ct').value, ph: $('#ph').value, em: $('#em').value }); }
      if (s === 1) { ['cat', 'sty', 'lng'].forEach((n) => { const any = $$('input[name=' + n + ']:checked').length > 0; const er = $('input[name=' + n + ']').closest('.field').querySelector('.err'); er.hidden = any; if (!any) ok = false; }); }
      if (s === 2) { ok = !bad('#ig', $('#ig').value.trim().length < 2); if (ok) ap.v.ig = $('#ig').value; }
      if (s === 3) { ok = !bad('#cd', $('#cd').value !== '123456'); }
      if (!ok) { toast('Fix the highlighted fields.'); return; }
      if (s === 3) { location.hash = '#/waiting'; return; }
      ap.step++; viewApply(); window.scrollTo(0, 0);
    });
  }
  function viewWaiting() {
    app.innerHTML = '<div style="max-width:480px;margin:0 auto;padding:24px" class="stack"><div class="logo">BCN<small>Creator</small></div><div class="card stack"><h1>We have your application</h1><p>Thank you' + (ap.v.fn ? ', ' + esc(ap.v.fn.split(' ')[0]) : '') + '. Your email is confirmed. BCN reviews applications within 3 working days and emails you either way.</p><div class="note">While you wait, nothing else is needed from you.</div><button class="btn quiet" data-act="goto-hash" data-href="#/welcome">Prototype: BCN approved me</button></div></div>';
    K.setNotes(['The account is created only after the email code is confirmed, and you cannot sign in until BCN approves.', 'The "approved" button simulates the approval email. ' + tc(1)]);
  }
  function viewWelcome() {
    app.innerHTML = '<div style="max-width:440px;margin:0 auto;padding:24px" class="stack"><div class="logo">BCN<small>Creator</small></div><div class="card stack"><h1>You are approved</h1><p class="muted">Set a password to start.</p><div class="field"><label for="p1">Password</label><input type="password" id="p1" autocomplete="new-password"><span class="hint">At least 10 characters.</span><span class="err" hidden>Use at least 10 characters.</span></div><button class="btn lg block" id="go">Continue</button></div></div>';
    $('#go').onclick = () => { if ($('#p1').value.length < 10) { $('#p1').parentElement.querySelector('.err').hidden = false; return; } location.hash = '#/terms'; };
    K.setNotes(['First sign-in after approval: set a password, then accept the platform agreement once.']);
  }
  function viewTerms() {
    app.innerHTML = '<div style="max-width:560px;margin:0 auto;padding:24px" class="stack"><div class="logo">BCN<small>Creator</small></div><div class="card stack"><h1>Platform agreement</h1><div class="card" style="max-height:220px;overflow:auto" tabindex="0"><p class="small muted">By working through BCN you agree to deliver what each offer says, to keep brand products safe, and that BCN pays within 15 days of a correct invoice. Each job also has its own short agreement built from its offer.</p><p class="small muted">Full terms are on the Terms page.</p></div><label class="check"><input type="checkbox" id="ok"><span>I have read and accept the platform agreement</span></label><button class="btn lg block" id="go">Accept and continue</button></div></div>';
    $('#go').onclick = () => { if (!$('#ok').checked) { toast('Tick the box to continue.'); return; } location.hash = '#/'; toast('Welcome to BCN.'); };
    K.setNotes(['One platform-level agreement, accepted once. Each job then has its own agreement built from its accepted amounts.']);
  }
  function viewSignin() {
    app.innerHTML = '<div style="max-width:420px;margin:0 auto;padding:24px" class="stack"><div class="logo">BCN<small>Sign in</small></div><div class="card stack"><div class="field"><label for="e">Email</label><input type="email" id="e" value="aanya@example.com"></div><div class="field"><label for="p">Password</label><input type="password" id="p" value="password123"></div><button class="btn lg block" id="go">Sign in</button><a href="#/forgot">Forgot password</a><hr style="border:0;border-top:1px solid var(--line);width:100%"><a href="#/apply">New here? Apply to become a creator</a></div></div>';
    $('#go').onclick = () => (location.hash = '#/');
    K.setNotes(['Creators and brands sign in with email and password. Staff also get an emailed code.']);
  }
  function viewForgot() {
    app.innerHTML = '<div style="max-width:420px;margin:0 auto;padding:24px" class="stack"><div class="logo">BCN<small>Reset password</small></div><div class="card stack" id="fc"><div class="field"><label for="e">Email</label><input type="email" id="e"></div><button class="btn lg block" id="go">Send reset link</button><a href="#/signin">Back to sign in</a></div></div>';
    $('#go').onclick = () => { $('#fc').innerHTML = '<h2>Check your email</h2><p class="muted">If an account exists for that address, a reset link is on its way.</p><a href="#/signin">Back to sign in</a>'; };
    K.setNotes(['Forgot password works for creators, brands and staff.']);
  }

  /* ---------- actions ---------- */
  const A_ = K.acts;
  A_.toast = (t) => toast(t.dataset.m);
  A_['goto-hash'] = (t) => (location.hash = t.dataset.href);
  A_['goto-bank'] = () => { profTab = 'bank'; location.hash = '#/profile'; };
  A_.ftab = (t) => { findTab = t.dataset.k; viewRoute(); };
  A_.wtab = (t) => { workTab = t.dataset.k; viewRoute(); };
  A_.ptab = (t) => { profTab = t.dataset.k; viewRoute(); };
  A_.dismiss = (t) => { C.offers = C.offers.filter((o) => o.id !== t.dataset.id); viewRoute(); };
  A_.accept = (t) => {
    const o = C.offers.find((x) => x.id === t.dataset.id);
    K.confirm({ title: 'Accept this offer', text: 'You will be paid <strong>' + inr(totalOf(o)) + '</strong> for ' + esc(o.brief) + '. Next you sign a short agreement built from these amounts.', ok: 'Accept', onOk: () => { C.offers = C.offers.filter((x) => x.id !== o.id); C.jobs.unshift({ id: 'j' + Date.now(), brand: o.brand, camp: o.camp, brief: o.brief, b: o.b, total: totalOf(o), product: o.product, brandScripts: o.brand === 'Kora Skin', final: o.final, agr: 'todo', prod: o.product ? 'toship' : 'na', scr: 'wait', vid: { st: 'none', round: 0 }, inv: 'locked', due: { agr: K.addDays(K.TODAY, 3), prep: K.addDays(K.TODAY, 10), vid: K.addDays(o.final, -12), rev: K.addDays(o.final, -7) }, msgs: [] }); toast('Accepted. Your next step is to sign the agreement.'); location.hash = '#/work/' + C.jobs[0].id; } });
  };
  A_.decline = (t) => K.confirm({ title: 'Decline this offer', text: 'The slot reopens for someone else. You can still apply to other work.', ok: 'Decline', danger: true, onOk: () => { C.offers = C.offers.filter((x) => x.id !== t.dataset.id); toast('Declined.'); viewRoute(); } });
  const askModal = (title, onSend, defaultTotal, shown) => {
    K.modal({ title, body: '<p class="muted">You can ask once. BCN will accept, make a final offer, or pass.</p><div class="field"><label for="at">The total you would like</label><input type="number" id="at" value="' + defaultTotal + '" min="1"><span class="hint">Shown total: ' + inr(shown) + '</span><span class="err" hidden>Enter a total.</span></div><div class="field"><label for="ar">Why</label><textarea id="ar"></textarea><span class="err" hidden>Add a short reason.</span></div>', foot: '<button class="btn quiet" data-act="close">Cancel</button><button class="btn" id="ask-go">Send</button>' });
    $('#ask-go').onclick = () => { const v = +$('#at').value, r = $('#ar').value.trim(); $('#at').nextElementSibling.nextElementSibling.hidden = v > 0; $('#ar').nextElementSibling.hidden = !!r; if (!(v > 0) || !r) return; K.closeAll(); onSend(v, r); };
  };
  A_.ask = (t) => { const o = C.offers.find((x) => x.id === t.dataset.id); askModal('Ask for a different total', (v, r) => { o.state = 'asked'; o.askedOnce = true; o.ask = v; o.reason = r; toast('Sent to BCN.'); viewRoute(); }, totalOf(o) + 1000, totalOf(o)); };
  A_.apply = (t) => { const o = C.opps.find((x) => x.id === t.dataset.id); K.confirm({ title: 'Apply at ' + inr(tot(o.b)), text: 'BCN reviews all applications together and gets back to you.', ok: 'Apply', onOk: () => { C.opps = C.opps.filter((x) => x.id !== o.id); C.applied.push(o); findTab = 'applied'; toast('Applied.'); location.hash = '#/find'; } }); };
  A_['apply-ask'] = (t) => { const o = C.opps.find((x) => x.id === t.dataset.id); askModal('Apply with a different total', (v, r) => { o.ask = v; o.reason = r; C.opps = C.opps.filter((x) => x.id !== o.id); C.applied.push(o); findTab = 'applied'; toast('Applied. BCN sees your total and reason.'); location.hash = '#/find'; }, tot(o.b) + 1000, tot(o.b)); };
  A_['dl-agr'] = () => toast('Agreement downloaded.');
  A_.file = () => toast('File chooser opens here.');
  A_.sign = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); if (!$('#sgn').value.trim()) { toast('Paste a link to your signed copy first.'); return; } j.agr = 'signed'; toast('Sent. BCN will check it.'); viewRoute(); };
  A_['addr-ok'] = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); j.addrOk = true; toast('Address confirmed.'); viewRoute(); };
  A_.got = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); j.prod = 'delivered'; toast('Thanks. Marked as received.'); viewRoute(); };
  A_.prob = (t) => K.confirm({ title: 'Tell BCN about the product', reason: 'What happened', ok: 'Send', onOk: (r) => { const j = C.jobs.find((x) => x.id === t.dataset.id); j.prod = 'problem'; j.msgs.push({ who: 'You', text: 'Product problem: ' + r }); toast('BCN will send another one. Your dates move.'); viewRoute(); } });
  A_.vid = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); const v = $('#vl').value.trim(); const er = $('#vl').parentElement.querySelector('.err'); if (!/^https?:\/\/\S+\.\S+/.test(v)) { er.hidden = false; return; } j.vid = { st: 'in', round: j.vid.round, link: v }; toast('Sent for review.'); viewRoute(); };
  A_.msg = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); const v = $('#msg').value.trim(); if (!v) return; j.msgs.push({ who: 'You', text: v }); viewRoute(); };
  A_.backout = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); const signed = j.agr !== 'todo'; K.confirm({ title: 'I cannot do this job', text: signed ? 'You have already signed. BCN will decide what happens next, which may include returning the product. No payment is made for work not delivered.' : 'You have not signed yet, so you can step back now. The slot reopens for someone else.', reason: 'Tell BCN why', ok: 'Tell BCN', danger: true, onOk: () => { if (!signed) { C.jobs = C.jobs.filter((x) => x.id !== j.id); toast('Done. The slot reopens.'); location.hash = '#/work'; } else { j.msgs.push({ who: 'You', text: 'I cannot do this job.' }); toast('BCN has been told and will get in touch.'); viewRoute(); } } }); };
  A_['inv-open'] = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); K.modal({ title: 'Your invoice', body: invoiceDoc(j) + '<p class="small muted" style="margin-top:12px">Everything is filled in from the agreed amounts. Check it and send.</p>', foot: '<button class="btn quiet" data-act="close">Close</button><button class="btn" id="inv-go">Send invoice</button>' }); $('#inv-go').onclick = () => { j.inv = 'sent'; K.closeAll(); toast('Invoice sent. BCN pays within 15 days.'); viewRoute(); }; };
  A_['inv-view'] = (t) => { const j = C.jobs.find((x) => x.id === t.dataset.id); K.modal({ title: 'Invoice', body: invoiceDoc(j) }); };
  A_.insta = () => { C.me.verified = !C.me.verified; toast(C.me.verified ? 'Instagram connected.' : 'Instagram disconnected.'); viewRoute(); };
  A_['close-acc'] = () => { const open = C.jobs.filter((j) => j.inv !== 'paid').length + C.offers.length; if (open) { K.modal({ title: 'You cannot close your account yet', body: '<p>You have ' + C.offers.length + ' open offer(s) and ' + C.jobs.filter((j) => j.inv !== 'paid').length + ' job(s) not yet paid. Finish or step back from them first, or ask BCN.</p>', foot: '<button class="btn" data-act="close">OK</button>' }); } else K.confirm({ title: 'Close my account', text: 'This cannot be undone.', ok: 'Close account', danger: true, onOk: () => toast('Account closed.') }); };
  A_['ap-back'] = () => { ap.step--; viewApply(); };

  /* ---------- routing and demo ---------- */
  const routes = [
    { path: '/', f: viewOffers }, { path: '/find', f: viewFind }, { path: '/find/:id', f: (p) => viewOpp(p.id) }, { path: '/work', f: viewWork }, { path: '/work/:id', f: (p) => viewJob(p.id) }, { path: '/earnings', f: viewEarnings }, { path: '/profile', f: viewProfile },
    { path: '/apply', f: () => { ap.step = 0; ap.v = {}; viewApply(); } }, { path: '/waiting', f: viewWaiting }, { path: '/welcome', f: viewWelcome }, { path: '/terms', f: viewTerms }, { path: '/signin', f: viewSignin }, { path: '/forgot', f: viewForgot },
  ];
  let cur = null, curP = {};
  function viewRoute() { if (cur) cur.f(curP); }
  const job = () => C.jobs.find((j) => j.id === (location.hash.match(/work\/(\w+)/) || [])[1]) || C.jobs.find((j) => j.agr !== 'ok' || j.vid.st !== 'ok') || C.jobs[0];
  const live = () => C.jobs.find((j) => j.id !== 'j2' && j.inv !== 'paid') || C.jobs[0];
  K.menuBtn();
  K.watch();
  K.demo({
    title: 'Creator prototype',
    confirms: CONFIRMS,
    sections: [
      { title: 'Move the job along (as BCN)', items: [
        { label: 'BCN checks agreement', run: () => { const j = live(); if (j.agr === 'signed') { j.agr = 'ok'; j.scr = 'wait'; toast('Agreement checked. Product and script start.'); } else toast('Sign the agreement first.'); viewRoute(); } },
        { label: 'Product shipped', run: () => { const j = live(); if (j.agr === 'ok' && j.prod === 'toship' && j.addrOk) { j.prod = 'shipped'; toast('Product shipped.'); } else toast('Needs the agreement checked and address confirmed.'); viewRoute(); } },
        { label: 'Script ready', run: () => { const j = live(); if (j.agr === 'ok') { j.scr = 'ready'; toast('Script ready' + (j.brandScripts ? ' (brand approved).' : '.')); } else toast('Agreement not checked yet.'); viewRoute(); } },
        { label: 'BCN approves video', run: () => { const j = live(); if (j.vid.st === 'in') { j.vid.st = 'ok'; toast('Video approved.'); } else toast('No video waiting.'); viewRoute(); } },
        { label: 'BCN asks for changes', run: () => { const j = live(); if (j.vid.st === 'in') { j.vid = { st: 'changes', round: Math.min(2, j.vid.round + 1), note: 'Please show the pack label clearly at the start.' }; toast('Changes requested.'); } else toast('No video waiting.'); viewRoute(); } },
        { label: 'BCN pays', run: () => { const j = C.jobs.find((x) => x.inv === 'sent'); if (j) { j.inv = 'paid'; toast('Paid.'); } else toast('No invoice sent.'); viewRoute(); } },
        { label: 'BCN returns invoice', run: () => { const j = C.jobs.find((x) => x.inv === 'sent'); if (j) { j.inv = 'returned'; j.invNote = 'bank name does not match PAN'; toast('Invoice returned.'); } else toast('No invoice sent.'); viewRoute(); } },
      ] },
      { title: 'Offers and work', items: [
        { label: 'Offer expires', run: () => { const o = C.offers.find((x) => x.state === 'new'); if (o) { o.state = 'expired'; toast('Offer expired after 48 hours.'); } viewRoute(); } },
        { label: 'BCN accepts my ask', run: () => { const o = C.offers.find((x) => x.state === 'asked'); if (o) { o.state = 'new'; o.b = Object.assign({}, o.b); o.total = o.ask; toast('BCN accepted your total.'); } else toast('You have not asked for a total.'); viewRoute(); } },
        { label: 'BCN sends final offer', run: () => { const o = C.offers.find((x) => x.state === 'asked'); if (o) { o.state = 'final'; o.total = o.ask - 500; toast('Final offer received.'); } else toast('You have not asked for a total.'); viewRoute(); } },
        { label: 'BCN shortlists my application', run: () => { const a = C.applied.shift(); if (a) { C.offers.push({ id: 'o' + Date.now(), brand: a.brand, camp: a.camp, brief: a.brief, what: a.what, b: a.b, product: a.product, hrs: 48, state: 'new', final: a.final }); toast('You have a new offer.'); } else toast('No applications yet.'); viewRoute(); } },
        { label: 'Empty states', run: () => { C.offers = []; C.opps = []; C.applied = []; C.jobs = []; toast('Lists emptied.'); viewRoute(); } },
        { label: 'Reset', run: () => { seed(); toast('Sample data restored.'); viewRoute(); } },
      ] },
      { title: 'Other screens', items: [{ label: 'Apply', run: () => (location.hash = '#/apply') }, { label: 'Sign in', run: () => (location.hash = '#/signin') }, { label: 'Forgot password', run: () => (location.hash = '#/forgot') }] },
    ],
  });
  K.start(routes, (r, p) => { cur = r; curP = p; viewRoute(); });
})();
