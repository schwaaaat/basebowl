# Balance, pass 3B: singles and doubles together

**Everything here is simulated.** No person played these swings and the browser game was not run. Engine studied: main at 9527703. All engine changes were made in scratch copies; `src/engine/index.ts` is untouched.

## Recommendation

Two lines in `src/engine/index.ts`:

```ts
const runnerSpeed = 5
```

and in `launch`, replacing the `speed` line:

```ts
const speed = (12+frame.lean*(18+12*Math.max(0,1-Math.abs(offset)/6)))*(1-.025*Math.abs(error))
```

The second gives a full-lean swing up the middle 12 m/s more (30 to 42), fading to nothing 6 ticks either side. Timing, aim and lean are unchanged, and so is every swing outside those 6 ticks.

**Do not use a flat `lane === 0` multiplier.** At 1.18, a perfect early homer (seed 1, release 171) succeeds every time and the inning never ends: all 15 innings hit the 60-pitch cap. `Math.round(-9/18)` is `-0`, so the early homer window counts as the centre lane. The smooth `cos(angle)^2` version does the same, even at .12.

## Result

Runs per attempt / runs per inning. 45 innings a cell on fresh seeds from 10001, using the fielder committed with this report. ± is one standard error; gaps under about twice that are not real.

| Policy | | Perfect | Up to 2 ticks off | Up to 4 ticks off |
|---|---|---|---|---|
| Hard singles, never react | now | .58 / 8.4 ± .8 | .66 / 11.5 ± 1.4 | .57 / 8.2 ± 1.4 |
| | **pair** | **.30 / 2.3 ± .4** | **.42 / 4.1 ± .7** | **.32 / 2.7 ± .4** |
| Hard singles, bail inside | now | .42 / 6.0 ± .6 | .49 / 8.6 ± 1.1 | .41 / 5.9 ± 1.2 |
| | **pair** | **.18 / 1.4 ± .3** | **.29 / 2.8 ± .5** | **.20 / 1.7 ± .3** |
| Hard doubles | now | .21 / 1.0 ± .2 | .32 / 1.9 ± .3 | .36 / 2.2 ± .3 |
| | **pair** | **.53 / 4.5 ± .5** | **.44 / 3.1 ± .4** | **.43 / 3.1 ± .5** |
| Hard triples | now | .42 / 2.9 ± .4 | .43 / 3.0 ± .3 | .45 / 3.3 ± .4 |
| | **pair** | .42 / 2.9 ± .4 | .43 / 3.0 ± .3 | .45 / 3.3 ± .4 |
| Hard homers | now | .57 / 3.9 ± .3 | .25 / 1.0 ± .1 | .16 / .6 ± .1 |
| | **pair** | .57 / 3.9 ± .3 | .25 / 1.0 ± .1 | .16 / .6 ± .1 |
| Honest mix, early if inside | now | .45 / 3.3 ± .4 | .45 / 3.5 ± .5 | .48 / 3.8 ± .5 |
| | **pair** | .49 / 3.9 ± .5 | .41 / 3.0 ± .4 | .43 / 3.2 ± .4 |
| Light triples | now | .33 / 4.8 ± .5 | .34 / 4.9 ± .5 | .35 / 5.6 ± .6 |
| | **pair** | .33 / 4.8 ± .5 | .34 / 4.9 ± .5 | .35 / 5.6 ± .6 |

- Singles, doubles and triples now sit between 2.3 and 4.5 at every timing level. Before, singles made about 4 to 8 times what doubles did.
- **Homers are not competitive for a sloppy hand,** and neither line changes them. They stay the skill shot: 3.9 with perfect timing, .6 at 4 ticks.
- No inning hit the cap.

## One thing left over: light triples

The pair does not create a soft-hold exploit, but it leaves one on top. A light early swing (hold 117, release 160) makes 4.8 to 5.6 an inning with no risk of death. That is unchanged from today, but it is now the best repeatable plan at any realistic timing. It is also the slowest play, at about 4 s on screen.

Optional third change, same function: raise `.23` to `.30` in `deflection`. Light triples drop to 2.5 to 3.1 and full-lean swings do not change at all. The cost falls on players who let go of a slightly short hold. At 130 of 144 ticks, with up to 2 ticks of error, singles go from 3.0 to 1.1 and doubles from 2.3 to 1.4 (30 innings each, fielder from pass three). I would playtest the pair first and add this only if people find the light triple.

## Soft holds

Best share of attempts reaching base, over 90 swings an inside pitch cannot punish, 16 seeds each.

| | First | Second | Third | Swings 90%+ safe |
|---|---|---|---|---|
| Now | 50% | 50% | 50% | 0 of 90 |
| Pair | 50% | 50% | 50% | 0 of 90 |

## Waits

Screen seconds from contact to result on hits that reached a rack: average, then longest. Worked out from the playback speeds in `main.ts`, not watched.

| | Now, perfect | Now, 4 ticks off | Pair, perfect | Pair, 4 ticks off |
|---|---|---|---|---|
| Singles | 1.8 / 2.1 | 1.9 / 2.1 | 2.0 / 2.6 | 2.1 / 2.6 |
| Doubles | 2.3 / 3.2 | 2.7 / 3.6 | 2.2 / 3.7 | 2.7 / 3.7 |
| Triples | 1.9 / 4.1 | 2.8 / 4.5 | 1.9 / 4.5 | 2.9 / 5.0 |
| Light triples | 3.6 / 4.1 | 3.6 / 4.1 | 4.0 / 4.5 | 4.0 / 4.5 |

Singles gain about a quarter of a second. The worst case is a full triple race, 10.2 simulated seconds and 5.0 on screen, up from 8.5 and 4.5.

## Showcase seeds

Hold from tick 0.

| Seed / release | Now | Pair |
|---|---|---|
| 1 / 162 | clears third | same |
| 1 / 171 | homer | same |
| 1 / 178 | safe at second, 9 down, 5.66 s | safe at second, 8 down, 6.79 s |
| 1 / 181 | out at second, full rack at pickup | out at second, leaves 2-4-7 |
| 2 / 197 | **safe at first**, leaves 1-3-6-10 | **out at first**, same leave |
| 5 / 200 | death | same |

2 / 197 changes result, so any demo or note that uses it needs a new seed. The 11 engine tests pass against a copy with these two lines. The browser tests were not run against it.

## Why this pair

**Doubles.** The gap was not only pins. Out of 20 perfect doubles on fresh seeds, none cleared the rack, against 9 for triples and 8 for singles.

- Fielder depth matters, but the other way round. They pick the ball up while pins are still falling, so starting deeper makes it worse: average pins felled before pickup were .4 at z = -21, 1.7 at -18, 4.1 at -14 and 5.4 at -10. Yet runs did not follow, because a fuller rack is a harder spare.
- That is also why 5 to 6 pins is the wrong target. A 1.18 boost fells 5.9 and scored no better than today (1.9 against 2.2 an inning), because it mostly leaves an easy spare. Doubles only improve once full clears arrive, at about 1.3 times and up.

| Peak extra speed, fading over 6 ticks | Perfect | Up to 2 off | Up to 4 off | Perfect swings that clear |
|---|---|---|---|---|
| 0 | .8 | 1.8 | 2.0 | 0% |
| 8 m/s | 1.8 | 2.5 | 2.3 | 35% |
| 10 | 2.7 | 3.6 | 2.7 | 36% |
| **12** | **2.9** | **4.0** | **3.1** | **43%** |
| 14 | 3.2 | 3.3 | 2.6 | 48% |

Runs per inning, 45 innings a cell, seeds from 1001, fielder from pass three, runner at 5.2. 10, 12 and 14 are too close to separate; 12 is the middle of them.

**Singles.** Runs per inning with the 12 m/s boost, 45 innings a cell, seeds from 10001:

| Runner | Never react: 0 / 2 / 4 off | Bail inside: 0 / 2 / 4 off | Longest single on screen |
|---|---|---|---|
| **5.0 m/s** | **2.3 / 4.1 / 2.7** | **1.4 / 2.8 / 1.7** | 2.6 s |
| 5.2 m/s | 2.8 / 5.3 / 3.2 | 1.7 / 3.7 / 2.1 | 2.5 s |
| 6 m/s, leaving 48 ticks later | 3.0 / 5.7 / 3.3 | 1.9 / 4.0 / 2.1 | 2.5 s |

At 5.4 m/s singles still made 6.7 at 2 ticks of error, and 7.7 with a 36-tick delay (15 innings each, seeds from 1001). 5.0 is the closest match to the other bases and the simplest edit.

## Fielder: one improvement, included

Yes, there was one. Pins right beside the ball at pickup were usually just hit and are still sliding, but the fielder aimed at where they were. The planner now expects a touching pin to be .25 m further out by release, fading over .4 m.

| Outs in races, unseen seeds, current engine | Before | After |
|---|---|---|
| 121-160 | 225 of 638 | 234 of 638 |
| 161-200, never used before | 204 of 663 | 220 of 663 |
| Together | 33.0% | 34.9% |

- 37 plays gained and 12 lost. Almost all of the gain is at second: 141 outs to 164.
- **With the recommended pair the effect vanishes,** 511 outs to 514 of 1,216, because hard doubles no longer stop beside the rack. It costs nothing, so I kept it.
- Planning is still .15 ms at the median and 1.8 ms at worst, first call included.
- Tried and dropped: the slide plus a stronger pin-carry setting (429 outs to 430) and shorter windups (225 to 231, no better than chance).

## Limits

- Runs per inning is noisy. The table separates singles from today's singles easily, but not doubles from triples.
- The boost and runner speed were chosen on seeds from 1001 and confirmed on seeds from 10001.
- Fixed policies are not people. Whether a 42 m/s double feels right is a playtest question.
- The scratch engine and runner are not committed. Applying the two lines and running `npm run balance -- --only policies --innings 15 --miss 2 --policy "hard doubles"` gives the same kind of numbers on seeds from 1001.
