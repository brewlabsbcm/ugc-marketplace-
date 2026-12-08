/* Made-up data for the brand prototype. One brand contact, Ishaan Kapoor at Vayu Active.
   The same campaign (Run club stories) and creators appear in the admin and creator prototypes.
   A brand never sees a fee, a budget or a margin: there is no money field anywhere in this data. */
(function () {
  'use strict';
  var me = { name: 'Ishaan Kapoor', brand: 'Vayu Active', email: 'ishaan@vayuactive.in' };

  var creators = {
    c1: { id: 'c1', name: 'Meher Arora', ig: 'meher.arora_films', followers: 8900, reach: '24K', er: '4.6%', views: '2.5K', city: 'Hyderabad', cats: ['Fashion', 'Beauty & skincare'], langs: ['English', 'Hindi', 'Telugu'], samples: [['instagram', 'Reel · GRWM'], ['drive', 'Drive · festive edit'], ['youtube', 'Short · travel']], why: 'Warm, natural on camera, and her first run video already did 41K views.' },
    c2: { id: 'c2', name: 'Rohan Desai', ig: 'rohan.runs', followers: 21400, reach: '58K', er: '5.6%', views: '6.1K', city: 'Pune', cats: ['Fitness', 'Lifestyle'], langs: ['English', 'Hindi'], samples: [['instagram', 'Reel · Sunday long run'], ['instagram', 'Reel · shoe review'], ['youtube', 'Short · race day']], why: 'Runs half marathons and his audience is mostly metro runners aged 22 to 34.' },
    c3: { id: 'c3', name: 'Tanvi Shah', ig: 'tanvi.moves', followers: 14200, reach: '39K', er: '6.1%', views: '4.2K', city: 'Mumbai', cats: ['Fitness'], langs: ['English', 'Hindi', 'Gujarati'], samples: [['instagram', 'Reel · gym bag tour'], ['youtube', 'Short · 5 am routine']], why: 'Strong gym-bag and routine videos, clean edits, delivers on time.' },
    c4: { id: 'c4', name: 'Kabir Nair', ig: 'kabir.lifts', followers: 11800, reach: '31K', er: '4.2%', views: '3.3K', city: 'Bengaluru', cats: ['Fitness'], langs: ['English', 'Malayalam'], samples: [['instagram', 'Reel · what is in my bag'], ['drive', 'Drive · brand collab']], why: 'Calm, honest reviews. Good fit for the gym bag brief.' }
  };

  /* people: one entry per creator on a brief.
     state: approval (BCN sent the profile, waiting on the brand) | working (BCN started them) | done
     video: none | making | bcn (with BCN) | review (waiting on the brand) | changes (brand asked) | approved */
  var campaigns = {
    run: {
      id: 'run', name: 'Run club stories', status: 'live', due: '24 Nov', started: '21 Oct', requestedBy: 'BCN',
      briefs: [
        { id: 'b1', title: 'First 5K in Vayu', format: 'Reel', platforms: ['instagram'], per: 1, need: 2, due: '24 Nov', product: 'Running tee and shorts, sent by BCN',
          text: 'Film a first-timer’s first 5K in the Vayu running tee and shorts: the nerves at the start, one honest moment on the way, the finish. Real voice, no script reading. Under 45 seconds.',
          people: [
            { c: 'c1', state: 'working', sentBy: 'BCN started her, no approval needed', video: { st: 'approved', link: 'drive.google.com/file/d/1Qx…', when: '12 Nov', thread: [{ who: 'You', mine: true, text: 'Love the ending. Approved.', when: '12 Nov' }] } },
            { c: 'c2', state: 'approval', sent: '13 Nov', video: { st: 'none' } }
          ] },
        { id: 'b2', title: 'Gym bag essentials', format: 'Short', platforms: ['youtube'], per: 1, need: 3, due: '20 Nov', product: 'Vayu gym bag, sent by BCN',
          text: 'Show what a real gym bag looks like: what goes in it, where the shoes go, and why. The Vayu bag is the hero but not the only thing in frame. Under 40 seconds.',
          people: [
            { c: 'c3', state: 'working', video: { st: 'review', link: 'drive.google.com/file/d/1Zt…', when: 'Today, 11:20', thread: [{ who: 'BCN', mine: false, text: 'Checked: audio, framing and the bag on screen for 8 seconds. Ready for you.', when: 'Today' }] } },
            { c: 'c1', state: 'working', video: { st: 'bcn', when: 'Sent 14 Nov' } },
            { c: 'c4', state: 'approval', sent: '13 Nov', video: { st: 'none' } }
          ] }
      ]
    },
    winter: {
      id: 'winter', name: 'Winter running kit', status: 'requested', due: '20 Dec', started: '12 Nov', requestedBy: 'You',
      briefs: [{ id: 'b3', title: 'Winter kit try-on', format: 'Reel', platforms: ['instagram'], per: 2, need: 3, due: '20 Dec', product: 'Thermal tee, tights and jacket',
        text: 'Three creators try the new winter range on a cold-morning run: what it feels like at the start, 5 km in, and after. Two Reels each.', people: [] }]
    },
    monsoon: {
      id: 'monsoon', name: 'Monsoon trail launch', status: 'done', due: '30 Sep', started: '2 Sep', requestedBy: 'BCN',
      briefs: [{ id: 'b4', title: 'Trail shoes in the rain', format: 'Reel', platforms: ['instagram'], per: 1, need: 3, due: '30 Sep', product: 'Trail shoes, sent by BCN',
        text: 'Three runners take the new trail shoes out in the rain.', people: [
          { c: 'c2', state: 'working', video: { st: 'approved', when: '24 Sep', link: 'drive.google.com/file/d/1Ab…', thread: [] } },
          { c: 'c3', state: 'working', video: { st: 'approved', when: '26 Sep', link: 'drive.google.com/file/d/1Cd…', thread: [] } },
          { c: 'c4', state: 'working', video: { st: 'approved', when: '27 Sep', link: 'drive.google.com/file/d/1Ef…', thread: [] } }
        ] }]
    }
  };

  window.BCN_BRAND = { me: me, creators: creators, campaigns: campaigns };
})();
