# Sprint 14 pitching

## Round two · Rack contact

At the nearest playable center, full power averaged **9.975–10 pins** across all 15 combinations of level and rack. Every center beat both adjacent aim points. On the original eight-seed Pro fastball, second improved from 4.50 to 10.00 pins. The two-tick misses on either side now average 1.50 and 1.25 pins.

A centered ball used to hit the pitcher, bounce into the fielder and lose most of its speed before second. The mound carom now stays low and kicks to the side of impact. Side shots account for the ball starting in front of or behind the plate. A late shot gets time to pass the right-hand rack before a foul is called. No fielding speed, shift or throw rule changed.

The plate supplies the half widths used by the launch. Each width maps to the back corner of the rack plus the ball and pin radii. Heat, weight-adjusted speed and break narrow the band. On actual plays at the last integer release at least half a tick inside, **84/84** touched the intended rack. At the first release more than one effective tick beyond it, **0/90** touched any rack. The sample covers 12 lb fastballs at levels 0, 2 and 4, an 8 lb slider at 3 and a 16 lb curve at 1. A narrow window can leave only one inner tick. The corner test separately checks for first contact with pin 7 or 10.

### Full-power centers, 40 seeds per cell

The width is in effective ticks. Pin counts use the final play, so defensive returns can contribute. Aiming one effective tick away means releasing on the nearest playable tick.

| Level | Rack | Width | −1 | Center | +1 |
|---|---|---:|---:|---:|---:|
| 0 | 3B | 2.08 | 6.850 | 10.000 | 6.200 |
| 0 | 2B | 2.23 | 7.175 | 10.000 | 7.300 |
| 0 | 1B | 2.21 | 5.600 | 10.000 | 4.225 |
| 1 | 3B | 1.95 | 5.000 | 10.000 | 5.875 |
| 1 | 2B | 2.09 | 5.525 | 10.000 | 6.400 |
| 1 | 1B | 2.07 | 4.575 | 9.975 | 3.300 |
| 2 | 3B | 1.82 | 4.625 | 10.000 | 4.225 |
| 2 | 2B | 1.95 | 5.725 | 10.000 | 5.425 |
| 2 | 1B | 1.93 | 3.075 | 10.000 | 3.000 |
| 3 | 3B | 1.71 | 2.775 | 10.000 | 2.850 |
| 3 | 2B | 1.83 | 4.750 | 10.000 | 4.725 |
| 3 | 1B | 1.81 | 2.200 | 10.000 | 2.050 |
| 4 | 3B | 1.62 | 1.450 | 10.000 | 1.975 |
| 4 | 2B | 1.74 | 3.450 | 10.000 | 3.650 |
| 4 | 1B | 1.72 | 1.425 | 10.000 | 1.075 |

### Before and after, eight seeds per cell

Each column lists mean pins at **−3 / −2 / −1 / 0 / +1 / +2 / +3** effective ticks. The baseline is the unchanged launch at `a17bc63`. On Legend, −2 and −1 at third round to the same release, as do +1 and +2 at first. The remaining skews reflect the different entry angles and integer timing. Some fastballs skip directly from a three- or four-pin average to a miss because there is no intervening release tick.

| Level | Rack | Before | After |
|---|---|---|---|
| 0 | 3B | 0.00 / 1.50 / 8.38 / 10.00 / 7.50 / 3.25 / 0.00 | 0.00 / 1.62 / 7.25 / 10.00 / 6.12 / 2.62 / 0.00 |
| 0 | 2B | 4.88 / 6.75 / 8.88 / 4.50 / 9.25 / 7.00 / 4.50 | 0.88 / 4.25 / 6.88 / 10.00 / 7.50 / 3.75 / 1.62 |
| 0 | 1B | 1.00 / 4.12 / 7.50 / 9.38 / 6.88 / 1.62 / 0.00 | 0.12 / 1.25 / 5.38 / 10.00 / 4.38 / 1.00 / 0.00 |
| 1 | 3B | 0.00 / 0.00 / 4.12 / 9.88 / 8.12 / 1.25 / 0.00 | 0.00 / 1.12 / 5.00 / 10.00 / 5.75 / 2.50 / 0.00 |
| 1 | 2B | 1.88 / 4.62 / 8.50 / 4.50 / 8.00 / 4.88 / 2.00 | 0.00 / 3.00 / 4.75 / 10.00 / 6.75 / 2.38 / 0.00 |
| 1 | 1B | 0.00 / 3.25 / 8.62 / 9.50 / 3.50 / 0.00 / 0.00 | 0.00 / 1.12 / 4.38 / 9.88 / 3.50 / 0.75 / 0.00 |
| 2 | 3B | 0.00 / 0.00 / 7.38 / 9.62 / 2.50 / 0.00 / 0.00 | 0.00 / 1.00 / 4.62 / 10.00 / 4.00 / 1.00 / 0.00 |
| 2 | 2B | 0.00 / 3.88 / 7.38 / 4.50 / 7.75 / 3.50 / 0.00 | 0.00 / 1.50 / 6.00 / 10.00 / 5.25 / 1.25 / 0.00 |
| 2 | 1B | 0.00 / 0.00 / 3.88 / 9.50 / 6.25 / 0.00 / 0.00 | 0.00 / 1.88 / 3.12 / 10.00 / 3.00 / 0.62 / 0.00 |
| 3 | 3B | 0.00 / 0.00 / 1.50 / 9.75 / 2.88 / 0.00 / 0.00 | 0.00 / 0.00 / 2.88 / 10.00 / 3.75 / 0.00 / 0.00 |
| 3 | 2B | 0.00 / 1.12 / 6.50 / 4.50 / 6.75 / 0.88 / 0.00 | 0.00 / 1.12 / 4.75 / 10.00 / 4.62 / 1.00 / 0.00 |
| 3 | 1B | 0.00 / 0.00 / 3.25 / 9.50 / 1.50 / 0.00 / 0.00 | 0.00 / 0.00 / 2.00 / 10.00 / 2.25 / 0.00 / 0.00 |
| 4 | 3B | 0.00 / 0.00 / 0.00 / 10.00 / 2.38 / 0.00 / 0.00 | 0.00 / 1.25 / 1.25 / 10.00 / 1.88 / 0.00 / 0.00 |
| 4 | 2B | 0.00 / 0.00 / 5.75 / 4.50 / 5.62 / 0.00 / 0.00 | 0.00 / 0.00 / 4.12 / 10.00 / 3.38 / 0.00 / 0.00 |
| 4 | 1B | 0.00 / 0.00 / 3.25 / 9.38 / 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 1.25 / 10.00 / 1.12 / 1.12 / 0.00 |

### Reproduce the pin sweeps

Use 12 lb fastballs at .86, .95, 1.05, 1.14 and 1.22 speed, with zero aim and break. Seeds start at 3001 and increase by 37. Each process below measures a single level. Run at most five at once.

```powershell
0..4 | ForEach-Object { node --import tsx tests/engine-pockets.ts $_ 8 }
0..4 | ForEach-Object { node --import tsx tests/engine-pockets.ts $_ 40 -1,0,1 }
node --import tsx --test tests/engine-pockets.test.ts
0,2,4 | ForEach-Object { node --import tsx tests/human-curve.ts all 16 $_ '' 30 }
```

## Round one · Historical baseline

Regular hitters averaged **6.91 runs on Rookie, 3.53 on Pro and 1.26 on Legend**. All three land in the requested ranges. A first-timer averaged 3.09 on Rookie. An expert averaged 4.44 on Legend. The long tail is still a problem, especially for experts hitting away from the shift on easier levels.

## Reproduce

Run these commands from the repository root.

```powershell
0..4 | ForEach-Object { node --import tsx tests/human-curve.ts all 16 $_ }
node --import tsx --test tests/engine-plan.test.ts tests/laneTiming.test.ts tests/swipe.test.ts
```

Each row pools 16 innings for each of six policies, or 96 innings. The script uses the real bullpen, including its repertoire, grudge, relief and rattled follow-up pitch. Relief stays at the measured level. The simulated batter reads the shift in plate timing with 25% proportional error and independently times the arrows and release at the displayed pitch rate. It tries to dodge inside pitches. The three timing errors are standard deviations in real milliseconds. No fielding settings changed.

Runs include fan and stadium-light bonuses. Pitches and runs are per inning. The original 30-pitch limit still applies. **Capped** counts unfinished innings at that limit, with only the pitches and runs already observed included. Those rows understate the length and potential score of a full inning. Locks are the fraction of swings with power at least .94. Hits count pitcher impacts per batted ball, including fouls in the denominator.

| Level | Error | Runs | Pitches | Capped / 96 | Full locks | Hits / batted | Fatal |
|---|---:|---:|---:|---:|---:|---:|---:|
| Rookie | 15 ms | 12.02 | 16.55 | 17 | 100.0% | 130 / 1439 | 59 |
| Rookie | 30 ms | 6.91 | 13.02 | 4 | 96.6% | 57 / 1140 | 20 |
| Rookie | 50 ms | 3.09 | 8.67 | 0 | 82.3% | 28 / 743 | 7 |
| Amateur | 15 ms | 12.17 | 17.21 | 18 | 99.2% | 153 / 1469 | 69 |
| Amateur | 30 ms | 5.99 | 11.95 | 1 | 86.1% | 42 / 1022 | 12 |
| Amateur | 50 ms | 2.83 | 8.85 | 0 | 63.3% | 16 / 738 | 1 |
| Pro | 15 ms | 9.62 | 15.03 | 9 | 87.6% | 100 / 1271 | 38 |
| Pro | 30 ms | 3.53 | 9.66 | 0 | 57.6% | 20 / 804 | 4 |
| Pro | 50 ms | 1.23 | 7.11 | 0 | 36.5% | 6 / 572 | 2 |
| All-Star | 15 ms | 6.45 | 13.04 | 1 | 81.5% | 64 / 1062 | 25 |
| All-Star | 30 ms | 2.29 | 9.32 | 1 | 48.9% | 9 / 749 | 2 |
| All-Star | 50 ms | 0.78 | 6.71 | 0 | 30.9% | 7 / 515 | 0 |
| Legend | 15 ms | 4.44 | 11.79 | 1 | 79.8% | 36 / 941 | 13 |
| Legend | 30 ms | 1.26 | 7.57 | 0 | 45.9% | 13 / 590 | 4 |
| Legend | 50 ms | 0.47 | 6.22 | 0 | 31.8% | 3 / 451 | 0 |

## What matters at Pro

| Regular policy | Runs / inning | Pitches / inning | Full locks |
|---|---:|---:|---:|
| 1B | 1.75 | 11.56 | 91 / 158 |
| 2B | 3.38 | 8.31 | 68 / 117 |
| 3B | 2.69 | 10.19 | 77 / 140 |
| HR | 3.38 | 4.81 | 39 / 65 |
| mix | 4.56 | 8.31 | 59 / 116 |
| away | 5.44 | 14.75 | 129 / 208 |

- Reading the shift beat mixing targets by 0.88 runs. Second and the early diamond tied for the best fixed target, each at 1.30 times the mean of the other three. The sample is only 16 innings per policy.
- The original ±4-tick lock gave regulars about 97% full power. At Pro a standard deviation of 30 ms is 2.016 ticks. Tightening full power to the center tick and its immediate neighbors gave 463 / 804. The penalty outside that band increases with level.
- Across all three Pro profiles, 126 of 2647 batted balls (4.76%) hit the pitcher and 44 of those hits (34.9%) were fatal. For regulars alone the rates were lower at 2.49% and 20%. The collision requires a fast drive through the mound before the pitcher can step aside. A direct hit needs even more speed to be fatal.
- All regular and first-timer Pro innings ended before the cap. Of nine capped expert Pro innings, eight came from hitting away and one from aiming at second. Across levels 46 expert and six regular innings reached the cap. I kept the strong payoff for accurate contact and the existing fielders. The zero-cap target remains open.

## Integration and replay

Use `computeReleaseVisual(tick, contactTick, plate, arrowTick)` for both phases. The arrow argument matters on a changeup or a stall. `releaseTickFor(contactTick, offset, plate)` returns the nearest absolute release tick. `dodgeWindow(plan.bean)` gives inclusive ticks remaining, 22 through 8 normally and 18 through 11 on a beanball.

For a full game, the level-aware AI returns both the player's original delivery and a plan. This enables mound hits on both sides. Omitting the level retains the old AI. Pitches without a plan and showcase seeds through 1000 retain house physics. The complete-frame digest in `tests/engine-plan.test.ts` was captured at `3a8ad8a`. The older showcase hash is unchanged and excludes the additive arrow telemetry.
