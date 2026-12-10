/* Sample data and rules for the Admin prototype. All names, brands and numbers are invented. */
(function () {
  const A = (window.A = {});
  const D = (y, m, d) => new Date(y, m - 1, d);
  const FINAL = D(2027, 1, 20);

  A.ROLES = {
    super: { label: 'Super Admin', who: 'Kirtan' },
    finance: { label: 'Finance + HR', who: 'Meghna' },
    exec: { label: 'Executor', who: 'Ankita' },
  };
  A.role = 'super';
  A.me = () => A.ROLES[A.role].who;
  A.can = {
    create: () => A.role !== 'finance',
    run: (camp) => A.role === 'super' || (A.role === 'exec' && camp.owner === A.me()),
    approveApps: () => A.role !== 'finance',
    bank: () => A.role !== 'exec',
    pay: () => A.role !== 'exec',
    team: () => A.role === 'super',
    health: () => A.role === 'super',
    brands: () => true,
  };

  A.POOL = [
    { id: 'aanya', name: 'Aanya Mehta', city: 'Mumbai', handle: '@aanya.glows', followers: 84200, eng: '4.1%', langs: ['हिंदी', 'English'], niche: 'Skincare, lifestyle', work: ['Sunscreen routine reel', 'Monsoon skin story'] },
    { id: 'rohan', name: 'Rohan Iyer', city: 'Chennai', handle: '@rohan.reviews', followers: 52300, eng: '3.6%', langs: ['தமிழ்', 'English'], niche: 'Gadgets, grooming', work: ['Beard oil review', 'Shaving kit unboxing'] },
    { id: 'meera', name: 'Meera Joshi', city: 'Pune', handle: '@meerasays', followers: 31800, eng: '5.2%', langs: ['मराठी', 'हिंदी'], niche: 'Beauty, home', work: ['Night routine', 'Kitchen haul'] },
    { id: 'farhan', name: 'Farhan Qureshi', city: 'Delhi', handle: '@farhan.frames', followers: 120500, eng: '2.9%', langs: ['اردو', 'हिंदी'], niche: 'Food, travel', work: ['Old Delhi food walk', 'Street snack ranking'] },
    { id: 'sana', name: 'Sana Khan', city: 'Hyderabad', handle: '@sana.styles', followers: 47900, eng: '4.4%', langs: ['తెలుగు', 'English'], niche: 'Fashion, skincare', work: ['Winter skin routine', 'Haul under 2000'] },
    { id: 'diya', name: 'Diya Nair', city: 'Kochi', handle: '@diya.dailies', followers: 66100, eng: '3.8%', langs: ['മലയാളം', 'English'], niche: 'Lifestyle, wellness', work: ['Morning routine', 'Serum first impressions'] },
    { id: 'ishaan', name: 'Ishaan Gill', city: 'Chandigarh', handle: '@ishaan.eats', followers: 38700, eng: '6.0%', langs: ['ਪੰਜਾਬੀ', 'हिंदी'], niche: 'Food, home cooking', work: ['Pantry tour', 'Five minute dinners'] },
    { id: 'tara', name: 'Tara Bose', city: 'Kolkata', handle: '@tara.tries', followers: 22400, eng: '5.5%', langs: ['বাংলা', 'English'], niche: 'Beauty, DIY', work: ['Hair mask test', 'Lip product swatches'] },
    { id: 'karthik', name: 'Karthik R', city: 'Bengaluru', handle: '@karthik.makes', followers: 91000, eng: '3.1%', langs: ['ಕನ್ನಡ', 'English'], niche: 'Tech, grooming', work: ['Desk setup', 'Trimmer test'] },
  ];
  A.person = (id) => A.POOL.find((p) => p.id === id);

  const cr = (id, o) =>
    Object.assign({ id, applied: false, sl: false, brandOk: 'na', offer: { state: 'accepted' }, agr: 'ok', prod: 'na', scr: 'ready', vid: { round: 0, st: 'none' }, inv: 'locked', bank: true, dropped: null, total: null, msgs: [] }, o);

  A.campaigns = [
    {
      id: 'c1', name: 'Winter Glow Launch', brand: 'Kora Skin', owner: 'Kirtan', status: 'live', final: FINAL, transfer: null, active: 0,
      briefs: [
        {
          id: 'b1', name: '5 unboxing reels', need: 5, videos: 1, open: true, product: true, productText: 'Glow Serum 30 ml, one unit each. Creators keep it.', max: 14000,
          lines: { content: 6000, ads: 4000, adsMonths: 3, posting: 1500 }, brandCreators: true, brandScripts: true,
          notes: 'Open on the pack in your hand. Show the texture on the back of your hand. One honest line about the smell. End with where your skin feels it first. No before and after claims.',
          refs: ['kora-skin.example/glow-serum', 'Mood board: warm light, bathroom shelf'],
          creators: [
            cr('aanya', { sl: true, brandOk: 'approved', prod: 'delivered', vid: { round: 0, st: 'in', link: 'drive.example/aanya-unboxing' }, total: 11500 }),
            cr('rohan', { sl: true, brandOk: 'approved', prod: 'shipped', scr: 'brand', total: 11500 }),
            cr('meera', { sl: true, brandOk: 'approved', offer: { state: 'sent', hrs: 31 }, agr: 'none', prod: 'toship', scr: 'draft', total: 11500 }),
            cr('farhan', { sl: true, brandOk: 'approved', agr: 'sent', prod: 'toship', scr: 'draft', total: 11500 }),
            cr('sana', { applied: true, ask: { total: 13000, reason: 'I will add a second story frame for free, and my last two paid reels were at 13,000.' }, agr: 'none', prod: 'toship', scr: 'draft', offer: { state: 'none' } }),
            cr('diya', { applied: true, ask: { total: 16500, reason: 'My rate for skincare is 16,500 with usage.' }, agr: 'none', prod: 'toship', scr: 'draft', offer: { state: 'none' } }),
            cr('ishaan', { applied: true, ask: null, agr: 'none', prod: 'toship', scr: 'draft', offer: { state: 'none' } }),
          ],
          past: [{ id: 'tara', why: 'Offer expired after 48 hours. Slot reopened.', on: '9 Dec' }],
        },
        {
          id: 'b2', name: '3 get ready with me videos', need: 3, videos: 1, open: false, product: false, productText: '', max: 8000,
          lines: { content: 5000, ads: 0, adsMonths: 0, posting: 1500 }, brandCreators: false, brandScripts: false,
          notes: 'Talk through your routine as you get ready. Use the serum in the second step. Keep it to 40 seconds.',
          refs: ['Mood board: soft morning light'],
          creators: [
            cr('karthik', { sl: true, vid: { round: 1, st: 'ok', link: 'drive.example/karthik-grwm' }, inv: 'sent', total: 6500 }),
            cr('tara', { sl: true, vid: { round: 0, st: 'ok', link: 'drive.example/tara-grwm' }, inv: 'ready', bank: false, total: 6500 }),
          ],
          past: [],
        },
      ],
    },
    {
      id: 'c2', name: 'Pantry Staples Reels', brand: 'Sundar Foods', owner: 'Ankita', status: 'live', final: D(2027, 1, 12), transfer: null,
      briefs: [
        {
          id: 'b3', name: '3 pantry tour reels', need: 3, videos: 1, open: true, product: true, productText: 'Staples box, one per creator. Return not needed.', max: 9000,
          lines: { content: 4500, ads: 0, adsMonths: 0, posting: 1200 }, brandCreators: false, brandScripts: false,
          notes: 'Show where the staples live in your kitchen. Name three you reach for every week.',
          refs: [],
          creators: [
            cr('ishaan', { sl: true, prod: 'delivered', scr: 'ready', vid: { round: 0, st: 'none' }, total: 5700 }),
            cr('meera', { sl: true, agr: 'sent', prod: 'toship', scr: 'draft', total: 5700 }),
          ],
          past: [],
        },
      ],
    },
    {
      id: 'c3', name: 'Chai Mornings', brand: 'Sundar Foods', owner: 'Kirtan', status: 'live', final: D(2027, 2, 5), transfer: { from: 'Kirtan', to: 'Ankita', on: '16 Dec' },
      briefs: [
        {
          id: 'b4', name: '4 morning routine reels', need: 4, videos: 1, open: false, product: true, productText: 'Chai blend, two sachets.', max: 8000,
          lines: { content: 4000, ads: 0, adsMonths: 0, posting: 1000 }, brandCreators: false, brandScripts: false, notes: 'Your first ten minutes of the day, with the chai in it.', refs: [],
          creators: [],
          past: [],
        },
      ],
    },
    {
      id: 'c4', name: 'Monsoon Runners', brand: 'Stride Co', owner: 'Nupur', status: 'paused', final: D(2027, 2, 14),
      briefs: [
        {
          id: 'b5', name: '6 first run reels', need: 6, videos: 2, open: false, product: true, productText: 'Running shoes, size to be confirmed.', max: 22000,
          lines: { content: 7000, ads: 6000, adsMonths: 6, posting: 2000 }, brandCreators: true, brandScripts: true, notes: 'Your first run in them. Be honest about the fit.', refs: [],
          creators: [cr('karthik', { sl: true, brandOk: 'approved', prod: 'shipped', scr: 'ready', total: 22000 }), cr('aanya', { sl: true, brandOk: 'approved', agr: 'sent', prod: 'toship', total: 22000 })],
          past: [],
        },
      ],
    },
    {
      id: 'c5', name: 'Diwali Gifting', brand: 'Kora Skin', owner: 'Ankita', status: 'completed', final: D(2026, 11, 8),
      briefs: [
        {
          id: 'b6', name: '4 gift box reels', need: 4, videos: 1, open: false, product: true, productText: 'Gift box.', max: 12000,
          lines: { content: 5500, ads: 3000, adsMonths: 1, posting: 1200 }, brandCreators: false, brandScripts: false, notes: '', refs: [],
          creators: [cr('tara', { sl: true, vid: { round: 0, st: 'ok' }, inv: 'paid', total: 9700, utr: 'UTR4821990331' }), cr('sana', { sl: true, vid: { round: 1, st: 'ok' }, inv: 'paid', total: 9700, utr: 'UTR4821990402' })],
          past: [],
        },
      ],
    },
  ];
  A.campaigns[0].brandMsgs = [{ who: 'Isha (Kora Skin)', text: 'Can we see the shortlist before offers go out?', unread: true }];
  A.camp = (id) => A.campaigns.find((c) => c.id === id);
  A.visible = () => A.campaigns.filter((c) => A.role !== 'exec' || c.owner === A.me() || (c.transfer && c.transfer.to === A.me()));
  A.briefOf = (id) => { for (const c of A.campaigns) for (const b of c.briefs) if (b.id === id) return { c, b }; };

  /* Money: what a creator is offered, agreed lines, and the expiry of ad rights. */
  A.totalFor = (b, c) => c.total || K.lines(b).total;
  A.linesFor = (b, c) => {
    const base = K.lines(b);
    const t = A.totalFor(b, c);
    if (t === base.total) return b.lines;
    const l = Object.assign({}, b.lines);
    const vids = b.videos || 1;
    l.content = Math.max(0, Math.round((t - (l.ads || 0) - (l.posting || 0)) / vids));
    return l;
  };
  A.adsExpiry = (b, camp, c) => (b.lines.ads ? K.addMonths(K.plan(camp.final).review, b.lines.adsMonths) : null);

  /* Plain words for each step of one creator's work, and who it waits on. */
  A.items = (camp, b, c) => {
    const p = K.plan(camp.final);
    const out = [];
    const paused = camp.status === 'paused';
    if (c.dropped) return [{ step: 'Dropped', wait: 'Nobody', due: null, btn: null, key: 'dropped' }];
    if (c.applied && !c.sl) return [{ step: 'Applied', wait: 'BCN', due: K.addDays(K.TODAY, 2), btn: 'Review applicants', act: 'shortlist', key: 'applied' }];
    if (b.brandCreators && c.brandOk === 'pending') return [{ step: 'Brand approval of creator', wait: 'Brand', due: K.addDays(K.TODAY, 3), btn: 'Remind brand', act: 'remind', key: 'brand' }];
    if (b.brandCreators && c.brandOk === 'rejected') return [{ step: 'Brand said no', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: 'See reason', act: 'open', key: 'brandno' }];
    const o = c.offer;
    if (o.state === 'none') return [{ step: 'Offer not sent', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: 'Send offer', act: 'sendOffer', key: 'offer' }];
    if (o.state === 'sent') return [{ step: 'Offer sent', wait: 'Creator', due: K.addDays(K.TODAY, 1), hrs: o.hrs, btn: 'View offer', act: 'open', key: 'offer' }];
    if (o.state === 'asked') return [{ step: 'Asked for a different total', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: 'Reply', act: 'open', key: 'asked' }];
    if (o.state === 'final') return [{ step: 'Final offer sent', wait: 'Creator', due: K.addDays(K.TODAY, 1), btn: 'View offer', act: 'open', key: 'final' }];
    if (c.agr !== 'ok') {
      if (c.agr === 'none') return [{ step: 'Agreement not sent', wait: 'BCN', due: p.agreement, btn: 'Send agreement', act: 'sendAgr', key: 'agr' }];
      if (c.agr === 'sent') return [{ step: 'Agreement sent', wait: 'Creator', due: p.agreement, btn: 'Remind', act: 'remindAgr', key: 'agr' }];
      return [{ step: 'Signed agreement to check', wait: 'BCN', due: K.addDays(K.TODAY, 1), btn: 'Check signed copy', act: 'open', key: 'agr' }];
    }
    const allVideos = c.vid.st === 'ok';
    if (!allVideos) {
      const it = [];
      if (b.product) {
        if (c.prod === 'toship') it.push({ step: 'Product to ship', wait: 'BCN', due: p.prep, btn: 'Mark shipped', act: 'ship', key: 'prod' });
        else if (c.prod === 'shipped') it.push({ step: 'Product on the way', wait: 'Courier', due: p.prep, btn: 'Mark delivered', act: 'deliver', key: 'prod' });
        else if (c.prod === 'problem') it.push({ step: 'Product problem', wait: 'BCN', due: p.prep, btn: 'Reship', act: 'reship', key: 'prod' });
      }
      if (c.scr === 'draft') it.push({ step: 'Script to write', wait: 'BCN', due: p.prep, btn: 'Edit script', act: 'open', key: 'scr' });
      else if (c.scr === 'brand') it.push({ step: 'Script with brand', wait: 'Brand', due: p.prep, btn: 'View script', act: 'open', key: 'scr' });
      if (c.vid.st === 'in') it.unshift({ step: 'Video to review', wait: 'BCN', due: p.review, btn: 'Review video', act: 'open', key: 'vid' });
      else if (c.vid.st === 'changes') it.push({ step: 'Changes requested (round ' + c.vid.round + ' of 2)', wait: 'Creator', due: p.review, btn: 'View', act: 'open', key: 'vid' });
      else if (c.vid.st === 'none') {
        /* The video step stays locked until the script is ready and the product has arrived. */
        const locked = (b.product && c.prod !== 'delivered') || c.scr !== 'ready';
        if (!locked) it.push({ step: 'Video due', wait: 'Creator', due: p.video, btn: 'Remind', act: 'remindVid', key: 'vid' });
      }
      if (paused) it.forEach((x) => (x.paused = true));
      return it;
    }
    if (c.inv === 'locked' || c.inv === 'ready') {
      if (!c.bank) return [{ step: 'Invoice waiting for bank details', wait: 'Creator', due: K.addDays(K.TODAY, 3), btn: 'Remind', act: 'remindBank', key: 'inv' }];
      return [{ step: 'Invoice not sent', wait: 'Creator', due: K.addDays(K.TODAY, 3), btn: 'Remind', act: 'remindInv', key: 'inv' }];
    }
    if (c.inv === 'returned') return [{ step: 'Invoice returned', wait: 'Creator', due: K.addDays(K.TODAY, 3), btn: 'View', act: 'open', key: 'inv' }];
    if (c.inv === 'sent') return [{ step: 'Invoice to pay', wait: 'Finance', due: K.addDays(K.TODAY, 9), btn: 'Record payment', act: 'pay', key: 'pay' }];
    return [{ step: 'Paid', wait: 'Nobody', due: null, btn: null, key: 'paid', done: true }];
  };
  A.row = (camp, b, c) => {
    const items = A.items(camp, b, c);
    const mine = items.find((x) => x.wait === 'BCN' || (x.wait === 'Finance' && A.can.pay()));
    const first = mine || items[0];
    const dues = items.map((x) => x.due).filter(Boolean).sort((x, y) => x - y);
    if (dues[0] && c.shift) dues[0] = K.addDays(dues[0], c.shift);
    return {
      step: items.map((x) => x.step).join(' and '),
      wait: Array.from(new Set(items.map((x) => x.wait))).join(' and '),
      due: dues[0] || null,
      btn: first.btn,
      act: first.act,
      mineBCN: items.some((x) => x.wait === 'BCN'),
      mineFin: items.some((x) => x.wait === 'Finance'),
      paused: camp.status === 'paused',
      items,
      done: !!first.done,
      dropped: !!c.dropped,
    };
  };
  A.liveCreators = (b) => b.creators.filter((c) => !c.dropped);
  A.filled = (b) => b.creators.filter((c) => !c.dropped && !c.applied && c.sl && !['expired', 'declined'].includes(c.offer.state)).length;
  A.progress = (camp) => {
    let tot = 0, ok = 0;
    camp.briefs.forEach((b) => A.liveCreators(b).filter((c) => !c.applied).forEach((c) => { tot++; if (c.vid.st === 'ok') ok++; }));
    return { tot, ok, pct: tot ? Math.round((ok / tot) * 100) : 0 };
  };
  /* Why a campaign cannot be closed yet, in plain words. */
  A.closeBlockers = (camp) => {
    const why = [];
    let unpaid = 0, open = 0;
    camp.briefs.forEach((b) => b.creators.forEach((c) => {
      if (c.dropped) return;
      if (['sent', 'asked', 'final'].includes(c.offer.state)) open++;
      else if (!c.applied && c.inv !== 'paid') unpaid++;
    }));
    if (unpaid) why.push(K.plural(unpaid, 'creator') + ' not paid yet');
    if (open) why.push(K.plural(open, 'offer') + ' still open');
    return why;
  };
  A.leads = [
    { id: 'l1', name: 'Mehul Shah', co: 'Brew and Co', email: 'mehul@brewco.example', phone: '98200 11122', msg: 'We are launching a cold coffee range in February and want about 20 short reels from home creators.', on: '16 Dec', status: 'new', kind: 'Landing page' },
    { id: 'l2', name: 'Ritu Anand', co: 'Nuvo Home', email: 'ritu@nuvohome.example', phone: '99100 55231', msg: 'Looking for a few creators to show our storage boxes in real homes.', on: '14 Dec', status: 'contacted', kind: 'Landing page' },
    { id: 'l3', name: 'Kora Skin team', co: 'Kora Skin', email: 'hello@koraskin.example', phone: '', msg: 'Spring serum launch in March, around 10 creators, same style as Winter Glow.', on: '15 Dec', status: 'new', kind: 'Request from a brand', brandId: 'br1' },
  ];
  A.brands = [
    { id: 'br1', name: 'Kora Skin', contact: 'Isha Kapoor', email: 'isha@koraskin.example', phone: '98111 22334', site: 'koraskin.example', active: true, access: 'Signed in 15 Dec' },
    { id: 'br2', name: 'Sundar Foods', contact: 'Vikram Sundar', email: 'vikram@sundarfoods.example', phone: '98765 11200', site: 'sundarfoods.example', active: true, access: 'Signed in 12 Dec' },
    { id: 'br3', name: 'Stride Co', contact: 'Neha Rao', email: 'neha@strideco.example', phone: '99887 76655', site: 'strideco.example', active: true, access: 'Link sent, not opened' },
  ];
  A.applications = [
    { id: 'ap1', name: 'Pooja Verma', city: 'Jaipur', handle: '@pooja.verma', followers: 28400, verified: true, langs: ['हिंदी', 'English'], niche: 'Home, decor', emailOk: true, on: '15 Dec', work: ['Balcony makeover', 'Diwali decor haul'], status: 'applied' },
    { id: 'ap2', name: 'Imran Sheikh', city: 'Lucknow', handle: '@imran.cooks', followers: 61200, verified: false, langs: ['اردو', 'हिंदी'], niche: 'Food', emailOk: true, on: '14 Dec', work: ['Biryani in 20 minutes'], status: 'applied' },
    { id: 'ap3', name: 'Lakshmi P', city: 'Coimbatore', handle: '@lakshmi.p', followers: 9800, verified: true, langs: ['தமிழ்'], niche: 'Beauty', emailOk: true, on: '13 Dec', work: ['Skin routine'], status: 'applied' },
  ];
  A.payments = [
    { id: 'p1', creator: 'karthik', camp: 'Winter Glow Launch', brief: 'b2', amount: 6500, sent: D(2026, 12, 12), status: 'to pay', invoice: 'BCN-2026-0141' },
    { id: 'p2', creator: 'tara', camp: 'Diwali Gifting', brief: 'b6', amount: 9700, sent: D(2026, 12, 3), status: 'returned', invoice: 'BCN-2026-0132', note: 'Bank name did not match PAN.' },
    { id: 'p3', creator: 'sana', camp: 'Diwali Gifting', brief: 'b6', amount: 9700, sent: D(2026, 11, 28), status: 'paid', invoice: 'BCN-2026-0127', utr: 'UTR4821990402', paidOn: '8 Dec' },
  ];
  A.team = [
    { name: 'Dhruv', email: 'dhruv@bcn.example', role: 'Super Admin', state: 'Active' },
    { name: 'Nupur', email: 'nupur@bcn.example', role: 'Super Admin', state: 'Active' },
    { name: 'Sid', email: 'sid@bcn.example', role: 'Super Admin', state: 'Active' },
    { name: 'Kirtan', email: 'kirtan@bcn.example', role: 'Super Admin', state: 'Active' },
    { name: 'Meghna', email: 'meghna@bcn.example', role: 'Finance + HR', state: 'Active' },
    { name: 'Ankita', email: 'ankita@bcn.example', role: 'Executor', state: 'Active' },
    { name: 'Rahul', email: 'rahul@bcn.example', role: 'Executor', state: 'Invited' },
  ];
  A.lists = {
    'Categories': ['Beauty and skincare', 'Food and cooking', 'Home and decor', 'Fashion', 'Fitness', 'Tech and gadgets', 'Travel', 'Parenting'],
    'Content styles': ['Unboxing', 'Get ready with me', 'Review', 'Tutorial', 'Day in my life', 'Voiceover'],
    'Equipment': ['Smartphone (high FPS)', 'Lapel microphone', 'Ring light or softbox', 'Mirrorless or DSLR'],
    'Turnaround': ['48 hours', '3 to 5 days', 'A week or more'],
  };
})();
