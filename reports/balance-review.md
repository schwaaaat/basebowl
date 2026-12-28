# Balance, second pass

Integrated engine confirmed: `dbl/claude` was at `041537f`, engine `b56f2a8`. **Everything here is simulated.** No person has played these swings, and the browser build was not driven in this pass. Screen times are worked out from the playback speeds in `main.ts`, not watched.

## Verdict

- **Weak contact breaks the game.** A light swing at second or first is almost never out, so the inning never ends. The fielder cannot fix this.
- **The fielder was poor and is now better.** On unseen seeds, outs rose from 61 to 100 in 432 swings.
- **Recommended next:** two changes outside my files, made together. Either one alone leaves a swing that never makes an out.

## Recommendations for the director

1. **Engine: start the fielder at contact.** They now stand still until the ball reaches a rack, while the runner leaves at once. In `step`, first line inside `if(!base || !arrivalTick){`:
   `frame.fielder = advance(frame.fielder,p,10/HZ)`
   Seed 1, hold 137, release 180 (weak double) is a good case to watch.
   **Do not ship this without change 2.** Alone, it makes light triples completely safe (seed 201, hold 117, release 160; 16 of 16 seeds).
2. **Justin's call: a hit must knock over a minimum number of pins before pickup, or the batter is out.** I suggest 3 to start. This is a new rule, so it is not applied. `Race.down` includes the fielder's pins, so the engine would have to report the batter's own count. Alone, it does not work: a medium single is still completely safe with a one-pin rule (seed 201, hold 126, release 198; 16 of 16 seeds).
   Side effect of both together: doubles only work near full lean, because the fielder reaches the ball before a softer one fells anything.
3. **Still open after both:** hard singles remain the best full-lean plan, at 5 runs an inning against 1.5 for triples. Slowing the runner from 6 to 4.5 m/s cuts them to .3 but adds about a second to doubles. Playtest changes 1 and 2 first.
4. **Vary the pitches.** Inside pitches are exactly every fifth seed, and the game always starts at seed 1 and counts up, so every page load has the same sequence.
5. **Optional contract change:** pins hit at close range drift up to .3 m between pickup and release, and the fielder aims at the old positions. Fallen pins are not reported either.

## Which minimum?

I searched 90 swings at leans an inside pitch cannot punish: 6 hold lengths, 15 release ticks, 16 unseen seeds each (201-216), 1,440 attempts per engine. Each cell is the share of attempts that reach base with the best such swing.

| Minimum pins | Now: 1st / 2nd / 3rd | Fielder starts at contact: 1st / 2nd / 3rd |
|---|---|---|
| none | 100% / 100% / 94% | 100% / 94% / 100% |
| 1 | 100% / 56% / 81% | 88% / 0% / 75% |
| 2 | 100% / 31% / 75% | 75% / 0% / 63% |
| 3 | 100% / 19% / 63% | 56% / 0% / 56% |
| 4 | 94% / 0% / 56% | 31% / 0% / 25% |
| 5 | 88% / 0% / 56% | 25% / 0% / 25% |

Full innings with the strongest remaining low-risk swing, a late single just under the death lean (hold 99, release 199), with the fielder starting at contact: 12.8 runs an inning with no minimum, 10.5 at one pin, 5.5 at two, 1.8 at three. Hard singles stay at 5 up to three pins, so three is the first value where leaning all the way in pays better than playing safe. With up to 3 ticks of simulated error the late single makes 3.2 at three pins.

## What was tried

Runs per attempt, then runs per inning. Six innings each, seeds from 1001, perfect timing, at most 60 pitches an inning. "Never ends" means all six innings hit that cap, so the true figure is higher.

| Policy | Before | New fielder (committed) | + one-pin rule only | + fielder start only | + both, one pin |
|---|---|---|---|---|---|
| Weak doubles | .98 / 58.8, never ends | .98 / 58.8, never ends | 0 | .25 / 1.3 | 0 |
| Weak singles | .95 / 57, never ends | .95 / 57, never ends | 0 | .79 / 22.2 | 0 |
| Medium singles | not run | .95 / 57, never ends | .89 / 44 | .85 / 31.2 | 0 |
| Light triples | not run | .42 / 2.8 | .35 / 2 | .97 / 58.2, never ends | 0 |
| Triples just under the death lean | not run | .61 / 6.3 | .61 / 6.3 | .57 / 5.3 | .57 / 5.3 |
| Late singles just under the death lean | not run | .91 / 49 | .91 / 49 | .68 / 12.8 | .64 / 10.5 |
| Weak clipped doubles | .74 / 11.2 | .48 / 3.5 | 0 | .70 / 9.3 | 0 |
| Singles just under the death lean | .90 / 44.7 | .74 / 16.8 | .74 / 16.8 | .23 / 1.7 | .15 / 1.0 |
| Hard singles, bail inside | .69 / 33.3 | .60 / 16 | .60 / 16 | .39 / 5 | .39 / 5 |
| Hard doubles | .21 / 1 | .26 / 1.3 | .26 / 1.3 | .34 / 2 | .34 / 2 |
| Hard triples | .42 / 2.8 | .39 / 2.3 | .39 / 2.3 | .28 / 1.5 | .28 / 1.5 |
| Hard homers | .53 / 3.3 | .53 / 3.3 | .53 / 3.3 | .53 / 3.3 | .53 / 3.3 |
| Honest mix | .49 / 4 | .43 / 3.2 | .43 / 3.2 | .27 / 1.5 | .27 / 1.5 |

Committed-column attempts: weak doubles and weak singles 360 each, hard singles 161, triples 36, homers 38, doubles 31, mix 44. The hard-hit rows are small samples: do not read much into differences under about .15. Doubles did not improve here although outs did in the larger test below.

With up to 3 ticks of simulated timing error, weak singles still make 39.5 an inning and weak doubles 14.8. Homers need the exact tick and drop from 3.3 to .7.

### Weak clip against hard contact

Sweep of 1,272 attempts, seeds 1-6, every release tick from 26 early to 26 late, new fielder. Seeds 1-4 were also used to fit the fielder, so take the unseen-seed figures under "Changes made" as the fair measure.

| Lean | Singles out | Doubles out | Triples out | Pins felled by the batter (1st / 2nd / 3rd) |
|---|---|---|---|---|
| Light (43 ticks) | 0 of 35 | 2 of 32 | 11 of 43 | .9 / .1 / 1.4 |
| Medium (72) | 0 of 35 | 3 of 32 | 12 of 43 | 2.3 / .4 / 3.2 |
| Just under death (100) | 3 of 35 | 6 of 32 | 22 of 43 | 4.4 / .9 / 4.6 |
| Full (150) | 2 of 29 | 12 of 32 | 17 of 43 | 5.8 / 2.8 / 5.6 |

Weak hits win because the ball dies against a nearly full rack. The fielder then needs a strike from arm's length: over 24 angles at 16 and 24 m/s, very few such throws won. At first, pickup comes about 2.4 s into a 2.83 s race.

### Deliberate deaths

- Only taking deaths and bailing otherwise scores 0. The bails are strikes, and 4 of 5 pitches are not inside.
- Accepting the inside death beats bailing. Hard singles that never react make .78 an attempt; bailing makes .60, because a bail is a strike.
- Dying does not beat the exploit it is paired with: weak singles make 57 or more an inning, and 42 when also dying, because nine deaths end the inning.
- Forced awards are unchanged, as the tracker asks.

### Side against rear splits

No 7-10 or 3-10 appeared naturally in 712 pickups. The common two-pin leave was 6-10. These come from a bench that places the leave and uses the engine's body settings, with no fallen pins and a 5 second clock. 15 throws a cell, at 4, 8 and 12 m.

| Leave | Front | Side | Rear |
|---|---|---|---|
| 7-10 | 0 of 15 | 15 of 15 | 0 of 15 |
| 3-10 | 15 of 15 | 0 of 15 | 11 of 15 |
| Either single pin | 30 of 30 | 30 of 30 | 30 of 30 |

For the failed 7-10s, none of 61 other angles worked either. For 3-10 there was a winning line in 2 more throws from the side and 2 more from behind, so the fielder misses a few. The pickup angle matters exactly as DESIGN.md hopes.

The bench is close to the game, not identical. Over 68 natural pickups it felled exactly as many pins as the engine 40 times and averaged .37 fewer.

### Dead time

Contact to result averages 2.7 to 7.4 simulated seconds, or 1.7 to 3.8 on screen. The longest was 8.5, or 4.5 on screen (seed 2, hold 10, release 160). Safe weak triples have the most idle time: 4.4 s after the last pin, which the 4x playback cuts to about 1. I would leave this alone.

## Changes made

`src/defense.ts` only; `src/rules.ts` is unchanged.

- Returns go at 24 m/s, up from 16. At 28 there was little more to gain.
- The planner uses the engine's pin size, mass ratio and speed loss. Bounce, tumble, drag and fall time were fitted to 69 real pickups on seeds 1-4: 21 wins against 11 before, where 35 were winnable by some throw. It still never runs the solver to choose.
- Planning took 1.5 ms at the median and 24 ms at worst over 49 throws, so one frame may drop at pickup.

Unseen seeds 101-112, outs before and after, 144 swings a base: third 42 to 67, second 17 to 25, first 2 to 8.

Director's seeds, full lean, before and after: 1/162 clear, 1/171 homer, 1/197 out, 2/180 safe after 5.66 s, 2/198 out and 5/198 death are identical. 1/180 is still out at second, .1 s sooner.

## Reproduce

```
npm run balance -- --only sweep --seeds 6 --out sweep.json
npm run balance -- --only bench
npm run balance -- --only policies --innings 6 --policy "weak doubles"
npm run balance -- --only policies --innings 6 --miss 3        # simulated sloppy timing
npm run balance -- --only policies --innings 6 --min-felled 3  # change 2 alone
npm run balance -- --only search --seeds 16                    # risk-free swings by minimum
```

`--policy` takes any part of a name, so policies can run side by side in separate terminals. The "before" column used the pass-one fielder from `294305f`. The fielder-start and runner-speed columns used a scratch engine copy with the one-line edit above, which is not committed.

## Limits

- Six innings a policy, one machine, one Rapier build.
- The bench repeats the engine's body settings by hand. A test compares settled racks and fails if they differ by more than a pin.
- Policies use fixed plans. A person will find others.
