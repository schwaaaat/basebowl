# Pass 5 verification of the Pass 4 fixes

Audited at `09deb49` on `dbl/claude-qa`, covering `5b78a17` and `4b46bdf`. No existing file was changed.

**The P0 and nine of the ten P1 findings are fixed. P1-5 is fixed on first base, but its fix makes the runner jump on second and third.** Of 13 P2 findings, 8 are fixed, 3 are partly fixed and 2 are open. The new code adds nine issues. **Fix N1 before release:** after Help closes, Space opens it again instead of pitching.

- **Test**: locked by an automated test. New ones are in `tests/fuzz.test.ts` (F) and `browser/pass5.spec.ts` (B).
- **Ran**: checked once in Chrome or the engine, with no permanent test.
- **Read**: traced in the code only.

## P0 and P1

| Finding | Status | Evidence |
|---|---|---|
| P0-1 Early swing at an inside pitch killed the batter | Fixed | Test (F, B): 24 inside seeds at every release from 60 to 155, all whiffs. Leaning past 192 without swinging is always fatal |
| P1-1 Late dive tap skipped the verdict | Fixed | Test (B): ignored through about 200 ms, accepted after 500 ms |
| P1-2 Dive cue asked for penalized taps | Fixed | Test (B): no tap prompt with more than 54 ticks left. The yellow zone now matches the real window at `main.ts:419-420` (Read) |
| P1-3 Stray tap ruined the race | Fixed | Read: `main.ts:237` ignores taps with more than 90 ticks left. From 90 to 55 a tap is still an early dive, under "Get ready…" |
| P1-4 Effects stayed silent after a death | Fixed | Ran: effects gain is back to 1 in flight after mute and unmute |
| P1-5 Runner passed the bag, then was out | **Partly** | Read for first base. Second and third jump, see N3 |
| P1-6 Bail replayed as a death | Fixed | Test (B): held Esc. The swipe path uses the same guard (Read) |
| P1-7 Jumbotron stuck on the replay | Fixed | Test (B): same text before and after a replay |
| P1-8 Rumble while paused | Fixed | Ran: audio suspends with Help open and resumes with the roll silent. Hidden tab Read |
| P1-9 Black park after a resize behind Help | Fixed | Test (B): three sizes with Help open |
| P1-10 Black frame on a quality drop | Fixed | Ran: centre pixel `218,189,139` right after the drop, was `0,0,0` |

## P2

| Finding | Status | Evidence |
|---|---|---|
| 1 Releasing Space behind Help swings | Fixed | Read: opening Help before a swing now bails, which costs a strike |
| 2 Two obituaries only | Fixed | Test (F): at least 8 lines over 50 fatal seeds, and for nine-death summaries |
| 3 "EARLY DIVE" shown as a win | Fixed | Read |
| 4 Split announced while pins fall | **Partly** | Ran: the jumbotron waits, but the race card still flashes "1–7 split" on seed 1, release 162 |
| 5 Phone landscape hides status | **Partly** | Ran: the skip wording is fixed. Batter, deaths, Replay and the new Daily tag are still hidden at 844×390 |
| 6 Keyboard focus ignored | **Partly** | Ran: Space on a focused `?` opens Help, but this caused N1. Enter on the Swing button still does nothing |
| 7 Two copies of the batter | Fixed | Read. It caused N7 |
| 8 Fatal pitch moved twice | Fixed | Read |
| 9 Rings on fallen pins | Fixed | Read |
| 10 Aftermath speed follows refresh rate | Open | Read: `src/park.ts:936` still assumes 1/60 s |
| 11 Record chime repeats | Fixed | Read |
| 12 Instance buffers not disposed | Open | Read. Still harmless, because the app never disposes the park |
| 13 Calls and turkey fanfare not connected | Fixed | Read |

## New issues

All were reproduced. The fixes for N1, N2 and N6 were tried together in a temporary build: their tests and the Pass 4 and Pass 5 browser suites passed. The other fixes have not been tried.

### N1. P1: after Help closes, Space opens it again
`src/main.ts:361`

- Closing the dialog returns focus to `?`. Pressing Space makes that focus visible, so the new guard returns early and the browser clicks the button. It happens after the Resume button, Esc, a backdrop click and **Play daily challenge**.
- A keyboard player stays stuck in this loop until they click the field or tab away.

**Fix:** blur the help button in the dialog's `close` handler, with `$('#help').blur()`.
**Test:** `N1` in `pass5.spec.ts`.

### N2. P1: starting the daily challenge during a replay skips its first pitch
`src/main.ts:242-253`

- `resetToNewInning()` leaves `replaying` true. The Replay tag stays on, and the first press goes through the skip-replay path to the second daily pitch. That breaks the promise that everyone gets the same pitches.

**Fix:** set `replaying=false` at the top of `resetToNewInning()`.
**Test:** `N2`.

### N3. P1: the runner jumps a metre sideways on the way to second and third
`src/park.ts:1505-1525`

- The new bag offset starts at full strength once the runner is within 8 m of the rack. On seed 1, release 178 they move 1.02 m in one tick, at 801. On the way to third, seed 1, release 160 jumps 1.05 m at 1190.
- On first the runner snaps back 0.38 m when the ball reaches the rack. Dive dust also appears at the undrawn position, up to 2 m ahead of the runner (Read).

**Fix:** grow the offset from zero, using `clamp(1-dToRack/8,0,1)`. Apply the first-base scale gradually too, and use the drawn position for dive effects.

### N4. P2: a full result card can cover the scoreboard in phone landscape
`src/style.css:130-141`

- Numbers, chips and milestones make the card taller. After a two-run inning at 844×390 it sits 3 px below the scoreboard. With nine deaths' worth of chips and names inserted, it overlaps by 20 px.

**Fix:** at `max-height:550px`, hide the chips and milestone, or cap the card height and let it scroll.

### N5. P2: "Clutch dive" is credited when the runner was already safe
`src/main.ts:169`

- `recordPlay` asks for `diveSaved` only when the dive changed the result. The game sets it for any well-timed dive that ends safe. In a sample of 17 such singles, 14 were safe without diving, so the almanac's "Saved by dive" is inflated.

**Fix:** a dive saved the runner only if the last pin falls between the new and the original arrival. That means simulating on, or replaying the same input without `diveTick` and checking for `out`. The new `originalArrivalTick` alone cannot tell.

### N6. P2: a replay erases the swing numbers
`src/main.ts:145`, `src/main.ts:153-161`

- `change('pitch')` clears `#telemetry`, and the replay branch of `finish()` does not restore it.

**Fix:** store `tel.detail` in `finish()` and write it back in the replay branch.
**Test:** `N6`.

### N7. P2: a runner on base vanishes when the batter is out there
`src/park.ts:1633-1636`

- The duplicate check hides whoever stands on the target base after any ruling. With batter 1 on first and batter 2 thrown out at first, batter 1 disappears until the next pitch.

**Fix:** apply it only when the ruling is `safe` or `clear`.

### N8. P2: opening Help after midnight files a daily inning under the wrong day
`src/main.ts:262`

- Help refreshes `dailyInfo` even during a daily inning. With the date moved forward mid-inning, pitches from seed 997687531 were filed under the next day and its seed.

**Fix:** refresh only when no daily inning is under way.

### N9. P2: leaving the daily challenge on a `?seed=` link keeps the daily seed
`src/main.ts:245-246`

- From `?seed=7`, daily on and then off leaves the daily seed in play.

**Fix:** when `replay` is true and daily is off, set `seed=Number(requested)`.

## Tests

- `tests/fuzz.test.ts`: 10 tests. 500 seeds over 12 input patterns, all nine rulings reached, no bad numbers and no timeouts. Every seventh seed is also replayed and compared.
- `browser/pass5.spec.ts`: 7 tests, plus `N1`, `N2` and `N6` written as they should behave. Those three are skipped by default and currently fail. Run them with `KNOWN=1`, and change `known` to `test` once fixed. The daily test presses the field because N1 blocks Space, so it does not cover starting a daily inning by keyboard.

## Not checked

Physical phones, Safari, Firefox, screen readers and listening by ear. Browser runs used a controlled clock, so they say nothing about frame rate.
