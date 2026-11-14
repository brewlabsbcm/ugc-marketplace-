/* Made-up data for the prototype. No real brand, creator or lead appears here. */
(function () {
  'use strict';

  var brands = [
    { id: 'kora', name: 'Kora Skincare', person: 'Riya Mehta', email: 'riya@koraskin.in', phone: '+91 98200 11223', web: 'koraskin.in', ig: 'koraskin', city: 'Mumbai', since: '12 Aug', status: 'active' },
    { id: 'brew', name: 'Bombay Brew Co.', person: 'Arjun Shah', email: 'arjun@bombaybrew.co', phone: '+91 98923 44120', web: 'bombaybrew.co', ig: 'bombaybrewco', city: 'Mumbai', since: '3 Sep', status: 'active' },
    { id: 'hearth', name: 'Hearth & Loom', person: 'Sana Kapoor', email: 'sana@hearthandloom.in', phone: '+91 99300 55671', web: 'hearthandloom.in', ig: 'hearthandloom', city: 'Jaipur', since: '18 Sep', status: 'active' },
    { id: 'nimbu', name: 'Nimbu Foods', person: 'Karan Iyer', email: 'karan@nimbufoods.com', phone: '+91 98450 22781', web: 'nimbufoods.com', ig: 'nimbufoods', city: 'Bengaluru', since: '2 Jul', status: 'active' },
    { id: 'vayu', name: 'Vayu Active', person: 'Meera Nair', email: 'meera@vayuactive.in', phone: '+91 97690 88112', web: 'vayuactive.in', ig: 'vayu.active', city: 'Pune', since: '9 Oct', status: 'active' },
    { id: 'pebble', name: 'Pebble Kids', person: 'Tanvi Desai', email: 'tanvi@pebblekids.in', phone: '+91 98111 40021', web: 'pebblekids.in', ig: 'pebblekids', city: 'Delhi', since: '13 Nov', status: 'to_activate' }
  ];

  var FIRST = ['Aisha', 'Kabir', 'Meher', 'Rohan', 'Tara', 'Vikram', 'Ishita', 'Neel', 'Sara', 'Arjun', 'Diya', 'Kunal', 'Anaya', 'Reyansh', 'Zoya', 'Aditya', 'Mira', 'Kiaan', 'Nisha', 'Varun', 'Pooja', 'Yash', 'Riddhi', 'Samar', 'Leela', 'Omkar', 'Fatima', 'Jai', 'Trisha', 'Harsh', 'Naina', 'Dev', 'Sanya', 'Parth'];
  var LAST = ['Khan', 'Sethi', 'Arora', 'Kulkarni', 'Menon', 'Rao', 'Bose', 'Joshi', 'Pillai', 'Gupta', 'Shetty', 'Malhotra', 'Iyer', 'Chawla', 'Sheikh', 'Verma', 'Nair', 'Bhatt', 'Das', 'Reddy', 'Kapoor', 'Patel', 'Ghosh', 'Mehta', 'Saxena', 'Pawar', 'Ansari', 'Kohli', 'Sen', 'Desai', 'Rathore', 'Mishra', 'Bajaj', 'Thakur'];
  var CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Hyderabad', 'Jaipur', 'Kolkata', 'Chennai', 'Ahmedabad', 'Indore'];
  var CATS = ['Beauty & skincare', 'Food & drink', 'Fashion', 'Tech & gadgets', 'Fitness', 'Home & living', 'Parenting', 'Travel'];
  var LANGS = ['Hindi', 'English', 'Marathi', 'Tamil', 'Bengali', 'Kannada', 'Gujarati', 'Telugu'];
  var FOLLOW = [184000, 42300, 8900, 126000, 23400, 61200, 3400, 15800, 302000, 9700, 51200, 7600, 88400, 12900, 4100, 230000, 19600, 36800, 6200, 74500, 11200, 2800, 143000, 27700, 5300, 98200, 15100, 46000, 8100, 410000, 21300, 3900, 67800, 13400];

  var creators = FIRST.map(function (f, i) {
    var first = f, last = LAST[i];
    return {
      id: 'c' + (i + 1),
      name: first + ' ' + last,
      ig: (first + '.' + last).toLowerCase().replace(/[^a-z.]/g, '') + (i % 3 === 0 ? '' : (i % 3 === 1 ? '.makes' : '_films')),
      followers: FOLLOW[i],
      verified: i % 3 !== 2,
      city: CITIES[(i * 7) % CITIES.length],
      cats: [CATS[i % CATS.length], CATS[(i * 3 + 1) % CATS.length]].filter(function (v, k, a) { return a.indexOf(v) === k; }),
      langs: ['English', LANGS[(i * 5) % LANGS.length]].filter(function (v, k, a) { return a.indexOf(v) === k; }),
      gender: i % 2 ? 'Male' : 'Female',
      campaigns: (i * 7) % 5,
      lastActive: ['Today', 'Yesterday', '3 days ago', '1 week ago', '2 weeks ago', '1 month ago'][i % 6],
      joined: ['14 Nov', '2 Nov', '18 Oct', '30 Sep', '12 Sep', '20 Aug'][i % 6]
    };
  });

  var applications = [
    { id: 'a1', name: 'Ananya Rao', city: 'Mumbai', ig: 'ananya.makes', followers: 24500, verified: true, cats: ['Beauty & skincare', 'Fashion'], langs: ['English', 'Hindi', 'Marathi'], samples: [['instagram', 'Reel · serum review'], ['instagram', 'Reel · GRWM'], ['drive', 'Drive · 3 videos']], submitted: '14 Nov', age: 'Today', email: 'ananya.rao@gmail.com', phone: '+91 98201 33456', setup: 'Shoots at home, natural light', kit: 'iPhone 15, ring light, lapel mic', turnaround: '3 to 5 days', rate: '₹8,000 – ₹15,000', gender: 'Female', age_group: '25 to 34', referred: 'Instagram ad', bio: 'Skincare and everyday make-up for Indian skin. I film tutorials and honest reviews in English and Hindi.' },
    { id: 'a2', name: 'Ritvik Sood', city: 'Delhi', ig: 'ritvik.eats', followers: 8900, verified: false, cats: ['Food & drink'], langs: ['Hindi', 'English'], samples: [['youtube', 'Short · street food'], ['instagram', 'Reel · cafe review']], submitted: '13 Nov', age: '1 day', email: 'ritvik.sood@gmail.com', phone: '+91 99100 22451', setup: 'Shoots outdoors and in cafes', kit: 'Pixel 8, gimbal', turnaround: '5 to 7 days', rate: '₹5,000 – ₹8,000', gender: 'Male', age_group: '18 to 24', referred: 'A friend', bio: 'Delhi food walks, new cafes and quick recipes.' },
    { id: 'a3', name: 'Ira Bhandari', city: 'Pune', ig: 'ira.moves', followers: 61200, verified: true, cats: ['Fitness', 'Fashion'], langs: ['English', 'Hindi'], samples: [['instagram', 'Reel · morning run'], ['instagram', 'Reel · try-on'], ['instagram', 'Reel · gym bag']], submitted: '12 Nov', age: '2 days', email: 'ira.bhandari@gmail.com', phone: '+91 97300 18272', setup: 'Gym, outdoors and home studio', kit: 'Sony ZV-1, tripod, mic', turnaround: '3 to 5 days', rate: '₹15,000 – ₹25,000', gender: 'Female', age_group: '25 to 34', referred: 'BCN creator', bio: 'Running, strength training and activewear.' },
    { id: 'a4', name: 'Aman Hegde', city: 'Bengaluru', ig: 'aman.unboxes', followers: 15800, verified: false, cats: ['Tech & gadgets'], langs: ['English', 'Kannada'], samples: [['youtube', 'Short · earbuds'], ['drive', 'Drive · portfolio']], submitted: '11 Nov', age: '3 days', late: true, email: 'aman.hegde@gmail.com', phone: '+91 98450 66120', setup: 'Desk setup with soft boxes', kit: 'Canon M50, two lights', turnaround: '5 to 7 days', rate: '₹8,000 – ₹15,000', gender: 'Male', age_group: '25 to 34', referred: 'Google search', bio: 'Gadget unboxings and honest first impressions.' },
    { id: 'a5', name: 'Lavanya Raman', city: 'Chennai', ig: 'lavanya.at.home', followers: 4100, verified: true, cats: ['Home & living', 'Parenting'], langs: ['English', 'Tamil'], samples: [['instagram', 'Reel · room makeover']], submitted: '10 Nov', age: '4 days', late: true, email: 'lavanya.raman@gmail.com', phone: '+91 98400 77810', setup: 'Shoots at home', kit: 'iPhone 13', turnaround: '1 week', rate: 'Under ₹5,000', gender: 'Female', age_group: '35 to 44', referred: 'Instagram', bio: 'Small-home styling and life with two toddlers.' },
    { id: 'a6', name: 'Siddharth Varma', city: 'Hyderabad', ig: 'sid.travels', followers: 126000, verified: true, cats: ['Travel'], langs: ['English', 'Telugu', 'Hindi'], samples: [['instagram', 'Reel · Hampi'], ['youtube', 'Short · packing']], submitted: '9 Nov', age: '5 days', late: true, email: 'sid.varma@gmail.com', phone: '+91 99890 11203', setup: 'On location', kit: 'DJI Pocket 3, drone', turnaround: '1 to 2 weeks', rate: '₹25,000+', gender: 'Male', age_group: '25 to 34', referred: 'Instagram', bio: 'Slow travel across India, hotels and stays.' }
  ];

  var leads = [
    { id: 'l1', person: 'Nikhil Batra', company: 'Saffron Trail Teas', email: 'nikhil@saffrontrail.in', phone: '+91 98111 22334', web: 'saffrontrail.in', budget: '₹1 – 3 lakh', want: 'UGC videos for Instagram ads', message: 'Launching a new masala chai range in January. Looking for 10 to 15 creator videos for Meta ads.', when: 'Today, 11:20', age: 'Today' },
    { id: 'l2', person: 'Aparna Krishnan', company: 'Loop Footwear', email: 'aparna@loopfootwear.com', phone: '+91 99000 45127', web: 'loopfootwear.com', budget: '₹50,000 – 1 lakh', want: 'Product videos', message: 'We want try-on videos for our new sneaker drop. Mostly Bengaluru and Mumbai creators.', when: '12 Nov', age: '2 days', late: true },
    { id: 'l3', person: 'Farhan Ali', company: 'Kettle & Co.', email: 'farhan@kettleco.in', phone: '+91 98330 19876', web: 'kettleco.in', budget: 'Not sure yet', want: 'Help deciding', message: 'Small D2C kitchenware brand. Want to understand pricing first.', when: '8 Nov', age: '6 days', status: 'contacted' }
  ];

  /* ---------- campaigns: brand → campaign → briefs → deals ----------
     A brief is one creative ask. A deal is one creator's part in it: how many videos, at what fee each.
     Different creators on the same brief can have different counts and fees. */
  // deal.state: offered (waiting on creator) · countered (creator asked for more, waiting on BCN) · accepted · declined
  // deal.step (once accepted): 0 brand OK · 1 script shared · 2 product · 3 video · 4 approved
  var BRIEF_STEPS = ['Brand OK', 'Script', 'Product', 'Video', 'Approved'];
  function same(ids, o) { return ids.map(function (c, i) { var d = { c: c, videos: 1, fee: o.fee, state: 'accepted', step: o.steps ? o.steps[i] : 4 }; return d; }); }
  var campaigns = [
    { id: 'kora-winter', brand: 'kora', name: 'Winter glow launch', phase: 'production', owner: 'Nupur', started: '2 Nov', ends: '15 Dec', budget: 150000, brandFee: 240000,
      briefs: [
        { id: 'b1', title: 'Night serum unboxing', format: 'Reel', platforms: ['instagram'], videos: 6, fee: 6000, mode: 'pick', negotiable: true, due: '28 Nov', product: 'Night serum, 30 ml',
          deals: [
            { c: 'c1', videos: 2, fee: 7000, state: 'accepted', step: 4, note: 'Both approved 12 Nov', thread: [['bcn', 2, 6000, 'Two Reels: the unboxing, and night 1 against night 7.', '6 Nov'], ['them', 2, 7000, 'I’ll shoot both in daylight with a second outfit. ₹7,000 each works for me.', '6 Nov'], ['bcn', 2, 7000, 'Agreed.', '7 Nov', 'accepted']] },
            { c: 'c2', videos: 1, fee: 6000, state: 'accepted', step: 3, note: 'Video to review', act: 'Review video' },
            { c: 'c3', videos: 2, fee: 6000, state: 'countered', ask: 7500, expires: '16 Nov', thread: [['bcn', 2, 6000, '', '12 Nov'], ['them', 2, 7500, 'Two separate looks means two shoot days, and I add subtitles in Hindi and English. My usual rate for a Reel is ₹8,000.', '13 Nov']] },
            { c: 'c7', videos: 1, fee: 6000, state: 'accepted', step: 3, note: 'Video due 12 Nov', late: true, act: 'Chase' }
          ] },
        { id: 'b2', title: 'Morning routine, before and after', format: 'Reel + Short', platforms: ['instagram', 'youtube'], videos: 4, fee: 9000, mode: 'pick', negotiable: false, due: '5 Dec', product: 'Glow kit',
          deals: [
            { c: 'c1', videos: 2, fee: 9000, state: 'accepted', step: 0, note: 'Script to share', act: 'Share script' },
            { c: 'c9', videos: 2, fee: 8500, state: 'accepted', step: 4, note: 'Both approved 13 Nov' }
          ] }
      ] },
    { id: 'brew-summer', brand: 'brew', name: 'Cold brew summer', phase: 'casting', owner: 'Dhruv', started: '10 Nov', ends: '20 Jan', budget: 60000, brandFee: 95000,
      briefs: [
        { id: 'b3', title: 'Morning ritual reel', format: 'Reel', platforms: ['instagram'], videos: 5, fee: 9000, mode: 'open', negotiable: true, due: '12 Dec', product: 'Cold brew, 6-pack', applied: 18,
          deals: [
            { c: 'c10', videos: 1, fee: 9000, state: 'accepted', step: 0, note: 'With Bombay Brew for OK' },
            { c: 'c12', videos: 1, fee: 9000, state: 'accepted', step: 0, note: 'With Bombay Brew for OK' },
            { c: 'c16', videos: 1, fee: 9000, state: 'offered', expires: '17 Nov' }
          ] }
      ] },
    { id: 'hearth-diwali', brand: 'hearth', name: 'Diwali home edit', phase: 'payments', owner: 'Nupur', started: '1 Oct', ends: '10 Nov', budget: 84000, brandFee: 130000,
      briefs: [{ id: 'b4', title: 'Festive table styling', format: 'Reel', platforms: ['instagram'], videos: 6, fee: 14000, mode: 'pick', negotiable: false, due: '30 Oct', product: 'Table linen set',
        deals: same(['c3', 'c5', 'c6', 'c8', 'c10', 'c11'], { fee: 14000 }) }] },
    { id: 'vayu-run', brand: 'vayu', name: 'Run club stories', phase: 'production', owner: 'Dhruv', started: '20 Oct', ends: '30 Nov', budget: 100000, brandFee: 160000,
      briefs: [
        { id: 'b5', title: 'First 5K in Vayu', format: 'Reel', platforms: ['instagram'], videos: 4, fee: 16000, mode: 'pick', negotiable: true, due: '24 Nov', product: 'Running tee + shorts',
          deals: same(['c15', 'c17', 'c20', 'c25'], { fee: 16000, steps: [4, 4, 2, 3] }) },
        { id: 'b6', title: 'Gym bag essentials', format: 'Short', platforms: ['youtube'], videos: 3, fee: 12000, mode: 'pick', negotiable: true, due: '28 Nov', product: 'Gym bag',
          deals: same(['c18', 'c22', 'c24'], { fee: 12000, steps: [3, 2, 2] }) }
      ] },
    { id: 'nimbu-snack', brand: 'nimbu', name: 'Snack-time minis', phase: 'completed', owner: 'Nupur', started: '1 Sep', ends: '30 Oct', budget: 40000, brandFee: 70000, completed: '30 Oct',
      briefs: [{ id: 'b7', title: 'Tiffin box hacks', format: 'Reel', platforms: ['instagram'], videos: 4, fee: 10000, mode: 'pick', negotiable: false, due: '10 Oct', product: 'Snack hamper',
        deals: same(['c14', 'c15', 'c19', 'c21'], { fee: 10000 }) }] },
    { id: 'brew-festive', brand: 'brew', name: 'Festive gifting', phase: 'requested', owner: '', started: '', ends: '', budget: 0, requested: '13 Nov', ask: '5 creators, gift box unboxing Reels, by 15 Dec, about ₹1 lakh in total',
      briefs: [{ id: 'b8', title: 'Gift box unboxing', format: 'Reel', platforms: ['instagram'], videos: 5, fee: 0, mode: 'pick', negotiable: true, due: '15 Dec', product: 'Gift box', deals: [] }] }
  ];

  /* One invoice per creator per campaign. state: working (videos not all approved) · waiting (can invoice) · to_pay · returned · paid */
  var payments = [
    { c: 'c3', camp: 'hearth-diwali', amount: 14000, inv: 'MA-014', got: '12 Nov', state: 'to_pay', bank: 'HDFC ···· 4421', bankSince: 'March 2026', pan: 'ABCPA1234K' },
    { c: 'c5', camp: 'hearth-diwali', amount: 14000, inv: 'TM/26-27/18', got: '13 Nov', state: 'to_pay', bank: 'UPI tara.menon@okaxis', bankSince: '9 Nov 2026', bankNew: true, pan: 'BXQPM4471L' },
    { c: 'c6', camp: 'hearth-diwali', amount: 14000, state: 'waiting', since: '8 Nov', missing: 'bank details missing from profile' },
    { c: 'c8', camp: 'hearth-diwali', amount: 14000, inv: 'NJ-0088', got: '4 Nov', state: 'paid', paid: '9 Nov', utr: '3341 0912 7781' },
    { c: 'c10', camp: 'hearth-diwali', amount: 14000, inv: 'AG-112', got: '5 Nov', state: 'paid', paid: '9 Nov', utr: '3341 0912 7790' },
    { c: 'c11', camp: 'hearth-diwali', amount: 14000, state: 'waiting', since: '8 Nov' },
    { c: 'c9', camp: 'kora-winter', amount: 17000, state: 'waiting', since: '13 Nov' },
    { c: 'c1', camp: 'kora-winter', amount: 32000, state: 'working', left: '2 videos still to make' },
    { c: 'c2', camp: 'kora-winter', amount: 6000, state: 'working', left: '1 video in review' },
    { c: 'c15', camp: 'vayu-run', amount: 16000, inv: 'ZS-07', got: '10 Nov', state: 'returned', why: 'PAN on the invoice didn’t match her profile' },
    { c: 'c14', camp: 'nimbu-snack', amount: 10000, inv: 'RC-31', got: '15 Oct', state: 'paid', paid: '20 Oct', utr: '2290 1182 6630' },
    { c: 'c15', camp: 'nimbu-snack', amount: 10000, inv: 'ZS-06', got: '16 Oct', state: 'paid', paid: '20 Oct', utr: '2290 1182 6641' },
    { c: 'c19', camp: 'nimbu-snack', amount: 10000, inv: 'ND-03', got: '16 Oct', state: 'paid', paid: '21 Oct', utr: '2290 1182 6702' },
    { c: 'c21', camp: 'nimbu-snack', amount: 10000, inv: 'PK-11', got: '17 Oct', state: 'paid', paid: '21 Oct', utr: '2290 1182 6719' }
  ];
  // Paid to creators per month, this financial year (made up).
  var months = [['Apr', 38000, '6 creators'], ['May', 52000, '7 creators'], ['Jun', 41000, '5 creators'], ['Jul', 64000, '8 creators'], ['Aug', 96000, '11 creators'], ['Sep', 72000, '8 creators'], ['Oct', 112000, '12 creators'], ['Nov', 28000, '2 creators, so far']];
  // brand, campaigns, creators paid, videos, paid this year
  var byBrand = [['Kora Skincare', 3, 14, 26, 258000], ['Vayu Active', 2, 6, 9, 96000], ['Nimbu Foods', 2, 8, 8, 82000], ['Bombay Brew Co.', 1, 6, 6, 39000], ['Hearth & Loom', 1, 2, 6, 28000]];

  /* Everything waiting on BCN, oldest-due first. */
  var todo = [
    { kind: 'video', label: 'Late video', t: 'Ishita Bose’s video is 2 days late', m: 'Winter glow launch · Night serum unboxing · was due 12 Nov', age: '2 days late', late: true, act: 'Message', href: 'brief.html?b=b1', who: 'Nupur' },
    { kind: 'application', label: 'Application', t: 'Siddharth Varma applied as a creator', m: 'Hyderabad · Travel · 126K followers, verified', age: '5 days', late: true, act: 'Review', href: 'creators.html#a6', who: 'Dhruv' },
    { kind: 'application', label: 'Application', t: 'Lavanya Raman applied as a creator', m: 'Chennai · Home & living, Parenting · 4.1K followers, verified', age: '4 days', late: true, act: 'Review', href: 'creators.html#a5', who: 'Dhruv' },
    { kind: 'lead', label: 'Lead', t: 'Loop Footwear wants product videos', m: 'Aparna Krishnan · ₹50,000 – 1 lakh · try-on videos for a sneaker drop', age: '2 days', late: true, act: 'Open', href: 'brands.html?tab=leads#l2', who: 'Dhruv' },
    { kind: 'negotiation', label: 'Counter-offer', t: 'Meher Arora asked for ₹15,000 instead of ₹12,000', m: 'Winter glow launch · Night serum unboxing · 2 Reels · answer by 16 Nov', age: '1 day', act: 'Respond', href: 'brief.html?b=b1#neg-c3', who: 'Nupur' },
    { kind: 'invoice', label: 'Invoice', t: 'Meher Arora sent an invoice for ₹14,000', m: 'Diwali home edit · Hearth & Loom · MA-014', age: '2 days', act: 'Check', href: 'payments.html#pay0', who: 'Dhruv' },
    { kind: 'invoice', label: 'Invoice', t: 'Tara Menon sent an invoice for ₹14,000', m: 'Diwali home edit · bank details changed 9 Nov', age: '1 day', act: 'Check', href: 'payments.html#pay1', who: 'Dhruv' },
    { kind: 'request', label: 'Campaign request', t: 'Bombay Brew Co. asked for a new campaign', m: 'Festive gifting · 5 creators · gift box unboxing · by 15 Dec', age: '1 day', act: 'Set up', href: 'campaign.html?c=brew-festive', who: 'Dhruv' },
    { kind: 'brand', label: 'Brand sign-up', t: 'Pebble Kids signed up and needs activating', m: 'Tanvi Desai · tanvi@pebblekids.in · Delhi', age: '1 day', act: 'Activate', href: 'brands.html', who: 'Dhruv' },
    { kind: 'review', label: 'Video to review', t: 'Kabir Sethi sent his video', m: 'Winter glow launch · Night serum unboxing', age: '1 day', act: 'Review', href: 'brief.html?b=b1', who: 'Nupur' },
    { kind: 'script', label: 'Script to share', t: 'Write the script for Morning routine', m: 'Winter glow launch · Aisha Khan is waiting for it', age: 'Today', act: 'Share', href: 'brief.html?b=b2', who: 'Nupur' },
    { kind: 'casting', label: 'Applicants', t: '18 creators applied to Morning ritual reel', m: 'Cold brew summer · 3 of 5 videos placed · 2 suggested a different fee', age: 'Today', act: 'Pick', href: 'brief.html?b=b3&tab=applied', who: 'Dhruv' },
    { kind: 'agreement', label: 'Agreement', t: 'Check Leela Saxena’s signed agreement', m: 'Run club stories · uploaded today', age: 'Today', act: 'Check', href: 'campaign.html?c=vayu-run&tab=creators', who: 'Dhruv' },
    { kind: 'ship', label: 'Product to ship', t: 'Ship to 2 creators for Run club stories', m: 'Running tee + shorts · addresses confirmed', age: 'Today', act: 'Ship', href: 'campaign.html?c=vayu-run&tab=creators', who: 'Dhruv' },
    { kind: 'application', label: 'Application', t: 'Ananya Rao applied as a creator', m: 'Mumbai · Beauty & skincare, Fashion · 24.5K followers, verified', age: 'Today', act: 'Review', href: 'creators.html#a1', who: 'Dhruv' },
    { kind: 'lead', label: 'Lead', t: 'Saffron Trail Teas wants Instagram ad videos', m: 'Nikhil Batra · ₹1 – 3 lakh · 10 to 15 videos in January', age: 'Today', act: 'Open', href: 'brands.html?tab=leads#l1', who: 'Dhruv' },
    { kind: 'message', label: 'Message', t: 'Zoya Sheikh: “Can I use my own music?”', m: 'Run club stories · First 5K in Vayu', age: 'Today', act: 'Reply', href: 'campaign.html?c=vayu-run&tab=messages', who: 'Dhruv' },
    { kind: 'message', label: 'Message', t: 'Riya Mehta (Kora): “Can we add one more creator?”', m: 'Winter glow launch · brand thread', age: 'Today', act: 'Reply', href: 'campaign.html?tab=messages', who: 'Nupur' }
  ];

  window.BCN_DATA = { brands: brands, creators: creators, applications: applications, leads: leads, campaigns: campaigns, BRIEF_STEPS: BRIEF_STEPS, payments: payments, months: months, byBrand: byBrand, todo: todo, CATS: CATS, CITIES: CITIES, LANGS: LANGS };
})();
