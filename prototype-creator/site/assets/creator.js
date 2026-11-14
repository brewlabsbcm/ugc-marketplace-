/* blackcoffee network creator prototype: every creator page, start to end.
   Needs core.js (window.BCN) and creator-data.js (window.BCN_CREATOR). Made-up data; nothing is saved. */
(function () {
  'use strict';
  var B = window.BCN, C = window.BCN_CREATOR, Q = B.Q, me = C.me;
  var esc = B.esc, inr = B.inr, kfmt = B.kfmt, $ = B.$, $$ = B.$$, note = B.note, pill = B.pill, av = B.av, LOGO = B.LOGO, check = B.check;

  function theme() { try { return localStorage.getItem('bcn-theme') || 'light'; } catch (e) { return 'light'; } }
  B.config({
    portal: 'Creator', home: 'home.html', theme: theme(), search: false,
    me: { name: me.name, short: me.name, role: '@' + me.ig },
    nav: [
      { id: 'home', label: 'Home', href: 'home.html' },
      { id: 'work', label: 'Find work', href: 'work.html', n: 2 },
      { id: 'campaigns', label: 'My work', href: 'campaigns.html', n: 2 },
      { id: 'earnings', label: 'Earnings', href: 'earnings.html' },
      { id: 'profile', label: 'Profile', href: 'profile.html' }
    ],
    tabbar: ['home', 'work', 'campaigns', 'earnings', 'profile'],
    foot: [{ id: 'emails', label: 'Toasts and emails', href: 'emails.html' }],
    section: { home: 'home', work: 'work', offer: 'campaigns', campaigns: 'campaigns', campaign: 'campaigns', invoice: 'earnings', earnings: 'earnings', profile: 'profile', emails: 'emails' }
  });
  B.canned({
    logout: ['info', 'Logged out', 'See you soon, Meher.'],
    login: ['ok', 'Welcome back, Meher'],
    saved: ['ok', 'Changes saved'],
    sent_app: ['ok', 'Application sent', 'We’ve emailed you a copy.'],
    link_sent: ['ok', 'Link sent', 'If that email has an account, the link is on its way. It works for 24 hours.'],
    pw_set: ['ok', 'Password set', 'You’re logged in.'],
    agreed: ['ok', 'Agreement signed', 'A copy is in your email and under Profile.'],
    details: ['ok', 'Details saved', 'They’ll be printed on your invoices.'],
    bank: ['ok', 'Bank account saved', 'BCN pays to this account. Changing it later asks for your password.'],
    ig: ['ok', 'Instagram connected', 'Your numbers are read from Instagram each Monday.'],
    accept: ['ok', 'Offer accepted', 'Your campaign agreement is next. It takes a minute.', 'Undo'],
    counter: ['ok', 'Fee suggested', 'BCN answers by 16 Nov. You’ll get an email.'],
    decline: ['ok', 'Offer declined', 'Thanks for letting us know. No penalty.', 'Undo'],
    applied: ['ok', 'Applied', 'BCN will let you know either way.', 'Undo'],
    link: ['ok', 'Video sent', 'BCN checks it first, then the brand.'],
    invoice: ['ok', 'Invoice sent', 'MA-015 for ₹28,000. BCN pays within 15 days of receiving it.'],
    download: ['ok', 'Downloaded'],
    copied: ['ok', 'Copied'],
    error: ['bad', 'Couldn’t save', 'Check your connection and try again. Nothing was lost.']
  });
  function brandAv(id, cls) { return av(C.brands[id], 'av--b ' + (cls || '')); }
  function fee(o) { return o.videos + ' ' + (o.videos === 1 ? o.format.split(' ')[0] : o.format.split(' ')[0] + 's') + ' × ' + inr(o.fee); }
  function linkRow(ph, btn) { return '<div class="linkrow"><input class="input" placeholder="' + esc(ph) + '"><button class="btn btn--primary" data-toast="link" data-wait>' + esc(btn || 'Send') + '</button></div>'; }

  /* public frame: application and log in, no sidebar */
  function pub(content, opts) {
    opts = opts || {};
    document.documentElement.setAttribute('data-theme', theme());
    document.body.insertAdjacentHTML('afterbegin', '<div class="pub"><header class="pub__top"><a class="word" href="login.html">blackcoffee <b>network</b></a>' + (opts.right || '') + '</header><main class="pub__main' + (opts.sm ? ' pub__main--sm' : '') + '">' + content + '</main><footer class="pub__foot"><a href="#">Terms</a><a href="#">Privacy</a><span>Blackcoffee Media LLP</span></footer></div><div class="toasts" id="toasts" aria-live="polite"></div>');
  }

  /* =====================================================================
     APPLY: five short steps
     ===================================================================== */
  function pageApply() {
    var step = Q.get('step') || '1', n = 5, at = step === 'sent' ? 6 : +step;
    var opt = function (t, on) { return '<button type="button" class="option" aria-pressed="' + (on ? 'true' : 'false') + '">' + t + '</button>'; };
    var titles = ['About you', 'Your channels', 'What you make', 'Your work', 'Check and send'];
    var bodies = {
      1: '<h1>About you</h1><p class="lead">So BCN knows who you are and how to reach you.</p>' +
        '<div class="field"><label class="label">Full name</label><input class="input" value="Meher Arora" autocomplete="name"></div>' +
        '<div class="form-grid"><div class="field"><label class="label">Email</label><input class="input" value="meher.arora@gmail.com" type="email"></div><div class="field"><label class="label">Phone, on WhatsApp</label><span class="prefix"><span>+91</span><input class="input" style="padding-left:40px" value="98490 11220"></span></div></div>' +
        '<div class="form-grid"><div class="field"><label class="label">City</label><input class="input" value="Hyderabad"></div><div class="field"><label class="label">Age</label><select class="select"><option>18 to 24</option><option selected>25 to 34</option><option>35 to 44</option><option>45 and over</option></select></div></div>' +
        '<div class="field"><label class="label">Gender <i>(optional)</i></label><div class="options">' + opt('Woman', true) + opt('Man') + opt('Non-binary') + opt('Rather not say') + '</div></div>',
      2: '<h1>Your channels</h1><p class="lead">Connect Instagram and your numbers are read from it, so brands can trust them. It only reads; it never posts.</p>' +
        '<button type="button" class="connect connected" data-toast="ig">' + LOGO.instagram + '<div><b>@meher.arora_films</b><span>Connected · 8.9K followers · 4.6% engagement</span></div></button>' +
        '<p class="xs faint mt-s">Not a business or creator account? <a class="link" href="#">Switch in two minutes</a>, or type your handle and we’ll check it by hand.</p>' +
        '<div class="field mt"><label class="label">YouTube <i>(optional)</i></label><span class="prefix"><span>@</span><input class="input" placeholder="your channel"></span></div>' +
        '<div class="field"><label class="label">Anywhere else <i>(optional)</i></label><input class="input" placeholder="Website or portfolio link"></div>',
      3: '<h1>What you make</h1><p class="lead">Pick up to three. Briefs on Find work are matched to these.</p>' +
        '<div class="field"><label class="label">Categories</label><div class="options">' + ['Beauty & skincare', 'Fashion', 'Food & drink', 'Fitness', 'Home & living', 'Tech & gadgets', 'Parenting', 'Travel'].map(function (c, i) { return opt(c, i < 2); }).join('') + '</div><div class="hint">2 of 3 picked</div></div>' +
        '<div class="field"><label class="label">Languages you shoot in</label><div class="options">' + ['English', 'Hindi', 'Telugu', 'Tamil', 'Marathi', 'Bengali', 'Kannada', 'Gujarati'].map(function (c, i) { return opt(c, i < 3); }).join('') + '</div></div>' +
        '<div class="field"><label class="label">Styles</label><div class="options">' + ['Get ready with me', 'Review', 'Tutorial', 'Unboxing', 'Day in my life', 'Comedy'].map(function (c, i) { return opt(c, i === 0 || i === 3); }).join('') + '</div></div>',
      4: '<h1>Your work</h1><p class="lead">Two or three videos you’re proud of. Links only.</p>' +
        '<div class="field"><label class="label">Sample videos</label><div class="stack"><div class="prefix"><span style="left:12px">' + LOGO.instagram + '</span><input class="input" style="padding-left:36px" value="instagram.com/reel/C8kq2…"></div><div class="prefix"><span style="left:12px">' + LOGO.drive + '</span><input class="input" style="padding-left:36px" value="drive.google.com/file/d/1Hx…"></div><input class="input" placeholder="Paste a third link (optional)"></div><div class="hint">The platform logo appears when you paste. Drive links must be open to anyone with the link.</div></div>' +
        '<div class="field"><label class="label">What you shoot on</label><div class="options">' + opt('Phone', true) + opt('Camera') + opt('Mic', true) + opt('Lights') + opt('Tripod or gimbal', true) + '</div></div>' +
        '<div class="field"><label class="label">How fast you usually deliver a video</label><div class="options">' + opt('2 to 3 days') + opt('3 to 5 days', true) + opt('About a week') + opt('More than a week') + '</div></div>' +
        '<div class="field"><label class="label">Your usual fee per video</label><div class="options">' + opt('Under ₹5,000') + opt('₹5,000 – 8,000') + opt('₹8,000 – 15,000', true) + opt('₹15,000 – 25,000') + opt('₹25,000+') + '</div><div class="hint">Only BCN sees this. Each brief comes with its own fee.</div></div>',
      5: '<h1>Check and send</h1><p class="lead">You can change anything until BCN looks at it.</p>' +
        [['About you', 'Meher Arora · Hyderabad · 25 to 34<br>meher.arora@gmail.com · +91 98490 11220', 1], ['Your channels', B.ig('meher.arora_films', 8900, true), 2], ['What you make', 'Fashion, Beauty & skincare · English, Hindi, Telugu', 3], ['Your work', '2 samples · phone, mic, tripod · 3 to 5 days · ₹8,000 – 15,000', 4]].map(function (r) {
          return '<div class="slot"><div class="slot__h"><b>' + r[0] + '</b><a class="link small" href="apply.html?step=' + r[2] + '">Change</a></div><div class="small muted mt-xs">' + r[1] + '</div></div>';
        }).join('') +
        '<label class="small mt" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" class="checkbox" checked style="margin-top:2px"> <span>I’ve read the <a class="link" href="#">privacy policy</a>. BCN can contact me about my application on email and WhatsApp.</span></label>',
      sent: '<h1>Application sent, Meher</h1><p class="lead">We’ve emailed you a copy. You’ll hear from us by email either way.</p>' +
        '<ol class="journey mt"><li><b>Sent</b> · today</li><li><b>BCN looks at your work and Instagram.</b> You can still change your application.</li><li><b>You get an email.</b> If you’re in, it has a link to set your password.</li></ol>' +
        '<div class="note mt">Questions? Write to <a class="link" href="#">brew@blackcoffee.media</a>.</div>'
    };
    var noteMap = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, sent: 6 };
    pub(
      (step !== 'sent' ? '<div' + note(7) + '><div class="progress" style="--n:5">' + [1, 2, 3, 4, 5].map(function (i) { return '<i class="' + (i <= at ? 'd' : '') + '"></i>'; }).join('') + '</div><div class="progress-label"><span>Step ' + at + ' of ' + n + ': ' + titles[at - 1] + '</span><span>About 4 minutes</span></div></div>' : '') +
      '<div class="formcard"' + note(noteMap[step]) + '>' + bodies[step] +
        (step !== 'sent' ? '<div class="formcard__foot">' + (at > 1 ? '<a class="btn btn--ghost" href="apply.html?step=' + (at - 1) + '">← Back</a>' : '<span></span>') + (at < 5 ? '<a class="btn btn--primary" href="apply.html?step=' + (at + 1) + '">Continue</a>' : '<a class="btn btn--primary" href="apply.html?step=sent" data-toast="sent_app">Send application</a>') + '</div>' : '') +
      '</div>' + (step === '1' ? '<p class="small faint mt" style="text-align:center">Your answers are kept on this device if you leave and come back.</p>' : ''),
      { right: '<a class="btn btn--sm" href="login.html">Log in</a>' });
  }

  /* =====================================================================
     LOG IN, FORGOT PASSWORD, SET PASSWORD
     ===================================================================== */
  function pageLogin() {
    var v = Q.get('v') || 'login', body = '';
    if (v === 'login') body = '<h1>Log in</h1><p class="lead">Creators and brands log in here.</p><div class="field"><label class="label">Email</label><input class="input" value="meher.arora@gmail.com"></div><div class="field"><div class="split"><label class="label">Password</label><a class="link xs" href="login.html?v=forgot">Forgot password?</a></div><input class="input" type="password" value="password123"></div><a class="btn btn--primary btn--block btn--lg" href="home.html" data-toast="login">Log in</a><p class="small muted mt" style="text-align:center">New here? <a class="link" href="apply.html">Apply as a creator</a></p>';
    if (v === 'forgot') body = '<h1>Forgot your password?</h1><p class="lead">Enter your email. If it has an account, we’ll send a link to set a new password.</p><div class="field"><label class="label">Email</label><input class="input" value="meher.arora@gmail.com"></div><a class="btn btn--primary btn--block btn--lg" href="login.html?v=sent">Send the link</a><p class="small mt" style="text-align:center"><a class="link" href="login.html">← Back to log in</a></p>';
    if (v === 'sent') body = '<h1>Check your email</h1><p class="lead">If meher.arora@gmail.com has an account, a link is on its way. It works once, for 24 hours, on any device.</p><div class="note">Nothing after 5 minutes? Check spam, or <a class="link" href="login.html?v=forgot">send it again</a>. You can ask for 3 links an hour.</div><p class="small mt" style="text-align:center"><a class="link" href="login.html">← Back to log in</a></p>';
    if (v === 'set') body = '<h1>Set your password</h1><p class="lead">Welcome to the network, Meher. You’ll log in with <b>meher.arora@gmail.com</b>.</p><div class="field"><label class="label">New password</label><input class="input" type="password" value="••••••••••"><div class="hint">At least 8 characters.</div></div><div class="field"><label class="label">Same again</label><input class="input" type="password" value="••••••••••"></div><a class="btn btn--primary btn--block btn--lg" href="setup.html" data-toast="pw_set">Set password and continue</a>';
    if (v === 'expired') body = '<h1>That link has expired</h1><p class="lead">Links work once, for 24 hours. Get a new one; it goes to the same email.</p><a class="btn btn--primary btn--block btn--lg" href="login.html?v=sent" data-toast="link_sent">Email me a new link</a><p class="small mt" style="text-align:center"><a class="link" href="login.html">← Back to log in</a></p>';
    pub('<div class="formcard"' + note({ login: 1, forgot: 2, sent: 2, set: 3, expired: 4 }[v]) + '>' + body + '</div>', { sm: true });
  }

  /* =====================================================================
     SET-UP: four steps before the first invoice
     ===================================================================== */
  function pageSetup() {
    var s = Q.get('s') || '1', at = s === 'done' ? 5 : +s;
    var steps = [
      ['Creator agreement', 'Needed before you accept an offer', 'agree'],
      ['Your details for invoices', 'Legal name, PAN, address', 'details'],
      ['Bank account', 'Where BCN pays you', 'bank'],
      ['Verify Instagram', 'Already connected when you applied', 'ig']
    ];
    var forms = {
      agree: '<div class="agree"><p style="margin:0 0 8px"><b>The short version</b> (the full agreement is the one that counts):</p><ul><li>You make the videos in each offer you accept, by its due date.</li><li>BCN pays the agreed fee within 15 days of your invoice, once the brand has approved every video.</li><li>The brand may use your videos as the offer says. Each offer states where and for how long.</li><li>You keep products unless the offer says to send them back.</li><li>Either side can end the agreement with 30 days’ notice. Work already agreed is still paid.</li></ul></div><div class="split mt-s"><a class="link small" href="#">Read the full agreement (v3)</a><span class="xs faint">About 6 minutes</span></div><label class="small mt-s" style="display:flex;gap:10px;align-items:center"><input type="checkbox" class="checkbox" checked> I’ve read and agree to the creator agreement</label><div class="btns mt"><a class="btn btn--primary" href="setup.html?s=2" data-toast="agreed">Agree and continue</a></div>',
      details: '<p class="small muted" style="margin-bottom:14px">Printed on every invoice. They must match your PAN card.</p><div class="form-grid"><div class="field"><label class="label">Legal name, as on PAN</label><input class="input" value="Meher Arora"></div><div class="field"><label class="label">PAN</label><input class="input" value="ABCPA1234K" style="text-transform:uppercase"></div></div><div class="switchrow" style="border:0;padding-top:0"><div><b>I’m registered for GST</b><span>Only if you have a GSTIN. Your invoices then add 18% GST.</span></div><button type="button" class="toggle" aria-pressed="false" aria-label="GST registered"></button></div><div class="field"><label class="label">Address</label><input class="input" value="Flat 302, Sai Residency, Road No. 12"></div><div class="form-grid--3 form-grid"><div class="field"><label class="label">City</label><input class="input" value="Hyderabad"></div><div class="field"><label class="label">State</label><select class="select"><option>Telangana</option></select></div><div class="field"><label class="label">PIN</label><input class="input" value="500034"></div></div><p class="xs faint">Products are shipped here too. You can add a different shipping address later.</p><div class="btns mt"><a class="btn btn--primary" href="setup.html?s=3" data-toast="details">Save and continue</a><a class="btn btn--ghost" href="setup.html?s=3">Do it later</a></div>',
      bank: '<div class="form-grid"><div class="field"><label class="label">Account holder</label><input class="input" value="Meher Arora"><div class="hint">Must match your legal name.</div></div><div class="field"><label class="label">IFSC</label><input class="input" value="HDFC0001234"><div class="hint">HDFC Bank, Banjara Hills</div></div></div><div class="form-grid"><div class="field"><label class="label">Account number</label><input class="input" value="50100234567812"></div><div class="field"><label class="label">Same again</label><input class="input" value="50100234567812"></div></div><p class="xs faint">Only BCN owners can see this. Changing it later asks for your password and tells BCN, so no one can redirect your money.</p><div class="btns mt"><a class="btn btn--primary" href="setup.html?s=4" data-toast="bank">Save and continue</a><a class="btn btn--ghost" href="setup.html?s=4">Do it later</a></div>',
      ig: '<button type="button" class="connect connected" data-toast="ig">' + LOGO.instagram + '<div><b>@meher.arora_films</b><span>Connected when you applied · read again every Monday</span></div></button><div class="btns mt"><a class="btn btn--primary" href="setup.html?s=done">Finish</a></div>'
    };
    var list = steps.map(function (st, i) {
      var n = i + 1, state = n < at ? 'is-done' : n === at ? 'is-now' : '';
      return '<div class="sstep ' + state + '"' + note(n) + '><div class="sstep__h"><span class="sstep__n">' + (n < at ? '✓' : n) + '</span><div class="sstep__t"><b>' + st[0] + '</b><span>' + (n < at ? 'Done' : st[1]) + '</span></div>' + (n < at ? '<a class="link small" href="setup.html?s=' + n + '">Change</a>' : '') + '</div>' + (n === at ? '<div class="sstep__b">' + forms[st[2]] + '</div>' : '') + '</div>';
    }).join('');
    B.frame(
      (at === 5 ? '<div class="hello"' + note(5) + '><div><p class="eyebrow">All set</p><h1 class="hello__t">You’re ready to work, Meher</h1><p class="sub mt-xs">You can accept offers, apply to briefs and invoice BCN. Your first offer is waiting.</p></div><div class="head__actions"><a class="btn btn--primary" href="offer.html">See your offer</a></div></div>' :
        B.head({ title: 'Get ready to work', sub: 'Four steps, about five minutes. You can look at Find work now. You need the agreement to accept an offer, and all four to send an invoice.', note: 6 }) +
        '<div class="progress" style="--n:4;max-width:420px">' + [1, 2, 3, 4].map(function (i) { return '<i class="' + (i < at ? 'd' : '') + '"></i>'; }).join('') + '</div><p class="xs faint" style="margin:6px 0 20px">' + (at - 1) + ' of 4 done</p>') +
      '<div class="setup" style="max-width:720px">' + list + '</div>', { narrow: true });
  }

  /* =====================================================================
     HOME
     ===================================================================== */
  function pageHome() {
    var paid = 38000, due = 14000, coming = 28000;
    B.frame(
      '<div class="hello"' + note(1) + '><div><p class="eyebrow">Saturday 14 November</p><h1 class="hello__t">Hi, Meher</h1><p class="sub mt-xs">One thing needs you today. Everything else is moving.</p></div></div>' +
      '<div class="hero-next"' + note(2) + '><div><div class="eyebrow">Next step · due 20 Nov</div><div class="hero-next__t">Send a new link for Gym bag essentials</div><div class="hero-next__m">Vayu Active asked for two small changes. 6 days left.</div></div><a class="btn btn--lg" href="campaign.html#changes">See the changes</a></div>' +
      '<div class="home-grid mt"><section>' +
        '<div class="sechead"><h2 class="h2">Offers<span class="n">2</span></h2><a href="campaigns.html">All in My work →</a></div>' +
        '<div class="stack"' + note(3) + '>' +
          '<a class="mini" href="offer.html?v=countered"><div class="split"><div class="who">' + brandAv('kora', 'av--sm') + '<div style="min-width:0"><div class="row__t">Night serum unboxing</div><div class="row__m">Kora Skincare · you asked for ₹15,000</div></div></div>' + pill('info', 'With BCN') + '</div></a>' +
          '<a class="mini" href="offer.html?v=fixed"><div class="split"><div class="who">' + brandAv('loop', 'av--sm') + '<div style="min-width:0"><div class="row__t">Try-on in the city</div><div class="row__m">Loop Footwear · 1 Reel × ₹9,000 · answer by 18 Nov</div></div></div>' + pill('accent', 'New offer') + '</div></a>' +
        '</div>' +
        '<div class="sechead"><h2 class="h2">Now making</h2></div>' +
        '<a class="mini"' + note(4) + ' href="campaign.html"><div class="split"><div class="who">' + brandAv('vayu', 'av--sm') + '<div style="min-width:0"><div class="row__t">Run club stories</div><div class="row__m">Vayu Active · 2 videos · ' + inr(28000) + '</div></div></div><span class="small faint">1 of 2 approved</span></div><div class="ccard__meter" style="grid-template-columns:minmax(0,1fr)">' + B.bar(1, 2) + '</div></a>' +
        '<div class="sechead"><h2 class="h2">New on Find work<span class="n">2</span></h2><a href="work.html">See all →</a></div>' +
        '<div class="grid-2">' + C.open.slice(0, 2).map(function (w) { return '<a class="mini" href="work.html#' + w.id + '"><div class="xs faint">' + esc(C.brands[w.brand]) + '</div><div class="row__t mt-xs">' + esc(w.brief) + '</div><div class="small muted mt-xs">' + B.platforms(w.platforms) + ' ' + esc(w.format) + ' · ' + inr(w.fee) + ' a video</div></a>'; }).join('') + '</div>' +
      '</section><aside>' +
        '<div class="sechead"><h2 class="h2">Money</h2><a href="earnings.html">Earnings →</a></div>' +
        '<div class="bignums"' + note(5) + ' style="grid-template-columns:1fr"><div><b>' + inr(paid) + '</b><span>Paid to you since April</span></div><div><b>' + inr(due) + '</b><span>Invoice sent 12 Nov · BCN pays within 15 days</span></div><div><b>' + inr(coming) + '</b><span>On its way: Run club stories, once both videos are approved</span></div></div>' +
        '<div class="sechead"><h2 class="h2">Your profile</h2></div><div class="card card--pad"' + note(6) + '><div class="checks">' + check(true, 'Agreement signed') + check(true, 'PAN and address') + check(true, 'Bank account') + check(true, 'Instagram verified') + '</div><p class="xs faint mt-s">All set: you can be paid.</p></div>' +
      '</aside></div>');
  }

  /* =====================================================================
     FIND WORK
     ===================================================================== */
  function workDrawer(w) {
    return B.drawerNav('Back to Find work', '<span class="pos">' + (w.negotiable ? 'Fee negotiable' : 'Fixed fee') + '</span>') +
      '<div class="drawer__head"><div class="who">' + brandAv(w.brand, 'av--lg') + '<div><div class="xs faint">' + esc(C.brands[w.brand]) + ' · ' + esc(w.campaign) + '</div><div class="h1" style="font-size:24px">' + esc(w.brief) + '</div><div class="small muted mt-xs">' + B.platforms(w.platforms) + ' ' + esc(w.format) + ' · due ' + esc(w.due) + '</div></div></div></div>' +
      '<div class="drawer__body"><div class="dsec"' + note(3) + '><div class="offerhero" style="box-shadow:none;background:var(--panel-2);border:0"><div class="eyebrow">The fee</div><div class="offerhero__amt">' + inr(w.fee * w.videos) + '</div><div class="offerhero__per">' + fee(w) + ' · product: ' + esc(w.product) + '</div></div></div>' +
        '<div class="dsec"><div class="dsec__t">The brief</div><p class="muted">Film your morning: the first pour, the first sip, and where you drink it. Natural light, no voice-over needed. Under 30 seconds.</p></div>' +
        '<div class="dsec"' + note(4) + '><div class="dsec__t">Apply</div><div class="choice"><label><input type="radio" name="ap" checked><div><b>Apply at ' + inr(w.fee) + ' a ' + w.format.toLowerCase() + '</b><span>If BCN picks you, the offer is ready to accept.</span></div></label>' +
          (w.negotiable ? '<label><input type="radio" name="ap"><div style="flex:1"><b>Apply and suggest a different fee</b><span>Say why. BCN sees it next to your work.</span><div class="more"><div class="field"><label class="label">Your fee per ' + w.format.toLowerCase() + '</label><span class="prefix"><span>₹</span><input class="input" value="11,000"></span></div><div class="field"><label class="label">Why <i>(BCN reads this)</i></label><textarea class="textarea" style="min-height:70px">I shoot in two cafés and edit with captions. ₹11,000 covers the second location.</textarea></div></div></div></label>' : '') +
        '</div><div class="field mt"><label class="label">A line for BCN <i>(optional)</i></label><input class="input" placeholder="Why this brief suits you"></div></div></div>' +
      '<div class="drawer__foot"><button class="btn" data-close>Not for me</button><button class="btn btn--primary" data-toast="applied" data-wait data-close-after>Apply</button></div>';
  }
  function pageWork() {
    var cards = C.open.map(function (w) {
      return '<button type="button" class="wcard" data-w="' + w.id + '"' + (w.id === 'w1' ? note(2) : '') + '><div class="split"><div class="who">' + brandAv(w.brand, 'av--sm') + '<div style="min-width:0"><div class="small muted">' + esc(C.brands[w.brand]) + '</div></div></div>' + (w.applied ? pill('info', 'Applied') : w.isNew ? pill('accent', 'New') : '') + '</div>' +
        '<div class="h3" style="font-size:21px">' + esc(w.brief) + '</div>' +
        '<div class="wcard__fee">' + inr(w.fee) + ' <small>a video · ' + w.videos + ' needed from you</small></div>' +
        '<div class="wcard__meta"><span class="tag">' + B.platforms(w.platforms) + ' ' + esc(w.format) + '</span><span class="tag">Due ' + esc(w.due) + '</span><span class="tag">' + (w.negotiable ? 'Fee negotiable' : 'Fixed fee') + '</span></div>' +
        '<div class="wcard__f"><span>Product: ' + esc(w.product) + '</span><span>Matches: ' + esc(w.match) + '</span></div></button>';
    }).join('');
    B.frame(
      B.head({ title: 'Find work', sub: 'Open briefs that match what you make. Apply at the fee shown, or suggest yours where it says negotiable.', note: 1 }) +
      '<div class="filters"><div class="chips">' + ['All 4', 'New 2', 'Applied 1', 'Beauty & skincare', 'Fashion'].map(function (c, i) { return '<button class="chip" type="button" data-press data-group="wf" aria-pressed="' + (i === 0) + '">' + c + '</button>'; }).join('') + '</div></div>' +
      '<div class="wcards">' + cards + '</div>');
    $$('[data-w]').forEach(function (b) { b.addEventListener('click', function () { B.openDrawer(workDrawer(B.byId(C.open, b.getAttribute('data-w')))); }); });
    var h = location.hash.slice(1); if (h && B.byId(C.open, h)) B.openDrawer(workDrawer(B.byId(C.open, h)));
  }

  /* =====================================================================
     OFFER: accept, suggest a fee, or decline
     ===================================================================== */
  function pageOffer() {
    var v = Q.get('v') || 'new', o = v === 'fixed' ? C.offers[1] : C.offers[0];
    var total = o.videos * o.fee, hero, thread = '';
    if (v === 'new' || v === 'fixed') {
      hero = '<div class="offerhero"' + note(2) + '><div class="eyebrow">' + (v === 'fixed' ? 'Offer · fixed fee' : 'Offer') + '</div><div class="offerhero__amt">' + inr(total) + '</div><div class="offerhero__per">' + fee(o) + '</div><div class="offerhero__by">Answer by ' + esc(o.ends) + ', 6 pm</div>' +
        '<div class="offerhero__acts"' + note(3) + '><button class="btn btn--primary btn--lg" data-toast="accept" data-wait data-go="campaign.html">Accept ' + inr(total) + '</button>' + (o.negotiable ? '<button class="btn btn--lg" data-counter>Suggest a fee</button>' : '') + '<button class="btn btn--lg btn--ghost"' + (o.negotiable ? '' : ' style="grid-column:1/-1"') + ' data-toast="decline" data-wait>Decline</button></div>' +
        (o.negotiable ? '<div id="counter" hidden class="mt"><div class="divider"></div><div class="form-grid"><div class="field"><label class="label">Your fee per Reel</label><span class="prefix"><span>₹</span><input class="input" value="7,500"></span></div><div class="field"><label class="label">Total</label><input class="input" value="₹15,000" disabled></div></div><div class="field"><label class="label">Why <i>(required)</i></label><textarea class="textarea">Two separate looks means two shoot days, and I add subtitles in Hindi and English. My usual rate for a Reel is ₹8,000.</textarea></div><button class="btn btn--primary btn--block" data-toast="counter" data-wait data-go="offer.html?v=countered">Send to BCN</button><p class="xs faint mt-s">BCN can accept, suggest another fee, or keep theirs as final. You can always still accept or decline.</p></div>' : '<p class="xs faint mt-s">This brief has a fixed fee, so there’s no counter-offer. Not the right fee? Decline; there’s no penalty.</p>') + '</div>';
    } else if (v === 'countered') {
      hero = '<div class="offerhero"' + note(2) + '><div class="eyebrow">You suggested</div><div class="offerhero__amt">' + inr(15000) + '</div><div class="offerhero__per">2 Reels × ₹7,500 · BCN offered ' + inr(total) + '</div><div class="offerhero__by" style="background:var(--info-wash);color:var(--info)">With BCN · they answer by ' + esc(o.ends) + '</div><p class="small muted mt">You’ll get an email when they answer. Changed your mind? You can still accept their ' + inr(total) + '.</p><div class="btns mt-s"><button class="btn" data-toast="accept" data-wait>Accept ' + inr(total) + ' instead</button></div></div>';
      thread = [['BCN offered', '2 × ₹6,000', 12000, '', '12 Nov'], ['You suggested', '2 × ₹7,500', 15000, 'Two separate looks means two shoot days, and I add subtitles in Hindi and English.', '13 Nov', 1]];
    } else if (v === 'final') {
      hero = '<div class="offerhero"' + note(2) + '><div class="eyebrow">BCN’s final offer</div><div class="offerhero__amt">' + inr(14000) + '</div><div class="offerhero__per">2 Reels × ₹7,000</div><div class="offerhero__by">Answer by 16 Nov, 6 pm</div><p class="small muted mt">“Two looks is great. We can do ₹7,000 a Reel; subtitles in English are enough.” Nupur, BCN</p><div class="offerhero__acts"' + note(3) + '><button class="btn btn--primary btn--lg" data-toast="accept" data-wait data-go="campaign.html">Accept ' + inr(14000) + '</button><button class="btn btn--lg btn--ghost" style="grid-column:1/-1" data-toast="decline" data-wait>Decline</button></div><p class="xs faint mt-s">This is final, so there’s no further counter-offer.</p></div>';
      thread = [['BCN offered', '2 × ₹6,000', 12000, '', '12 Nov'], ['You suggested', '2 × ₹7,500', 15000, 'Two separate looks means two shoot days, and I add subtitles.', '13 Nov', 1], ['BCN, final offer', '2 × ₹7,000', 14000, 'We can do ₹7,000 a Reel.', '14 Nov']];
    }
    B.frame(
      B.head({ back: ['My work', 'campaigns.html'], note: 1, pre: '<div class="who" style="margin-bottom:12px">' + brandAv(o.brand) + '<div class="small muted">' + esc(C.brands[o.brand]) + ' · ' + esc(o.campaign) + '</div></div>', title: esc(o.brief), sub: B.platforms(o.platforms) + ' ' + esc(o.format) + ' · videos due ' + esc(o.due) + ' · product: ' + esc(o.product) }) +
      '<div class="grid2"><div>' + hero +
        (thread ? '<div class="sechead"><h2 class="h2">How it went</h2></div><div class="thread"' + note(4) + '>' + thread.map(function (t) { return '<div class="offer' + (t[5] ? ' offer--them' : '') + '"><div class="offer__k"><span>' + t[0] + '</span><span>' + t[4] + '</span></div><div class="offer__v">' + inr(t[2]) + ' <small>' + t[1] + '</small></div>' + (t[3] ? '<div class="offer__n">“' + esc(t[3]) + '”</div>' : '') + '</div>'; }).join('') + '</div>' : '') +
        '<div class="sechead"><h2 class="h2">The brief</h2></div><div class="card card--pad"><p class="muted">' + esc(o.text) + '</p><div class="divider"></div><dl class="kv small"><dt>Where it goes</dt><dd>' + B.platforms(o.platforms) + (o.platforms.indexOf('meta') > -1 ? ' The brand runs it as an ad for 3 months' : ' On the brand’s Instagram for 6 months') + '</dd><dt>Product</dt><dd>' + esc(o.product) + ', sent by BCN, yours to keep</dd><dt>Script</dt><dd>Written by BCN, shared after you accept</dd></dl></div>' +
      '</div><aside><div class="sechead"><h2 class="h2">If you accept</h2></div><div class="card card--pad"' + note(5) + '><ol class="journey"><li><b>Sign the campaign agreement.</b> One page, for this campaign.</li><li><b>BCN shares the script</b> and ships the product.</li><li><b>Shoot and send a link</b> by ' + esc(o.due) + '.</li><li><b>BCN, then the brand, approve it.</b> Changes come with notes.</li><li><b>Invoice in one tap.</b> Paid within 15 days.</li></ol></div></aside></div>');
    $$('[data-counter]').forEach(function (b) { b.addEventListener('click', function () { $('#counter').hidden = false; $('#counter input').focus(); if (window.PROTO) PROTO.refresh(); }); });
  }

  /* =====================================================================
     MY WORK
     ===================================================================== */
  function pageCampaigns() {
    var tab = Q.get('tab') || 'now';
    var rows = '';
    if (tab === 'now') {
      rows = '<div class="list"' + note(2) + ' style="--cols:minmax(0,1.4fr) minmax(0,1fr) 130px 110px">' +
        '<div class="lhead"><span>Campaign</span><span>Where it is</span><span>Status</span><span class="r">Fee</span></div>' +
        '<a class="row" href="offer.html?v=fixed"><div class="row__main who">' + brandAv('loop', 'av--sm') + '<div style="min-width:0"><div class="row__t">Try-on in the city</div><div class="row__m">Loop Footwear · Sneaker drop</div></div></div><span class="cell small muted">Answer by 18 Nov</span><span class="cell">' + pill('accent', 'New offer') + '</span><span class="cell money cell--r">' + inr(9000) + '</span></a>' +
        '<a class="row" href="offer.html?v=countered"><div class="row__main who">' + brandAv('kora', 'av--sm') + '<div style="min-width:0"><div class="row__t">Night serum unboxing</div><div class="row__m">Kora Skincare · Winter glow launch</div></div></div><span class="cell small muted">You suggested ₹15,000</span><span class="cell">' + pill('info', 'With BCN') + '</span><span class="cell money cell--r">' + inr(12000) + '</span></a>' +
        '<a class="row" href="campaign.html"' + note(3) + '><div class="row__main who">' + brandAv('vayu', 'av--sm') + '<div style="min-width:0"><div class="row__t">Run club stories</div><div class="row__m">Vayu Active · 2 briefs</div></div></div><span class="cell small" style="color:var(--bad);font-weight:600">Changes asked on 1 video</span><span class="cell">' + pill('warn', 'Making') + '</span><span class="cell money cell--r">' + inr(28000) + '</span></a>' +
        '<a class="row" href="invoice.html?v=sent"><div class="row__main who">' + brandAv('hearth', 'av--sm') + '<div style="min-width:0"><div class="row__t">Diwali home edit</div><div class="row__m">Hearth & Loom · 1 Reel</div></div></div><span class="cell small muted">Invoice MA-014 sent 12 Nov</span><span class="cell">' + pill('info', 'Being paid') + '</span><span class="cell money cell--r">' + inr(14000) + '</span></a>' +
        '</div>';
    } else {
      rows = '<div class="list" style="--cols:minmax(0,1.4fr) minmax(0,1fr) 130px 110px"><div class="lhead"><span>Campaign</span><span>Paid</span><span>Status</span><span class="r">Fee</span></div>' + C.done.filter(function (d) { return d.state === 'paid'; }).map(function (d) {
        return '<a class="row" href="earnings.html"><div class="row__main who">' + brandAv(d.brand, 'av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(d.name) + '</div><div class="row__m">' + esc(C.brands[d.brand]) + ' · ' + d.lines.map(function (l) { return l[1] + ' ' + l[3]; }).join(', ') + '</div></div></div><span class="cell small muted">' + esc(d.paid) + ' · ' + esc(d.inv) + '</span><span class="cell">' + pill('ok', 'Paid') + '</span><span class="cell money cell--r">' + inr(d.total) + '</span></a>';
      }).join('') + '</div>';
    }
    B.frame(B.head({ title: 'My work', sub: 'Offers to answer, videos to make, and what’s being paid. One campaign can have more than one brief; you’re paid once for all of it.', note: 1 }) +
      B.tabs([['now', 'Now', '?tab=now', 4], ['done', 'Done', '?tab=done', 2]], tab) + rows);
  }

  /* =====================================================================
     CAMPAIGN: everything for one campaign, the next step first
     ===================================================================== */
  function pageCampaign() {
    var a = C.active;
    var briefs = a.briefs.map(function (b, i) {
      var vid = b.state === 'approved' ? '<div class="slot"><div class="slot__h"><b>Your video</b>' + pill('ok', 'Approved') + '</div><div class="small muted mt-xs">' + LOGO.drive + ' drive.google.com/file/d/1Qx… · ' + esc(b.note) + '</div></div>' :
        '<div class="slot" id="changes"' + note(4) + '><div class="slot__h"><b>Your video</b>' + pill('bad', 'Changes asked') + '</div><div class="feedback"><b>From ' + esc(b.by) + '</b>' + esc(b.feedback) + '</div>' + linkRow('Paste the new link (Drive, or unlisted YouTube)', 'Send new link') + '<div class="xs faint mt-xs">Due ' + esc(b.due) + '. Check the link opens for anyone with it before you send.</div></div>';
      return '<section class="card card--pad' + (i ? ' mt' : '') + '"' + (i === 0 ? note(3) : '') + '><div class="split"><div><div class="h3">' + esc(b.title) + '</div><div class="small muted mt-xs">' + B.platforms(b.platforms) + ' ' + b.videos + ' ' + esc(b.format) + ' · due ' + esc(b.due) + '</div></div><span class="money">' + inr(b.fee) + '</span></div>' +
        '<div class="divider" style="margin:14px 0 4px"></div><div class="slot"><div class="slot__h"><b>Script from BCN</b>' + pill('ok', 'Shared') + '</div><a class="small link mt-xs" style="display:inline-flex;gap:6px;align-items:center" href="#">' + LOGO.drive + ' ' + esc(b.script) + '</a></div>' + vid + '</section>';
    }).join('');
    B.frame(
      B.head({ back: ['My work', 'campaigns.html'], note: 1, pre: '<div class="who" style="margin-bottom:12px">' + brandAv(a.brand) + '<div class="small muted">' + esc(C.brands[a.brand]) + '</div></div>', title: esc(a.name), sub: '2 briefs · ' + inr(a.total) + ' for the campaign, one invoice at the end' }) +
      '<ol class="stage" style="--n:5"' + note(2) + '><li class="done">Agreement<small>Signed</small></li><li class="done">Product<small>Delivered</small></li><li class="now">Videos<small>1 of 2 approved</small></li><li>Invoice<small>When both are approved</small></li><li>Paid<small>Within 15 days</small></li></ol>' +
      '<div class="next"><div><div class="next__k">Next step · due 20 Nov</div><div class="next__t">Send a new link for Gym bag essentials</div><div class="next__m">Two small changes from BCN. Details below.</div></div><a class="btn btn--primary" href="#changes">Go to it</a></div>' +
      '<div class="grid2"><div>' + briefs + '</div>' +
      '<aside><div class="card card--pad side-card"' + note(5) + '><div class="dsec__t">Invoice</div><div class="lock"><span class="lock__ic">1/2</span><div><div class="small"><b>Unlocks when both videos are approved</b></div><div class="xs faint mt-xs">Then it’s made for you from your details. You check it and send it.</div></div></div><div class="checks mt">' + check(true, 'Campaign agreement signed') + check(false, '1 of 2 videos approved') + check(true, 'PAN, address and bank on your profile') + '</div></div>' +
        '<div class="card card--pad side-card"' + note(6) + '><div class="dsec__t">Agreement</div><div class="small">' + esc(a.agreement) + '</div><a class="link small" href="#">Open the PDF</a></div>' +
        '<div class="card card--pad side-card"><div class="dsec__t">Product</div><div class="small">Running tee, shorts and gym bag · ' + esc(a.product) + '</div><div class="xs faint mt-xs">' + esc(a.tracking) + '</div></div>' +
        '<div class="card card--pad side-card"' + note(7) + '><div class="dsec__t">Messages with BCN</div><div class="thread"><div class="msg msg--us" style="max-width:100%">Can I use my own music on the Short?<small>You · 13 Nov</small></div><div class="msg" style="max-width:100%">Yes, as long as it’s from YouTube’s free library.<small>Dhruv, BCN · 13 Nov</small></div></div><div class="linkrow"><input class="input" placeholder="Write to BCN"><button class="btn" data-toast="saved">Send</button></div></div>' +
      '</aside></div>');
  }

  /* =====================================================================
     INVOICE: made from your details, checked, sent in one tap
     ===================================================================== */
  function paper(d, no, date) {
    var lines = d.lines;
    return '<div class="paper"><div class="paper__top"><div><b>Meher Arora</b><br>Flat 302, Sai Residency, Road No. 12<br>Hyderabad, Telangana 500034<br><span class="faint">PAN</span> ABCPA1234K<br>meher.arora@gmail.com · +91 98490 11220</div><div><div class="paper__title">INVOICE</div><div class="paper__no"># ' + esc(no) + '</div></div></div>' +
      '<div class="paper__top" style="margin-top:14px"><div><span class="faint">Bill to</span><br><b>Blackcoffee Media LLP</b><br>Worli, Mumbai, Maharashtra 400030<br><span class="faint">GSTIN</span> 27AAWFB6934C1Z6 · <span class="faint">PAN</span> AAWFB6934C</div><dl class="paper__meta"><dt>Date</dt><dd>' + esc(date) + '</dd><dt>Campaign</dt><dd>' + esc(d.name) + '</dd><dt>Payment terms</dt><dd>Bank transfer</dd></dl></div>' +
      '<div class="paper__due"><span>Balance due</span><span>' + inr(d.total) + '.00</span></div>' +
      '<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + lines.map(function (l) { return '<tr><td><b>' + esc(l[0]) + '</b><br><span class="faint">' + esc(l[3]) + ', approved</span></td><td class="r">' + l[1] + '</td><td class="r">' + inr(l[2]) + '</td><td class="r">' + inr(l[1] * l[2]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<dl class="paper__tot"><dt>Subtotal</dt><dd>' + inr(d.total) + '</dd><dt>GST</dt><dd>Not registered</dd><dt class="big">Total</dt><dd class="big">' + inr(d.total) + '</dd></dl>' +
      '<div class="paper__foot"><div><b>Pay to</b><br>HDFC Bank, Banjara Hills<br>A/c ···· 7812 · IFSC HDFC0001234<br>Meher Arora</div><div>Made on blackcoffee network from Meher’s saved details and the fees agreed for this campaign.</div></div></div>';
  }
  function pageInvoice() {
    var v = Q.get('v') || 'ready';
    var d = { name: 'Run club stories', total: 28000, lines: [['First 5K in Vayu', 1, 16000, 'Instagram Reel'], ['Gym bag essentials', 1, 12000, 'YouTube Short']] };
    var body;
    if (v === 'locked') {
      body = '<div class="grid2"><div class="card card--pad"' + note(2) + '><div class="h3">Not ready yet</div><p class="small muted mt-xs">Your invoice is made for you when all of these are done. That way it’s right the first time.</p><div class="checks mt">' + check(true, 'Campaign agreement signed') + check(true, 'First 5K in Vayu: video approved') + check(false, 'Gym bag essentials: video approved', '<a href="campaign.html#changes">Send the new link</a>') + check(true, 'Legal name and PAN') + check(true, 'Billing address') + check(true, 'Bank account') + '</div></div><aside><div class="card card--pad"><div class="dsec__t">Why the wait</div><p class="small muted">BCN can only pay once the brand has approved every video in the campaign. Invoicing before that means invoicing twice.</p></div></aside></div>';
    } else if (v === 'ready') {
      body = '<div class="grid2 grid2--wide"><div' + note(2) + '>' + paper(d, 'MA-015', '18 Nov 2026') + '</div><aside><div class="card card--pad"' + note(3) + '><div class="dsec__t">Checked for you</div><div class="checks">' + check(true, 'Fees match what you agreed: ' + inr(28000)) + check(true, 'Both videos approved by Vayu Active') + check(true, 'Name matches your PAN') + check(true, 'Number follows your last one, MA-014') + '</div><div class="divider"></div><div class="field"><label class="label">Invoice number</label><input class="input" value="MA-015"><div class="hint">Your own series. Change it if you keep a different one.</div></div><label class="small" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" class="checkbox" checked style="margin-top:2px"> This is a true invoice for work I did.</label><button class="btn btn--primary btn--block btn--lg mt" data-toast="invoice" data-wait data-go="invoice.html?v=sent">Send invoice to BCN</button><a class="btn btn--ghost btn--block mt-s" href="profile.html?tab=pay">Something wrong? Change your details</a></div></aside></div>';
    } else if (v === 'sent') {
      var h = C.done[0];
      body = '<div class="grid2 grid2--wide"><div' + note(2) + '>' + paper(h, h.inv, '12 Nov 2026') + '</div><aside><div class="card card--pad"' + note(4) + '><div class="dsec__t">Where it is</div><ol class="journey"><li><b>Sent</b> · 12 Nov</li><li><b>BCN checks it</b> against your approved videos</li><li><b>Paid by bank transfer</b> · by 27 Nov at the latest</li></ol><p class="xs faint">You get an email with the UTR when it’s paid.</p><div class="btns mt"><button class="btn btn--sm" data-toast="download">Download PDF</button></div></div></aside></div>';
    } else {
      body = '<div class="next" style="background:var(--bad-wash);border-color:color-mix(in srgb,var(--bad) 30%,transparent)"' + note(5) + '><div><div class="next__k" style="color:var(--bad)">Sent back by BCN · 13 Nov</div><div class="next__t">The PAN on your invoice doesn’t match your profile</div><div class="next__m">Fix it on your profile, then send the invoice again. It updates itself.</div></div><a class="btn btn--primary" href="profile.html?tab=pay">Fix my PAN</a></div>' + '<div style="max-width:760px">' + paper(d, 'MA-015', '18 Nov 2026') + '</div>';
    }
    B.frame(
      B.head({ back: v === 'sent' ? ['Earnings', 'earnings.html'] : ['Run club stories', 'campaign.html'], note: 1, title: v === 'sent' ? 'Invoice MA-014' : 'Invoice for Run club stories', sub: v === 'sent' ? 'Diwali home edit · Hearth & Loom · ' + inr(14000) : 'One invoice for the whole campaign: both briefs, ' + inr(28000) + '.' }) + body);
  }

  /* =====================================================================
     EARNINGS
     ===================================================================== */
  function pageEarnings() {
    var rows = [['Run club stories', 'Vayu Active', 28000, ['', 'Not invoiced yet'], '1 video to go', 'invoice.html?v=locked'], ['Diwali home edit', 'Hearth & Loom', 14000, ['info', 'Being paid'], 'MA-014 · sent 12 Nov', 'invoice.html?v=sent'], ['Snack-time minis', 'Nimbu Foods', 28000, ['ok', 'Paid 21 Oct'], 'MA-011 · UTR 2290 1182 6702', 'invoice.html?v=sent'], ['Monsoon skin reset', 'Kora Skincare', 10000, ['ok', 'Paid 2 Sep'], 'MA-009 · UTR 2201 7731 0042', 'invoice.html?v=sent']];
    B.frame(
      B.head({ title: 'Earnings', sub: 'What each campaign pays and where every payment is. BCN pays within 15 days of your invoice.', note: 1, actions: '<select class="select"><option>2026–27 (April to March)</option><option>2025–26</option></select>' }) +
      '<div class="stats stats--3"' + note(2) + '><div class="stat"><div class="stat__k">Paid to you</div><div class="stat__v">' + inr(38000) + '</div><div class="stat__d">2 campaigns this year</div></div><div class="stat"><div class="stat__k">Being paid</div><div class="stat__v">' + inr(14000) + '</div><div class="stat__d">Invoice sent 12 Nov</div></div><div class="stat"><div class="stat__k">On its way</div><div class="stat__v">' + inr(28000) + '</div><div class="stat__d">Once the videos are approved</div></div></div>' +
      '<div class="list"' + note(3) + ' style="--cols:minmax(0,1.3fr) 110px 140px minmax(0,1.2fr)"><div class="lhead"><span>Campaign</span><span class="r">Amount</span><span>Status</span><span>Invoice</span></div>' +
        rows.map(function (r) { return '<a class="row" href="' + r[5] + '"><div class="row__main"><div class="row__t">' + r[0] + '</div><div class="row__m">' + r[1] + '</div></div><span class="cell money cell--r">' + inr(r[2]) + '</span><span class="cell">' + pill(r[3][0], r[3][1]) + '</span><span class="cell small muted">' + r[4] + '</span></a>'; }).join('') + '</div>' +
      '<div class="split mt-s"><span class="xs faint">For your tax return: every invoice for the year in one download.</span><button class="btn btn--sm" data-toast="download"' + note(4) + '>Download all invoices (2026–27)</button></div>');
  }

  /* =====================================================================
     PROFILE
     ===================================================================== */
  function pageProfile() {
    var tab = Q.get('tab') || 'profile', body = '';
    if (tab === 'profile') {
      body = '<div class="grid2"><div><div class="card card--pad"' + note(2) + '><div class="split mb-s"><div class="dsec__t" style="margin:0">What brands see</div><span class="xs faint">When BCN suggests you for a brief</span></div><div class="who">' + av(me.name, 'av--lg') + '<div><div class="h3">' + esc(me.name) + '</div><div class="mt-xs">' + B.ig(me.ig, me.followers, true) + '</div><div class="small muted mt-xs">' + esc(me.city) + ' · ' + me.langs.join(', ') + '</div></div></div>' +
        '<div class="igstats mt"><div><b>8.9K</b><span>Followers</span></div><div><b>24K</b><span>Reach, 28 days</span></div><div><b>4.6%</b><span>Engagement</span></div><div><b>2.5K</b><span>Avg views</span></div></div><p class="xs faint mt-s">' + LOGO.meta + ' Read from Instagram, updated Monday</p>' +
        '<div class="samples mt">' + [['instagram', 'Reel · GRWM'], ['drive', 'Drive · festive edit'], ['youtube', 'Short · travel']].map(function (s) { return '<a class="sample" href="#">' + LOGO[s[0]] + '<span>' + s[1] + '</span></a>'; }).join('') + '</div></div></div>' +
        '<aside><div class="card card--pad"' + note(3) + '><div class="dsec__t">About you</div><div class="field"><label class="label">Bio</label><textarea class="textarea" style="min-height:80px">Fashion and skincare for everyday life in Hyderabad, in English, Hindi and Telugu.</textarea></div><div class="field"><label class="label">Categories</label><div class="tags"><span class="tag">Fashion</span><span class="tag">Beauty & skincare</span><a class="link small" href="#">Change</a></div></div><div class="field"><label class="label">Usual fee per video <i>(BCN only)</i></label><select class="select"><option>₹8,000 – 15,000</option></select></div><button class="btn btn--primary btn--block" data-toast="saved" data-wait>Save</button></div></aside></div>';
    } else if (tab === 'pay') {
      body = '<div class="grid2"><div class="card card--pad"' + note(4) + '><div class="dsec__t">For your invoices</div><div class="form-grid"><div class="field"><label class="label">Legal name, as on PAN</label><input class="input" value="Meher Arora"></div><div class="field"><label class="label">PAN</label><input class="input" value="ABCPA1234K"></div></div><div class="switchrow" style="border:0;padding-top:0"><div><b>Registered for GST</b><span>Off: your invoices show no GST.</span></div><button type="button" class="toggle" aria-pressed="false" aria-label="GST"></button></div><div class="field"><label class="label">Billing address</label><input class="input" value="Flat 302, Sai Residency, Road No. 12, Hyderabad, Telangana 500034"></div><div class="dsec__t mt">Bank account</div><dl class="kv small"><dt>Account</dt><dd>HDFC Bank ···· 7812</dd><dt>Holder</dt><dd>Meher Arora</dd><dt>Since</dt><dd>2 Nov 2026</dd></dl><div class="btns mt"><button class="btn" data-toast="saved">Change bank account</button></div><p class="xs faint mt-s">Changing it asks for your password, and BCN confirms with you before the next payment.</p></div><aside><div class="card card--pad"><div class="dsec__t">Ready to be paid</div><div class="checks">' + check(true, 'Agreement signed, v3') + check(true, 'Legal name and PAN') + check(true, 'Billing address') + check(true, 'Bank account') + '</div></div></aside></div>';
    } else if (tab === 'address') {
      body = '<div class="card card--pad" style="max-width:640px"><div class="dsec__t">Where BCN ships products</div><div class="field"><label class="label">Address</label><input class="input" value="Flat 302, Sai Residency, Road No. 12"></div><div class="form-grid--3 form-grid"><div class="field"><label class="label">City</label><input class="input" value="Hyderabad"></div><div class="field"><label class="label">State</label><select class="select"><option>Telangana</option></select></div><div class="field"><label class="label">PIN</label><input class="input" value="500034"></div></div><div class="field"><label class="label">Phone for the courier</label><input class="input" value="+91 98490 11220"></div><button class="btn btn--primary" data-toast="saved" data-wait>Save</button></div>';
    } else {
      body = '<div class="card card--pad" style="max-width:640px"' + note(5) + '><dl class="kv"><dt>Email</dt><dd>meher.arora@gmail.com</dd><dt>Password</dt><dd><a class="link" href="#" data-toast="saved">Change password</a></dd><dt>Emails from BCN</dt><dd>Offers, changes, payments. Always on.</dd><dt>WhatsApp</dt><dd><button type="button" class="toggle" aria-pressed="true" aria-label="WhatsApp updates" style="vertical-align:middle"></button> <span class="small muted">Reminders a day before anything is due</span></dd><dt>Theme</dt><dd><button class="btn btn--sm" data-themetoggle>Switch to ' + (theme() === 'dark' ? 'light' : 'dark') + '</button></dd></dl><div class="divider"></div><div class="btns"><button class="btn" data-toast="logout">Log out</button><button class="btn btn--danger" data-toast="saved">Deactivate account</button></div></div>';
    }
    B.frame(B.head({ title: 'Profile', sub: 'What brands see, and what BCN needs to pay you.', note: 1 }) +
      B.tabs([['profile', 'Profile', '?tab=profile'], ['pay', 'Payment and tax', '?tab=pay'], ['address', 'Address', '?tab=address'], ['account', 'Account', '?tab=account']], tab) + body);
  }

  /* =====================================================================
     TOASTS AND EMAILS (creator side)
     ===================================================================== */
  var EMAILS = [
    { when: 'Application received', subj: 'We’ve got your application', html: B.email({ eyebrow: 'Application received', title: 'Thanks, Meher. We’ll take a look.', body: ['Your application to blackcoffee network is in. We’ll email you either way.'], facts: [['Instagram', '@meher.arora_films'], ['Categories', 'Fashion, Beauty & skincare']], button: 'See or change your application' }) },
    { when: 'Approved', subj: 'You’re in: set your password', html: B.email({ eyebrow: 'Application approved', title: 'Welcome to the network, Meher', body: ['Your creator application is approved. Set a password to open your portal.'], button: 'Set my password', small: 'The link works once, for 24 hours. Expired? Use “Forgot password” on the login page.', steps: ['Sign the creator agreement.', 'Add your PAN, address and bank details.', 'Answer offers from BCN, or apply on Find work.'] }) },
    { when: 'New offer', subj: 'An offer from Kora Skincare: ₹12,000', html: B.email({ eyebrow: 'New offer', title: 'Kora Skincare would like 2 Reels from you', body: ['For Winter glow launch. Answer by 16 Nov.'], facts: [['Brief', 'Night serum unboxing'], ['Fee', '₹6,000 each, ₹12,000 in all'], ['Videos due', '28 Nov']], button: 'See the offer', small: 'Accept, decline, or suggest a different fee with a reason.' }) },
    { when: 'BCN answers your fee', subj: 'BCN answered: ₹14,000 final offer', html: B.email({ eyebrow: 'Final offer', title: 'We can do ₹7,000 a Reel', body: ['You asked for ₹7,500 a Reel. This is our final offer for Night serum unboxing.'], facts: [['Fee', '₹7,000 each, ₹14,000 in all'], ['Answer by', '16 Nov']], button: 'Accept', button2: 'Decline' }) },
    { when: 'Script shared', subj: 'Your script for Gym bag essentials', html: B.email({ eyebrow: 'Script ready', title: 'Your script is ready', body: ['BCN has shared the script for Gym bag essentials (Run club stories).'], facts: [['Video due', '20 Nov'], ['Product', 'Delivered 24 Oct']], button: 'Read the script' }) },
    { when: 'Changes asked', subj: 'Changes asked on your Short', html: B.email({ eyebrow: 'Changes asked', title: 'Two small changes on your Short', body: ['Show the shoe pocket clearly at 0:12, and end on the logo for 2 seconds.'], button: 'Send a new link', small: 'Due 20 Nov.' }) },
    { when: 'Ready to invoice', subj: 'You can invoice for Run club stories', html: B.email({ eyebrow: 'Ready to invoice', title: 'Both videos are approved', body: ['Your invoice is made and ready to check. It takes a minute.'], facts: [['Amount', '₹28,000'], ['For', '1 Reel and 1 Short']], button: 'Check and send' }) },
    { when: 'Paid', subj: 'Payment sent: ₹14,000', html: B.email({ eyebrow: 'Payment sent', title: '₹14,000 is on its way', body: ['We’ve paid your invoice for Diwali home edit.'], facts: [['Invoice', 'MA-014'], ['UTR', '3341 0912 7781'], ['To', 'HDFC ···· 7812']], small: 'Transfers can take up to a day to show.' }) }
  ];
  function pageEmails() {
    var toasts = [['ok', 'Welcome back, Meher', ''], ['ok', 'Offer accepted', 'Your campaign agreement is next.', 'Undo'], ['ok', 'Fee suggested', 'BCN answers by 16 Nov.'], ['ok', 'Video sent', 'BCN checks it first, then the brand.'], ['ok', 'Invoice sent', 'MA-015 for ₹28,000.'], ['bad', 'Couldn’t send', 'That link isn’t open to anyone with it. Change the sharing and try again.'], ['wait', 'Sending…', ''], ['info', 'Logged out', 'See you soon.']];
    B.frame(B.head({ title: 'Toasts and emails', sub: 'What a creator sees and gets after every action. Same look as admin, in the light theme.', note: 1 }) +
      '<div class="toastwall"' + note(2) + '>' + toasts.map(function (t) { return '<div class="toast toast--' + t[0] + '" style="animation:none"><span class="toast__mark">' + (B.MARK[t[0]] || '') + '</span><div><div class="toast__t">' + t[1] + '</div>' + (t[2] ? '<div class="toast__m">' + t[2] + '</div>' : '') + '</div>' + (t[3] ? '<span class="toast__a">' + t[3] + '</span>' : '<span></span>') + '</div>'; }).join('') + '</div>' +
      '<div class="sechead"><h2 class="h2">Every email a creator gets</h2><span class="xs faint">One template. To the point.</span></div>' +
      '<div class="chips" style="margin-bottom:12px"' + note(3) + '>' + EMAILS.map(function (e, i) { return '<button class="chip" type="button" data-email="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + e.when + '</button>'; }).join('') + '</div>' +
      '<div class="card" style="overflow:hidden;max-width:760px"><div class="small" style="padding:12px 16px;border-bottom:1px solid var(--line)"><span class="faint">Subject</span> <b id="esubj"></b></div><iframe id="eframe" title="Email preview" style="display:block;width:100%;height:700px;border:0;background:#f3efe9"></iframe></div>');
    function show(i) { $('#eframe').srcdoc = EMAILS[i].html; $('#esubj').textContent = EMAILS[i].subj; $$('[data-email]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-email') === i)); }); }
    $$('[data-email]').forEach(function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-email')); }); });
    show(+(Q.get('email') || 0));
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-themetoggle]')) return;
    var t = theme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('bcn-theme', t); } catch (er) {}
    document.documentElement.setAttribute('data-theme', t);
    e.target.closest('[data-themetoggle]').textContent = 'Switch to ' + (t === 'dark' ? 'light' : 'dark');
  });

  B.build({
    apply: { 1: ['native', 'Today’s form, fewer fields'], 2: ['native', 'InstagramVerify, at sign-up'], 3: ['native', 'OptionTile pickers'], 4: ['custom', 'Links with platform logos'], 5: ['custom', 'Review before sending'], 6: ['custom', 'What happens next'], 7: ['custom', 'Progress and time'] },
    login: { 1: ['native', 'Unified login'], 2: ['custom', 'Own reset email, rate limited (fixed today)'], 3: ['native', 'Set password, fixed today'], 4: ['custom', 'Expired link with a resend'] },
    setup: { 1: ['todo', 'Plain summary: wording from the real agreement'], 2: ['app', 'Legal name, PAN, GST, address'], 3: ['native', 'Payout details, owner-only'], 4: ['native', 'InstagramVerify'], 5: ['custom', 'Done screen'], 6: ['custom', 'Set-up checklist'] },
    home: { 1: ['custom', 'One line of status'], 2: ['native', 'Next step, from nextStep.ts'], 3: ['app', 'Offers'], 4: ['native', 'Campaign progress'], 5: ['native', 'Earnings totals'], 6: ['custom', 'Payment readiness'] },
    work: { 1: ['native', 'Find work'], 2: ['custom', 'Cards with fee and match'], 3: ['custom', 'Fee shown first'], 4: ['app', 'Apply or suggest a fee'] },
    offer: { 1: ['app', 'Offer page'], 2: ['app', 'Offer with deadline'], 3: ['app', 'Accept, suggest, decline'], 4: ['app', 'Offer history'], 5: ['custom', 'What happens next'] },
    campaigns: { 1: ['native', 'My campaigns, renamed My work'], 2: ['app', 'Offers and campaigns together'], 3: ['native', 'Changes asked, shown in the row'] },
    campaign: { 1: ['app', 'Campaign, not brief'], 2: ['app', 'Five campaign stages'], 3: ['native', 'Script from BCN'], 4: ['native', 'DeliverableSection'], 5: ['app', 'Invoice gate'], 6: ['app', 'One agreement per campaign'], 7: ['native', 'CampaignMessages'] },
    invoice: { 1: ['app', 'One invoice per campaign'], 2: ['app', 'Invoice made from saved details'], 3: ['custom', 'Checks before sending'], 4: ['native', 'Invoice status'], 5: ['app', 'Sent back with a reason'] },
    earnings: { 1: ['native', 'Earnings'], 2: ['native', 'Totals, by financial year'], 3: ['native', 'Earnings list'], 4: ['custom', 'All invoices for the year'] },
    profile: { 1: ['native', 'Profile tabs'], 2: ['native', 'What brands see'], 3: ['native', 'ProfileEditor'], 4: ['app', 'PAN, GST, billing address'], 5: ['native', 'Account, now a tab'] },
    emails: { 2: ['custom', 'Restyled sileo toasts'], 3: ['custom', 'lib/emails/layout.ts'] }
  });

  B.run({ apply: pageApply, login: pageLogin, setup: pageSetup, home: pageHome, work: pageWork, offer: pageOffer, campaigns: pageCampaigns, campaign: pageCampaign, invoice: pageInvoice, earnings: pageEarnings, profile: pageProfile, emails: pageEmails });
})();
