# Ptarmigan

![A 3D map of the Chamonix valley with favorable rock ptarmigan habitat in green, present day](docs/images/ptarmigan-habitat-present-atlas-mont-blanc.gif)

*Map: Atlas Mont-Blanc (CREA Mont-Blanc), used for educational purposes.*

You are a rock ptarmigan above Chamonix, living through what people and a warming climate do to your ground from 1850 to 2100.

Process page for the Hello World final project (SVA MFA Interaction Design, Fall 2026). This is the final version, presented December 14, 2026. Earlier milestones: proposal and spike (Nov 23), prototype on the real Col de Balme ground (Nov 30), dry run (Dec 7).

> Parts marked **Caitlin:** are mine to write. Everything else is drafted from the project files and checked against them.

---

## What this version is

A world you can walk and fly through as a rock ptarmigan hen, at Col de Balme above Chamonix, while a clock runs from 1850 to 2100. The final is the **world**: the ground, and how forest, scrub, paths, buildings, ski lifts, cows and sky change with the years. The game loop on top of it (the hen's daily tasks) is designed but not built.

| | |
|---|---|
| ![The col in 2020: refuge, tracks, cows, scrub](docs/storyboard/final-1-col-2020.jpg) | **The col in 2020.** The refuge with its tables, the vehicle track and the paths, cows, scrub on the slopes. |
| ![The same view in 1900: two inns, narrow paths](docs/storyboard/final-2-col-1900.jpg) | **The same view in 1900.** Two stone inns, narrow foot paths, no vehicle track, no scrub yet. |
| ![A quiet path on turf near the col](docs/storyboard/final-4-path-near-col.jpg) | **A path near the col.** Light brown worn tread with stones, from my own Tour du Mont Blanc photos. |
| ![A forest path with roots and needle litter](docs/storyboard/final-3-forest-path.jpg) | **A forest path lower down.** Dark warm brown soil, roots and pine needle litter where real forest stands that year. |

### Built

| Part | What it does | Where |
|---|---|---|
| Real ground | Col de Balme and the Mont Blanc massif from official elevation data and aerial photos, in three levels of detail. Close up: grass, wildflowers, lichen-crusted stones and rock | `world/exports/terrain.glb`, `web/src/terrain.js`, `ground-detail.js` |
| The clock | 5 years per minute from 1850 to 2100, then loops. At 2026 it stops and asks for a future (strong climate action or business as usual) and picks one itself after about 30 seconds | `web/src/clock.js` |
| Forest and scrub by year | Trees and shrubs stand where the dated forest and scrub maps put them; years between maps change steadily; gaps are labelled assumptions. After today, young trees climb toward a projected forest limit | `web/src/vegetation*.js`, `tree-climb.js`, `timberline.js` |
| Paths and tracks by year | Every path and track in the 8 by 8 km box round the pass, drawn from the year old maps and aerial photos first show it. Narrow foot paths first, the vehicle track to the col from 1992, a busier Tour du Mont Blanc. Stones, slabs, steps and roots on the tread; waymarks, signposts and cairns | `web/src/trails.js`, `trail-rocks.js`, `trail-details.js`, `data/trails*.json` |
| Buildings and lifts by year | The wooden pavilion, the stone inns, today's refuge in three looks (1864, 1952, 2019), cow sheds and the ski lifts, each appearing and going in its year. Ground is levelled under the buildings | `web/src/year-layers.js`, `data/year-layers.json`, `world/exports/buildings/` |
| Cows, bells and Indy | Herds that grow and shrink by era, grazing, chewing and walking round rocks, with bells you hear when close. Indy, a herding dog, watches the col herd and may follow the hen a little way | `web/src/year-layers.js`, `cow-sound.js`, `indy.js`, `world/exports/animals/` |
| People | Mostly traces. Two exceptions: hikers at the refuge tables, and Swiss soldiers on the pass from 1939 to 1945 | `web/src/year-layers.js` |
| The hen | A summer-plumage hen that walks, runs, hops onto low rocks, flies a short way and glides. Rocks block her at their real outline, and building walls stop her on foot and in flight | `web/src/bird.js`, `obstacles.js`, `world/exports/bird/` |
| Sky | Blue sky with drifting clouds and small cloud banks lying in the valleys | `web/src/sky.js` |
| Map | Press M to pick a spot anywhere in the world and drop the bird there | `web/src/map-pick.js` |
| Labels | Every number and every layer says on screen what it rests on (see "How the world tells you what is real") | `web/src/hud.js`, `data/data.json` |

### Not built (known limits)

- **The game loop.** The hen's tasks (find a mate, nest, lead chicks to food, avoid predators and dogs) are designed but there is nothing to do yet except explore. Chick and cock models exist but are not in play.
- **Glaciers and snow by year.** The near glaciers are left out and the far mountains show today's ice in every year (labelled). Snow patches near the pass are a fixed summer look, not data.
- **The 2003 UTMB callout**, a 2100 ending, seasons, weather, molt, and any sound other than the cowbells.
- **Ptarmigan numbers.** No count exists at Col de Balme itself. Nearby records are named by place.
- **Outside expert checks.** The expert agents are research personas, not real experts.
- **Year-layer sources.** Each building, lift and herd entry in `data/year-layers.json` carries its own sources and notes, but those sources are not yet copied into `research/sources-log.md`.
- **Phones and screen readers.** Keyboard and a desktop browser only.

---

## 1. Proposal

Written for the Nov 23 milestone and kept as written. What got built is listed above.

### One-sentence core
You walk one slope as a ptarmigan while 250 years pass, and you feel your ground shrink and change because of what people build, abandon and warm.

### The idea
An explorable 3D world at Col de Balme, a high pass at the head of the Chamonix valley, with the Mont Blanc massif and its glaciers rising beside it (draft setting). Where a record comes from somewhere nearby rather than the pass itself, the scene names the place. You are the bird. A clock runs from 1850, when the Mer de Glace was at its Little Ice Age maximum, to 2100. As it runs, the treeline climbs, snow arrives later and leaves sooner, the glacier beside you pulls back, and people leave their marks: herders' huts and walls, then trails, refuges, crowds of hikers and tents. The main story is human impact (land use, trails, refuges, thru-hiking) together with climate change. The first UTMB in 2003 is called out along the way, as the moment the race arrives on these trails.

### Why this matters to me
As someone who has lived in mountainous places and been fortunate enough to visit places like Mont Blanc, I have begun to notice the changes in the natural world and how we as humans have directly contributed to them. I decided to focus on the Chamonix Valley because it is a very special place for me. I've never felt the level of awe I felt staring up at that towering giant. I have been fortunate enough to visit several times: a surprise first visit in 2019, hiking the Tour du Mont Blanc (TMB) in 2024, and racing OCC in 2025. The valley has felt the rise in popularity of both of those. I see them as things any endurance athlete and lover of the natural world should experience, but I also recognize my own contribution to the degradation of this special place.

My vision is an immersive experience of how the valley has changed over time, for natural and human-caused reasons. In my research I found alarming numbers for the rock ptarmigan. CREA Mont-Blanc projects the bird could lose about 60% of its habitat in the massif by 2050 and over 90% by 2090 (S1). The birds are already declining: the Contamines-Montjoie nature reserve, where the TMB crosses the Col du Bonhomme, reports a marked decline since its counts began in 2008, with 41 adults and no broods in 2025, compared with 5 broods in 2022 (S18). Nearby, in the Italian Alps about 100 km east of Mont Blanc, calling males fell from 7.52 to 2.63 per km² between 1997 and 2012 (Imperio et al. 2013, S46). I focus on that bird in this exploration. I have created agents to help me understand the history, environment and environmental impacts of the area, and I have tasked agents to help me build the experience in Blender and Three.js.

### Who it is for
- Runners of the UTMB
- Hikers of the TMB
- Skiers, including those who do routes like the Haute Route
- Also anyone, to bring awareness

Why: so we can recognize our impact and visualize the changes we've caused through our own action and inaction.

### Who can help test it
- Experience: classmates at the Nov 30 and Dec 7 crits, and runner friends.
- Facts: no outside experts this term. Facts are checked against published sources (checker agent, `reviews/checks/`). The expert agents are research personas, not real validation, so this stays a known limit.

### Core experience (sequence)
| # | Moment | What you see and do | In this version |
|---|---|---|---|
| 0 | Opening | The view starts wide over the massif, then glides down to one slope and one bird. You can zoom back out at any time | Built |
| 1 | 1850 | You arrive as the bird on open alpine ground at the pass, with a wooden pavilion, narrow foot paths and a herd | Built, without the glacier beside you |
| 2 | Living there | You walk your territory and do the bird's daily tasks | Walking, hopping and flying are built. The tasks are not |
| 3 | Time runs | The clock moves on its own and loops. Inns, sheds, lifts and tracks appear, forest and scrub spread, herds grow and shrink | Built |
| 4 | 2003 | A callout marks the first UTMB | Not built. Other dated events do show as one-line notes with "Read more" (for example the 1958 chairlift and the 1992 track) |
| 5 | Today (2026) | The clock pauses and you choose the future | Built |
| 6 | The future | The forest limit and young trees follow the chosen pathway, labelled. One more lift appears as a labelled assumption | Built for forest. Land care on the action path is not |
| 7 | 2100 | An ending | Not built: the clock loops to 1850 |

### How the world tells you what is real
Every value and layer in the scene carries one of these labels, in words, and the viewer can see which is which.

| Label | Meaning |
|---|---|
| measured | Observed in a published record or map |
| reconstructed | Rebuilt by scientists or map makers from old maps, tree rings, paintings or texts (source named) |
| projected | From a climate model, with emissions pathway and study named |
| scenario | A possible future built from real precedents, shown as "a possible future" |
| assumption | Our own estimate where no data exists, derived from the data we have, with its basis in a note |
| missing | Not found, shown as unknown |

---

## 2. How it works

### Components map
```mermaid
flowchart LR
  R[research/\nfindings + sources log] --> E[Agent reviews\navian, forest, history, trails]
  E --> D[data/\ndata.json, year-layers.json, trails.json\nevery value + its label]
  G[Official map data\nIGN, swisstopo, Copernicus, OSM] --> T[world/source\nGDAL, Python + Blender scripts]
  M[Meshy AI + Blender\nbird, cows, dog, buildings] --> B
  T --> B[world/exports\nterrain, height grids, forest and trail maps, models]
  B --> W[web/ Three.js scene]
  D --> W
  C[jsDelivr CDN\nThree.js 0.160] --> W
  W --> P((Player\nwalks, flies, zooms, chooses a future))
  P -->|keys, zoom, map pick, chosen future| W
```

| Part | Tool | Data or state | Who |
|---|---|---|---|
| Terrain | GDAL, Python, Blender, glTF | `world/exports/terrain.glb` and `terrain_heights/`, built by `world/source/terrain/` (run order in its README) | world-builder work, Caitlin approves |
| Bird, cows, dog | Meshy AI from my photos, then Blender | `world/exports/bird/`, `world/exports/animals/` | Caitlin made the Meshy models; Claude rigged and animated |
| Buildings | Blender | `world/exports/buildings/`, working files in `world/source/buildings/` | Claude built from maps, engravings and reference photos; Caitlin approved the look |
| Every number the scene uses | JSON | `data/data.json` (format in `data/README.md`), `data/year-layers.json`, `data/trails*.json` | data-scientist agent and the layer threads |
| Scene, walking, flight, camera, clock, choice | Three.js | current year, bird position, chosen future, clock running or paused | engine-developer agent |
| Facts and sources | Markdown | `research/findings/`, `research/sources-log.md` | researcher agent; avian, environment, forest, history and trail agents review |
| Checks | Node, Markdown | `checks/check.mjs`, `reviews/` | checker and code-reviewer agents |

### System map (where each piece runs)
Two lanes: I direct Claude to build on my Mac, with my OK at every commit, merge, push and tag; players only touch the finished game, and no AI model runs while someone plays. The starred box is the key interaction. Thick arrows are my approval gates; the dotted box is not set up.

```mermaid
flowchart LR
  subgraph Build[Build lane: Claude runs only here, while building]
    direction LR
    YOU[You, Caitlin\ndirect, decide, approve\nin the Claude app] -->|you direct| CP[Claude project\ncoordinator and threads\nagents draft and review]
    CP -->|Remote Control| SES[Session on my Mac\nClaude Code, local tools\nGDAL, Blender, Chrome]
    SES -->|edits files, runs scripts| DIR[~/Desktop/ptarmigan\ncode, data, terrain files\none branch per feature]
    DIR ==>|commit and merge, my OK| CHK[Pre-push check\nchecks/check.mjs\nstops a failing push]
    CHK ==>|push and tag, my OK| GH[GitHub\nmain\ntag hello-world-final]
  end
  subgraph Play[Play lane: no Claude, no accounts, nothing saved]
    direction LR
    PL[Player\nwalks and flies as the bird] -->|keys, zoom, M, B, choice| GAME[★ The game, in a browser\nkey interaction: move through the land\nwhile the years change it]
    SRV[Local server\npython3 -m http.server] -->|serves files| GAME
    CDN[jsDelivr CDN\nThree.js 0.160, Draco] -->|loads Three.js| GAME
    HOST[Online hosting\nnot set up: runs from my Mac]
  end
  style HOST stroke-dasharray: 5 5
  style GAME stroke-width:3px
```

### Source provenance
Every number comes from a logged source (296 entries in `research/sources-log.md`) or is labelled `assumption` or `missing`. Main sources:

| Layer | Source | Years |
|---|---|---|
| Terrain and aerial photos | IGN RGE ALTI, LiDAR HD and BD ORTHO; swisstopo swissALTI3D and SWISSIMAGE; Copernicus GLO-30; OpenStreetMap outlines; white patches edited by `snow_patches.py` (look choice) | photos flown 2017 to 2025 |
| Forest and scrub | IGN État-major map and BD Forêt, OCS GE; swisstopo Siegfried map and swissTLM3D; Swiss Arealstatistik; FOEN timberline model and canopy heights | 1863 to 2023, projection to 2099 |
| Paths and tracks | OpenStreetMap ways and Tour du Mont Blanc relations; IGN and swisstopo aerial photos and old map editions for dating; trail building and erosion literature | 1863 to 2025 |
| Buildings, lifts, herds | Old guidebooks and engravings, Swiss and French map editions, IGN BD TOPO, photos | 1850 to 2026 |
| Ptarmigan | CREA Mont-Blanc projection, Swiss elevation studies, Imperio et al. 2013, reserve counts | about 1984 to 2090 |
| Futures | FOEN upper timberline model (RCP2.6 and RCP8.5); published treeline climb rates | to 2100 |

Known gaps: no treeline or habitat reconstruction for Mont Blanc before the 1950s; the 1863 forest map has a position error of tens of metres, so the rise of the top edge of the forest is unclear; no dated plans for ski piste earthworks at the col; paths narrower than the photos can show are dated by assumption.

### Resource needs
- Terrain: built on my Mac from IGN, swisstopo and Copernicus elevation data and aerial photos (about 5 GB of raw downloads, kept out of git). Three levels of detail: 2 m near the pass, 10 m for the home slopes, 40 m for the far massif.
- Blender, Python with GDAL, Node 22 for the checks, and a browser.
- Meshy AI (Pro plan, paid) for the bird, cow and dog base models. Nothing paid runs in the game.
- **Caitlin:** anything else (time, help, hardware).

---

## Process and evidence

Where the record lives:

| To see | Open |
|---|---|
| Every decision and my reason for it | `docs/decisions.md` |
| What changed, by date | `CHANGELOG.md` and the git history (one branch per feature, merged into main) |
| Research notes and agent reviews | `research/findings/`, `research/reviews/` |
| Checker and code review reports | `reviews/` |
| The spike in full | `docs/spike.md` |

### Reflection (dry run, Dec 7, and final, Dec 14)

**Caitlin:** I think I though character and world building would be a more linear experience but in working with Claude, I still find it a bit unpredictable. Sometimes outputs exceed my expectations and other times I’m hitting my head against the wall to get a character or interaction right. It’ll be interesting to see how this continues to evolve.

**Caitlin, still open:** my reasons for the trail decisions (all paths in the world, details like waymarks and cairns, the colour change) in `docs/decisions.md`. Left open because I may still continue to build on it.

### 3. Small experiment (spike)

Full record: [`docs/spike.md`](docs/spike.md)

| | |
|---|---|
| Question | Does walking a ptarmigan through a shrinking world feel more personal than seeing the same change on a chart? |
| Why this is the riskiest unknown | The whole project rests on embodiment doing something a chart cannot. If it doesn't, a data visualization would be the better form. |
| Prediction (written before trying) | I actually had no idea it was going to make a scene. But had I known that, I had an image of a much more flat slope with the mountains rising above it. I expected it below the glacier. I expected there to be trails built and things like refuges appearing. |
| Setup | Three.js scene with a stand-in slope and bird, keyboard walking, and a clock from 1850 to 2100 (5 years per minute, scrubbable, choice at 2026) that moves treeline, snow and the habitat band. An opening glide and a zoom-out (scroll or Z) show a code-made, labeled stand-in Mont Blanc range with the slope below a glacier. A first human-impact layer: a trail that goes single, widened, braided, or restored (as "a possible future"), a stand-in herder's hut and refuge with no people, and sourced history markers (1821, 1852, 1860, 1901, 1950 to 1952, 2027 planned). All values are placeholders, labeled on screen. Only the checker agent ran (labels and placeholders): passed with no blockers, report in `reviews/checks/2026-11-23.md`. |
| Actual result | Surprise of something being already interactive. The scene above was very weird to me - I have no idea what is receding. The edge of the world runoff was also strange. |
| Prediction, round 2 (zoom-out and human layer, written before trying) | I predict a view across the valley - and as time passes and you zoom out you can also see those changes. Well. I don't predict, but that's what I am envisioning eventually. After the first render I saw, I don't expect anything detailed - I did not give it any reference images and we will do the real world building in Blender. I expect the bird to move the same as before and the trees to be the same. I hope to see paths and refuges appear as we talked about before. |
| Actual result, round 2 | Better than expected! Definitely needs some work, but I liked the points in history along the way. It is still very steep but better. |
| What it did and did not establish | The spike did show a visible change. It's slow enough if you are in the experience but I think the timeline being so obvious makes you just want to scrub it rather than experience it - so I would want that to be a less obvious interaction. |
| Next decision | Yeah flattening the slope is a big one I'd like to see - where he's more on top of a pass with the mountain rising further beside him. The change needs to be more realistic. And I would like to consider little tasks for the ptarmigan in the experience (or daily things they do) and how the changes make those tasks harder and harder as time passes. |
| Still uncertain | clarity: it was a strange color choice so I wasn't sure what the spike was trying to show as receding.<br>pacing: I want it to be an experience you get into as a bird but the changes to be subtle<br>terrain: flatter is easier to view on a screen but also better to create a scene.<br>realism: that gets better with changes we will make in Blender and Three.js, so I am not worried.<br>tasks: we will see if that matters. I have to see it and interact with it to have an opinion on that.<br>data vs view: we will see!<br>World's edge: I think a good way around this is an inversion, which the region is known for! |

### Storyboard from the spike (Nov 23)
Screenshots of the spike scene, in order. Everything shown was a stand-in: code-made slope, bird and mountains. Kept as the starting point.

| | |
|---|---|
| ![Wide opening over the stand-in Mont Blanc range](docs/storyboard/1-opening-1850.png) | **1. Opening, 1850.** A wide view of the range with your slope below the glacier. A red marker shows where you are, then the camera glides down to the bird. |
| ![The bird on its slope in 1850](docs/storyboard/2-bird-1850.png) | **2. You are the bird, 1850.** Forest below you, your habitat band (amber) above, a single narrow trail. |
| ![1951 with the Tour du Mont Blanc marker](docs/storyboard/3-tmb-1951.png) | **3. People arrive, 1951.** History markers appear as the clock passes, here the Tour du Mont Blanc being waymarked (S24). |
| ![The future choice at 2026](docs/storyboard/4-choice-2026.png) | **4. Today, 2026.** The trees have reached you and the trail is braided. The clock stops: you choose a future. |
| ![Wide view in 2100, business as usual](docs/storyboard/5-wide-2100.png) | **5. 2100, business as usual.** Pulled back to the whole range: forest has climbed over your old ground and the band has shrunk toward the top. |

### Prototype (Nov 30)
Screenshots of the first build on the real ground, with a stand-in bird.

| | |
|---|---|
| ![Wide view over Col de Balme to Mont Blanc, 1852](docs/storyboard/prototype-1-wide.png) | **Wide view.** Real elevation and aerial photos. A one-line history note appears as the clock passes a dated event, with "Read more". |
| ![Close behind the bird with the habitat band on](docs/storyboard/prototype-2-bird-band.png) | **As the bird.** The year and your height sit in the corner. Press B to show your habitat band close up; a key explains it. |
| ![The About drawer open](docs/storyboard/prototype-3-about.png) | **About this scene.** What is real, this year's numbers with their labels, history so far with sources, demo year controls and credits. |

**Caitlin:** prototype prediction, what happened with the tester, and what you take from it.

---

## 4. Handoff

### Source and version
- Repo: https://github.com/cstandifer/ptarmigan. This version is tagged `hello-world-final` (the world, 2026-12-14): https://github.com/cstandifer/ptarmigan/tree/hello-world-final
- Earlier tags: `hello-world-week12` (dry run, Dec 7), `hello-world-week11` (prototype, Nov 30), `hello-world-week10` (proposal and spike, Nov 23).
- Plain files, no build step: `web/index.html` plus `web/src/*.js` (one job per file). Three.js 0.160.0, pinned from jsDelivr through an import map.
- Data: `data/data.json` holds values from real maps and surveys; where none exist, each value is a labelled assumption with its basis in its note. `data/year-layers.json` and `data/trails*.json` hold the dated layers.

### How to run it
1. In Terminal: `cd ~/Desktop/ptarmigan` (or the folder you cloned into)
2. Run `python3 -m http.server 8000`
3. Open http://localhost:8000/web/ in Chrome or Safari on a computer. It must be served this way because it loads data files and the terrain. It needs internet on every load, for Three.js. The first load pulls about 100 MB of terrain and models, so give it a minute.
4. Press Control+C in Terminal to stop.

| Control | Does |
|---|---|
| Arrows or WASD | Walk and turn |
| Shift | Run |
| Space | Tap to hop, hold to fly a short way, release to glide down |
| Mouse wheel or Z | Zoom out to the wide view and back |
| M or "Map" | Pick a spot on the map and drop the bird there |
| B or "Show habitat band" | Keep the habitat band visible close up |
| "About this scene" | Open the drawer: what is real, numbers and labels, history, credits |
| Escape | Close the drawer or the map |
| P | Pause or resume the clock (hidden demo key) |
| Y | Show or hide the year controls under the year, top left: pause, and a slider to jump to any year (named in the keys line on screen) |

The clock runs 5 years per minute, pauses at 2026 for "Strong climate action" or "Business as usual" (picking one after about 30 seconds if nobody does), and loops from 2100 back to 1850. To check the project: `node checks/check.mjs` (6 checks; also run before every push and on GitHub). Full file map: `web/README.md`.

### How to inspect
| To see | Open |
|---|---|
| Every number and its label | `data/data.json`, format in `data/README.md` and `data/methods.md` |
| Buildings, lifts, herds and people by year | `data/year-layers.json` |
| Paths and tracks by year, and what each date rests on | `data/trails.json`, `research/findings/2026-12-12-trails.md` |
| Where each fact came from | `research/sources-log.md` |
| Rules every agent follows | `CLAUDE.md` |

### Folders
| Folder | What |
|---|---|
| `web/` | The Three.js scene: `index.html`, `style.css`, `src/` |
| `data/` | Data files the scene reads, their format, and the scripts that build them |
| `world/` | `source/` (terrain, bird, building, animal and tree working files and scripts), `exports/` (what the scene loads), `audio/` (cowbells) |
| `research/` | Findings, agent reviews, sources log |
| `reviews/` | Checker and code reviewer reports |
| `docs/` | Decisions, spike write-up, working modes, storyboard images |
| `reference/` | Credits for reference photos (the photos themselves stay out of git) |
| `checks/`, `hooks/`, `.github/` | The 6 class checks, the pre-push hook that runs them, and the GitHub workflow that runs them on every push |
| `.claude/` | The agent definitions Claude Code reads |

### Human roles
- **Caitlin Standifer:** director. Owns the story, the look, the voice and every approval. Writes the prediction, observations and personal sections. Approves every commit, merge, push and tag.
- Real-world fact checking (for example CREA Mont-Blanc in Chamonix) is a human step. Not done this term for lack of time; a known limit.

### Support needs
**Caitlin:** Catching blind spots on what I am designing. I have reviewers and agents, but am I missing anything? Are there ways to prompt the design to make it more efficient and accurate the first time around? And to make all changes after that cleaner, so any human could look at them and understand the changes I ask for?

### AI role and credits
AI helped develop the software, the research and some of the models. No AI model runs inside the experience.

- **Claude (Anthropic)** via Claude Code and Claude projects: planning, research, drafts of docs and code, Blender rigging, animation and buildings.
- **Meshy AI:** base 3D models of the birds, cows and dog, generated from my own photos.
- Twenty agents defined in `.claude/agents/`. Builders and researchers: researcher, avian-expert, environmental-scientist, historian, geologist, forest-ecologist, trail-expert, data-scientist, world-builder, engine-developer, experience-designer, checker, code-reviewer. Advisory review seats adapted from the Hello World agent library (read only): skeptic, ux-researcher, visual-designer, accessibility-advocate, privacy-ethics-officer, producer, game-designer. The expert agents are **research personas, not real experts**. Their reviews are not expert validation.
- Agents propose and build. Creative decisions and approvals are mine.

### Source credits
All sources, links, access dates and licenses: `research/sources-log.md`. Papers are cited for facts and numbers only; no text is copied. Conceptual reference: James Bridle, *Ways of Being* (2022).

Bird models: Meshy AI (Pro plan) from Caitlin's own photos; rigged and animated by Claude in Blender. Files: `world/exports/bird/` (hen, cock, chick, teen), source `world/source/bird/ptarmigan_game_birds.blend`.

Cows and Indy the dog: Meshy AI (Pro plan) from Caitlin's own photos; cleaned up, rigged and animated by Claude in Blender and in code. Files: `world/exports/animals/`.

Buildings: modelled by Claude in Blender from map footprints, old engravings and reference photos, `world/source/buildings/`. The wooden pavilion's look is a guess.

Paths and tracks: © OpenStreetMap contributors (ODbL) for the lines; IGN and swisstopo aerial photos and map editions for the dates. The trail look follows Caitlin's own Tour du Mont Blanc photos (kept private, not in the repo).

Code library: Three.js 0.160.0 (MIT license).

Terrain data: IGN (Licence Ouverte 2.0); ©swisstopo; produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA, all rights reserved (the full notice and liability sentence are shown in the scene's About drawer); © OpenStreetMap contributors (ODbL). Details: `world/source/terrain/credits.json`.

Forest, scrub and forest limit data: IGN, BD CARTO État-major (S236) and BD Forêt v1 and v2 (S276, S250; Licence Ouverte 2.0, S277), and OCS GE (S183, S279; licence still to confirm in the log); ©swisstopo, swissTLM3D (S182); Swiss Federal Statistical Office (BFS), Arealstatistik (S274, S275; licence still to confirm in the log); Swiss Federal Office for the Environment (FOEN/BAFU), upper timberline model (S293) and NFI vegetation height model, lidar (S294), both opendata.swiss open use with source credit.

Tree models (CC BY 4.0, credit required; modified for the scene: slimmed, rescaled, some foliage pictures replaced or left out, and rendered to flat far cards; see `world/source/trees/SKETCHFAB_CREDITS.md`):
- This work is based on "Larch tree" (https://sketchfab.com/3d-models/larch-tree-d027dae8c92544d79b946edcea98deca) by Georgeous (intice184) (https://sketchfab.com/intice184) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). S288.
- This work is based on "Realistic HD Norway spruce (1/43)" (https://sketchfab.com/3d-models/realistic-hd-norway-spruce-143-74b108c677bc4f3ea1dbe071a4ec40de) by PlantCatalog (https://sketchfab.com/PlantCatalog) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). S289.

Shrub textures: ambientCG Leaf Set 024, Leaf Set 022 and Bark 005 (CC0 1.0; S290 to S292).

Cowbell sounds (Pixabay Content License, no attribution required; credited anyway; made mono, looped and levelled for the scene, `world/audio/`): "Cow bells sound, mountain ambience" by mind_out_of_office (https://pixabay.com/sound-effects/nature-cow-bells-sound-mountain-ambience-298338/); "Cowbell in Switzerland" by seasonsriverside (https://pixabay.com/sound-effects/film-special-effects-cowbell-in-switzerland-%E9%AB%98%E6%B8%85%E5%AE%9E%E5%BD%95%E7%91%9E%E5%A3%AB-396941/).

### Privacy check
- Runs locally and collects nothing: no personal data, no accounts, no tracking.
- No real people appear. The hikers and soldiers are plain figures. Indy is my own dog.
- My reference photos stay out of the repo.

### Accessibility check
- Keyboard only, no mouse needed. P pauses the clock.
- Status is shown in words (a dashed tag such as ASSUMPTION or MEASURED), not colour alone.
- A line along the bottom says the scene is real maps and surveys with gaps filled by labelled assumptions. The About drawer lists every number with its label and source.
- The cowbells play without an on/off switch.
- Not done: screen reader narration of the world, a reduced-motion setting, colour contrast testing, phone layout.

---

## Using this folder with Claude Code
1. Open this folder in Claude Code. It reads `CLAUDE.md` automatically.
2. The agents in `.claude/agents/` are available by name. Ask for one directly, for example:
   - "Use the researcher to find the ptarmigan's elevation range on Mont Blanc."
   - "Have the trail expert review today's findings."
   - "Run the checker and code reviewer before I approve this build."
3. Give an overview and get my OK before any change, as `CLAUDE.md` says.
