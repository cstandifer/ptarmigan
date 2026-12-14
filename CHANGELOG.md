# Changelog

What changed and why, in plain language. Newest first. One line per change; the git commit has the details.

## 2026-12-14
- The keys line at the bottom of the screen now names Y for the year slider.
- For the demo: Y shows the year controls (pause and the year slider) under the year, top left; they are no longer inside the About drawer. The text tags floating on the forest limit lines after today are off (`limitTagsOnGround` in `web/src/config.js`); the About drawer still names each line and its status. The cards at the top right (forest, scrub, paths and tracks, and the lines after today, each with its status) moved off the main screen into the About drawer, under "What the ground shows this year"; the bottom line still says gaps are filled with labelled assumptions. Scrolling the About drawer or the map no longer zooms the scene.
- Fix: the near ground did not draw on graphics cards that allow 16 textures per material (it showed as flat sky colour, with grass and stones floating on it). The trails layer had pushed the ground material to 19. The five trail maps are now packed into one texture (`trailAtlas` in `web/src/trails.js`), which brings the ground to 15. The look is unchanged.

## 2026-12-13
- Everything merged into main for the Dec 14 final: paths and tracks by year with rocky treads and trail colours (branch `trails`), the sky with clouds and valley cloud banks (`sky`), Blender buildings, ski lifts, cows with bells and Indy the herding dog by year (`year-layers`), and the hen's hop, flight and glide with rocks judged at her feet (`jump-anim`). On-screen placeholders were replaced with sourced values and labelled assumptions on 2026-12-11 (`placeholders`).
- Buildings block the bird (branch `building-walls`): walls stop her on foot and in flight, she can walk under the eaves, and she cannot land on roofs.
- The year-layers track ribbons are switched off (`drawTracks: false` in `web/src/main.js`): the trails layer draws every path and track.
- README rewritten for the final: what is built, what is not, how it works, how to run it, folders and credits.

## 2026-12-08
- Summer birds (branch `bird-summer`): a hen (the player), a grey cock, a chick and a teen, made in Meshy AI from Caitlin's own photos, then rigged and animated in Blender (`world/source/bird/ptarmigan_game_birds.blend`, exports in `world/exports/bird/`). Hen: 14 clips (idle, walk, peck, freeze, fly, glide, flush, lay, settle/sit/stand on nest, alarm, lead away, turn back); cock: display; chick: 8 clips; teen: 10 clips. Chicks grow from 6.5 to 11 cm, then swap to the teen model, which grows to 20 cm (teen size is a guess).
- `web/src/bird.js`: the new birds load only with review flags (`?bird=new`, `?anim=<clip>`, `?cock=show`, `?chicks=show`); the stand-in bird stays the default. `web/src/main.js`: birds take sun from one direction with soft shadows (sun split into a shadowed part and a fill light).
- The first traced bird is kept out of the repo: it was traced from a web photo that is not ours.

## 2026-12-05
- Snow: near the pass, patches at or above 2,300 m stay snow up close (no grey gravel, grass or stones on them) and lower ones are painted out; farther out, patches below 2,700 m are painted out and pale grey ground on gentler slopes is darkened so it no longer reads as snow. Pale grey blotches on meadow below 2,300 m are painted with the grass around them. The paint now comes only from darker ground nearby, so painted-out patches no longer look like dirty snow (`research/findings/2026-12-07-fill-fix.jpg`). Mountain faces are unchanged. New `world/source/terrain/snow_patches.py` and four pictures in `world/exports/terrain_heights/`. Before/after: `research/findings/2026-12-05-snow-before-after-v2.jpg` (the first try, with toned mountains, is `...-before-after.jpg`).

## 2026-11-29
- Avian review of the Mont Blanc ptarmigan findings (`research/reviews/avian-2026-11-25.md`) with its checker report (`reviews/checks/avian-2026-11-25-check.md`).
- `data/data.json` home ground now says Col de Balme. Decision: numbers with no stated method and general species descriptions stay in the notes, not in `data.json`.

## 2026-11-25
- Research: rock ptarmigan in and around Mont Blanc (`research/findings/2026-11-25-mont-blanc-ptarmigan.md`), sources S57 to S75, Novoa et al. 2014 saved in `research/sources/`.
- Decisions: the bird's world in vertical layers (low ground to watch change, the pass as home, the Tour moraines in late summer), and human changes as time markers that move the bird. Molt left open.

## 2026-11-23
- Class checks from the week 11 kit: `checks/check.mjs` (6 checks, all pass), a `pre-push` hook that blocks pushes with uncommitted work or failing checks, and a GitHub workflow that runs the checks on every push. `.env` added to `.gitignore`; README now has a `## Process and evidence` section over the spike record. Removed leftover `docs/agents-staging/`.
- Branch rule in `CLAUDE.md` and `docs/decisions.md`: big or risky changes go on short branches and merge into main when Caitlin says they are good; small edits go straight to main. Week 11 class kit copied to `course/` (ignored by Git, course material).
- Added working modes (`docs/modes/`) and the standing rule in `CLAUDE.md`: an overview and Caitlin's OK before any work.
- Added seven advisory review seat agents (skeptic, UX researcher, visual designer, accessibility, privacy and ethics, producer, game designer). The experience designer now hands moment-to-moment feel to the game designer.
- Added `docs/decisions.md`, this changelog and `docs/brief-template.md`, so every change is easy to follow.
- Added the experience designer agent.
- Engine developer rules: the scene now loops back to 1850, a visitor picks the future at 2026 (or it alternates), and the timeline is less visible. Pace 5 years per minute. Not built yet.
- `CLAUDE.md`: home ground set to Col de Balme, team table and folder map updated, and a pointer to the decision log. The project paragraph is out of date and marked for Caitlin to rewrite.
- README: proposal, audience, testers, storyboard, spike results and support needs filled in. Tagged `hello-world-week10` for the Nov 23 milestone.
- Spike scene (`web/`): stand-in slope, bird, mountains and glacier; opening zoom-out; trail, hut, refuge; sourced history markers; clock at 5 years per minute. Every height is a placeholder.
- Checker report for the spike: pass, no blockers (`reviews/checks/2026-11-23.md`).
- Research: Col de Balme findings and sources S52 to S55.
