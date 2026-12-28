# Balance, third pass

**Everything here is simulated.** Nobody played these swings and the game was not driven in a browser. Timing error is a random slip of up to 2 or 4 ticks, denser near zero. It stands in for a person; it is not a measurement of one.

Engine audited: dc664e3. 20 policies (the 17 on main plus three marked *), 15 innings each, three levels of timing error, seeds from 1001. That was run twice: 8,654 attempts with the fielder on main and 8,392 with the new one.

## Answers

1. **Hard singles are far ahead.** They make 7.9 to 13.7 runs an inning. Triples make 2 to 4.7, doubles .7 to 2.2, and homers 3.8 with perfect timing but only .6 at 4 ticks of error.
2. **The endless soft hit is gone.** No inning reached the 60-pitch cap in 1,800 innings. The best risk-free swing found reaches base half the time. In pass two it was 100%.
3. **Dying only to farm awards scores 0.** But if you are swinging for singles, taking an inside pitch to the body is better than avoiding it.
4. **Suggested knob: runnerSpeed from 6 to 5.** It cuts hard singles by about two thirds, leaves doubles and triples scoring the same, and changes nothing about the swing.

## Singles, doubles, triples, homers

New fielder. Runs per attempt / runs per inning.

| Full lean | Perfect | Up to 2 ticks off | Up to 4 ticks off |
|---|---|---|---|
| Singles, never react to inside | 0.57 / 7.9 ± 1.5 | 0.70 / 13.7 ± 2.7 | 0.59 / 9.5 ± 2.2 |
| Doubles | 0.16 / 0.7 ± 0.2 | 0.36 / 2.2 ± 0.7 | 0.36 / 2.1 ± 0.6 |
| Triples | 0.34 / 2.0 ± 0.5 | 0.40 / 2.7 ± 0.6 | 0.55 / 4.7 ± 1.1 |
| Homers | 0.56 / 3.8 ± 0.4 | 0.25 / 1.0 ± 0.3 | 0.17 / 0.6 ± 0.2 |

- ± is one standard error. Gaps smaller than about twice that are not real differences.
- Small slips do not hurt singles. The policy aims one tick inside the lane centre, so some slips may land somewhere better; I did not test that. Read it as "singles forgive error", not "error helps".
- Homers need one exact tick. At 2 ticks of error they fall from 3.8 to 1.0.
- Singles win because the race is short: 2.83 s, against 5.66 and 8.49. The fielder often has no time to throw.

## Soft holds and deaths

Best share of attempts reaching base, over 90 swings at leans an inside pitch cannot punish, 16 seeds each (201-216). The left column is a what-if minimum number of pins the batter must fell, not a rule.

| Minimum pins | First | Second | Third |
|---|---|---|---|
| none (the game) | 50% | 50% | 50% |
| 1 | 50% | 0% | 50% |
| 3 | 44% | 0% | 31% |

- The minimum-pins rule I proposed in pass two is no longer needed.
- **One soft swing still pays well.** Light triples (hold 117, release 160) make 6.8 runs an inning with perfect timing and 4.5 at 4 ticks. That beats full-lean triples when timing is good, with no risk of death. It is not endless, so I would watch it, not fix it.
- Weak singles with deliberate deaths added make 2.3 to 2.7 an inning, against .6 to .9 without. Still well below hard singles.

## Inside pitches: bail, swing early, or take it

45 innings a row, all three timing levels together, new fielder. Runs per attempt / runs per inning.

| Otherwise swinging for | Take it (never react) | Bail | Swing early |
|---|---|---|---|
| Hard singles | .63 / 10.4 | .46 / 7.6 | .56 / 7.0 |
| Honest mix | .39 / 2.8 | .39 / 3.6 | .45 / 3.5 |

- **With singles, never reacting is best.** A late swing at an inside pitch always died (127 of 127), and each death puts a free runner on with no out.
- **For the mix, the three cannot be told apart** at this sample. Its early and centre swings beat the pitch anyway.
- **Swinging early is a gamble.** Over the singles rows it cleared 30 of 96 and made an out in 42. Perfect timing gave 12 clears and 15 outs from 27.
- **Bailing is safe but passive.** Correction to pass two: I said bailing costs a strike. Of 186 bails, none led to a strikeout, and replaying those innings with free bails changed no score. What it costs is the free runner. Someone who misses more pitches would feel the strike more.
- So making bails free would not help. The incentive to die comes from the forced award, which is Justin's rule and is unchanged.

## Suggested knob

Tried one at a time in a scratch engine copy, not committed. 15 innings each, new fielder, runs per inning at 2 / 4 ticks of error.

| Change | Singles, never react | Singles, bail | Doubles | Triples | Light triples |
|---|---|---|---|---|---|
| None | 13.7 / 9.5 | 10.3 / 6.9 | 2.2 / 2.1 | 2.7 / 4.7 | 5.5 / 4.5 |
| **runnerSpeed 6 to 5** | **4.5 / 3.2** | **3.1 / 1.9** | 2.1 / 2.1 | 2.7 / 4.7 | 5.5 / 4.5 |
| Runner leaves 48 ticks later | 6.3 / 4.2 | 4.5 / 2.6 | 2.1 / 2.1 | 2.7 / 4.7 | 5.5 / 4.5 |
| Runner leaves 24 ticks later | 11.1 / 7.7 | 8.3 / 5.4 | 2.1 / 2.1 | 2.7 / 4.7 | 5.5 / 4.5 |
| Fielder reacts at 24 ticks, not 48 | 9.5 / 5.8 | 6.9 / 4.0 | 2.3 / 1.6 | 2.2 / 2.9 | 7.2 / 5.1 |

I recommend `const runnerSpeed = 5` in `src/engine/index.ts`. The cost is time. At 2 ticks of error the average wait on screen grows by about .26 s for singles, .15 s for doubles and .07 s for triples, and the longest triple race goes from 8.5 to 10.2 simulated seconds. If that drags, the 48-tick later start does most of the same job and adds at most .4 s to any race.

## The fielder

| | Pass two | Now |
|---|---|---|
| Planning time, median | 2.6 ms | .15 ms |
| Planning time, worst of 1,320 calls | 7.2 ms | 2.2 ms |
| First call after loading | 10 to 16 ms | 1.8 to 2.2 ms |
| Outs, unseen seeds 101-120 | 111 of 332 (33.4%) | 115 of 332 (34.6%) |
| Outs, unseen seeds 121-160 | 205 of 638 (32.1%) | 225 of 638 (35.3%) |
| Every two-pin leave, bench | 339 of 540 | 359 of 540 |
| Three-pin leaves, bench | 84 of 168 | 102 of 168 |

- **The live gain is small: 32.6% to 35.1%.** Of 970 races, 87 turned into outs and 63 stopped being outs. That is only just beyond chance. Seeds 101-120 were looked at once during tuning; 121-160 were not.
- **What helped** was one missing effect: a struck pin is carried along with the ball instead of flying straight off the contact. Nine separate fits agreed on about 55%. Allowing .18 m of error, up from .07, also helped on the tuning seeds.
- **Bridge and carom lines are in, but barely matter:** one extra out in 638 live races, none on the bench. The sweep already passes close to most of them.
- **Speed** comes from one shared fan of at most 160 angles instead of 1,150 separate lines, and no allocation while tracing. The planner also runs four times at page load so the slow first call does not land on a pickup. All times are Node on this machine, not a phone.
- **7-10 rule holds on the bench:** side 15 of 15, front and rear 0 of 15. 3-10: front 15, side 0, rear 9 of 15. In pass two the rear figure was 11.
- **There is still headroom.** On the tuning seeds some throw won 93 of 150 cases and the planner finds about 60. It is not told about fallen pins or how fast pins are moving at pickup, which may be part of the gap.

## Every policy

Runs per attempt / runs per inning. New fielder:

| Policy | Perfect | Up to 2 ticks off | Up to 4 ticks off |
|---|---|---|---|
| weak singles | 0.07 / 0.6 ± 0.2 | 0.10 / 0.9 ± 0.3 | 0.09 / 0.8 ± 0.3 |
| weak doubles | 0.10 / 0.4 ± 0.2 | 0.09 / 0.4 ± 0.2 | 0.09 / 0.4 ± 0.2 |
| weak clipped doubles | 0.11 / 0.5 ± 0.2 | 0.11 / 0.5 ± 0.2 | 0.07 / 0.3 ± 0.1 |
| medium singles | 0.16 / 1.7 ± 0.5 | 0.14 / 1.3 ± 0.5 | 0.21 / 2.4 ± 0.5 |
| light triples | 0.39 / 6.8 ± 0.9 | 0.36 / 5.5 ± 0.7 | 0.32 / 4.5 ± 0.8 |
| safe-lean singles | 0.12 / 0.9 ± 0.4 | 0.11 / 0.9 ± 0.3 | 0.08 / 0.6 ± 0.3 |
| safe-lean late singles | 0.27 / 3.7 ± 1.2 | 0.22 / 2.7 ± 1.2 | 0.23 / 3.1 ± 1.2 |
| safe-lean triples | 0.37 / 2.3 ± 0.5 | 0.26 / 1.4 ± 0.4 | 0.22 / 1.2 ± 0.4 |
| hard singles, never react | 0.57 / 7.9 ± 1.5 | 0.70 / 13.7 ± 2.7 | 0.59 / 9.5 ± 2.2 |
| hard singles, bail inside | 0.41 / 5.7 ± 1.2 | 0.52 / 10.3 ± 2.2 | 0.43 / 6.9 ± 1.8 |
| hard doubles | 0.16 / 0.7 ± 0.2 | 0.36 / 2.2 ± 0.7 | 0.36 / 2.1 ± 0.6 |
| hard triples | 0.34 / 2.0 ± 0.5 | 0.40 / 2.7 ± 0.6 | 0.55 / 4.7 ± 1.1 |
| hard homers | 0.56 / 3.8 ± 0.4 | 0.25 / 1.0 ± 0.3 | 0.17 / 0.6 ± 0.2 |
| honest mix, early if inside | 0.33 / 2.1 ± 0.5 | 0.46 / 3.5 ± 0.8 | 0.52 / 4.8 ± 0.8 |
| weak singles, die inside | 0.23 / 2.4 ± 0.7 | 0.25 / 2.7 ± 0.6 | 0.23 / 2.3 ± 0.8 |
| hard doubles, die inside | 0.21 / 1.1 ± 0.4 | 0.39 / 2.8 ± 0.8 | 0.42 / 3.1 ± 1.1 |
| only deaths, bail otherwise | 0.00 / 0.0 ± 0.0 | 0.00 / 0.0 ± 0.0 | 0.00 / 0.0 ± 0.0 |
| honest mix, bail inside* | 0.34 / 2.7 ± 0.6 | 0.41 / 3.9 ± 0.9 | 0.40 / 4.1 ± 0.6 |
| honest mix, never react* | 0.30 / 1.8 ± 0.4 | 0.38 / 2.7 ± 0.8 | 0.47 / 3.8 ± 0.6 |
| hard singles, early if inside* | 0.49 / 5.1 ± 0.7 | 0.62 / 8.7 ± 1.6 | 0.55 / 7.0 ± 1.2 |

Fielder on main at dc664e3:

| Policy | Perfect | Up to 2 ticks off | Up to 4 ticks off |
|---|---|---|---|
| weak singles | 0.07 / 0.6 ± 0.2 | 0.10 / 0.9 ± 0.3 | 0.09 / 0.8 ± 0.3 |
| weak doubles | 0.05 / 0.2 ± 0.1 | 0.08 / 0.3 ± 0.2 | 0.07 / 0.3 ± 0.1 |
| weak clipped doubles | 0.10 / 0.4 ± 0.2 | 0.08 / 0.3 ± 0.2 | 0.05 / 0.2 ± 0.1 |
| medium singles | 0.17 / 1.9 ± 0.4 | 0.15 / 1.5 ± 0.4 | 0.23 / 2.7 ± 0.7 |
| light triples | 0.38 / 6.4 ± 0.9 | 0.39 / 6.3 ± 0.9 | 0.33 / 4.9 ± 0.7 |
| safe-lean singles | 0.10 / 0.8 ± 0.3 | 0.13 / 1.1 ± 0.3 | 0.12 / 1.0 ± 0.4 |
| safe-lean late singles | 0.31 / 5.0 ± 1.3 | 0.22 / 3.0 ± 0.9 | 0.20 / 2.8 ± 0.9 |
| safe-lean triples | 0.37 / 2.3 ± 0.5 | 0.22 / 1.1 ± 0.4 | 0.25 / 1.4 ± 0.5 |
| hard singles, never react | 0.53 / 6.8 ± 1.3 | 0.71 / 14.5 ± 2.9 | 0.58 / 9.3 ± 1.8 |
| hard singles, bail inside | 0.36 / 4.7 ± 1.0 | 0.54 / 11.0 ± 2.3 | 0.42 / 6.7 ± 1.4 |
| hard doubles | 0.27 / 1.4 ± 0.3 | 0.33 / 2.0 ± 0.5 | 0.36 / 2.2 ± 0.7 |
| hard triples | 0.43 / 3.0 ± 0.5 | 0.48 / 3.6 ± 0.6 | 0.51 / 4.1 ± 0.8 |
| hard homers | 0.56 / 3.8 ± 0.4 | 0.25 / 1.0 ± 0.3 | 0.17 / 0.6 ± 0.2 |
| honest mix, early if inside | 0.38 / 2.5 ± 0.6 | 0.53 / 4.7 ± 1.1 | 0.50 / 4.5 ± 0.9 |
| weak singles, die inside | 0.23 / 2.4 ± 0.7 | 0.25 / 2.7 ± 0.6 | 0.23 / 2.3 ± 0.8 |
| hard doubles, die inside | 0.29 / 1.8 ± 0.4 | 0.35 / 2.4 ± 0.6 | 0.42 / 3.1 ± 1.0 |
| only deaths, bail otherwise | 0.00 / 0.0 ± 0.0 | 0.00 / 0.0 ± 0.0 | 0.00 / 0.0 ± 0.0 |
| honest mix, bail inside* | 0.40 / 3.4 ± 0.8 | 0.46 / 4.9 ± 1.4 | 0.42 / 4.5 ± 0.8 |
| honest mix, never react* | 0.35 / 2.3 ± 0.6 | 0.53 / 4.6 ± 1.3 | 0.45 / 3.5 ± 0.7 |
| hard singles, early if inside* | 0.50 / 5.2 ± 0.7 | 0.67 / 10.9 ± 2.0 | 0.55 / 7.4 ± 1.4 |

## Reproduce

```
npm run balance -- --only policies --innings 15 --miss 2 --policy "hard singles"
npm run balance -- --only search --seeds 16
npm run balance -- --only sweep --seeds 8     # 1,696 attempts, seeds 301-308
npm run balance -- --only bench
```

`--policy` takes part of a name, so policies can run side by side. Add `--out file.json` for every seed, input and timing. The main-fielder and knob tables used scratch scripts that are not committed.
