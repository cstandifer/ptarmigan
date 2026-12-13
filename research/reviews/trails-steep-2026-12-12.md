# Trail expert: steep and rocky paths at Col de Balme (2026-12-12)

Asked by Caitlin: "ask the trail builder about steepness and how they might handle building a trail with rocks in that situation". This is the trail-expert research persona (not a real expert). "Documented" means a source says it. "Assumption" means reasoning. No construction record was found for any Balme path, so every era call below is an assumption built on general Alpine practice.

## By grade
| Grade along the path | What a builder does | Status |
|---|---|---|
| up to about 10 to 15% | Plain tread. Swiss aim about 10% on average; upkeep rises noticeably above 15%; path no steeper than half the hillside | Documented (ASTRA / Schweizer Wanderwege handbook, p. 36) |
| about 5 to 20% | Drainage bars (waterbars). USFS: mostly useless above 20% | Documented (USFS notebook) |
| from 25% | Steps or stairs. Swiss: no stairs below 25% | Documented (Swiss handbook p. 54) |
| about 18 to 47% (10 to 25 deg) | Stone pitching (a laid stone surface) | Documented (UK upland practice) |
| hillsides 15 to 45% (up to 55% with walls) | Zigzags; Swiss double the width at each turn, held by a dry-stone wall | Documented (USFS; Swiss p. 38) |

## Dimensions
- Drainage bar angle to the path: Swiss 30 to 45 deg, running 20 cm past the edge; USFS 45 to 60 deg; California 20 deg + 1 deg per % grade, max 40. Documented.
- Bar spacing: no Swiss table (placed where water gathers); UK 5 to 10 m; USFS 6 to 15 m; Scotland warns against rote spacing. Documented.
- Bar stones: bedded 10 to 20 cm, no more than 15 cm proud (Swiss); half buried, about 10 cm proud (Ecrins/Mercantour); bury two thirds (USFS). Documented.
- Steps: rise 10 to 15 cm ideal, tread at least 25 cm, 2 x rise + tread = 65 cm, landing every 10 to 15 steps; stone steps are slabs set on edge 20 to 30 cm into the ground (Swiss pp. 54-55). USFS rise 15 to 20 cm, tread 25 to 30 cm. Documented.
- Pitching: stone tops level, rise about 8 cm (Lake District); 10 cm average, 20 max (North Wales). Documented.
- Slabs (dallage): 20 to 50 cm across, 8 to 15 cm thick (Ecrins). Documented.
- Tread width: Swiss yellow path 100 to 120 cm; French parks walkers 90 to 120 cm, pack animals 1.40 m+, historic mule paths 1.5 to 2.2 m; two Valais mule paths 1 to 1.2 m and 1 to 2 m (IVS VS 805, VS 309). Documented.

## Built vs unbuilt
- Unbuilt steep paths cut in: soil goes, leaving ruts, exposed roots and rocks; fall-line paths widen; loss rises above about 11 to 16% grade (Marion and Wimpey 2017; US studies, assumed to carry over to Alpine turf).
- Look on the ground (assumption): steep unbuilt stretch = a sunken trench 20 to 60 cm deep with loose angular schist and bare bedrock ribs (roots in the forest); gentle turf = two or three parallel tracks.
- Balme by era (assumption): 1850-1950 mule and herder paths with rare built work (walls, slab drains, cut steps at hairpins; matches IVS records), worn trench between; 1950-1990 early TMB, waymarks only, deeper trenches; 1990 to today heavier traffic, patchy repairs (steps, bars). UTMB lists "Grand Col de Balme (Switzerland)" among 2025 projects without saying what was done: a few fresh pale stones would be honest, a whole staircase would be invention. The Les Grands section zigzags up its steepest part with a fixed cable (walkingswitzerland).

## Slabs and roots
- Builders lay slabs or pitching for hard surface on wet ground, scree and steep wear (IVS VS 309). Lake District sets stone tops level (flush-with-slope stones are slippery); Cleveland Way about half way. Natural bedrock slabs follow the rock's dip, not the path (assumption: often across the path, 10 to 35 deg).
- Roots: USFS leaves roots crossing at right angles and fairly flush, removes roots running along the tread. Height above tread mostly 2 to 8 cm, up to about 15 cm on worn spruce stretches (assumption, no measured figure).

## Rules used in the game (web/src/trail-rocks.js)
| Grade | Placed | Basis |
|---|---|---|
| under 8% | Nothing built; loose stones only | Assumption |
| 8 to 20% | Drainage bars at 35 to 45 deg, every ~15 m at 8% down to ~6 m at 20% | Angles documented; spacing assumed inside the 5 to 15 m sources |
| 20 to 25% | Check steps every 2 to 4 m | Assumption (gap between USFS 20% and Swiss 25%) |
| 25% and up | Stone steps, rise 12 to 18 cm, staircase; tops half way between level and the slope | Documented (Swiss, USFS, UK); the half-way tilt follows Caitlin's "contour to the trail, not to flat" |
| over about 45% | Zigzags with walls: NOT drawn (the lines are today's OpenStreetMap lines) | Thresholds documented |
- Which stretches were built is an assumption: about a third old builds (always there), some repairs from 1990 to 2025 (paler stones), the rest unbuilt and worn.
- Vehicle track: about 3 m gravel, no steps.

## Sources
- ASTRA / Schweizer Wanderwege, Bau und Unterhalt von Wanderwegen (2025): https://www.schweizer-wanderwege.ch/de/file/cd3cb62098d8de09efaa8bd6b599c05f4529f12919f3431ea262e3de7dac21d4/download
- USFS Trail Construction and Maintenance Notebook: https://www.fs.usda.gov/eng/pubs/htmlpubs/htm07232806/toc.htm
- Conservation Handbooks, stone pitching: https://conservationhandbooks.com/footpaths-introduction/surfacing/stone-pitching/
- NatureScot Upland Pathwork Manual: https://www.nature.scot/doc/upland-pathwork-manual-2025-construction-standards-scotland
- PN Ecrins / Mercantour cahier technique sentiers: https://www.ecrins-parcnational.fr/sites/ecrins-parcnational.com/files/fiche_doc/12133/cahiertechniquesentierspnm-pne.pdf
- California State Parks trail handbook ch. 14: https://www.parks.ca.gov/pages/1324/files/Chapter%2014%20-%20Drainage%20Structures.FINAL.01.17.19.pdf
- IVS VS 805 and VS 309: https://data.geo.admin.ch/ch.astra.ivs-nat/PDF/VS08050000.pdf ; https://data.geo.admin.ch/ch.astra.ivs-nat/PDF/VS03090001.pdf
- Marion and Wimpey 2017: https://appalachiantrail.org/wp-content/uploads/2020/04/marion-wimpey-sustainable-trail-design-2017.pdf
- UTMB trail rehabilitation: https://montblanc.utmb.world/get-involved/take-action/rehabilitation-des-sentiers
- Les Grands route note: https://www.walkingswitzerland.com/swiss-walk-8105
