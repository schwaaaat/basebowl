# Pass 4 QA audit

Audited at `9d3c334` on `dbl/claude-qa`: all of `src/` that ships, `index.html`, `src/style.css`, `art/geometry.ts` and `art/textures.ts`. No existing file was changed.

**Totals: 1 P0, 10 P1, 13 P2.** Fix P0-1 first, then P1-1 to P1-4, which affect outcomes or input.

- **Ran**: reproduced in the engine or in Chrome against `dist/index.html`.
- **Read**: traced through the code, not executed.
- The suggested fixes have not been applied or tested.

## P0: rule bug

### P0-1. Following the inside-pitch advice kills the batter (Ran)
`src/engine/index.ts:119`, with `:100` and `src/main.ts:295`

- The HUD says "Inside pitch! Release early or bail". A swing freezes `lean` at its release value, and the death check ignores whether the batter has swung. The batter dies at tick 192, long after the bat has gone round.
- Afterwards the coaching line says "Inside pitch • Swing early or bail", which is what the player did.

| Seed 5, held from tick 0, release at | Result |
|---|---|
| 60–103 | Whiff |
| **104–155** | **Death at 192** |
| 156 and later, up to 191 | Contact, then the ball decides |

**Reproduce:** `?seed=5`, hold Space, release at tick 120.
**Fix:** `if(frame.inside && !swung && t>=CONTACT+12 && frame.lean>.72)`. An early swing then costs a strike. If the death is intended, change the wording in `main.ts:178`, `main.ts:295` and the help text instead. This touches balance, so Justin may want to choose.

## P1: visible gameplay, audio or camera faults

### P1-1. A dive tap a moment late skips the ruling and starts the next pitch (Ran)
`src/main.ts:207-228`

- The cue asks for a tap in the last half second of the race. If the play ends first, the same tap reaches `begin()` in `result` mode. The verdict disappears and a pitch rolls that nobody is ready for.

**Reproduce:** `?seed=8`, release 198, tap Space as "Bowled out" appears. The mode becomes `pitch` and the seed becomes 9.
**Fix:** store `resultAt=performance.now()` in `finish()`, and in `begin()` return false while `mode==='result'` and less than about 400 ms has passed.

### P1-2. The dive cue and zone ask for taps that are penalized (Ran)
`src/main.ts:334`, `src/main.ts:341-344`, `src/style.css:99`

- On every base the cue says "Tap to dive Space" from 105 ticks left, but a dive with more than 54 left is always an early dive. Obeying it in that first 0.4 s costs the runner 14 ticks. On seed 13, release 197, that turns a safe single into an out.
- On doubles and triples the yellow zone is wrong too. It is never narrower than 8% of the bar, but the real window is always 54 ticks. Diving as the marker enters the zone is penalized.

| Base | Race | Zone opens with | Perfect needs |
|---|---|---|---|
| First | 408 ticks | 52 left | 54 or fewer |
| Second | 815 ticks | **73 left** | 54 or fewer |
| Third | 1222 ticks | **110 left** | 54 or fewer |

**Fix:** make the 55–105 message a "Get ready" with no tap or key prompt, and keep "Dive now!" for the real window. Set the zone width to `100*48/total` and `right` to `100*6/total`, both in percent. If that is too thin to read, keep a minimum size for a marker, not for the zone.

### P1-3. An impatient tap in flight ruins the race and cuts across the diamond (Ran)
`src/main.ts:203`, `src/engine/index.ts:199-204`

- `dive()` accepts input 36 ticks after contact, though nothing about diving appears until 105 are left. One stray tap is an irreversible early dive.
- The runner then belly-slides in a straight line to the target. On seed 1, release 178, dive at 279, they slide for six seconds from near home, through the infield, to second and never pass first.

**Fix:** in `dive()` also require `f.arrivalTick-f.tick<=105`. Apply the P1-2 wording as well, or the cue will still invite an early dive.

### P1-4. After a death, sound effects can stay silent for a whole play (Ran)
`src/audio.ts:494-517`

- A death fades `sfx.gain` to 0 and the next `pitch` event restores it. When muted, `event()` returns before that restore.

**Reproduce:** `?seed=5`, die, press M, start the next pitch, press M again. Contact, pins and rulings are silent while the button shows sound on. Measured during flight: master 1, sfx 0, crowd 0.045.
**Fix:** restore `bus.sfx.gain` for `pitch` before the muted return, directly on `bus`.

### P1-5. The runner crosses the bag, then is called out (Ran)
`src/engine/index.ts:200-203`, `src/engine/index.ts:217`, `src/park.ts:193`

- The runner's target is the middle of the pin rack. The bag and cyan finish ring are 1.98 m nearer home, so on a single the runner reaches them about 48 ticks (0.4 s) before arrival.
- Seed 8, release 198: over the ring at 558, out at 594, arrival at 606. Of 19 first-base outs in a 180-swing sample, 9 were called after the runner had passed the bag.

**Fix:** in `park.ts`, draw the final leg so it ends at the bag on `arrivalTick`. For first, scale the drawn position by `1-1.98/16.97`. The ruling does not need to change.

### P1-6. Instant Replay can show a different play after a bail (Ran)
`src/main.ts:254-261`, `src/main.ts:271`

- `bail()` overwrites `bailTick` on each call. Esc key repeat keeps calling it, and so does every pointer move once a swipe has passed 72 px. The live engine keeps the first bail, but the replay input stores the last.
- Seed 5: bail at 100 is `taken`. The stored value of 203 replays as `death`. In Chrome, a single Esc replayed correctly while a held Esc and a continuing swipe both replayed the death. The replay needs the R key here, because a taken pitch shows no button.

**Fix:** add `input.bailTick===undefined` to the condition.

### P1-7. The jumbotron never leaves replay mode (Ran)
`src/main.ts:133-140`

- The replay branch of `finish()` does not redraw the board. After seed 1, release 162 and R, it still read "1–7 SPLIT / SPARE ATTEMPT" beside an "All ten!" verdict. Without a split it keeps "INSTANT REPLAY".

**Fix:** remember the last title and advice, and call `syncJumbotron(title,advice)` in that branch.

### P1-8. The rolling rumble drones while the game is paused (Ran, hidden tab Read)
`src/main.ts:361`, `src/audio.ts:77-91`

- Opening Help during a pitch stops the simulation but not the sound. The roll gain was still 0.050 after 0.9 s and nothing lowers it until Help closes.
- A hidden tab has the same path, and the crowd loop also continues because there is no `visibilitychange` handler.

**Fix:** suspend the audio context when the dialog opens or the page hides, and resume it afterwards. `ready()` also resumes the context, so it needs the same guard.

### P1-9. Rotating or resizing with Help open blacks out the park (Ran)
`src/main.ts:361`, `src/view.ts:19-29`

- Resizing clears the canvas, and drawing is skipped while the dialog is open. The field stays black until Help closes.

**Reproduce:** open Help at 1280×800 and resize to 1000×700.
**Fix:** allow one `view.draw(sim.frame,0)` after a resize even when paused.

### P1-10. Each automatic quality drop flashes one black frame (Ran)
`src/view.ts:110-112`

- After 23 slow frames, `resize()` runs after `renderer.render()` and clears the finished frame. The centre pixel went from `216,187,138` to `0,0,0` as the canvas went from 1280 to 998 wide. It can happen up to four times, on the slowest devices.

**Fix:** move the slow-frame check above the render call.

## P2: polish

1. **Releasing Space behind Help swings (Ran).** `src/main.ts:284`. Hold Space, click `?`, release: the button reads "Swing!" and the swing is queued. Dropping the keyup would leave the hold stuck, so call `bail()` when Help opens mid-hold.
2. **Only 2 of 10 obituaries appear (Ran).** `src/copy.ts:374`. Fatal seeds are multiples of 5 and the list has 10 lines, so 999 fatal seeds gave two lines. The nine-death summary at `:496` has the same fault. Use `Math.floor(seed/5)` for both.
3. **"EARLY DIVE" is painted as a win (Read).** `art/textures.ts:467` matches any headline containing `DIVE`. Match `CLUTCH` instead.
4. **A split and spare attempt are announced while the rack is still falling (Ran).** `src/main.ts:321-326`. Seed 1, release 162 flashes "1–7 split" on its way to a clear. Wait for `f.windup || returnTick`.
5. **Phone landscape hides the batter, deaths, streak and Replay tag (Ran).** `src/style.css:133` hides `#status`. Show at least the tag and death count. Touch players are also told to "Press Space to skip" (`src/main.ts:193`).
6. **Keyboard focus is ignored (Ran).** Enter or an assistive click on `#swing` does nothing, and Space on a focused `?` starts a pitch instead of opening Help. See `src/main.ts:275-283`.
7. **Two copies of the batter appear (Read).** `src/main.ts:94` fills the base at the ruling while `coast()` still runs the runner in. A replay also shows post-play runners and memorial caps, because `startReplay()` never restores the earlier inning. Delay the new occupant, and keep `before` for replays.
8. **The fatal pitch moves twice (Ran).** `src/engine/index.ts:263-268` now rolls the ball and `src/park.ts:1757-1761` adds the older offset. After a second it is drawn at z 11.9 and simulated at z 8.0. Drop the offset.
9. **Fallen pins can keep a "standing" ring (Ran).** Pins toppling after the ruling correctly keep `down=false`, which happened in 4 of 120 plays. `src/park.ts:1123` should hide the hints once `frame.play` is set.
10. **Aftermath speed follows the refresh rate (Read).** `src/park.ts:936` assumes 1/60 s per update, so effects run about 2.4 times too fast at 144 Hz. Pass real elapsed time.
11. **The record chime repeats on every scoring play past the old best (Read).** `src/main.ts:147`. Play it only when `prevBest<=bestBeforeInning`.
12. **`park.dispose()` leaves instance buffers behind (Read).** `art/textures.ts:29-36` never calls `InstancedMesh.dispose()`, which three.js uses to free them. The app builds one park and never disposes it, so nothing leaks today.
13. **Finished content is not connected (Read).** `diveCall`, `streakCall` and `closeFinishCall` (`src/copy.ts:526`, `:563`, `:599`) are never called, and `main.ts` never requests the `turkey` fanfare.

## Checked and sound

- No NaN or infinity in any ball, pin, runner, fielder or windup value over 64 seeds, or in park transforms sampled through eight kinds of ending. Dives on the arrival tick and one before are safe.
- Recorded inputs replay exactly, and `coast()` never changes a ruling. It stops after 360 ticks.
- Replays by key and button leave runs, outs, best, streak, bases and the box score alone, mid-inning and after it. Space during a replay starts one pitch.
- Nine deaths give six runs and no outs. With three survivors aboard, the next one bats while their ghost holds the base, and the ghost scores.
- One-shot audio nodes disconnect when they end, and the simulation is freed before each new pitch (Read).
- No overlaps or clipping at 1280×800, 390×844 or 844×390, from ready to inning over. Both phone sizes also held with a record badge and a nine-name memorial (memorial text injected).

## Tests

- `tests/integration.test.ts`: 10 tests.
- `browser/pass4.spec.ts`: 8 tests. `#panel` is hidden in flight, so the race card is also compared with where the Swing button returns.
- Neither suite asserts any fault above, so fixing them should not break these tests.

## Not checked

Physical phones, Safari, Firefox, screen readers, listening by ear, lost WebGL contexts and long-session memory. Browser runs used a controlled clock, so they say nothing about frame rate.
