/* Made-up data for the creator prototype. One creator, Meher Arora, from application to payment.
   The same people and campaigns appear in the admin prototype, seen from BCN's side. */
(function () {
  'use strict';
  var me = { name: 'Meher Arora', first: 'Meher', ig: 'meher.arora_films', followers: 8900, city: 'Hyderabad', email: 'meher.arora@gmail.com', phone: '+91 98490 11220', cats: ['Fashion', 'Beauty & skincare'], langs: ['English', 'Hindi', 'Telugu'], since: '2 Nov' };

  var brands = { kora: 'Kora Skincare', brew: 'Bombay Brew Co.', vayu: 'Vayu Active', hearth: 'Hearth & Loom', loop: 'Loop Footwear', nimbu: 'Nimbu Foods' };

  /* Offers waiting on Meher, or on BCN */
  var offers = [
    { id: 'kora', brand: 'kora', campaign: 'Winter glow launch', brief: 'Night serum unboxing', format: 'Reel', platforms: ['instagram'], videos: 2, fee: 6000, due: '28 Nov', ends: '16 Nov', product: 'Night serum, 30 ml', negotiable: true,
      text: 'Unbox the night serum on camera, show the texture on the back of your hand, and say in your own words how your skin felt the next morning. Under 45 seconds. Two Reels: the unboxing, and night 1 against night 7.' },
    { id: 'loop', brand: 'loop', campaign: 'Sneaker drop', brief: 'Try-on in the city', format: 'Reel', platforms: ['instagram', 'meta'], videos: 1, fee: 9000, due: '6 Dec', ends: '18 Nov', product: 'One pair, your size', negotiable: false,
      text: 'Wear the new sneakers through a day in your city. Show the fit, the sole and one outfit change. The brand runs it as a Meta ad, so no music with rights issues.' }
  ];

  /* Open briefs on Find work */
  var open = [
    { id: 'w1', brand: 'brew', campaign: 'Cold brew summer', brief: 'Morning ritual reel', format: 'Reel', platforms: ['instagram'], videos: 1, fee: 9000, due: '12 Dec', product: 'Cold brew, 6-pack', negotiable: true, match: 'Lifestyle · English, Hindi', applied: false, isNew: true },
    { id: 'w2', brand: 'kora', campaign: 'Spring hydration drop', brief: 'Hydration gel, 7-day diary', format: 'Reel', platforms: ['instagram'], videos: 1, fee: 7000, due: '20 Dec', product: 'Hydration gel, 50 ml', negotiable: true, match: 'Beauty & skincare', applied: false, isNew: true },
    { id: 'w3', brand: 'hearth', campaign: 'Winter linen', brief: 'Bedroom refresh', format: 'Reel + Story', platforms: ['instagram'], videos: 2, fee: 8000, due: '15 Dec', product: 'Linen set, to keep', negotiable: false, match: 'Fashion · Home', applied: true },
    { id: 'w4', brand: 'nimbu', campaign: 'Exam-week snacks', brief: 'Study break', format: 'Short', platforms: ['youtube'], videos: 1, fee: 6000, due: '30 Nov', product: 'Snack hamper', negotiable: true, match: 'Telugu, Hindi', applied: false }
  ];

  /* Campaigns Meher is on */
  var active = {
    id: 'vayu', brand: 'vayu', name: 'Run club stories', total: 28000, agreement: 'Signed 21 Oct', product: 'Delivered 24 Oct', tracking: 'Delhivery 1490 2211 093',
    briefs: [
      { title: 'First 5K in Vayu', format: 'Reel', platforms: ['instagram'], videos: 1, fee: 16000, due: '24 Nov', script: 'Script · First 5K.gdoc', state: 'approved', note: 'Approved by Vayu Active, 12 Nov' },
      { title: 'Gym bag essentials', format: 'Short', platforms: ['youtube'], videos: 1, fee: 12000, due: '20 Nov', script: 'Script · Gym bag.gdoc', state: 'changes', feedback: 'Lovely energy. Please show the shoe pocket clearly at 0:12, and end on the logo for 2 seconds.', by: 'BCN, 13 Nov' }
    ]
  };
  var done = [
    { id: 'hearth', brand: 'hearth', name: 'Diwali home edit', total: 14000, lines: [['Festive table styling', 1, 14000, 'Reel']], state: 'invoiced', inv: 'MA-014', sent: '12 Nov' },
    { id: 'kora-old', brand: 'kora', name: 'Monsoon skin reset', total: 10000, lines: [['Rainy-day routine', 1, 10000, 'Reel']], state: 'paid', inv: 'MA-009', paid: '2 Sep', utr: '2201 7731 0042' },
    { id: 'nimbu-old', brand: 'nimbu', name: 'Snack-time minis', total: 28000, lines: [['Tiffin box hacks', 2, 9000, 'Reels'], ['Lunchbox Short', 1, 10000, 'Short']], state: 'paid', inv: 'MA-011', paid: '21 Oct', utr: '2290 1182 6702' }
  ];

  window.BCN_CREATOR = { me: me, brands: brands, offers: offers, open: open, active: active, done: done };
})();
