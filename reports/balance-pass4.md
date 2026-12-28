# Balance pass 4: dive, fielder information, early swings

Everything here is simulated, on a scratch copy of the `78d7cd3` engine with `Pin.vel`, `Pickup.fallen` and the proposed dive rules added. No human has played any of it. `±` is one standard error. "Timing error 2" means each swing lands up to 2 ticks (17 ms) off its aim.

## Verdicts

| Question | Answer |
|---|---|
| Dive numbers | **Keep `perfectGain` 20, `earlyPenalty` 14, window 6 to 54.** |
| Does an always-perfect dive break the game? | No. Hard singles gain .5 to 1.2 runs an inning. Doubles and triples do not change. |
| Is the dive useful? | Only at first base. At second and third it almost never decides anything. |
| Light triples: leave alone? | **No.** They belong to a larger problem: early swings that clip the outer edge of the third-base rack. A full swing released 21 ticks early scores 16 to 18 runs an inning with exact timing. |
| Fix for that | Two numbers in `src/engine/index.ts`: foul line **1.24 to 1.12**, and light-swing scatter **`.23*Math.sqrt(1-lean)` to `.41*(1-lean)**.75`**. |

I missed the edge timing in passes 2 to 3B because I tested third base only at 18 ticks early on a full swing. The earlier claim that hard triples sit in balance holds at that timing only.

## 1. Dive

45 innings a cell, seeds from 10001. The no-dive column already includes the stronger fielder from section 2. "Human" is a dive aimed at the middle of the window with a random error.

Runs per inning:

| Swing | Timing error | No dive | Perfect | Human ±20 ticks | Human ±40 ticks | Dive the moment the throw leaves |
|---|---|---|---|---|---|---|
| Hard singles | 0 | 1.4 | 1.9 | 1.9 | 1.6 | 1.3 |
| Hard singles | 2 | 2.5 | 3.7 | 3.7 | 2.8 | 1.8 |
| Hard singles | 4 | 1.7 | 2.3 | 2.3 | 2.0 | 1.5 |
| Hard mix of all three | 0 | 2.9 | 3.4 | 3.4 | 3.3 | 2.9 |
| Hard mix of all three | 2 | 2.6 | 2.7 | 2.7 | 2.6 | 2.5 |
| Hard mix of all three | 4 | 2.7 | 2.8 | 2.8 | 2.8 | 2.6 |
| Hard doubles | 0 / 2 / 4 | 3.5 / 2.8 / 2.0 | same | same | same | same |
| Hard triples | 0 / 2 / 4 | 2.9 / 2.7 / 2.1 | same | same | same | same |
| Light triples | 0 / 2 / 4 | 3.9 / 4.4 / 5.0 | same | same | same | same |

Standard errors are .3 to .6. The same swings are used in every column, so differences between columns are steadier than that.

The requested ±20 error can never leave the 6 to 54 window, so it is always perfect. I added ±40, where 14% of races had an early dive and 11% a late one.

How often a perfect dive turns an out into a safe, over 4,117 races:

| Base | Outs without a dive | Gain 18 | Gain 20 | Gain 24 | Typical out beats the runner by |
|---|---|---|---|---|---|
| First | 479 | 65 (13.6%) | 73 (15.2%) | 80 (16.7%) | 62 ticks (.5 s) |
| Second | 513 | 2 (.4%) | 2 (.4%) | 2 (.4%) | 363 ticks (3 s) |
| Third | 756 | 0 | 0 | 0 | 837 ticks (7 s) |

- **Gain:** 18, 20 and 24 differ by at most .3 runs an inning. 20 is fine.
- **Penalty:** at ±40, 14 ticks cost 7 safe runners against 44 saved, and 20 ticks cost 11. Diving at once costs 27 or 38 and saves none, so 14 already punishes mashing.

### For the engine and shell

1. **Keep the arrival event.** A dive with 6 to 19 ticks left moves the arrival into the past, and `arrival` is only sent when the tick matches exactly. Use `arrivalTick = Math.max(tick, arrivalTick-20)`.
2. **Below 6 ticks is not specified.** I treated it as no dive.
3. **The window is too short to see at second and third.** The shell plays that stretch at 4x, so 48 ticks last .10 s, against .36 s at first. This was true of every second and third base race. Either show the dive prompt only at first, or drop to 1.1x for the last 66 ticks, which adds about .36 s to those races.
4. **Counting saves.** Set `diveSaved` only if the last pin fell between the shortened arrival and the original one. The engine stops counting pins once the play is ruled, so it would have to keep watching for those 20 ticks.

## 2. Fielder

`plan()` now leads moving pins and treats fallen pins as obstacles. Without either field it falls back to the old guess.

Throws that cleared the rack, over real hits:

| Seeds | Pass 3B fielder | New fielder |
|---|---|---|
| 121 to 200 | 514 of 1,216 (42.3%) | 551 of 1,215 (45.3%) |
| 201 to 240, untouched until the end | 243 of 600 (40.5%) | 265 of 600 (44.2%) |
| Both | 757 of 1,816 (41.7%) | **816 of 1,815 (45.0%)** |

163 throws were gained and 104 lost. On seeds 121 to 200, velocity alone gave 523, fallen pins alone 532, and neither 509. **The committed engine sends neither yet, so this gain needs the engine change.**

Planning time in Node on this machine: median .27 ms, 99th percentile .57 ms, worst .82 ms over 2,400 calls. **The very first plan after a page load misses the 2.5 ms target:** 2.1 to 4.2 ms over five fresh processes. A longer warm-up did not help. It happens once and fits in a 16 ms frame. Browsers were not timed.

## 3. Early swings

With bases empty and exact timing, 60 full swings at 21 ticks early gave 40 runners on, 3 outs and 17 that cost only a strike. The ball grazes the outer edge of the rack, which leaves too many pins for one throw.

Runs per inning on fresh seeds from 50001, 30 innings a cell, at timing error 0 / 4:

| Swing (hold, ticks early) | Now | Foul line 1.12 | Foul line and scatter |
|---|---|---|---|
| Full 150, 21 | 16.3 / 4.5 | **.4 / .8** | same as foul line |
| Light 43, 22 | 18.7 / 7.0 | 17.0 / 4.5 | **2.9 / 2.4** |
| Light 43, 20 | 4.4 / 5.3 | 4.2 / 4.6 | **1.2 / 1.6** |
| Medium 72, 21 | 7.4 / 6.7 | 5.6 / 4.6 | **2.8 / 1.7** |
| Full 150, 18 | 2.6 / 2.7 | 2.6 / 2.3 | same as foul line |
| Full 150, centre | 3.3 / 1.9 | 3.3 / 1.9 | same as foul line |
| Full 150, 17 late | 2.2 / 3.7 | 2.2 / 3.6 | same as foul line |

- Scatter is zero at full lean, so it cannot touch full swings.
- At a 130 hold the scatter change alone, at timing error 2, moved singles from 2.2 to 1.9, doubles from 1.9 to 1.5 and triples from 2.3 to 2.5. All are within the noise.
- Light swings to first drop from .5 to .1 runs an inning. They were already the worst choice.
- In the wider scan at timing error 2 the highest cells left were 4.6 (medium, 22 early) and 4.5 (light, 22 early). They came out lower on the fresh seeds, but they are the ones to watch.
- For light triples as pass 3B measured them, the new fielder alone gives 3.9 / 4.7 / 5.2 at timing error 0 / 2 / 4, down from 4.7 / 5.2 / 5.6 on the same 90 innings.

If only one change is wanted, take the foul line. A person cannot hit one exact tick every time, but even at timing error 4 the full-swing edge scores about twice what the others do.

## 4. Box score

`recordPlay` takes `true` as before, or `{bailed, dived, diveSaved}`. `BoxScore` adds `clearStreak`, `bestClearStreak`, `turkeys`, `divesAttempted`, `divesSaved` and `history`. A save counts only with a dive on a safe play.

## Rerunning the dive

Once the engine supports `diveTick`, `diving()` in `src/balance.ts` wraps the real `replay` for `playInning`. The derived results in section 1 matched direct dives in the scratch engine on 253 of 253 plays.

## Not verified

- People: whether the dive is readable, and how accurate their timing is.
- The dive, new pin data and early-swing fix together in the integrated engine or a browser.
- Whether a foul line at 1.12 matches the lines drawn on the park.
