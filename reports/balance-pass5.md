# Balance pass 5: the shift, and making second base worth hitting

All simulated, on a scratch copy of the `09deb49` engine with `SHIFT_POS` added. The integrated shift engine was not available and no human has played this. "Timing error 4" means each release lands up to 4 ticks (33 ms) off its aim. `±` is one standard error.

## Justin's question

**Second really was the bad play, and mostly not because of the fielder.** Its rack is 24 m away against 17 m for the others, so the same slip in timing carries the ball further off line. At timing error 4, **39% of swings at second miss the rack completely, and a miss is an out**. Edge balls to first and third often go foul instead, which costs one strike.

Two changes make all three bases useful:

1. **The shift**, using `chooseShift` (done, `src/defense.ts`). The guarded base gets hard and the others open up.
2. **A wider lane to second** (one engine number, not mine to edit). In `launch()` in `src/engine/index.ts`, scale the timing term by .7 for the middle lane. That is the ratio of the two distances.

```ts
+ (batAngle(frame.tick)-lane*Math.PI/4)*(.55+.05*Math.abs(error))*(lane===0?.7:1) + deflection
```

At timing error 4 the complete misses drop from 39% to 20%. Homers were unchanged in 80 swings at each tick from 5 to 11 either side of centre (tested together with a slightly faster middle launch).

## Reach by shift

Full swings, 600 a cell at timing error 2 and 500 at error 4. "Lane" is the change above.

| Fielder | First | Second today | Second with lane | Third |
|---|---|---|---|---|
| **Timing error 2** | | | | |
| Left, guards third | 90% | 62% | 64% | **32%** |
| Centre at -21.5, guards second | 71% | 54% | **55%** | 53% |
| Right, guards first | **40%** | 64% | 66% | 58% |
| **Timing error 4** | | | | |
| Left | 64% | 44% | 59% | **45%** |
| Centre at -21.5 | 50% | 39% | **49%** | 55% |
| Right | **32%** | 44% | 57% | 59% |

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

A solver for the batter's best reply agreed. Against the brief's rule, second was almost never the right swing (0 to 1%). The two-out row made second a slightly bigger part of the best reply (23% against 14% at timing error 2) at no cost in runs.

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
3. **Is second strong now?** When it is open, yes. In those runs the reader reached on 57%, 69% and 67% of swings at second, against 55%, 50% and 57% at third. It is still not an essential base: alternating first and third while ignoring second scored 4.6 to 5.1, level with or a little above the reader.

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

- **The edge swing from pass 4.** A full swing 21 ticks early still scores 8.5 with exact timing and 3.3 at error 2, even against the shift. At error 4 it is a poor 1.6. Moving the foul line to 1.12 ends it (.2 to .3) but drops the reader from 3.9 to 2.5 at error 4. With the shift in, I would hold that change until people have played.
- **A faster middle launch** (12 to 16) lifts second a little more, but only-second spam rises to 3.1 to 3.3 at errors 2 and 4 and the reader gains nothing clear. Not recommended.
- Light and medium swings were not tested against the shift.

## Rerunning

`playInning(seed, policy, run, {shift: chooseShift})` sends the shift to the engine as `Swing.shift`. A policy can have `read(shift, inning)`; `'shift reader, bail inside'` is the one used here. Until the engine honours `Swing.shift`, the lab logs the shift but the fielder does not move.
