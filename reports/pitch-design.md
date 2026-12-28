# Pitch personalities

**Everything here is simulated.** No person batted against these pitches and the browser game was not run. Engine studied: 9d3c334. `src/pitches.ts` is not wired in, and `src/engine/index.ts` is untouched.

## Recommendation

**Hold. Do not wire this into scoring yet.** The full version makes leaves more varied, but it lowers scoring for full-lean swings and does not reliably add splits. The honest mix with perfect timing drops from 4.1 runs an inning to 2.1.

- **What works:** contact timing is unchanged, old seeds play identically, and there are fewer identical racks.
- **What blocks it:** hooks turn some strikes into partial hits, so batters score less. Light triples, already the best-scoring policy at every timing level, do not clearly change, so their lead grows.
- **Next step:** win back the lost offense (for example, drop the hooks' .97 power or raise full-lean speed slightly), then repeat the innings table below.

If only the look of the pitches is wanted, the path alone left hits, misses and leaves about where they were. Its runs per inning were not measured.

## The pitches

| Kind | Call | Break at the plate | Curve power | Batted speed | Spin |
|---|---|---|---|---|---|
| house | House shot | up to ±.12 m (as now) | 2 | 1 | 0 |
| left-hook | Left hook | -.18 to -.26 m | 2.6 | .97 | .1 rad per metre of break |
| right-hook | Right hook | +.18 to +.26 m | 2.6 | .97 | .1 rad per metre of break |
| heavy | Heavy 16-lb | up to ±.06 m | 2 | 1.06 | 0 |
| inside | Inside brushback | -.61 m (as now) | 2 | 1 | 0 |

- Every pitch rolls at the original speed and has z = 0 at `CONTACT`.
- `seed % 5 === 0` is always inside. Other live seeds split evenly between the other four kinds.
- **Visibility:** projected through the game's pitch camera at 1440x900, a hook ends 16 to 18 px off centre, against a 60 px ball. On a 390x844 phone it is 9 to 11 px against 35. That is subtle. Whether players notice it is untested.

**Seeds 1 to 1000 keep the original pitches.** That protects `?seed=1`, the tests and the lab's sweep from seed 301. The cost is that a replay link with a low seed never shows a hook or a heavy ball, so use a seed above 1000 to demonstrate them. Normal play draws from 1 to 999,999,999, so it almost never lands in the protected range. To see variety everywhere, lower `SHOWCASE_MAX`, but expect old fixtures to change.

## Leaves

Four swings (hard single, hard double, hard triple, light triple), each at 0, 2 and 4 ticks of maximum release error. Same 300 live seeds in every row, inside pitches left out: 3,600 plays a row. ± is one standard error of the difference from the current game, resampled by seed.

| Version | Different leaves | Entropy (bits) | Two hits leave the same rack | Splits | Strikes | Pins felled |
|---|---|---|---|---|---|---|
| Current | 100 | 4.45 | 10.6% | 2.0% | 26.3% | 6.44 |
| Path only | 102 ± 4 | 4.45 ± .04 | 10.6% ± .4 | 1.6% ± .4 | 26.1% ± .7 | 6.46 ± .02 |
| Path and power | 108 ± 4 | 4.56 ± .04 | 10.0% ± .4 | 1.7% ± .4 | 25.4% ± .8 | 6.36 ± .03 |
| **Path, power, spin .1 (this module)** | **115 ± 4** | **4.68 ± .05** | **8.7% ± .5** | **2.3% ± .4** | **22.5% ± 1.0** | **6.06 ± .06** |
| Path, power, spin .2 | 110 ± 4 | 4.62 ± .06 | 8.2% ± .5 | 1.4% ± .3 | 20.0% ± 1.1 | 5.62 ± .09 |

- **The hook path does nothing by itself.** `launch` aims at the rack centre from wherever the ball is, so a .22 m break is corrected away. That is why the module has a `spin` value.
- **More variety, not clearly more splits.** The split change (2.0% to 2.3%) is within noise.
- A leave is the set of pins standing at pickup; a strike counts as one leave. A split here means the head pin is down and the standing pins are not all neighbours.

## Whiffs and misses

Contact depends only on the release tick, never on where the ball is, so **no pitch can change the whiff rate**. It was 0% in every row, because these swings stay inside the window. Whether a hook tricks a real player into mistiming is untested.

| Fouls and balls that miss every rack | Current | This module |
|---|---|---|
| Perfect timing | 11.1% | 11.6% ± .2 |
| Up to 2 ticks off | 11.8% | 12.1% ± .4 |
| Up to 4 ticks off | 17.6% | 18.3% ± .7 |

Any increase is small. At spin .2 it reaches 21.2% for a sloppy hand, which is why .1 was chosen.

## Runs per inning

36 innings a cell from seed 10001, same starting seeds for both versions. ± is one standard error; the last column is the paired difference. Gaps under about twice that are not reliable on their own. The three timing levels share seeds, so they are not independent.

| Policy | Ticks off | Current | This module | Change |
|---|---|---|---|---|
| Hard singles, never react | 0 | 2.4 ± .5 | 2.7 ± .6 | +.3 ± .8 |
| | 2 | 4.6 ± .8 | 3.2 ± .5 | -1.4 ± .8 |
| | 4 | 2.8 ± .5 | 2.5 ± .6 | -.3 ± .7 |
| Hard singles, bail inside | 0 | 1.5 ± .3 | 1.8 ± .5 | +.3 ± .6 |
| | 2 | 3.2 ± .6 | 2.0 ± .4 | -1.2 ± .6 |
| | 4 | 1.7 ± .3 | 1.5 ± .4 | -.3 ± .5 |
| Hard doubles | 0 | 4.1 ± .6 | 3.2 ± .5 | -.9 ± .7 |
| | 2 | 3.0 ± .5 | 2.6 ± .4 | -.5 ± .5 |
| | 4 | 2.6 ± .4 | 1.8 ± .3 | -.9 ± .5 |
| Hard triples | 0 | 2.8 ± .4 | 2.2 ± .4 | -.6 ± .4 |
| | 2 | 2.8 ± .4 | 2.3 ± .4 | -.6 ± .5 |
| | 4 | 3.5 ± .5 | 2.8 ± .5 | -.6 ± .6 |
| Hard homers | 0 | 3.9 ± .2 | 3.5 ± .4 | -.4 ± .4 |
| | 2 | 1.0 ± .1 | .7 ± .1 | -.3 ± .1 |
| | 4 | .5 ± .1 | .4 ± .1 | -.2 ± .1 |
| Honest mix, early if inside | 0 | 4.1 ± .6 | 2.1 ± .3 | **-2.1 ± .6** |
| | 2 | 3.0 ± .4 | 2.1 ± .4 | -.9 ± .5 |
| | 4 | 3.2 ± .4 | 2.3 ± .5 | -.9 ± .6 |
| Light triples | 0 | 4.8 ± .6 | 5.4 ± .5 | +.6 ± .4 |
| | 2 | 4.9 ± .6 | 5.4 ± .4 | +.5 ± .6 |
| | 4 | 5.6 ± .7 | 5.3 ± .6 | -.2 ± .5 |

Most single cells are within noise, but 16 of the 18 full-lean cells fall. No inning hit the 60-pitch cap or timed out, so the heavy ball does not cause endless homers.

## Wiring it in, once tuned

These edits to `src/engine/index.ts` are what the module rows above measured:

```ts
import {pitchProfile, type PitchProfile} from '../pitches'

// launch: take the profile, add its spin to the angle, scale the speed
function launch(frame:Frame, variation:number, profile:PitchProfile){
    + (batAngle(frame.tick)-lane*Math.PI/4)*(.55+.05*Math.abs(error)) + deflection + profile.spin
  const speed = (12+frame.lean*(18+12*Math.max(0,1-Math.abs(offset)/6)))*(1-.025*Math.abs(error))*profile.powerScale

// createSimulation: replaces the pitchX line
  const profile = pitchProfile(seed)

// pitch(): replaces the ball, ballVel and launch lines
    frame.ball = profile.positionAt(t)
    frame.ballVel = profile.velocityAt(t)
        const velocity = launch(frame,variation,profile)
```

- With these edits, 80 plays on seeds 1 to 20 gave exactly the same result and events as the current engine.
- All 63 tests also passed with the edited engine swapped in.
- `main.ts` can show the call with `pitchProfile(seed).label`. No contract change is needed.
- A heavier bat crack is not included. The contact event reports lean only, so the audio would need to read `powerScale`.

## Repeating this

The runner was a scratch file and is not committed. It passed a patched `replay` to `attempt` and `playInning` in `src/balance.ts`. Innings started at seeds 10001 + 60i for i = 0 to 35. Leaves used the first 300 seeds from 100001 that are not multiples of 5, with charge/offset of 150/17, 150/0, 150/-18 and 43/-20, and the lab's own release error formula.
