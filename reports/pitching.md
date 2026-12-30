# Sprint 14 pitching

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
