# Run: python3 data/scripts/ign_to_scene.py (reads data/sources/ign-bdtopo-balme-2026-12-08.json as ign_extract.json in the working folder, writes ign_scene.json), then this script, which writes year-layers.json. Needs pyproj.
# Builds data/year-layers.json from the IGN extract (scene coordinates) plus the dated schedule
# in project-files year-layers/2026-12-07-year-layers-design.md. Status words: documented, assumption, scenario, guess.
import json
g = json.load(open('ign_scene.json'))
L, B = g['lifts'], g['buildings']

def lift(id_, name, eras, pylons, sources, note, line=None):
    return {"id": id_, "name": name, "line": line or L[id_]['line'], "pylons": pylons, "eras": eras, "sources": sources, "note": note}

lifts = [
  lift("autannes", "Autannes chairlift", [
      {"from": 1958, "to": 1966, "look": "chair1958", "status": "documented"},
      {"from": 1967, "to": 1991, "look": "cabin1967", "status": "documented"},
      {"from": 1992, "to": 2100, "look": "chair1992", "status": "documented", "summer_running": True}],
      13, ["S408", "S401"],
      "Line from IGN BD TOPO (today). 1958-1991 drawn on the same line: S408 says the 1992 line is a few metres from the old one, and the 1971 Swiss map edition shows the old line within about 40 m (map accuracy). Top station is on the ridge at 2,193 m, about 650 m south of the pass, not at the pass. 1958 pylon count unknown: 13 used [assumption]."),
  lift("arve", "Arve T-bar", [
      {"from": 1961, "to": 1971, "look": "tow", "status": "documented"},
      {"from": 1972, "to": 2031, "look": "tbar", "status": "documented"},
      {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}],
      9, ["S116", "S401"],
      "Same corridor on the 1971 and 2019 Swiss map editions. Removed in 2032 by the Caiset chair scenario (assumption: planned, no date announced)."),
  lift("col_de_balme", "Col de Balme button lift", [
      {"from": 1981, "to": 2016, "look": "button", "status": "documented"},
      {"from": 2017, "to": 2031, "look": "button_short", "status": "documented"},
      {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}],
      10, ["S116", "S409", "S410", "S401"],
      "Year conflict 1981 (S410) or 1982 (S409); 1981 used because the 1982 map edition already shows it. Line from IGN; IGN puts the top at 2,186 m by the pass while S116 gives 2,127 m and 925 m long: the IGN line is used and the difference is noted. 2017: top pylon removed (9 pylons)."),
  lift("plan_des_reines", "Plan des Reines T-bar", [
      {"from": 1990, "to": 2031, "look": "tbar", "status": "documented"},
      {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}],
      11, ["S116"], "Removed in 2032 by the Caiset chair scenario (assumption: planned, no date announced)."),
  lift("aiguillette", "Aiguillette T-bar", [
      {"from": 1990, "to": 2100, "look": "tbar", "status": "documented"}], 7, ["S116"], ""),
  lift("tete_de_balme", "Tete de Balme chairlift", [
      {"from": 1997, "to": 2100, "look": "chair1992", "status": "documented"}], 14, ["S118", "S117"],
      "Year conflict 1997 (S118) or 2004 (S117); 1997 used."),
  lift("charamillon_gondola", "Charamillon lift", [
      {"from": 1957, "to": 1985, "look": "chair1958", "status": "documented"},
      {"from": 1986, "to": 2021, "look": "cabin1967", "status": "documented"},
      {"from": 2022, "to": 2100, "look": "cabin1967", "status": "documented"}], 12, ["S410", "S116", "S117"],
      "Below the pass, mostly out of view. Same line used for every era [assumption]."),
  # Future: her words 12-07, "assume they might add another lift or two but keep the design the same".
  lift("caiset_chair", "Caiset chairlift (a possible future)", [
      {"from": 2032, "to": 2100, "look": "chair1992", "status": "assumption"}], 10, ["S116"],
      "Planned in S116 (2019) with no date or line. 2032 is an assumption: planned, no date announced. A 2017 remontees-mecaniques.net report puts it after the Charamillon gondola (done 2023), and the Chamonix ski-area contract amendment of 7 Dec 2023 plans Le Tour investment over 6 years. Line on the Col de Balme button-lift corridor and today's chair design are also assumptions.",
      line=L['col_de_balme']['line']),
  # A second future lift (~2045) was dropped 12-11: no source anywhere (her yes to the placeholder plan).
]

def bld(id_, eras, sources, note, ring=None, height=None):
    b = B.get(id_, {})
    return {"id": id_, "ring": ring or b['ring'], "height_m": height or b['height_m'], "eras": eras, "sources": sources, "note": note}

# French Pavilion: position is a guess. The 1891 treaty puts the border line between two buildings (S113);
# drawn about 35 m west of the refuge, on the French side. Size from design sheet 2 (about 10 x 7 m).
rx, rz = -18.0, -39.0
pav = [[rx-52, rz-6], [rx-42, rz-6], [rx-42, rz+1], [rx-52, rz+1]]  # 12 m further west (12-11) so it no longer overlaps the second inn's ground
# Second stone inn (Ferrand photo): about as long as the Hotel Suisse, about 7 m west of it [GUESS size 17 x 9 m].
inn2 = [[rx-35, rz-6], [rx-18, rz-6], [rx-18, rz+3], [rx-35, rz+3]]  # 1 m further west than first set, so its lean-to clears the refuge lean-to

buildings = [
  bld("refuge", [
      {"from": 1864, "to": 1951, "look": "hotel1864", "status": "documented"},
      {"from": 1952, "to": 2018, "look": "refuge1952", "status": "documented"},
      {"from": 2019, "to": 2100, "look": "refuge2019", "status": "documented"}],
      ["S411", "S112", "S115", "S417", "S421", "S422"],
      "Footprint from IGN BD TOPO (233 m2; VECTOR25 gives 275 m2). Opening about 1864 (Baedeker 1863: 'shortly to be opened'). Two storeys (GWR). Looks from design sheet 1. 1952 look change is an assumption tied to her 1952 picnic-table pick [assumption]."),
  bld("french_pavilion", [
      {"from": 1850, "to": 1860, "look": "pavilion", "status": "documented"},
      {"from": 1861, "to": 1863, "look": "pavilion_empty", "status": "documented"}],
      ["S112", "S411", "S113"],
      "Wooden inn, red roof (Dumas 1832 via S112). Lease 1840; 'la batisse de bois devient ruine' 1861 (Christine a Chamonix blog). Position is a GUESS.", ring=pav, height=5),
  bld("second_inn", [
      {"from": 1864, "to": 1945, "look": "inn_stone", "status": "documented"},
      {"from": 1946, "to": 1959, "look": "inn_stone_empty", "status": "assumption"}],
      ["S423", "S424", "S425"],
      "Second long 2-storey stone building beside the Hotel Suisse: Ferrand photo before 1926 (S423), two buildings on every Siegfried edition to 1967 (S424), one building on the first LK25 1968 (S425). Build year, use and demolition year unknown: built with the Swiss inn about 1864, empty from 1946 and gone from 1960 [assumption]. West of the refuge and a little lower, about 7 m from its west end, per the photo; exact position is a GUESS.", ring=inn2, height=5.5),
]
for i, k in enumerate(["balme_1", "balme_2", "balme_3", "balme_4", "balme_6", "balme_7", "balme_9"]):
    # Design sheet 5: from about 1955 three sheds stay in use and four slowly weather [GUESS, pasture shrinks, S85].
    eras = [{"from": 1850, "to": 2100, "look": "cowshed", "status": "documented"}] if i < 3 else [
        {"from": 1850, "to": 1954, "look": "cowshed", "status": "documented"},
        {"from": 1955, "to": 2100, "look": "cowshed_weathered", "status": "guess"}]
    buildings.append(bld(k, eras, ["S111", "S417", "S85"],
        "Whymper 1896: '7 cow-sheds called Balme'. Today's small buildings at the Chalets de Balme (IGN) stand in for the seven sheds; that they are the same sheds is [assumption]."))
for k in ["balme_cafe", "balme_5", "balme_barn", "balme_8"]:
    buildings.append(bld(k, [{"from": 2003, "to": 2100, "look": "barn", "status": "assumption"}], ["S85", "S127"],
        "Today's larger buildings at the Chalets de Balme (café, 30-stall barn). Build years unknown: shown from 2003, the start of the documented Abondance herd [assumption]."))
buildings += [
  bld("autannes_top_a", [{"from": 1958, "to": 1991, "look": "lifthut1958", "status": "documented"},
                         {"from": 1992, "to": 2100, "look": "station", "status": "documented"}], ["S408"],
      "1958 small chalet-style top hut (design sheet 3); from 1992 today's station (IGN footprint)."),
  bld("autannes_top_b", [{"from": 1992, "to": 2100, "look": "station", "status": "documented"}], ["S408"], ""),
  bld("arve_top_hut", [{"from": 1972, "to": 2031, "look": "station", "status": "documented"},
                       {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}], ["S116"], ""),
  bld("cdb_bottom_hut", [{"from": 1981, "to": 2031, "look": "station", "status": "documented"},
                         {"from": 2032, "to": 2100, "look": "station", "status": "scenario"}], ["S116"], "Kept as the Caiset chair's bottom station in the scenario."),
  bld("tdb_top_a", [{"from": 1997, "to": 2100, "look": "station", "status": "documented"}], ["S118"], ""),
  bld("tdb_top_b", [{"from": 1997, "to": 2100, "look": "station", "status": "documented"}], ["S118"], ""),
]

# Tracks: IGN segments, dated by where they are (Swiss map editions viewed 12-07, S401; assumption A3).
def track_year(line, kind):
    xs = [p[0] for p in line]; zs = [p[1] for p in line]
    cx, cz = sum(xs)/len(xs), sum(zs)/len(zs)
    if cz > 1350:  # far south: the old Argentiere-Col de Balme communal way
        return 1850, "documented", "Named 'Ancienne VC 7 d'Argentiere au Col de la Balme' by IGN: the old mule way (S111)."
    if cz < -150:   # north, toward Tete de Balme
        return 1997, "assumption", "Track up to the Tete de Balme chair top; assumed built with the chair (1997)."
    if cx < -1350:  # at the Chalets de Balme
        return 1977, "documented", "Cart track from the Chalets de Balme that stays low, seen on the 1977 Swiss map edition (S401); earlier start unknown."
    if cz > 800:    # around Charamillon and the lift bottoms
        return 1958, "assumption", "Service tracks at the lift bottoms; assumed with the first lifts (1958)."
    if cx < -350:   # west part of the wide track
        return 1992, "assumption", "Wide track, west part: absent on the 1988 edition, shown on 1995 (S401). Year 1992 is assumption A3."
    return 1999, "assumption", "Wide track to the pass and down beside the lift line: on the 2001 edition, not on 1995 (S401). Year 1999 is an assumption inside A3."

tracks = []
for t in g['tracks']:
    y, st, note = track_year(t['line'], t['kind'])
    tracks.append({"kind": t['kind'], "line": t['line'], "from": y, "status": st, "note": note,
                   "width_m": 3.5 if t['kind'] == "gravel" else 2.2, "sources": ["S401", "S111"]})

# Cows by era (cows design doc, people-animals/2026-12-11-cows-design.md; her yes 12-11 to "a herd closer to the top").
# "cows" per era = head on the whole Balme alpage, for the one-liners: ~100 [assumption] 1850-76, ~160 1877-1950
# (S85, undated), falling 1951-65 (S85, no number), ~30 1966-2002 (her "less cows"), 30 cows + 20 heifers 2003+ (S85).
# "groups" = where the game draws cows and how many it draws per era (a density sample, not the head count).
# Colour mix is her words: "you see all different cows everywhere ... maybe bias towards one certain color in each herd".
BALME_MIX = {"spotted": 0.6, "brown": 0.15, "white_grey": 0.15, "black": 0.1}
herd = {
  "eras": [
    {"from": 1850, "to": 1876, "cows": 100, "status": "assumption", "note": "Cows on both sides, breed unknown (S44, S114). Head count is a guess."},
    {"from": 1877, "to": 1950, "cows": 160, "status": "assumption", "note": "Peak alpage (her decision 11-29). About 160 head (S85, undated)."},
    {"from": 1951, "to": 1965, "cows": None, "status": "assumption", "note": "Last families give up their cows; pasture shrinks 200 to about 140 ha (S85). Number falls; no count found."},
    {"from": 1966, "to": 2002, "cows": 30, "status": "assumption", "note": "Small herd: cows at Balme in these years are a GAP (assumption A4)."},
    {"from": 2003, "to": 2100, "cows": 50, "status": "documented", "note": "Abondance herd, 30 cows and 20 heifers, mid-June to early September (S85, S127). Held after 2026 [assumption]."}
  ],
  "groups": [
    {"id": "col", "centres": [[45, 40], [-45, -135]], "spread_m": 30, "counts": [15, 20, 8, 8, 10], "mix": BALME_MIX,
     "note": "Grazing at the col, where she plays (her pick 12-11: move the upper herd to the col): east of the pass marker 60 m away (about 2,210 m) and the flat shoulder north of the refuge 140 m away (about 2,190 m); both 40+ m from tracks, lifts and buildings. Cows do graze around the refuge in summer; exact spots are a design choice [assumption]."},
    {"id": "lower_balme", "centres": [[-1560, 600], [-1100, 420], [-700, 250]], "spread_m": 70, "counts": [25, 40, 15, 6, 20], "mix": BALME_MIX,
     "note": "Around the Chalets de Balme sheds and the slope below."},
    {"id": "catogne", "centres": [[400, -330]], "spread_m": 70, "counts": [15, 15, 15, 15, 15],
     "mix": {"brown": 0.4, "white_grey": 0.35, "spotted": 0.15, "black": 0.1},
     "note": "Swiss alpage of Catogne, grazed since 1390 (S119). Same count every era [assumption]."}
  ],
  "models": "Cows made with Meshy from Caitlin's photos; textures shrunk to 2K (her pick 12-11)."
}

people = {
  "soldiers": {"from": 1939, "to": 1945, "count": 5, "at": [-5, -15], "status": "marker", "sources": ["S168"],
               "note": "Swiss soldiers and a border guard resting on the pass, ignoring the bird. A marker of the war, not evidence (her words 11-29)."},
  "tables": {"from": 1952, "at": [-24, -22], "count": 3, "status": "assumption", "sources": [],
             "note": "Picnic tables outside the refuge from 1952 (her pick 12-07); no source dates them."},
  "hikers": {"from": 1952, "per_table": 2, "status": "decision", "note": "Hikers resting at the tables (her decision 11-29)."}
}

events = [
  {"year": 1864, "label": "A stone inn opens on the Swiss side of the pass", "sources": ["S411", "S112"], "status": "measured"},
  {"year": 1896, "label": "Whymper counts seven cow-sheds at Balme", "sources": ["S417"], "status": "measured"},
  {"year": 1960, "label": "The second stone inn is gone (it is on Swiss maps to 1967, not on the 1968 one)", "sources": ["S424", "S425"], "status": "assumption"},
  {"year": 1939, "label": "Swiss soldiers guard the pass through the war", "sources": ["S168"], "status": "marker"},
  {"year": 1952, "label": "Picnic tables appear outside the refuge", "sources": [], "status": "assumption"},
  {"year": 1958, "label": "A chairlift reaches the ridge above the pass", "sources": ["S408"], "status": "measured"},
  {"year": 1967, "label": "Red cabins replace the chairs", "sources": ["S408"], "status": "measured"},
  {"year": 1981, "label": "A button lift climbs to the pass", "sources": ["S410", "S409"], "status": "measured"},
  {"year": 1992, "label": "A new chairlift; a wide track is cut up the slope", "sources": ["S408", "S401"], "status": "measured"},
  {"year": 2003, "label": "An Abondance herd summers at Balme", "sources": ["S85"], "status": "measured"},
  {"year": 2017, "label": "The button lift's top pylon comes down", "sources": ["S116"], "status": "measured"},
  {"year": 2019, "label": "The refuge is renovated", "sources": ["S115"], "status": "measured"},
  {"year": 2032, "label": "A possible future: one chairlift replaces three T-bars (planned, no date announced)", "sources": ["S116"], "status": "assumption"}
]
for e in events: e["path"] = "both"

out = {
  "about": "Year layers at Col de Balme: lifts, buildings, tracks, cows, people. Positions are scene metres (x east, z south) from the pass marker at UTM 32N 342911 E, 5098980 N. Today's lines and footprints: IGN BD TOPO v3, queried 2026-12-08 (Licence Ouverte 2.0). Schedule: research/findings year-layers design (2026-12-07). Status words: documented, assumption, scenario, marker. Appearance (her pick E, 12-08): scar then pop for machines and buildings, fades for herds and tracks, a fading scar for removals, a one-liner per change.",
  "credits": "Lift lines, building footprints and tracks: IGN BD TOPO (Licence Ouverte 2.0). Past lines checked against swisstopo Journey through time map editions.",
  "appearance": {"scar_years": 1, "fade_years": 2, "removal_scar_years": 6, "track_widen_years": 3},
  "lifts": lifts, "buildings": buildings, "tracks": tracks, "herd": herd, "people": people, "events": events
}
json.dump(out, open('year-layers.json', 'w'), indent=1)
import collections
print(collections.Counter((t['from'], t['kind']) for t in tracks))
