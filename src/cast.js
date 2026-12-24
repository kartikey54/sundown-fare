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
    gA: { name: 'Passenger', role: 'Fare', voice: 'af_sky', color: '#e0e0e0',
      look: { skin: '#e2b48c', hair: '#6b3e26', style: 'short', shirt: '#6c757d', extra: 'none' } },
    gB: { name: 'Passenger', role: 'Fare', voice: 'am_adam', color: '#e0e0e0',
      look: { skin: '#9c6644', hair: '#222', style: 'crop', shirt: '#588157', extra: 'none' } },
    gC: { name: 'Passenger', role: 'Fare', voice: 'bf_lily', color: '#e0e0e0',
      look: { skin: '#f0cfb3', hair: '#c9a227', style: 'long', shirt: '#bc4749', extra: 'none' } },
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
  // Regular fares: three voices share the same short lines.
  const GENERIC = {
    pick: ["Evening! Here's the address. No rush. Well, a little rush.", "Oh good, a cab. You know the place, right?", "Hey. Long day. Just get me there in one piece."],
    good: ["Smooth ride. Keep the change.", "That was great, thank you!"],
    bad: ["I've had calmer rides on a roller coaster.", "Well. I'm alive. Thanks, I guess."],
    bump: ["Whoa, careful!", "Hey, easy there!"],
  };
  for (const v of ['gA', 'gB', 'gC']) for (const k in GENERIC) GENERIC[k].forEach((text, i) => { LINES[v + '_' + k + i] = [v, text]; });

  // Story rides, in order. twist: errand | fragile | scenic | rush | quiet | thrill
  const STORY = [
    { char: 'rosa', from: 'chapel', via: 'marina', to: 'market', twist: 'errand', fare: 34,
      hint: 'Two stops: the Marina, then the Night Market' },
    { char: 'theo', from: 'station', to: 'hotel', twist: 'fragile', fare: 30, hint: 'Fragile records: avoid bumps' },
    { char: 'june', from: 'museum', to: 'aquarium', twist: 'scenic', fare: 30, scenic: 6, hint: 'Scenic: 6 s of sea view on the Boardwalk' },
    { char: 'kofi', from: 'tower', to: 'ferry', twist: 'rush', fare: 42, hint: 'Rush: beat the ferry clock' },
    { char: 'nadia', from: 'hospital', to: 'lookout', twist: 'quiet', fare: 32, hint: 'Quiet ride: radio off, no horn' },
    { char: 'ziggy', from: 'skate', to: 'rink', twist: 'thrill', fare: 36, hint: 'Thrill: go fast and slide corners' },
  ];
  const FINALE = { char: 'marisol', from: 'garden', to: 'lighthouse', twist: 'finale', fare: 60, hint: 'Reach Lighthouse Point before 9:00' };

  const TWIST_LABEL = { errand: 'Errand', fragile: 'Fragile', scenic: 'Scenic', rush: 'Rush', quiet: 'Quiet', thrill: 'Thrill', finale: 'Finale', regular: 'Fare' };

  SF.Cast = { CHARACTERS, LINES, STORY, FINALE, TWIST_LABEL };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Cast;
})(typeof globalThis !== 'undefined' ? globalThis : this);
