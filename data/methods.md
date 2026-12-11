# Methods

## Year values (spike 2026-11-23; real values 2026-12-11)

The spike stand-ins (round hundreds on a stand-in slope, all `placeholder`) were replaced on 2026-12-11 (Caitlin's yes, thread "Replace placeholder text with real numbers"; values checked by the forest-ecologist, avian-expert, environmental-scientist and historian agents). Each value's note in `data.json` gives its basis.

| Field | What it holds | Values | Status | Basis |
|---|---|---|---|---|
| `forest_top_ch_m` | Highest mapped forest near the col, Swiss side: 99th percentile of forest-ground elevation in the core box (10 m cells). Not a treeline | 1850 1,995; 1950 2,135; 2003 2,210; 2026 2,223; futures held at 2,223 | `reconstructed` (Siegfried 1879 for 1850), `assumption` (straight lines between maps), `measured` (swissTLM3D 2023), `scenario` after today | S230, S231, S274, S275, S182; S265 warns the 1879 to 1982 rise may partly be mapping rules |
| `forest_top_fr_m` | Same, French side | 1850 1,989; 1950 1,980; 2003 1,975; 2026 1,974; futures held at 1,974 | `reconstructed` (Etat-major 1863), `assumption`, `measured` (OCS GE 2023), `scenario` | S236, S273, S183. The top did not clearly rise; the change is inside the 1863 map error |
| `habitat_band_low_m` / `habitat_band_high_m` | Where most rock ptarmigan live, northern French Alps | 1,900 / 2,600 m in every year | `assumption` before 2003 and in 2026, `measured` 2003, `scenario` after today | S74 (from ONCFS 2001 to 2012); nests 2,050 to 2,450 m (S75 p.22); mean breeding altitude stable 1999 to 2011 (S75 p.57). No source gives a past or future band height |
| `habitat_share` | Share of habitat left | `missing` | Left empty on purpose so the scene does not imply a real loss figure |

After today the forest rows hold today's mapped top; the young trees that may climb above it (about 25 m by 2050, 75 m by 2100, range 27 to 115 m, both futures) are the separate `treeline_climb_scenario`. The scene no longer tells the bird it is "below the treeline": a top-1% height is not a line, and the pass (2,191 m) is open grass.

Dropped 2026-12-11: `snowline_m` (nothing draws snow from it; the regional glacier line is 700 to 1,700 m above the pass and would read as snow at the col: environmental-scientist review), `trail_condition` (the words contradicted the IGN aerials; real dated paths are year layers: historian review), and the stand-in slope's `meta.elevation_offset_m` and `slope_top_m` (unused).

### Shape for the two futures
Years up to `meta.today_year` hold one value per field:

```json
"forest_top_fr_m": { "value": 1974, "status": "measured", "sources": ["S183"], "note": "..." }
```

Years after today hold one value per future, keyed by the names in `meta.futures`:

```json
"forest_top_fr_m": {
  "action": { "value": 1974, "status": "scenario", "sources": ["S183", "S16"], "note": "..." },
  "usual":  { "value": 1974, "status": "scenario", "sources": ["S183", "S16"], "note": "..." }
}
```

`meta.futures` names each future and its emissions pathway: RCP2.6 and RCP8.5, the pathways of the FOEN forest-limit projection the scene uses (S293).

### Between listed years
The scene blends linearly between the listed years. A blended value keeps the status of the two values around it.

### Replacing values
| Date | Field and year | Old | New | Source |
|---|---|---|---|---|
| 2026-12-11 | `treeline_m`, all years | 2,000 to 2,400 (placeholder) | split into `forest_top_ch_m` and `forest_top_fr_m` (table above) | see table |
| 2026-12-11 | `habitat_band_low_m` / `_high_m`, all years | 2,100 to 2,500 / 3,200 (placeholder) | 1,900 / 2,600 | S74, S75 |
| 2026-12-11 | `snowline_m`, `trail_condition` | placeholders | dropped | - |

## Human-impact layer (added 2026-11-23, spike)

| Field | What it holds | Status | Notes |
|---|---|---|---|
| `events` | Dated history markers: `year`, `label`, `sources`, `status`, `path` | `measured` for the past, `projected` for the planned 2027 booking rule | From `research/reviews/history-2026-11-23.md`. Labels are drafts for Caitlin. First UTMB (2003) left out until it has a source. |

Not added yet, per the land-use handoff: `glacier_front_m`, `grazing_presence`, hiker counts, ptarmigan counts.

## Forest and scrub layers by data year (added 2026-12-02)

Method A (Caitlin, 2026-12-02): only outlines and points the publishers made. We trace nothing. These layers' numbers feed `forest_top_ch_m` / `forest_top_fr_m` (2026-12-11), and none of the numbers below is a treeline.

- **Made by:** `world/source/terrain/vegetation_layers.py <scratch dir>`, then `data/scripts/add_vegetation_layers.py` (copies the year list into `data.json` and runs `data/scripts/validate_data.py`).
- **Run order** when rerunning (each later step reads what the earlier ones wrote; `<scratch>` is any working folder):

| Step | Command | Reads | Writes |
|---|---|---|---|
| 1 | `world/source/terrain/vegetation_layers.py <scratch>` | source land-cover maps, terrain heights | forest and scrub masks, the grids and `manifest.json` (keeps blocks other scripts added, but they may no longer match) |
| 2 | `world/source/terrain/timberline_potential.py <scratch>` | BAFU projection masks | `timberline_potential` block in `manifest.json` |
| 3 | `world/source/terrain/timberline_derived_fr.py <scratch>` | step 2, `core_10m` heights | French derived limit masks, `timberline_derived_fr` block (status `scenario`, recorded here, Caitlin 2026-12-07) |
| 4 | `data/scripts/add_vegetation_layers.py` | `manifest.json` | `vegetation_layers` in `data.json` (resets the 1863 Swiss note, so rerun step 8 after it) |
| 5 | `data/scripts/treeline_climb.py <scratch>` | steps 1 to 3 | `treeline_climb_scenario` in `data.json`, stats and picture in `research/findings/` |
| 6 | `data/scripts/scrub_timeline.py <scratch>` | steps 1 and 4 | scrub rasters, `scrub_timeline` in the manifest and in `data.json` (about 45 s) |
| 7 | `world/source/terrain/siegfried_forest.py` | swisstopo WMS (once; a cached picture is reused) | `forest_siegfried_1879_ch_<grid>.png`, findings note |
| 8 | `data/scripts/swiss_forest_before_1982.py` | steps 1, 4 and 7 | derived Swiss 1863 forest masks, `forest_derived_ch` in the manifest, `forest_timeline` in `data.json` (under 2 s) |

  `timberline_projections` in `data.json` is written by hand from the step 2 block (see below). Every script that writes `data.json` runs `data/scripts/validate_data.py` checks before saving; run it on its own after any hand edit.
- **Files:** `world/exports/vegetation/`: per year and side a forest mask, a scrub mask and a coverage mask, on `core_10m` (800 x 800, 10 m) and `near_1m` (2500 x 2500, 1 m). Full details in `manifest.json`.
- **Rule for a cell:** inside a polygon when its centre is inside. Swiss Arealstatistik points are drawn as the 100 m square centred on each point.
- **Missing:** a side with no data that year has no mask and is listed as `missing`. Nothing is filled from another year here. Since 2026-12-07 the scene fills years with no scrub map from labelled assumptions (see "Scrub every year, 1850 to 2100" below); those live in their own rasters, never in these masks.

### What each year uses
| Year | Side | Source | Forest classes | Scrub classes | Status (forest / scrub) | Minimum mapping unit |
|---|---|---|---|---|---|---|
| 1863 | FR | IGN BD CARTO Etat-major (S236) | EM9.1 (EM9 = forest, S273) | none confirmed | reconstructed / missing | not read; position error RMS 41 to 95 m (S273) |
| 1863 | CH | none (the scene uses a map derived by us: "Swiss forest before 1982" below) | | | missing / missing | |
| 1982, 1995, 2007, 2016 | CH | BFS Arealstatistik NOLC04, surveys 1979/85, 1992/97, 2004/09, 2013/18; photo years in the box 1982, 1995, 2007, 2016 (S274, S275) | 41 closed forest, 42 forest edges, 43 forest strips, 44 open forest, 46 linear woods, 47 clusters of trees | 31 shrubs, 32 brush meadows, 45 brush forest | measured / measured | 100 m point grid |
| 1995 | FR | IGN BD Foret v1, D074, reference year 1995 (S276, S277) | all forest types incl. open forest (WR conifer regrowth, XF, XR) | 40 "lande" left out: IGN defines it only as "terrain en lande" | measured / missing | 2.25 ha |
| 2008 | FR | IGN BD Foret v2, D074, photos 2008 (S250, S277, S278) | FF* closed, FO1 to FO3 open | LA4 Lande ("Lande ligneuse" on IGN's D074 sheet) | measured / measured | 0.5 ha, 20 m wide, trees 5 m |
| 2020 | FR | IGN OCS GE 2.0, 2020 edition (S279) | CS2.1.1.1 to CS2.1.1.3 | CS2.1.2 | measured / measured | not read |
| 2023 | FR | IGN OCS GE 2.0, 2023 edition (S183) | CS2.1.1.1 to CS2.1.1.3 | CS2.1.2 | measured / measured | not read |
| 2023 | CH | swisstopo swissTLM3D 2026-02, revised 2023 (S182) | Wald, Wald offen | Gebueschwald | measured / measured | not read |
| 1982, 2007, 2016 FR; 2008, 2020 CH | | none | | | missing / missing | |

Class labels: Arealstatistik labels read from the publisher's api3 service (S274), one point per code. BD Foret v1 definitions from IGN's nomenclature table in the download. Year 2008 for BD Foret v2 comes from IGN's D074 summary sheet and the metadata lineage "PVA_2008" (the decision log said "about 2010").

### Numbers (core box, 8 x 8 km; copied from `manifest.json`, which is the reference)
Cross-product comparison: each row uses a different product, class list and minimum area. Differences between rows can be method, not trees. Compare only within one product (the Swiss 1982 to 2016 rows, or French 2020 and 2023).

| Year | Side | Forest (ha) | Forest 95th pct (m) | Scrub (ha) | Scrub 95th pct (m) |
|---|---|---|---|---|---|
| 1863 | FR | 775 | 1,897 | missing | missing |
| 1982 | CH | 214 | 2,095 | 354 | 2,190 |
| 1995 | CH | 262 | 2,101 | 365 | 2,234 |
| 1995 | FR | 1,468 | 1,888 | missing | missing |
| 2007 | CH | 276 | 2,122 | 393 | 2,270 |
| 2008 | FR | 1,068 | 1,870 | 775 | 2,145 |
| 2016 | CH | 326 | 2,166 | 424 | 2,314 |
| 2020 | FR | 1,241 | 1,874 | 421 | 2,529 |
| 2023 | FR | 1,241 | 1,874 | 426 | 2,527 |
| 2023 | CH | 289 | 2,115 | 73 | 2,060 |

Elevations are our computation inside the publishers' maps (Caitlin's OK, 2026-12-02), on `core_10m.tif`.

### Too small to see at the scene's scale
- French side 2020 to 2023: forest area the same to 0.1 ha, scrub +4.6 ha. Nothing changes on screen.
- French forest 95th percentile, 1863 vs 2023: 23 m apart, small next to the 1863 map's position error.
- Swiss forest inside the near box (2.5 km around the pass): 0 to 0.3 ha in every survey. Forest change is out of sight from the col; scrub (49 to 85 ha in the near box, 1982 to 2016) is the change on the bird's ground.

## Projected natural forest limit (added 2026-12-02; this section 2026-12-03)
`timberline_projections` in `data.json`: one entry per future (`action`, `usual`). Status `projected`.

| Step | What |
|---|---|
| Source | S293: FOEN/BAFU upper timberline raster (data status 2021-01-01), read for the core box only. Layer description S260 |
| What it is | A model of the natural upper timberline: where climate would allow forest, excluding human influence and without shrub forest (S260). Not where trees stand or will stand. "No delay for trees to arrive" is our reading of "natural potential limit", not stated in what we read |
| Classes to periods | Five raster classes. Each value matched to the publisher's legend colour by rendering the publisher's own WMS over the same box (2026-12-02): 5 = 1961-1990, 4 = 1981-2010, 3 = 2070-2099 RCP2.6 (DMI_HIRHAM_ECEARTH_EUR11), 2 = RCP4.5 (SMHI-RCA_MPIESM_EUR44), 1 = RCP8.5 (CLMCOM-CCLM5_HADGEM_EUR44). Checked again by the checker on 2026-12-03 |
| Nested bands | **Our reading, not stated by BAFU in what we read:** each class is the extra ground below that period's limit, so "forest possible in period P" = class P and every earlier class. Supported by the median heights stepping up 5 < 4 < 3 < 2 < 1 in the box (`world/source/terrain/timberline_potential.py`) |
| Made by | `world/source/terrain/timberline_potential.py` (masks `timberline_<period>_<grid>.png` and the manifest block `timberline_potential`), after `vegetation_layers.py` |
| Into data.json | By hand: `mask` (the period key in the manifest), `period`, `first_year`, `last_year`, `side` (ch), `pathway`, `model`, `status`, `sources` (S293, S260), `note`. Pathway and model copied from the manifest. RCP2.6 for strong action, RCP8.5 for business as usual; RCP4.5 is not used |
| How the scene uses it | A labelled line on the ground after today, on the chosen future only, fading in from today to 2070 (that timing is an assumption, labelled). It never moves trees |
| Not checked | The method document (ETH Research Collection 20.500.11850/124748) was not opened. Since 2026-12-07 `validate_data.py` checks the block (status, pathway, model, sources, mask files) |

## Tree heights by ground height (added 2026-12-03)
| Step | What |
|---|---|
| Source | S294: FOEN/BAFU NFI vegetation height model (lidar, 2021, 0.5 m), read for the core box around Col de Balme |
| Where | Inside today's Swiss forest outline (swissTLM3D 2023). Swiss side only |
| Computation | `world/source/terrain/tree_heights_vhm.py`: tallest return per 10 m cell, then p25, median and p75 per ground band (below 1,700 m, 1,700 to 1,900, 1,900 to 2,100, above 2,100). Results in `research/findings/2026-12-03-tree-heights.json` |
| Into data.json | `tree_heights_m.bands`, copied as is, status `measured` |
| French side | Borrows the Swiss numbers. Not measured there |
| Caveats | Tallest return per cell, so it leans toward the taller trees. Steep slopes and forest edges can push a cell up. Leaf-off lidar: larch crowns may read lower than in summer (not checked) |
| How the scene uses it | Each tree draws its full-grown height from p25 to p75 of its ground height, with its own seeded random number. Between band centres the range slides smoothly (a look choice of the engine, so no step shows at a band edge). The median is not used directly |

## French-side forest limit, derived by us (added 2026-12-07)
Caitlin (2026-12-07): trees climb on the French side too, with the limit taken "from similar data as the swiss side", by elevation and the way a slope faces. No published limit covers the French side, so this is **our derivation from the Swiss FOEN model; not a published value**.

| Step | What |
|---|---|
| Inputs | BAFU masks for 1981-2010, 2070-2099 RCP2.6 and RCP8.5 (S293, S260; `timberline_potential.py`); ground height `core_10m.tif` and `near_1m.tif`; `side_ch`, `side_fr` |
| Slope direction | Aspect from `core_10m.tif` after a Gaussian blur (sigma 25 m). BAFU built its model on the 25 m DHM25 (S260), so 25 m scale slope directions are what it saw; raw 10 m aspect flips cell to cell and makes a jagged line |
| Limit per direction | Swiss side only. 8 sectors of 45 degrees. In each, the one height that puts the fewest cells on the wrong side of the BAFU limit. A sector needs 300 cells within 150 m of the limit, else it keeps the all-directions height (none needed it) |
| Drawn on the French side | The height slides smoothly between sector centres (no step at a sector border; this matched BAFU as well as or better than steps), and blends to the all-directions height on ground under 5 degrees. Below that height = below the limit |
| near_1m | The 10 m limit height resampled bilinearly and compared with the 1 m ground. Agrees with the 10 m mask on 99.9% of 10 m cells |
| Check | Fit on one half of the Swiss side, test on the other (west vs east, north vs south, both ways). Agreement with BAFU: 97 to 99% of all test cells, 93 to 97% of the cells within 150 m of the limit. Height alone (no aspect) scores 87 to 96% near the limit: aspect helps in 11 of 12 tests, by up to 9 points. Numbers: `research/findings/2026-12-07-timberline-derived-fr.json` |
| Slope steepness | Fitted separately for gentle (under 25 degrees) and steep ground: the limit moves by 0 to 23 m, mostly under 15 m. Left out |
| Made by | `world/source/terrain/timberline_derived_fr.py <scratch dir>`; masks `timberline_<period>_derived_fr_<grid>.png`; manifest block `timberline_derived_fr` |
| Status | `scenario` for 2070-2099 (Caitlin, 2026-12-07; our transfer of a projection, not `projected`, because no model covers France), `assumption` for 1981-2010 (checks only) |
| Assumes | French slopes a few km away have the same climate for a given height and aspect. BAFU also uses July rain, snow-free days and bedrock (S260); we transfer none of that. Untested across the border: the split-half check stays inside Switzerland |

Limit height by slope direction (m), as fitted on the whole Swiss side:

| Period | N | NE | E | SE | S | SW | W | NW | All |
|---|---|---|---|---|---|---|---|---|---|
| 1981-2010 | 2,104 | 2,110 | 2,124 | 2,133 | 2,161 | 2,157 | 2,151 | 2,119 | 2,117 |
| 2070-2099 RCP2.6 | 2,223 | 2,223 | 2,237 | 2,250 | 2,257 | 2,279 | 2,242 | 2,230 | 2,232 |
| 2070-2099 RCP8.5 | 2,449 | 2,465 | 2,481 | 2,504 | 2,517 | 2,510 | 2,503 | 2,471 | 2,469 |

South-facing slopes sit about 34 to 70 m higher than north-facing, depending on the period (S minus N: 57 m for 1981-2010, 34 m for RCP2.6, 68 m for RCP8.5). The Swiss side in the box faces mostly north (S has the fewest cells: 4,734 of 206,322).

## Climbing trees, a possible future (added 2026-12-07)
`treeline_climb_scenario` in `data.json`, written by `data/scripts/treeline_climb.py`. Status `scenario`. Review: `research/reviews/forest-2026-12-04-climb-rates.md`.

| Step | What |
|---|---|
| Rate | 10 m per decade from 2023, the measured average treeline advance in the Dischma valley, Davos, 1972/73 to 2012 (S16). Support: 11.5 m per decade, Becca di Viou 1901 to 2000 (S51, derived); about 11 m per decade, French northern Alps forest line 1859 to 1994 (S200, derived) |
| Range | Our choice of low and high: 3.5 m per decade (S296, Northern Hemisphere mean, 143 sites) to 15 m per decade (S51, 1974 to 2008, derived). `range_is` in `data.json` |
| Faster published paces, not used | 35 m per decade, forest line in the French Pyrenees 1993 to 2010 (S302); 42 m per decade, the fastest spot in the Dischma study, a local maximum (S16); 32.7 m per decade, woody plants across the Alps, a shift of where species grow, not a treeline (S297). Not used: another mountain range, a single spot, or species rather than a treeline. `faster_published` and `faster_not_used_because` in `data.json`; the About drawer says which pace is ours and which are published |
| Rise by 2100 | rate x (2100 - 2023) / 10: 77 m (range 26.9 to 115.5 m) |
| Both futures | Same rate. No source gives a pace per pathway. Only the cap differs |
| Cap | Action: RCP2.6 limit; usual: RCP8.5 limit. Swiss side the BAFU masks (`projected`), French side our derived masks (above) |
| Drivers | Past rates mix pastures being left and warming (S50, S200, S16, S297). Balme still has a summer herd (S85). A "same pace as before" scenario, never credited to climate alone |
| Start forest | The forest the scene shows in 2023, per side (Caitlin, 2026-12-07): French side IGN OCS GE 2023; Swiss side BFS Arealstatistik 2016, held to 2023. The swissTLM3D 2023 Swiss map is not drawn, so the climb does not start from it. `start_from` in `data.json` says this per side |
| What climbs | Scattered trees above that start forest. The mapped forest stays as mapped. Where each new tree stands: assumption |
| French side caveat | In the French northern Alps the forest line stopped rising after 1994. Across Haute-Savoie, which includes Balme's French side, it fell 69 ± 12 m on average from 1994 to 2007: a regional average, not a measurement at Balme. The study says tourism pressure may be the cause (S200: "may be attributed", a hedge, not a finding). So the French climb is even more a possible future. Kept as built (Caitlin, 2026-12-07); `french_side_caveat` in `data.json`, shown in the About drawer |

### The gap check
Top edge of the start forest (above: Swiss 2016, French 2023): forest cells with a higher, mapped, non-forest neighbour on the same side. Gap: height of the nearest limit line cell minus the edge cell's height. Shown for the highest quarter of each side's edge (low edges are mostly valley clearings). Cross-check (run on the earlier Swiss 2023 edge, not rerun for the 2016 edge): the gap from the per-direction heights at each cell agreed within 15 to 45 m. Full numbers: `research/findings/2026-12-07-treeline-climb-stats.json`.

| Side | Future | Median gap (m) | Middle half (m) | Share reaching the limit by 2100 at 10 m per decade (range 3.5 to 15) |
|---|---|---|---|---|
| Swiss | RCP2.6 | 134 | 49 to 212 | 32% (20 to 44%) |
| Swiss | RCP8.5 | 325 | 219 to 418 | 8% (8 to 8%) |
| French | RCP2.6 | 332 | 286 to 382 | 0% (0 to 1%) |
| French | RCP8.5 | 570 | 518 to 618 | 0% (0 to 0%) |

Rerun 2026-12-07 on the Swiss 2016 edge (the one the scene shows); the French rows are unchanged. 13% of the Swiss upper edge already sits at or above the RCP2.6 line, 6% at or above the RCP8.5 line. Why is not looked into (the line is a model; the forest map is measured).

### Too small to see at the scene's scale
- Near the col (the 2.5 km near box), the 2023 forest is 0.25 ha on the Swiss side (top 1,826 m; the 2016 map the scene shows has about 0.33 ha, top about 1,890 m) and 10.8 ha on the French side (top 2,032 m). Only 0.57 ha of French forest sits within 77 m of the bird's home ground floor (2,050 m). The climbing front barely reaches the bird's ground by 2100.
- The two futures differ in where the line is drawn, not in the trees: on the French side no edge reaches either cap, and on the Swiss side about a third of the upper edge reaches the RCP2.6 cap. So the trees look the same in both futures almost everywhere.

## Scrub every year, 1850 to 2100 (added 2026-12-07)
Caitlin (2026-12-07): the land changes every year on both sides; labelled assumptions where no map exists. Rules from `research/reviews/forest-2026-12-07-scrub-change.md` (section 5). Written by `data/scripts/scrub_timeline.py`; `scrub_timeline` in `data.json`, rasters `world/exports/vegetation/scrub_<side>_<before|after>_<grid>.png`. **Our assumption on measured maps, never a record.**

| Step | What |
|---|---|
| Swiss rate `r` | (A2016 minus A1982) / 34 from the Arealstatistik scrub maps (S274, S275): core 2.08, near 1.05 ha a year. Range for labels: 1982 to 1995 (0.87, 0.39) and 2007 to 2016 (3.41, 2.28). Status of the rates: `measured` (our computation on measured maps) |
| Swiss before 1982 | Flat 1850 to 1960 at A1982 minus 22r (core 307.8 ha, 87%; near 25.7 ha, 53%), then linear to the 1982 map. 1960 is our assumption, borrowed from the French Chamonix valley, where the last farming families gave up their cows in the 1950s and 1960s (S85, S44). Swiss-side dates are missing, and Balme still has a summer herd today (S85). `grow_from_basis` in `data.json`, shown in the HUD line and the About drawer. Status `assumption` |
| Swiss after 2016 | A2016 + r per year, the same in both futures (S308, the one study we found with rates per pathway: one 61 ha Swiss pasture, RCP4.5 against RCP8.5, no faster scrub under the warmer one, grazing the strongest lever; `same_pace_basis` in `data.json`). Status `assumption` up to today, `scenario` after |
| French before 2023 | FR(y) = FR2023 x A_ch(y) / A_ch(2023), A_ch(2023) = A2016 + 7r. "Derived from the Swiss series". BD Foret v2 2008 not used against OCS GE (different methods). `assumption` |
| French after 2023 | Grows by r / A_ch(2023) of the French 2023 area each year (core 2.01, near 0.41 ha a year). `assumption` to today, `scenario` after. Caveat (`caveat` in `data.json`, S200): the French side is a ski area where pistes may keep scrub down, and across Haute-Savoie (a regional average) the forest line fell after 1994, which the study says tourism pressure may cause |
| Two grids | near_1m holds the near box and follows the near curve; core_10m holds the rest of the core box and follows the core curve minus the near curve. Core box = both |
| Which cells go first, backwards | First-map cells ranked by the sum of three percentile ranks: low ground, scrub density within 50 m, gully or moist (below). Lowest goes first backwards (review: highest, most isolated, open grass first) |
| Which cells grow, forwards | Open cells of the side ranked by distance from the last map's scrub (spreading only across open ground, up to 300 m) minus 20 m x the gully-or-moist score. Each year the next cells in that order, as many as the rate allows |
| Gully or moist | Average of two percentile ranks: topographic position (height minus the mean within 30 m; low = gully) and how much the slope faces north (0 under 5 degrees). No stream or avalanche map is used |
| Caps | Never on swissTLM3D rock, scree, boulders, ice, snowfield, water; OCS GE built, bare, water, ice (all CS1); today's human features and glaciers (`changes_*` 1 and 2); the side's last forest map. Nothing above 2,500 m (S263, S305). Upper front: a cell is reached no earlier than (its height minus the height of the scrub it spreads from) / 3.3 m a year (33 m per decade, S297). Dense green alder only to 2,300 m (S263): the engine draws other shrubs in new scrub above that |
| Young trees | Do not stand where new scrub grows after the last map (S16, S307), in `web/src/tree-climb.js` |
| Ranking numbers | 30 m, 50 m, 20 m, 300 m: our guesses (`placement`, status `assumption`) |
| Raster values | year - 1850 when a cell is full grown (0 = there from 1850), 255 none. The engine grows each plant over 5 years up to that year (a look choice, `config.js`), never before 1960 (before) or the year after the last map (after) |

Scrub shown (full-grown cells), ha. Core = 8 x 8 km box, near = 2.5 km box around the pass:

| Year | Swiss core | Swiss near | French core | French near |
|---|---|---|---|---|
| 1850 | 307.9 | 25.7 | 298.6 | 10.1 |
| 1960 | 307.9 | 25.7 | 298.6 | 10.1 |
| 1982 | 353.5 | 48.8 | 342.9 | 19.2 |
| 2016 | 424.3 | 84.5 | 411.3 | 33.2 |
| 2023 | 438.8 | 91.9 | 425.4 | 36.1 |
| 2050 | 494.9 | 120.2 | 479.8 | 47.2 |
| 2100 | 576.1 | 150.1 | 580.5 | 67.9 |

The caps bite on the Swiss side near the col: its near box has 261 ha, of which 107 ha is rock, scree or water, so open ground runs out in 2079 (new scrub by 2100: 65.6 ha instead of 88.2). Uncapped, the review's 2100 values were core about 599 ha and near about 173 ha. Every year: `research/findings/2026-12-07-scrub-timeline-stats.json`.

The Swiss forest before 1982 is now derived (next section).

## Swiss forest before 1982, derived by us (added 2026-12-08)
Caitlin (2026-12-08, option A): run the French forest change since 1863 backwards from the Swiss 1982 map, by elevation and slope direction, then add every spot the 1879 Siegfried map shows as forest. Labelled "derived by us". Written by `data/scripts/swiss_forest_before_1982.py`; `forest_timeline` in `data.json`, `forest_derived_ch` in the manifest, masks `world/exports/vegetation/forest_ch_derived_1863_<grid>.png`. **Our assumption on measured and reconstructed maps, never a record. Status `assumption`** (the same word as the scrub assumptions in the past; `scenario` would read "a possible future", wrong for 1863).

| Step | What |
|---|---|
| French change | French side, inside both maps' coverage: IGN État-major 1863 forest (S236, S273) against OCS GE 2023 (S183), on the 10 m grid with `core_10m` heights. Bins: 100 m bands x 8 slope directions (aspect from the DEM blurred at 25 m, as in `timberline_derived_fr.py`). Gained = share of 2023 forest not forest in 1863; lost = share of 1863 forest not forest in 2023; net = (2023 area minus 1863 area) / 2023 area |
| Pooling | Bands join upward until a group holds 10 ha of French forest (either year); a thin top joins the group below. Groups: 1,100 to 1,300 m, then each 100 m band to 2,000 m, then 2,000 to 2,200 m. A direction inside a group needs 10 ha too, else it takes the group's all-directions value (with 3 ha, a few hectares of 1863 forest decided whole sectors at the top and the Swiss 95th percentile moved by 25 m) |
| Net, not gross | At the upper edge the 1863 and 2023 French maps barely overlap (2,000 to 2,200 m: gained 98%, lost 97%), which is the 1863 map's position error (RMS 41 to 95 m, S273), not trees. Since no lost forest is placed (below), removing the gross gained share would count that error as growth. The net share is used. The gross version, for comparison only: 165 ha, 95th percentile 1,916 m |
| Scaled to 119 of 160 years | Our assumption: each French bin's forest area changed linearly in time. The Swiss share new since 1863 is q = k x net / (1 - net + k x net), k = 119/160; 0 where net is 0 or less |
| Smooth | q slides linearly between group centres (mean height of the group's French forest) and between direction centres, and blends to the all-directions value under 5 degrees of slope, so there is no step at a band or sector edge |
| Which Swiss cells go | Swiss 1982 forest cells (S274, S275) not on the Siegfried map, ranked by depth inside the forest (1982 plus Siegfried; shallow first), then higher first. The rank is taken among cells within 50 m of the same height, so the ranking picks which cells go, and the French share for that height sets how many. A cell goes when its rank is under c x q; c = 1.025 makes the total equal the sum of q |
| Lost forest | Placed only where the Siegfried map (1878/79, S230, S231; our symbol reading, `research/findings/2026-12-07-siegfried-forest.md`) shows forest the 1982 map lacks: 37.6 ha. The French rule expects about 46.5 ha of gross loss by 1982, mostly the position error. No other lost forest is placed. Part of the 37.6 ha may be our tracing spilling 40 to 80 m past the map's symbols, not real loss (`lost_forest_caveat` in `data.json`, shown in the About drawer) |
| Siegfried forced in | Every Swiss cell of `forest_siegfried_1879_ch_<grid>.png` is forest in the derived map. That reading under-counts open forest and the upper edge. S265: Siegfried mountain sheets mix rock, scree and forest signs, and mapping rule changes can fake change |
| near_1m | The 1982 near-box forest (0 ha) minus removed 10 m cells, plus the Siegfried near mask (0.6 ha) |
| In the scene | A driving map for 1863 on the Swiss forest track (`config.js`): held back to 1850, then each tree that differs grows or shrinks steadily to the 1982 map (assumed steady change) |

French change by band (all directions; ha are French forest in the box; "Swiss removed" is q):

| Band (m) | 1863 ha | 2023 ha | Gained | Lost | Net | Swiss removed |
|---|---|---|---|---|---|---|
| 1,100 to 1,300 | 35.6 | 85.4 | 71% | 31% | 58% | 51% |
| 1,300 to 1,400 | 97.6 | 214.8 | 62% | 17% | 55% | 47% |
| 1,400 to 1,500 | 148.2 | 250.6 | 48% | 12% | 41% | 34% |
| 1,500 to 1,600 | 138.4 | 199.8 | 40% | 13% | 31% | 25% |
| 1,600 to 1,700 | 135.2 | 191.1 | 38% | 12% | 29% | 24% |
| 1,700 to 1,800 | 109.7 | 158.5 | 39% | 12% | 31% | 25% |
| 1,800 to 1,900 | 72.9 | 97.0 | 46% | 27% | 25% | 20% |
| 1,900 to 2,000 | 31.2 | 34.2 | 76% | 74% | 9% | 7% |
| 2,000 to 2,200 | 6.1 | 8.9 | 98% | 97% | 31% | 25% |

Per direction inside each band, and per Swiss band wanted against removed: `research/findings/2026-12-08-swiss-forest-before-1982/stats.json`. Swiss forest above 2,200 m (2 ha in 1982) takes the top group's value: the French bins end there.

Swiss forest, core box (Swiss side; edge = forest cells with open ground of the same side next to them):

| Map | Area (ha) | Median (m) | 95th pct (m) | Highest (m) | Edge median (m) | Edge 95th pct (m) | Near box (ha) |
|---|---|---|---|---|---|---|---|
| Derived for 1863 | 200.8 | 1,705 | 2,071 | 2,273 | 1,757 | 2,091 | 0.6 |
| Siegfried 1878/79 (our reading) | 80.7 | 1,585 | 1,883 | 2,043 | 1,611 | 1,902 | 0.6 |
| Arealstatistik 1982 | 213.9 | 1,759 | 2,095 | 2,283 | 1,767 | 2,106 | 0.0 |

Derived = 1982 minus 50.7 ha plus 37.6 ha from the Siegfried map. For scale, the French side: 774.9 ha in 1863 (95th pct 1,897 m), 1,240.5 ha in 2023 (1,874 m). The French growth is infill low down, not a higher edge, so the derived Swiss edge moves little (95th percentile 24 m). Do not show these as a treeline rise.

Caveats: the French side is mostly the Chamonix valley (Le Tour, Argentière), whose grazing and tourism history is not the Trient's; the two French maps were made differently; the linear scaling is ours; our Siegfried tracing can spill 40 to 80 m past the symbols, so part of the lost forest may be ours, not real; the Siegfried licence is still to confirm (S230). The visitor-facing caveats are `caveats` and `lost_forest_caveat` in `forest_timeline`.
