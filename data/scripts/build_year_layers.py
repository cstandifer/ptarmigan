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
      "Same corridor on the 1971 and 2019 Swiss map editions. Removed in 2032 by the Caiset chair scenario (placeholder year)."),
  lift("col_de_balme", "Col de Balme button lift", [
      {"from": 1981, "to": 2016, "look": "button", "status": "documented"},
      {"from": 2017, "to": 2031, "look": "button_short", "status": "documented"},
      {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}],
      10, ["S116", "S409", "S410", "S401"],
      "Year conflict 1981 (S410) or 1982 (S409); 1981 used because the 1982 map edition already shows it. Line from IGN; IGN puts the top at 2,186 m by the pass while S116 gives 2,127 m and 925 m long: the IGN line is used and the difference is noted. 2017: top pylon removed (9 pylons)."),
  lift("plan_des_reines", "Plan des Reines T-bar", [
      {"from": 1990, "to": 2031, "look": "tbar", "status": "documented"},
      {"from": 2032, "to": 2100, "look": "gone", "status": "scenario"}],
      11, ["S116"], "Removed in 2032 by the Caiset chair scenario (placeholder year)."),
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
      {"from": 2032, "to": 2100, "look": "chair1992", "status": "scenario"}], 10, ["S116"],
      "Planned in S116 with no date or line. Placeholder year 2032 and a placeholder line on the Col de Balme button-lift corridor, today's chair design.",
      line=L['col_de_balme']['line']),
  lift("second_future_chair", "A second new chairlift (a possible future)", [
      {"from": 2045, "to": 2100, "look": "chair1992", "status": "scenario"}], 11, [],
      "No source. Placeholder year about 2045 and a placeholder line on the Plan des Reines corridor, today's chair design (her words 12-07).",
      line=L['plan_des_reines']['line']),
]

def bld(id_, eras, sources, note, ring=None, height=None):
    b = B.get(id_, {})
    return {"id": id_, "ring": ring or b['ring'], "height_m": height or b['height_m'], "eras": eras, "sources": sources, "note": note}

# French Pavilion: position is a guess. The 1891 treaty puts the border line between two buildings (S113);
# drawn about 35 m west of the refuge, on the French side. Size from design sheet 2 (about 10 x 7 m).
rx, rz = -18.0, -39.0
pav = [[rx-40, rz-6], [rx-30, rz-6], [rx-30, rz+1], [rx-40, rz+1]]

buildings = [
  bld("refuge", [
      {"from": 1864, "to": 1951, "look": "hotel1864", "status": "documented"},
      {"from": 1952, "to": 2018, "look": "refuge1952", "status": "documented"},
      {"from": 2019, "to": 2100, "look": "refuge2019", "status": "documented"}],
      ["S411", "S112", "S115", "S417", "S421", "S422"],
      "Footprint from IGN BD TOPO (233 m2; VECTOR25 gives 275 m2). Opening about 1864 (Baedeker 1863: 'shortly to be opened'). Two storeys (GWR). Looks from design sheet 1. 1952 look change is a placeholder tied to her 1952 picnic-table pick [assumption]."),
  bld("french_pavilion", [
      {"from": 1850, "to": 1863, "look": "pavilion", "status": "documented"},
      {"from": 1864, "to": 1901, "look": "pavilion_empty", "status": "assumption"}],
      ["S112", "S411", "S113"],
      "Wooden chalet, red roof (Dumas 1832 via S112). Position is a GUESS. Empty from about 1864 and gone by 1902, leaving a footing (assumption A1).", ring=pav, height=5),
]
for i, k in enumerate(["balme_1", "balme_2", "balme_3", "balme_4", "balme_6", "balme_7", "balme_9"]):
    buildings.append(bld(k, [{"from": 1850, "to": 2100, "look": "cowshed", "status": "documented"}], ["S111", "S417"],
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

# Cows by era: counts per era are [assumption] anchored on documented eras (design doc 2c). Where: pasture
# around the Chalets de Balme and the slope below the pass.
herd = {
  "pasture_centres": [[-1560, 600], [-1100, 420], [-700, 250]],
  "spread_m": 70,
  "eras": [
    {"from": 1850, "to": 1876, "cows": 40, "status": "assumption", "note": "Cows on both sides, breed unknown (S44, S114). Count is a guess."},
    {"from": 1877, "to": 1950, "cows": 80, "status": "assumption", "note": "Peak alpage (her decision 11-29). Loriaz held about 250 animals before 1914, analogy only (S44). Count is a guess."},
    {"from": 1951, "to": 1965, "cows": 35, "status": "assumption", "note": "Last families give up their cows; pasture shrinks 200 to about 140 ha (S85)."},
    {"from": 1966, "to": 2002, "cows": 12, "status": "assumption", "note": "Small herd: cows at Balme in these years are a GAP (assumption A4)."},
    {"from": 2003, "to": 2100, "cows": 50, "status": "documented", "note": "Abondance herd, 30 cows and 20 heifers, mid-June to early September (S85, S127). Held after 2026 [assumption]."}
  ]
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
  {"year": 1902, "label": "The old French inn is gone, only its footing left", "sources": ["S112"], "status": "assumption"},
  {"year": 1939, "label": "Swiss soldiers guard the pass through the war", "sources": ["S168"], "status": "marker"},
  {"year": 1952, "label": "Picnic tables appear outside the refuge", "sources": [], "status": "assumption"},
  {"year": 1958, "label": "A chairlift reaches the ridge above the pass", "sources": ["S408"], "status": "measured"},
  {"year": 1967, "label": "Red cabins replace the chairs", "sources": ["S408"], "status": "measured"},
  {"year": 1981, "label": "A button lift climbs to the pass", "sources": ["S410", "S409"], "status": "measured"},
  {"year": 1992, "label": "A new chairlift; a wide track is cut up the slope", "sources": ["S408", "S401"], "status": "measured"},
  {"year": 2003, "label": "An Abondance herd summers at Balme", "sources": ["S85"], "status": "measured"},
  {"year": 2017, "label": "The button lift's top pylon comes down", "sources": ["S116"], "status": "measured"},
  {"year": 2019, "label": "The refuge is renovated", "sources": ["S115"], "status": "measured"},
  {"year": 2032, "label": "A possible future: one chairlift replaces three T-bars", "sources": ["S116"], "status": "scenario"},
  {"year": 2045, "label": "A possible future: another new chairlift", "sources": [], "status": "scenario"}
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
