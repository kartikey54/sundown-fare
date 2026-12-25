# SUNDOWN FARE

![SUNDOWN FARE cover](docs/cover-1920x1080.jpg)

It is six o'clock in Port Halcyon. The sun sets at 7:40.

At nine, the harbor master lights the old beacon and the Last Light festival begins. Everyone in town needs a ride before then.

You drive the last taxi.

**Play in your browser:** https://kartikey54.github.io/sundown-fare/ (free, no install, keyboard, touch or gamepad)

## How it plays

You get one evening. It lasts seven minutes.

Drive around an open city. Stop next to someone who is waving, and they hop in. Get them where they are going. Each ride ends with a star rating, a fare and a tip, and the card shows why you lost stars ("Bumps x2 -1", "Kept waiting 45 s -0.5").

Seven people in town have their own story tonight. Each one is voiced, and each one wants something different from your driving:

| Passenger | What they need | How it changes your driving |
|---|---|---|
| Rosa, food truck chef | A spare battery from the Marina, then the Night Market | Two stops, in order |
| Theo, wedding DJ | A box of old records to the Grand Hotel | Every bump costs him a record |
| June, retired lighthouse keeper | One last look at the sea | She wants six seconds on the Boardwalk, so you take the long way |
| Kofi, ferry engineer | The last ferry | A hard countdown |
| Nadia, night nurse | Quiet, after a double shift | Radio off, no horn |
| Ziggy, skater | The Roller Rink, fast | Top speed and slides make him happy |
| Captain Marisol | The beacon, before nine | The finale: cross the causeway to Lighthouse Point |

Rosa always comes first. After her, the other five call in a shuffled order each evening. If you are slow, the next one calls anyway, so you often have two stars waiting and must choose who goes first. People kept waiting rate you lower.

Story passengers also start and finish in different places from one evening to the next.

Six regulars fill the streets in between: a surfer, a tourist, a fisherman, a night baker, a teenager late for curfew and a realtor. Each has a voice and lines of their own. Some have small wishes too: the baker carries fragile cakes, the teenager and the realtor are in a hurry, the surfer wants speed.

A few more things to play with:

- **Tips and streaks.** Rides rated four and a half stars or better, one after another, raise your tips, up to double.
- **Style cash.** Slide around corners with the handbrake, or pass close to traffic at speed. Passengers who like it pay extra. Theo and Nadia do not like it.
- **A city that keeps moving.** About forty cars keep to their lane, stop at red lights and honk if you block them. Gulls take off when you drive past.
- **The evening.** The light turns gold, then pink, then dark. Street lamps and headlights come on. Windows light up.
- **Six districts.** Old Town, Palm Hills, Downtown, Heron Heights, the Harbor with its two piers, and the Boardwalk along the beach.
- **A radio.** Two stations, both made live in the browser, each with a voiced host who talks over the music now and then. Press R to turn it off or switch.
- **A route on the road.** A dotted line shows the way along the streets, on the map and on the minimap.
- **Something to come back for.** Each evening has a number (its seed) and one extra challenge, like a streak of three top-rated rides or lighting the beacon before 8:40. Your best shift and the best rating each story passenger gave you are saved. Can you get all seven to five stars?

At the end you see who you drove, what each of them said about it, and your rank for the night.

![Theo with his records](docs/screen-1-theo.jpg)
![Dusk downtown](docs/screen-3-dusk.jpg)
![The beacon](docs/screen-5-beacon.jpg)

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Drive and steer | WASD or arrow keys | Left stick, RT gas, LT brake | `<` `>` GO BRAKE |
| Handbrake slide | Space | A | DRIFT |
| Horn | H | B | HONK |
| Radio | R | Y | Radio button |
| Pause | P or Esc | Start | Pause button |
| Mute | M | Back / Select | Speaker button |

The pause menu has reduced motion (no camera shake), subtitles on or off, and sound. The game pauses by itself when you switch tabs. Every spoken line is also shown as a subtitle with the speaker's face.

## Run it yourself

No build step and nothing to install.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk also works.

## How it is built

Plain JavaScript and the Canvas 2D API. No engine, no image files. Every building, car, palm, gull and face is drawn in code. Engine, tyres, horn and the music on both radio stations are made live with the Web Audio API. Apart from the code, the only files the game loads are the 102 short voice lines (about 1.6 MB of mp3).

```mermaid
flowchart LR
  subgraph Pure["Pure game code (runs in Node for tests)"]
    World[world.js<br/>city, districts, landmarks,<br/>traffic graph, path finding]
    Car[car.js<br/>handling, slides, collisions]
    Traffic[traffic.js<br/>lanes, lights, honks]
    Sim[sim.js<br/>clock, fares, moods,<br/>ratings, finale]
    Cast[cast.js<br/>characters and every line]
    Bot[bot.js<br/>scripted driver]
  end
  Input[input.js<br/>keys, touch, gamepad] --> Main
  Main[main.js<br/>screens, fixed 60 Hz loop] --> Sim
  Bot -->|title demo, tests| Sim
  Sim --> Car & Traffic & World
  Sim -->|events| Main
  Main --> Render[render.js + hud.js<br/>Canvas 2D, lighting, HUD]
  Main --> Audio[audio.js<br/>Web Audio synth + voices]
  Cast --> Sim & Audio
```

- The simulation steps at a fixed 60 Hz. Drawing interpolates between steps, so it stays smooth on 120 Hz screens.
- The sim never touches the browser. It emits events (pickup, bump, voice, sunset). The browser side turns them into sound, voices, effects and HUD.
- One seed gives one evening. The city itself is fixed: 332 buildings, 98 road crossings, 93 of them with traffic lights.
- `bot.js` plans a route with A* on the road grid and follows it with a look-ahead point. It drives the title screen and plays whole shifts in the tests.

## Tests

```
node --test test/*.test.js
```

Twenty tests: every landmark is on a road and reachable, the traffic network is connected, the car accelerates, slides and cannot pass through walls, traffic keeps moving and stops at red lights, a passenger only boards when you stop, the errand needs both stops in order, each passenger's mood scores as designed, story order changes by evening, a second story passenger calls if you are slow, waiting lowers the rating, the radio turns off in one press, each evening gets a challenge, the drop-off card explains every lost star, a whole evening replays exactly from its seed, and the scripted driver works a full evening on six seeds and lights the beacon on most of them.

`tools/playtest.js` drives the real page in a headless browser through keyboard, touch and pause, and checks for errors on desktop and phone sizes.

<!-- AI-STATEMENT:START -->
## How AI was used (tools and models)

The rules ask every entry to say which tools and models were used and what each one did. Here it is.

| Tool or model | What it did |
|---|---|
| Claude Code (Anthropic's coding agent, Claude Opus model) | Wrote the game code, the tests and the tools. Designed the city layout, the passengers, their moods and the scoring. Wrote the dialogue and this README. Played the game in a headless browser with Playwright to test it and take the screenshots. |
| Claude (Anthropic) as a reviewer | Read the game and the submission against the judging criteria before submitting, and pointed at weak spots to fix. |
| Kokoro-82M (open voice model, Apache 2.0), run locally with mlx-audio | Spoke all 102 lines for the 16 characters (passengers, dispatch and two radio hosts), each with its own voice. |
| Whisper base.en (open speech-to-text model), run locally with mlx-audio | Listened to every voice line and compared it with the script. |

How the voices were made:

1. Every line lives in one table in `src/cast.js`, next to the character who says it. The game reads its subtitles from the same table.
2. `tools/make_voices.py` sends each line to Kokoro with that character's voice. `tools/encode_voices.sh` trims the silence, evens out loudness and saves a small mp3.
3. `tools/check_voices.py` plays each take to Whisper and scores how many of the scripted words it heard. In the first pass, 69 of 73 lines scored well. The four misses were one-word reactions like "Whoa!" and "Easy!", which were too short to hear clearly. They were rewritten as longer lines and voiced again. Lines added later went through the same check. In the latest run over all 102 lines, 99 scored 0.8 or higher. The other three differ only in spelling or a plural (Whisper writes "Woah, wipeouts" for "Whoa, wipeout", "Lofi" and "evening" for "Lo-Fi" and "evenings", and "$200" for "Two hundred dollars").

Not AI: the scripted driver in `bot.js` is plain path finding and steering code. All graphics are drawn in code with Canvas 2D. All music and sound effects are synthesised in code with the Web Audio API. The trailer narration uses the macOS `say` voice, and ffmpeg cut the trailer.

Reused: patterns from an earlier small jam game of mine (queued input so short taps are not lost, pause and mute handling, headless screenshot scripts). The game and its code are new for this hackathon.
<!-- AI-STATEMENT:END -->

## Credits and license

Port Halcyon, its people and its story are original. No assets from any other game.

Code: MIT license (see `LICENSE`). Voice lines were generated with Kokoro-82M (Apache 2.0).
