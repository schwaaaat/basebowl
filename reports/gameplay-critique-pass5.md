# Dead Ball League • Pass 5 playtest

**Keep the swing. Give the player a reason to take a different one.** My best moment was leaving two pins at second. I could see exactly what the defense had to do, and suddenly I was cheering for a terrible bowling shot. My worst was hitting a two-run homer. I had aimed at an unmarked stretch of gray, lost the ball in flight, then been congratulated for something the interface taught me to avoid.

## What I played

I built 09deb49 and played the offline file in headless Chrome 159 with WebGL2. I used Playwright keyboard input at 1280×800 and touch input at 390×844 and 844×390. I controlled animation frames to compare identical releases. These are visual and input observations. The run doesn't measure human reaction time, real phone performance or audio feel.

| Reproduce from a fresh URL, holding from the start | What the baseline showed |
|---|---|
| Seed 1, release 178 | The 2–10 split and the leave diagram agree. Two isolated golden pins make a terrific target. The spare card says the throw is underway well before I can see the ball coming back. Safe at second. |
| Seed 13, release 197, press again at simulation tick 550 | The next tick starts a perfect dive. The cyan marker, runner and pins stack up in the same sight line. Then the verdict lands on the runner's legs. Safe at first. |
| Seed 1, consecutive releases 162, 199, 171 | All ten at third, then a scoring single, then a two-run homer. Roughly 605 ms after the third release I see turf and two racks, with only a shadow to suggest where the ball went. It reappears high against the crowd. |
| Continue with 80, then hold to 200 on seed 5, then repeat 80 | The empty plate and cap sell the death. The posthumous runner and final memorial make it stick. The landscape inning card nearly touches the board even with just one death. |

## Where the next hour of play is won

1. **Teach the gamble before the swing.** The fast approach and slower final read are excellent. Keep the same release clock. The three lane centers have marks, but the two lift peaks look like dead space. Put gold diamonds at 171 and 189, explain full lean, and leave the last release and its lane on the rail. A player should be able to move one tick on purpose.
2. **Keep the ball in the story.** The old camera chose a nearby rack even on a towering drive. Track rising shots from launch. For a spare, show the approach, then tighten on the actual standing wood. Get off the runner's axis for a slide. A closer shot earns its keep only if I can still judge which arrived first.
3. **Make the important beats distinct.** A graze and a flush hit used the same freeze. Give full contact a few extra milliseconds. Call the leave as it changes during the return. On the 178 swing the 2–10 forms after release. Keep the death quiet and let the cap do the talking.
4. **Replace repeated instructions with decisions.** Read the defense and pitch before committing. Show the exact last release alongside the next attempt. The old 380 ms post-flight input guard could swallow an intentional hold. Accept a fresh press immediately. Preserve the verdict until that press.

The sequence above is a showcase, not evidence of a balance fix. More visible homer targets may change shot selection. Measure that against runs per attempt and new-player accuracy before changing the launch model.

## Second viewing

I repeated the sequences at all three sizes. At the same 605 ms sample the ball is now visible above the field. The 2–10 call follows the late pinfall, and the camera stays inside the foul line for the slide. The landscape replay button initially intercepted my next press at (180, 305). Moving the verdict up let the same touch sequence finish with three runs on all three layouts.

The pitch clock is unchanged. Contact holds for 55 ms, rising to 73 ms on a full-power perfect hit. A separate canvas run confirmed that a fresh hold on the result frame advanced to seed 2, kept the 162 mark and put the needle on the first diamond at 171.

Free play requests a shift toward the last rack attacked. Seeded and daily pitches leave that input undefined. The engine in this checkout supplies the inside flag but doesn't yet apply shifts or report pitch zones. The scouting pill defaults to deep center and only announces lateral positioning when the frame confirms it.

Verification passed all 102 unit tests, the production build and 11 Chrome browser tests with no page or console errors. The untracked playtest script and 45 final WebGL screenshots are in this worktree's .local directory. The single-pin and turkey animations weren't individually captured.
