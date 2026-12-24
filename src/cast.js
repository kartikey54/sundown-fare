// SUNDOWN FARE: the people of Port Halcyon, their rides and every spoken line.
// The same table drives subtitles in the game and the voice generation script.
(function (root) {
  'use strict';
  const SF = root.SF;

  // look: drawn portrait (skin, hair, hair style, shirt, accessory)
  const CHARACTERS = {
    lou: { name: 'Lou', role: 'Dispatch', voice: 'am_michael', color: '#ffd23f',
      look: { skin: '#c98e63', hair: '#d9d9d9', style: 'bald', shirt: '#2b5d8a', extra: 'headset' } },
    rosa: { name: 'Rosa', role: 'Food truck chef', voice: 'af_bella', color: '#ff7a59',
      look: { skin: '#b9774f', hair: '#2b1a12', style: 'bun', shirt: '#e63946', extra: 'bandana' } },
    theo: { name: 'Theo', role: 'Wedding DJ', voice: 'am_puck', color: '#c59bff',
      look: { skin: '#f1c7a5', hair: '#1f1f2e', style: 'curly', shirt: '#3a2e5c', extra: 'headphones' } },
    june: { name: 'June', role: 'Retired lighthouse keeper', voice: 'bf_emma', color: '#8fd3ff',
      look: { skin: '#f3d2bd', hair: '#f4f4f4', style: 'short', shirt: '#4a7c9e', extra: 'glasses' } },
    kofi: { name: 'Kofi', role: 'Ferry engineer', voice: 'bm_george', color: '#4fa3ff',
      look: { skin: '#6b4430', hair: '#141010', style: 'crop', shirt: '#f4a261', extra: 'cap' } },
    nadia: { name: 'Nadia', role: 'Night nurse', voice: 'af_nicole', color: '#7ee081',
      look: { skin: '#8a5a3c', hair: '#1a1210', style: 'long', shirt: '#4fb3a9', extra: 'none' } },
    ziggy: { name: 'Ziggy', role: 'Skater', voice: 'am_echo', color: '#ffb347',
      look: { skin: '#e8b48f', hair: '#ff5fa2', style: 'spiky', shirt: '#222831', extra: 'none' } },
    marisol: { name: 'Captain Marisol', role: 'Harbor master', voice: 'af_kore', color: '#fff3b0',
      look: { skin: '#c68a5e', hair: '#3b2416', style: 'long', shirt: '#1d3557', extra: 'captain' } },
    djsun: { name: 'DJ Coral', role: 'Sunset 98.1', voice: 'af_sarah', color: '#ffd23f',
      look: { skin: '#c68a5e', hair: '#ff7a59', style: 'curly', shirt: '#6a3d9a', extra: 'headphones' } },
    djlofi: { name: 'Marlowe', role: 'Harbor Lo-Fi', voice: 'am_onyx', color: '#8fd3ff',
      look: { skin: '#5a3825', hair: '#222', style: 'crop', shirt: '#2b2d42', extra: 'glasses' } },
    gA: { name: 'Mo', role: 'Surfer', voice: 'am_liam', color: '#9ad0ff',
      look: { skin: '#d9a066', hair: '#f2d16b', style: 'long', shirt: '#2ec4b6', extra: 'none' } },
    gB: { name: 'Priya', role: 'Tourist', voice: 'af_river', color: '#ffb3c6',
      look: { skin: '#a8704a', hair: '#1b1b1b', style: 'long', shirt: '#ff9f1c', extra: 'glasses' } },
    gC: { name: 'Hank', role: 'Fisherman', voice: 'bm_lewis', color: '#c7d2fe',
      look: { skin: '#e0b089', hair: '#9aa0a6', style: 'short', shirt: '#3d5a80', extra: 'cap' } },
    gD: { name: 'Becca', role: 'Night baker', voice: 'af_alloy', color: '#ffe08a',
      look: { skin: '#f1c7a5', hair: '#a0522d', style: 'bun', shirt: '#f4f1de', extra: 'none' } },
    gE: { name: 'Leo', role: 'Late for curfew', voice: 'am_eric', color: '#b9fbc0',
      look: { skin: '#7a4b2e', hair: '#111', style: 'crop', shirt: '#ef476f', extra: 'headphones' } },
    gF: { name: 'Grace', role: 'Realtor', voice: 'bf_alice', color: '#e0c3fc',
      look: { skin: '#f3d2bd', hair: '#5c3d2e', style: 'short', shirt: '#264653', extra: 'none' } },
  };

  const LINES = {
    lou_intro: ['lou', "Evening, driver. Lou here, at dispatch. The sun sets at seven forty, and the whole city wants a ride before the Last Light festival. Stars on your map are folks I know. Treat them nice."],
    lou_tut_pick: ['lou', "Pull up next to a fare and come to a full stop. They'll hop in."],
    lou_tut_drop: ['lou', "Follow the arrow. Stop inside the ring to drop them off."],
    lou_sunset: ['lou', "There she goes. Sun's down. Lights on, driver."],
    lou_finale: ['lou', "Driver, big one. Captain Marisol needs to get to Lighthouse Point. Nobody lights the beacon without her. Nine o'clock sharp."],
    lou_late: ['lou', "Half past eight. The festival starts at nine. Keep moving."],
    lou_streak: ['lou', "Three five star rides in a row? Folks are talking about you."],
    lou_end_good: ['lou', "Beacon's lit. Port Halcyon thanks you, driver. Go home and get some sleep."],
    lou_end_bad: ['lou', "Beacon's dark tonight. Happens. We'll light it tomorrow. Go home, driver."],
    lou_soon: ['lou', "Heads up, driver. Captain Marisol calls in at a quarter past eight. Wrap up what you're doing."],
    lou_rich: ['lou', "Two hundred dollars, and the night is young. Not bad, driver."],
    lou_dents: ['lou', "I'm hearing a lot of bumps out there. The cab has feelings too, you know."],
    lou_two: ['lou', "Two of my folks are waiting on you. Pick your order, but don't keep them long."],

    rosa_pick: ['rosa', "Oh, thank goodness. My food truck battery died, and the Night Market opens at sunset. The spare is at the Marina. Then the market. Go, go, go!"],
    rosa_mid: ['rosa', "Got it! Okay. Night Market, please. Fifty people want tacos tonight."],
    rosa_bump: ['rosa', "Careful! That battery is heavier than it looks."],
    rosa_good: ['rosa', "You're a lifesaver. First taco of the night is yours. I mean it."],
    rosa_bad: ['rosa', "Made it. Barely. The tacos will forgive you. Probably."],

    theo_pick: ['theo', "Hey. Wedding at the Grand Hotel. I'm the DJ. These records are older than both of us, so... smooth, okay?"],
    theo_mid: ['theo', "You drive like a slow song. I respect that."],
    theo_bump: ['theo', "My records! Please. Gently."],
    theo_good: ['theo', "Not a single scratch. You're invited to the wedding. Kind of. Don't tell the bride."],
    theo_bad: ['theo', "I think track four is a different song now."],

    june_pick: ['june', "Hello, dear. I kept the lighthouse for forty years. Take the boardwalk, would you? I'd like to see the water one more time today."],
    june_mid: ['june', "Oh, look at that light on the water. Thank you, dear."],
    june_bump: ['june', "Goodness! My knees are not what they were."],
    june_good: ['june', "That was lovely. You have a kind way of driving."],
    june_bad: ['june', "We got here. I didn't see much of the sea, though."],

    kofi_pick: ['kofi', "Ferry Terminal! The last ferry leaves any minute and I'm the engineer. It cannot leave without me. Well, it can. But it shouldn't!"],
    kofi_mid: ['kofi', "Ten seconds! Come on, come on!"],
    kofi_bump: ['kofi', "Fine! Fine! Just keep going!"],
    kofi_good: ['kofi', "Yes! I can hear the horn! You are a legend!"],
    kofi_bad: ['kofi', "And there goes my ferry. I'll swim. Thanks anyway."],

    nadia_pick: ['nadia', "Hi. Double shift. Twelve hours. Could we do this one quiet? No radio, no horn. Just quiet."],
    nadia_radio: ['nadia', "The radio. Please."],
    nadia_horn: ['nadia', "Please. No horn."],
    nadia_bump: ['nadia', "Ah. Okay. I'm awake now."],
    nadia_good: ['nadia', "That was the best part of my day. Thank you."],
    nadia_bad: ['nadia', "Home. That's what matters. Goodnight."],

    ziggy_pick: ['ziggy', "Yo! Roller Rink, and make it fast. I want to feel the wind. Slide those corners!"],
    ziggy_mid: ['ziggy', "Yes! That's what I'm talking about!"],
    ziggy_slow: ['ziggy', "My grandma drives faster than this. On a scooter."],
    ziggy_bump: ['ziggy', "Ha! Okay, okay. That one was a bit much."],
    ziggy_good: ['ziggy', "Best ride ever. I'm telling everybody."],
    ziggy_bad: ['ziggy', "That was a ride. A slow one."],

    marisol_pick: ['marisol', "Driver! The beacon lights at nine, and I have the only key. Lighthouse Point. Don't stop for anything."],
    marisol_mid: ['marisol', "The causeway! I can see it. Almost there!"],
    marisol_bump: ['marisol', "Hold it steady! Steady!"],
    marisol_good: ['marisol', "We made it! Watch the sky, driver. This one's for you."],
    marisol_bad: ['marisol', "Too late. The festival will wait for tomorrow."],
  };
  // Radio hosts, heard between songs when the radio is on.
  Object.assign(LINES, {
    djsun_0: ['djsun', "You're on Sunset 98.1, the sound of Port Halcyon. Windows down, everybody."],
    djsun_1: ['djsun', "Traffic report: busy on the Boardwalk, smooth in Palm Hills. The sun is not waiting for anyone."],
    djsun_2: ['djsun', "Shout out to every cab driver out there tonight. You keep this town moving."],
    djsun_3: ['djsun', "The Last Light festival starts at nine at Lighthouse Point. Don't be late."],
    djsun_4: ['djsun', "The sun is down and the lights are up. This is Sunset 98.1, after dark."],
    djlofi_0: ['djlofi', "Harbor Lo-Fi. Slow songs for fast evenings."],
    djlofi_1: ['djlofi', "Stuck at a red light? That's fine. Breathe. The light always changes."],
    djlofi_2: ['djlofi', "This one goes out to the night shift. Bakers, nurses, cab drivers. We see you."],
    djlofi_3: ['djlofi', "Down at the harbor, the gulls are winning again. They always win."],
    // story passengers who were kept waiting, and a second reaction to bumps
    rosa_late: ['rosa', "There you are! The market won't wait forever."],
    theo_late: ['theo', "Finally. The bride has called me four times."],
    june_late: ['june', "Ah, there you are, dear. I'd started counting the gulls."],
    kofi_late: ['kofi', "Now? Now you come? Go, go!"],
    nadia_late: ['nadia', "I almost fell asleep on the bench. Hi."],
    ziggy_late: ['ziggy', "Took you long enough! Make up for it with speed."],
    rosa_bump2: ['rosa', "Hey! The tacos need that battery in one piece!"],
    theo_bump2: ['theo', "That was a scratch. I heard a scratch."],
    june_bump2: ['june', "Oh my. I'll hold on a little tighter."],
    kofi_bump2: ['kofi', "Just go! Bumps later!"],
    nadia_bump2: ['nadia', "Please. Gently."],
    ziggy_bump2: ['ziggy', "Okay, that one even scared me."],
    marisol_bump2: ['marisol', "Careful! We still have to get there in one piece!"],
  });

  // Regular fares: six people, each with their own voice and lines.
  const REGULAR = {
    gA: ["Dude, the waves were perfect. Can you get me home before my board dries?", "Hey! Sandy feet, sorry. Here's the address.", "Smooth as a glassy morning. Thanks, man.", "That was choppier than the reef.", "Whoa, wipeout!"],
    gB: ["Hi! I have a map, but I think it's upside down. Can you take me here?", "Is this the famous yellow taxi? I'm taking a picture.", "Five stars! You're going in my travel blog.", "Interesting city. Interesting driving.", "Oh my goodness!"],
    gC: ["Evening. Long day on the water. Take your time. Not too much time.", "The smell is the fish, not me. Mostly.", "Steady hands. You'd make a fine deckhand.", "Rougher than a winter swell, that ride.", "Easy on the tiller!"],
    gD: ["Night shift at the bakery. If I'm late, nobody gets croissants.", "Hi! I smell like bread, I know. Let's go.", "You're getting a free cinnamon roll tomorrow.", "The dough rose faster than we drove.", "Careful, I bruise like a peach!"],
    gE: ["Please hurry. My mom thinks I'm already home.", "Okay, just drive. Normal speed. Like a responsible person.", "Made it! She'll never know. Thanks!", "I am so grounded.", "Not cool!"],
    gF: ["I have a showing in ten minutes. Charm the traffic, would you?", "Lovely evening for a sale. Let's not be late.", "Superb. I'll recommend you to all my clients.", "I'll be leaving a review.", "My coffee!"],
  };
  for (const v in REGULAR) {
    const [p0, p1, good, bad, bump] = REGULAR[v];
    LINES[v + '_pick0'] = [v, p0]; LINES[v + '_pick1'] = [v, p1];
    LINES[v + '_good'] = [v, good]; LINES[v + '_bad'] = [v, bad]; LINES[v + '_bump'] = [v, bump];
  }
  const REGULARS = Object.keys(REGULAR);
  // Some regulars have a small wish of their own.
  const REGULAR_TWIST = { gA: 'thrill', gD: 'fragile', gE: 'rush', gF: 'rush' };
  const CARGO = { theo: 'Records', gD: 'Cakes' };

  // Story rides, in order. twist: errand | fragile | scenic | rush | quiet | thrill
  const STORY = [
    { char: 'rosa', from: 'chapel', via: 'marina', to: 'market', twist: 'errand', fare: 34,
      hint: 'Two stops: the Marina, then the Night Market' },
    { char: 'theo', from: ['station', 'garden', 'diner'], to: 'hotel', twist: 'fragile', fare: 30, hint: 'Fragile records: avoid bumps' },
    { char: 'june', from: ['museum', 'lookout', 'hotel'], to: ['aquarium', 'market'], twist: 'scenic', fare: 30, scenic: 6, hint: 'Scenic: 6 s of sea view on the Boardwalk' },
    { char: 'kofi', from: ['tower', 'heights', 'lookout'], to: 'ferry', twist: 'rush', fare: 42, hint: 'Rush: beat the ferry clock' },
    { char: 'nadia', from: 'hospital', to: ['lookout', 'heights', 'chapel'], twist: 'quiet', fare: 32, hint: 'Quiet ride: radio off, no horn' },
    { char: 'ziggy', from: ['skate', 'diner', 'station'], to: 'rink', twist: 'thrill', fare: 36, hint: 'Thrill: go fast and slide corners' },
  ];
  const FINALE = { char: 'marisol', from: 'garden', to: 'lighthouse', twist: 'finale', fare: 60, hint: 'Reach Lighthouse Point before 9:00' };

  const TWIST_LABEL = { errand: 'Errand', fragile: 'Fragile', scenic: 'Scenic', rush: 'Rush', quiet: 'Quiet', thrill: 'Thrill', finale: 'Finale', regular: 'Fare' };

  SF.Cast = { CHARACTERS, LINES, STORY, FINALE, TWIST_LABEL, REGULARS, REGULAR_TWIST, CARGO };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Cast;
})(typeof globalThis !== 'undefined' ? globalThis : this);
