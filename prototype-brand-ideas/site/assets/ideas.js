/* blackcoffee network brand prototype, ideas: four suggestions beyond what was asked.
   Loaded after brand.js, which hands over its pages in window.BRAND_PAGES. Made-up data; nothing is saved. */
(function () {
  'use strict';
  var B = window.BCN, D = window.BCN_BRAND, Q = B.Q, me = D.me;
  var esc = B.esc, $ = B.$, $$ = B.$$, note = B.note, pill = B.pill, av = B.av, LOGO = B.LOGO;

  B.canned({
    approved_mail: ['ok', 'Video approved', 'Thanks. BCN is told. This link no longer works.'],
    changes_mail: ['ok', 'Changes sent', 'BCN passes your note to the creator.'],
    asked: ['ok', 'Request sent to BCN', 'BCN adds the brief to the campaign if it fits, and tells you either way.'],
    colleague: ['ok', 'Request sent to BCN', 'BCN creates the login and emails your colleague.'],
    shared: ['ok', 'Link copied', 'Anyone with it can watch the approved videos until 30 Nov. Nobody can change anything.'],
    download: ['ok', 'Downloaded', 'A list of every approved video and its link.']
  });

  /* public frame: opened from an email, no sidebar, no login */
  function pub(content) {
    document.documentElement.setAttribute('data-theme', window.BRAND_THEME ? window.BRAND_THEME() : 'light');
    document.body.insertAdjacentHTML('afterbegin', '<div class="pub"><header class="pub__top"><span class="word">blackcoffee <b>network</b></span><span class="xs faint">Opened from your email. No login needed.</span></header><main class="pub__main">' + content + '</main><footer class="pub__foot"><span>Blackcoffee Media LLP</span></footer></div><div class="toasts" id="toasts" aria-live="polite"></div>');
  }

  /* =====================================================================
     1. Approve from the email
     ===================================================================== */
  function pageEmailApprove() {
    var v = Q.get('v') || 'email';
    if (v === 'email') {
      var html = B.email({ eyebrow: 'Video ready', title: 'Tanvi’s Short is ready for you', body: ['BCN has checked it. Watch it, then approve it or ask for changes. You don’t need to log in.'], facts: [['Brief', 'Gym bag essentials'], ['Creator', 'Tanvi Shah'], ['Length', '0:34']], button: 'Watch and approve', small: 'This link works for this one video only, once you’ve answered it stops working, and it expires on 22 Nov. To see everything else, log in.' });
      B.frame(B.head({ title: 'The email', sub: 'What Ishaan gets when BCN passes him a video.', note: 1 }) +
        '<div class="card"' + note(2) + ' style="overflow:hidden;max-width:760px"><div class="small" style="padding:12px 16px;border-bottom:1px solid var(--line)"><span class="faint">Subject</span> <b>A video is ready: Gym bag essentials</b></div><iframe title="Email" style="display:block;width:100%;height:560px;border:0;background:#f3efe9" srcdoc="' + esc(html) + '"></iframe></div>' +
        '<p class="xs faint mt-s"' + note(3) + '>The button opens one page with this one video. It works once, for 7 days, and shows nothing else.</p>');
    } else if (v === 'page') {
      pub('<div class="eyebrow">Gym bag essentials · Run club stories</div><h1 class="h1" style="margin:6px 0 4px">Tanvi Shah’s Short</h1><p class="sub">Sent today, 11:20. BCN has checked audio, framing and the bag on screen.</p>' +
        '<div class="slot mt"' + note(2) + '><div class="slot__h"><b>' + LOGO.drive + ' drive.google.com/file/d/1Zt…</b><a class="link small" href="#">Open video</a></div></div>' +
        '<div class="field mt"><label class="label">Your comment <i>(optional for Approve, needed for changes)</i></label><textarea class="textarea" style="min-height:90px" placeholder="E.g. End on the logo for two seconds."></textarea></div>' +
        '<div class="btns mt"><a class="btn btn--primary btn--lg" href="?v=done" data-toast="approved_mail" data-go="emailapprove.html?v=done">Approve</a><button class="btn btn--lg" data-toast="changes_mail" data-go="emailapprove.html?v=done">Ask for changes</button></div>' +
        '<p class="xs faint mt"' + note(3) + '>This link is for Ishaan Kapoor at Vayu Active, this video only. It works once and expires on 22 Nov. Not you? Ignore it, nothing happens.</p>');
    } else {
      pub('<div class="card card--pad" style="text-align:center;margin-top:6vh"><div class="h1" style="font-size:28px">Thanks, Ishaan</div><p class="muted mt-xs">Tanvi’s Short is approved. BCN has been told.</p><div class="btns mt" style="justify-content:center"><a class="btn" href="campaigns.html">Log in to see the campaign</a></div></div>');
    }
  }

  /* =====================================================================
     2. Comments on the timeline
     ===================================================================== */
  function pageTimeline() {
    var len = 34, at = 12;
    var cm = [[12, 'BCN', 'Show the shoe pocket clearly here.'], [29, 'You', 'End on the logo for two seconds.']];
    function t(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    B.frame(B.head({ back: ['Approvals', 'approvals.html'], title: 'Comments on the timeline', sub: 'Gym bag essentials · Tanvi Shah’s Short. Comment at the exact second.', note: 1 }) +
      '<div class="grid2"><div><div class="card card--pad"' + note(2) + '><div class="player"><div class="player__screen"><span>' + LOGO.drive + ' Tanvi’s Short</span><b id="now">0:12</b></div>' +
        '<div class="track"><input id="scrub" type="range" min="0" max="' + len + '" value="' + at + '" aria-label="Position in the video">' + cm.map(function (c) { return '<i class="tpin" style="left:' + (c[0] / len * 100) + '%" title="' + t(c[0]) + '"></i>'; }).join('') + '</div></div>' +
        '<div class="field mt"><label class="label" id="clabel">Comment at 0:12</label><textarea class="textarea" style="min-height:70px" placeholder="What should change here?"></textarea></div><div class="btns mt-xs"><button class="btn btn--sm" data-toast="comment">Add comment</button></div></div>' +
        '<div class="btns mt"><button class="btn" data-toast="changes" data-wait>Send changes to BCN</button><button class="btn btn--primary" data-toast="video_ok" data-wait>Approve video</button></div></div>' +
      '<aside><div class="card card--pad side-card"' + note(3) + '><div class="dsec__t">Comments</div><div class="thread">' + cm.map(function (c) { return '<div class="msg' + (c[1] === 'You' ? ' msg--us' : '') + '"><b>' + t(c[0]) + '</b> ' + esc(c[2]) + '<small>' + c[1] + '</small></div>'; }).join('') + '</div></div></aside></div>');
    var s = $('#scrub');
    function upd() { $('#now').textContent = t(+s.value); $('#clabel').textContent = 'Comment at ' + t(+s.value); }
    s.addEventListener('input', upd); upd();
  }

  /* =====================================================================
     3. Campaign wrap-up
     ===================================================================== */
  function pageWrapup() {
    var vids = [['c1', 'First 5K in Vayu', 'instagram', '12 Nov'], ['c2', 'First 5K in Vayu', 'instagram', '18 Nov'], ['c3', 'Gym bag essentials', 'youtube', '15 Nov'], ['c1', 'Gym bag essentials', 'youtube', '17 Nov'], ['c4', 'Gym bag essentials', 'youtube', '19 Nov']];
    B.frame(B.head({ back: ['Campaigns', 'campaigns.html'], title: 'Run club stories: wrap-up', sub: 'Finished 24 Nov. Everything that was made, in one place.', note: 1, actions: '<button class="btn" data-toast="download">Download the list</button><button class="btn btn--primary" data-toast="shared">Copy a view-only link</button>' }) +
      '<div class="bignums" style="grid-template-columns:repeat(3,1fr)"' + note(2) + '><div><b>5</b><span>Videos approved</span></div><div><b>4</b><span>Creators</span></div><div><b>2</b><span>Briefs</span></div></div>' +
      '<div class="sechead"><h2 class="h2">Every approved video</h2></div><div class="list" style="--cols:minmax(0,1.3fr) 150px 110px"' + note(3) + '><div class="lhead"><span>Creator</span><span>Approved</span><span class="r"></span></div>' +
      vids.map(function (x) { var c = D.creators[x[0]]; return '<div class="row"><div class="row__main who">' + av(c.name, 'av--sm') + '<div style="min-width:0"><div class="row__t">' + esc(c.name) + '</div><div class="row__m">' + LOGO[x[2]] + ' ' + esc(x[1]) + '</div></div></div><span class="cell small muted">' + esc(x[3]) + '</span><span class="cell cell--r"><button class="btn btn--sm" data-toast="copied">Copy link</button></span></div>'; }).join('') + '</div>' +
      '<p class="xs faint mt-s"' + note(4) + '>The view-only link shows these videos and nothing else: no creators’ details, no money. It stops working on 30 Nov.</p>');
  }

  /* =====================================================================
     4. Ask for more, and colleagues
     ===================================================================== */
  function pageTeam() {
    B.frame(B.head({ title: 'Ask BCN, and your team', sub: 'Two small things a brand might need. BCN stays in control of both.', note: 1 }) +
      '<div class="grid2"><div><div class="card card--pad"' + note(2) + '><div class="dsec__t">Ask for another brief</div><div class="field"><label class="label">Campaign</label><select class="select"><option>Run club stories</option><option>Winter running kit</option></select></div><div class="field"><label class="label">What else do you need?</label><textarea class="textarea" style="min-height:90px" placeholder="E.g. Two more Reels showing the bag on a commute."></textarea></div><div class="field"><label class="label">Needed by</label><input class="input" type="date" value="2026-12-05" style="max-width:220px"></div><button class="btn btn--primary" data-toast="asked" data-wait>Send to BCN</button><p class="xs faint mt-s">Nothing is added until BCN agrees. You’ll hear either way.</p></div></div>' +
      '<aside><div class="card card--pad side-card"' + note(3) + '><div class="dsec__t">People who can log in</div><div class="list" style="--cols:minmax(0,1fr)"><div class="row"><div class="who">' + av('Ishaan Kapoor', 'av--sm') + '<div><div class="row__t">Ishaan Kapoor <span class="faint">(you)</span></div><div class="row__m">ishaan@vayuactive.in</div></div></div></div><div class="row"><div class="who">' + av('Meera Rao', 'av--sm') + '<div><div class="row__t">Meera Rao</div><div class="row__m">meera@vayuactive.in · added 3 Nov</div></div></div></div></div>' +
        '<div class="field mt"><label class="label">Add a colleague</label><input class="input" placeholder="Their work email"></div><button class="btn" data-toast="colleague" data-wait>Ask BCN to add them</button><p class="xs faint mt-s">BCN creates the login. You can’t add or remove people yourself.</p></div></aside></div>');
  }

  B.build({
    emailapprove: { 1: ['custom', 'Signed single-use link'], 2: ['native', 'Same review as Approvals'], 3: ['custom', 'One video, once, 7 days'] },
    timeline: { 1: ['custom', 'Timestamped comments'], 2: ['custom', 'Position slider'], 3: ['app', 'Comment with a second'] },
    wrapup: { 1: ['custom', 'Wrap-up page'], 2: ['native', 'Campaign stats'], 3: ['native', 'Approved videos'], 4: ['custom', 'View-only link, expires'] },
    team: { 1: ['custom', 'Two small requests'], 2: ['custom', 'Ask for another brief'], 3: ['app', 'More than one login, made by BCN'] }
  });

  B.run(Object.assign({}, window.BRAND_PAGES, { emailapprove: pageEmailApprove, timeline: pageTimeline, wrapup: pageWrapup, team: pageTeam }));
})();
