# Sprinting to third

The third-base sprint now peaks at 14 m/s instead of 9.6. Second base stays at 9.6. The sprint window, the 0.4 s ramp and all dive constants are unchanged.

## Why it needed speed

On seeds 1001–1024, outs at third were settled a median 479 ticks after contact. The old sprint arrived at about 715, two seconds late. A dive gains at most 20 ticks, so it could not cover that.

## Results

Each race is paired with the same swing without a sprint, at 95% power and nine releases within six ticks of rack center. "+65" is a sprint 65 ticks after rack contact. The dive is 40 ticks before arrival.

| Outs at third turned safe | Seeds 1001–1024 | 1025–1048 | 1049–1096 | All |
|---|---|---|---|---|
| Old, +65 | 3/70 | 0/75 | 0/153 | 3/298 (1%) |
| New, +90 | 14/70 | 8/75 | 24/153 | 46/298 (15%) |
| New, +65 | 15/70 | 9/75 | 29/153 | 53/298 (18%) |
| New, +65 and dive | 20/70 | 14/75 | 37/153 | 71/298 (24%) |
| New, first legal tick (+38) and dive | 23/70 | 16/75 | 43/153 | 82/298 (28%) |

- Races at +65 decided within 0.15 s, the game's own threshold for a close out, went from 0 to 27 of 573. Within 0.5 s they went from 2 to 90.
- Counting clears, the runner holds third in 72% of these races with a sprint at +65, up from 66%. With the dive it is 74%.
- For comparison, the sprint to second turned 13/59 outs in the tracker's sample and 13/50 on seeds 1025–1048.
- In every reversal the runner arrived before the throw that got them out without a sprint. No safe runner became an out.
- One of 291 clears became a plain safe when sprinting at +38 (seed 1088, offset −20). None did at +65 or +90. See the scoring note below.

I chose the speed on seeds 1025–1048 and confirmed it on 1049–1096. At +65, then with a dive, 13 m/s turned 6 and 8 of 75, 14 m/s turned 9 and 14, and 15 m/s turned 14 and 18.

## Close finishes to try

Lock the arrows at 95% power, release at the offset from the contact tick, and sprint at +65. All of these are outs without the sprint.

| Seed | Offset | With the sprint |
|---|---|---|
| 1031 | −20 | Safe by 3 ticks |
| 1031 | −21 | Out by 7. A dive makes it safe |
| 1056 | −16 | Safe by 2 |
| 1074 | −20 | Safe by 2 |
| 1013 | −22 | Safe by 3 |
| 1054 | −21 | Out by 3 |

## Reproduce

```
node --import tsx tests/sprint-curve.ts 1049 48 3
mkdir -p .local/base && git archive 0936697 src/engine src/bleachers.ts src/contracts.ts | tar -x -C .local/base
node --import tsx tests/sprint-curve.ts 1049 48 3 ../.local/base/src/engine/index.ts
```

`tests/sprint-third.test.ts` freezes ten replays from 0936697: races without a sprint at every base, dives alone, and sprints to second.

## Needs the lead

`tests/sprint.test.ts` line 30 limits every step to the old top speed, so its third-base case fails. With this change both cases pass:

```diff
-        assert.ok(step<.081)
+        assert.ok(step<(base===3?.117:.081))
```

**A fast sprint can cost a clear.** On seed 1088, offset −20, any sprint from +38 to +50 reaches third before the tenth pin counts, and the play ends as safe. From +51 to +68 it stays a clear. The base and runs are the same, but a safe is worth 10 points less in Rack Rush before the multiplier, ends the clear streak that builds turkeys, and does not meet a challenge that asks for a clear. The scoring rules are unchanged. This did not happen with the old sprint in these samples.

## Not verified

- How the faster runner and the longer dive look on screen at third.
- Human reaction times and win rates. These are deterministic samples.
- Runs per inning with sprints in play.
- The full browser suite. Only the two tests that use the sprint were run, and both passed.
