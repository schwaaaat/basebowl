# Balance pass 5: the shift, and making second base worth hitting

All simulated, on a scratch copy of the `09deb49` engine with `SHIFT_POS` added. The integrated shift engine was not available and no human has played this. "Timing error 4" means each release lands up to 4 ticks (33 ms) off its aim. `±` is one standard error.

## Justin's question

**Short answer: the shift makes first and third take turns being the right swing. A wider lane makes second a fair choice when it is open. Second is still never essential for a player with loose timing, and nothing I tested changes that.**

Second really was the bad play, and mostly not because of the fielder. Its rack is 24 m away against 17 m for the others, so the same slip in timing carries the ball further off line. A complete miss is an out, and at timing error 4 second has the most of them (500 swings each, fielder in the centre, today's lane):

| Aim | Misses everything (out) | Thrown out | Foul (one strike) | Reaches |
|---|---|---|---|---|
| First | 20% | 15% | 14% | 50% |
| **Second** | **37%** | 24% | 0% | 39% |
| Third | 7% | 29% | 9% | 55% |

Once the fielder has the ball, third is thrown out most often, not second.

Two changes help:

1. **The shift**, using `chooseShift` (done, `src/defense.ts`). The guarded base gets hard and the others open up.
2. **A wider lane to second** (one engine number, not mine to edit). In `launch()` in `src/engine/index.ts`, scale the timing term by .7 for the middle lane. That is the ratio of the two distances.

```ts
+ (batAngle(frame.tick)-lane*Math.PI/4)*(.55+.05*Math.abs(error))*(lane===0?.7:1) + deflection
```

At timing error 4 the complete misses at second drop to 20%. Homers were unchanged in 80 swings at each tick from 5 to 11 either side of centre (tested together with a slightly faster middle launch).

## Reach by shift

Full swings, 500 to 600 a cell. The lane column has 1,400 to 1,500. "Lane" is the change above.

| Fielder | First | Second today | Second with lane | Third |
|---|---|---|---|---|
| **Timing error 2** | | | | |
| Left, guards third | 90% | 62% | 64% | **32%** |
| Centre at -21.5, guards second | 71% | 54% | **53%** | 53% |
| Right, guards first | **40%** | 64% | 65% | 58% |
| **Timing error 4** | | | | |
| Left | 64% | 44% | 54% | **45%** |
| Centre at -21.5 | 50% | 39% | **46%** | 55% |
| Right | **32%** | 44% | 54% | 59% |

## The manager

`chooseShift(history, inning)`, using the last two balls that reached a rack, safe or out:

| Situation | Shift |
|---|---|
| Last ball to first | Right |
| Last ball to third | Left |
| Last two were first and third, in either order | **Centre** |
| Last ball to second, or none yet | Centre |
| The same, with two outs and a runner on third | Right |

**The third row departs from the brief.** Chasing only the last ball is always one hit late, so a batter who just alternates first and third beats it. 45 innings a cell, lane change on:

| Batter | Manager | Error 0 | Error 2 | Error 4 |
|---|---|---|---|---|
| Alternates first and third | As in the brief | 7.2 ± .8 | 6.5 ± .8 | 6.0 ± .7 |
| Alternates first and third | `chooseShift` | 4.7 ± .6 | 4.6 ± .5 | 5.1 ± .6 |

A solver for the batter's best reply agreed. The two-out row made second a slightly bigger part of that reply (23% against 14% at timing error 2) at no cost in runs.

## Shift against spam

Runs per inning, 45 innings a cell, seeds from 10001, `chooseShift` on, full swings, bailing on inside pitches. The reader hits an open base and picks between them by who is on.

**With the lane change (recommended):**

| Policy | Error 0 | Error 2 | Error 4 |
|---|---|---|---|
| Only first | .1 ± .0 | .3 ± .1 | .3 ± .1 |
| Only second | 2.5 ± .4 | 2.5 ± .3 | 2.7 ± .4 |
| Only third | .8 ± .2 | .8 ± .1 | 1.1 ± .2 |
| Fixed mix | 3.6 ± .7 | 2.7 ± .4 | 3.4 ± .4 |
| **Shift reader** | **4.0 ± .5** | **4.2 ± .6** | **3.9 ± .5** |

**With today's lane:**

| Policy | Error 0 | Error 2 | Error 4 |
|---|---|---|---|
| Only first | .1 ± .0 | .3 ± .1 | .3 ± .1 |
| Only second | 2.5 ± .4 | 2.0 ± .3 | 1.8 ± .3 |
| Only third | .8 ± .2 | .8 ± .1 | 1.1 ± .2 |
| Fixed mix | 3.6 ± .7 | 3.1 ± .4 | 3.1 ± .4 |
| Shift reader | 4.0 ± .5 | 4.3 ± .6 | 3.8 ± .5 |

The closer rows again with the lane change, 90 fresh innings a cell, seeds from 200001:

| Policy | Error 0 | Error 2 | Error 4 |
|---|---|---|---|
| Only second | 2.2 ± .2 | 2.5 ± .3 | 2.2 ± .2 |
| Fixed mix | 2.6 ± .2 | 2.6 ± .2 | 3.2 ± .3 |
| Shift reader | 4.1 ± .3 | 3.9 ± .3 | 4.7 ± .4 |

With the fielder always in the centre, only first scored 2.1 / 3.2 / 2.2, only second 2.5 / 2.5 / 2.7, and only third 2.8 / 2.9 / 2.6.

### The three proofs

1. **Does the shift punish spamming any one base?** First and third, yes: 58 to 95% fewer runs than with a fixed fielder. **Second, no.** Its spammer always faces the centre fielder, with or without the shift, and scores the same 2.5. It is simply the weaker plan.
2. **Does reading the shift beat spamming?** Yes. In the 90-inning runs the reader scored 1.6 to 2.1 times what the best spam did, and also beat the fixed mix at every error.
3. **Is second strong and exciting now?** Partly.
   - It is not an automatic out: at -21.5 the runner survives 44% (error 2) to 55% (error 4) of partial hits.
   - When the reader chose it, it worked more often than third: 57%, 69% and 67% against 55%, 50% and 57%.
   - It is still optional. Alternating first and third and never using second scored 4.7, 4.6 and 5.1, a little above the reader's 4.0, 4.2 and 3.9 on the same seeds.

### What second is worth

The solver's best possible reply to `chooseShift`, with and without second allowed. It uses the reach table and leaves out strikes and deaths, so compare rows, not absolute runs.

| Timing error | Middle launch boost | Best reply | Without second | How often it uses second | Only second |
|---|---|---|---|---|---|
| 2 | 12 (today) | 5.1 | 4.9 | 19% | 2.3 |
| 2 | 16 | 5.3 | 4.9 | 23% | 3.3 |
| 2 | 20 | 5.5 | 4.9 | 39% | 5.1 |
| 4 | 12 (today) | 3.2 | 3.2 | 0% | 1.6 |
| 4 | 16 | 3.2 | 3.2 | 0% | 2.5 |
| 4 | 20 | 3.2 | 3.2 | 9% | 2.8 |

All rows include the lane change. More speed does not help the loose player, and at 20 it makes only-second nearly the best plan for the precise one. **Keep the boost at 12.** To matter at error 4, second would need to reach about 64% when open and 54% when guarded, roughly 8 to 10 points more than now. I have not found a clean number that does that.

## Centre depth

600 swings at second per cell, with the lane change. "Partial survival" is how often the runner is safe when some but not all pins were down at pickup.

| Depth | Reach, error 2 / 4 | Cleared by the hit alone | Partial survival | Up to 3 pins left at pickup | Pickup after |
|---|---|---|---|---|---|
| -18 | 61% / 53% | 31% / 17% | 47% / 59% | 36% / 19% | 2.2 s |
| -20 | 57% / 52% | 27% / 15% | 46% / 59% | 36% / 19% | 2.0 s |
| **-21.5** | 52% / 48% | 22% / 12% | 44% / 55% | 35% / 18% | 1.9 s |
| -23 | 39% / 42% | 4% / 2% | 40% / 53% | 21% / 9% | 1.6 s |

- **Deeper makes second harder, not easier.** The fielder reaches the ball before the pins finish falling.
- **Keep -21.5.** It gives centre a real job, guarding second, and leaves as many short spares as -18.
- **Do not use -23.** The front pin stands at -22.4, so the fielder would start inside the rack. In about 9% of swings they took the ball before any pin fell.
- If the lane change is not taken, depth from -18 to -21.5 makes little difference to second (55 / 39% against 54 / 37%).

The side positions are good as proposed.

## Fielder planning on shifted pickups

No planner change was needed. Over 119 to 130 real pickups per shift, planned 12 times each in Node:

| Shift | Median | 99th percentile | Worst |
|---|---|---|---|
| Left | .23 ms | .71 ms | 1.16 ms |
| Centre | .12 ms | .49 ms | .70 ms |
| Right | .15 ms | .42 ms | .56 ms |

Runner thrown out after a pickup, today's lane, timing error 2:

| Shift | Hit to first | Second | Third |
|---|---|---|---|
| Left | 9% | 46% | 68% |
| Centre | 30% | 49% | 62% |
| Right | 58% | 43% | 58% |

The first plan after a page load still takes longer, as pass 4 reported.

## Still open

- **The edge swing from pass 4.** A full swing 21 ticks early still scores 8.5 with exact timing and 3.3 at error 2, even against the shift. At error 4 it is a poor 1.6. Moving the foul line to 1.12, as I advised in pass 4, ends it (.2 to .3) but drops the reader from 3.9 to 2.5 at error 4. With the shift in, I would hold that change until people have played.
- **No hidden sweet spot at second.** Only-second with the lane change, exact timing, holds 43 to 150 and every tick from 6 early to 6 late: the best cell was 3.1 runs an inning (16 innings a cell), below the reader.
- Light and medium swings to first and third were not tested against the shift.

## Rerunning

`playInning(seed, policy, run, {shift: chooseShift})` sends the shift to the engine as `Swing.shift`. A policy can have `read(shift, inning)`; `'shift reader, bail inside'` is the one used here. Until the engine honours `Swing.shift`, the lab logs the shift but the fielder does not move.
