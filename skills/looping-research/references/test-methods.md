# Test methods

After the user approves the checklist, Star-Loop asks the AI for the ways to test it, records them, and then makes the
AI carry them out. Different kinds of tests find different mistakes, so the script wants at least 3 different levels.

## 1. Ask for the methods

Give this to a fresh helper agent when you can (it has no reason to go easy on the work). Otherwise answer it yourself.

> Here is an approved checklist: (points and how each is checked). For every point, give test methods that could prove
> it WRONG. Use at least 3 different levels. For each method give: the level, the exact steps or command, the points it
> covers, what a failure looks like. Prefer a command that ends with an error when the point is not true. Say which points no
> machine can check.

Add each one: `loop-state.mjs method <dir> --level "..." --text "..." --for C1,C2`. Add new methods in later loops when a
report shows a gap.

## 2. Levels to choose from

| Work | Levels |
|---|---|
| Website or app | builds and starts; every link and button works; each animation really runs (compare frames, and check reduced motion); phone, tablet and desktop widths; screenshots next to the reference; browser console has no errors; keyboard and contrast; speed; wrong input |
| Design like a reference | measure the reference first (colours, fonts, spacing, layout, motion), then compare the same measures. Use it as a reference: no copied logos, pictures or text |
| Code | unit; whole flow; edge cases; wrong input; load; security; a second run gives the same result |
| Research | the source says it; a second independent source; search for the opposite; recalculate numbers; date still valid |
| Reverse engineering or rebuilding code | same input gives the same output as the original; edge cases; behaviour that is still unexplained |
| A skill or tool the work needs | it installs; it starts; it does the exact job on a small real example |

## 3. "Is it really new?"

For an innovative idea, "new" means: nobody has it working in practice. Never decide this from memory.

1. Search products, GitHub, patents and papers, each as its own method, with several wordings.
2. For the closest matches, open them and write what they do and how the idea differs.
3. Result:
   - it works somewhere already: NOT new. The point fails. Change the idea in the next loop.
   - only described in papers: say "described in papers, not found in practice" and name the papers.
   - nothing found: say "not found in these searches (list them, with the date)". A search cannot prove that nobody has it.

## 4. Finding a free, unusual domain name

1. Make many names, then drop the ones that are common words or sound like a known brand (search each one).
2. Prove that each finalist is free: `loop-state.mjs run <dir> M1 -- node <this-skill>/scripts/check-domain.mjs name.com`.
   It asks the registry. "unknown" is not "free".
3. Search the name for companies, apps and trademarks. Free to register does not mean safe to use as a brand.
4. Run `recheck` just before the final report: a free name can be taken any minute. Never buy a name; the user does that.

## 5. Record the proof

- A machine can check it: `run` (the script runs the command itself) or `source` (the script opens the page itself).
  Check once that the command fails when the point is false. A test that cannot fail proves nothing.
- Only a judgement is possible (for example "looks calm"): `result`, with a screenshot or finding as evidence. It is shown
  as a judgement, and the independent reviewer has to agree.
- It fails: write that down with the real result. Fix the work, not the test.
- The script cannot open any site, but the browser can: you are probably behind a proxy. Set `NODE_USE_ENV_PROXY=1` (newer Node versions) and
  run the check again. A check that could not run is never a pass.
