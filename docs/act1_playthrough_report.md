# Act 1 Playthrough Report
**Phase 6.25 — System 19**  
**Date:** 2026-06-14

---

## Playthrough Route

A complete Act 1 run follows this zone progression:

```
Ashfall Crossing (hub) → Whispering Fields (L1-5) → Old Hollow Woods (L5-8)
  → Forgotten Barrows (L8-12) → The Broken Road (L10-14)
  → Iron Quarry (L12-16) → Sunken Marsh (L14-18)
  → Temple of Echoes (L16-19) → Crimson Pass (L17-20)
  → Citadel of Ash (L18-20, final zone)
```

Estimated completion time: **6–10 hours** (11 main quests + optional side content).

---

## Zone Entry Verification

| Zone | Portal From | Entry Method | Tiles Generated |
|---|---|---|---|
| ashfall_crossing | — | Character creation | ✅ 4096 tiles |
| whispering_fields | East exit of Ashfall | Walk to portal | ✅ 4096 tiles |
| old_hollow_woods | North of Whispering Fields | Walk to portal | ✅ 4096 tiles |
| forgotten_barrows | West of Old Hollow | Walk to portal | ✅ 4096 tiles |
| the_broken_road | East of Whispering Fields | Walk to portal | ✅ 4096 tiles |
| iron_quarry | North of Broken Road | Walk to portal | ✅ 4096 tiles |
| sunken_marsh | East of Broken Road | Walk to portal | ✅ 4096 tiles |
| temple_of_echoes | North of Sunken Marsh | Walk to portal | ✅ 4096 tiles |
| crimson_pass | East of Temple | Walk to portal | ✅ 4096 tiles |
| citadel_of_ash | North of Crimson Pass | Walk to portal | ✅ 4096 tiles |

---

## Main Quest Chain Availability

All 11 main quests are accessible:

| Quest Key | Zone | Quest Giver | Type |
|---|---|---|---|
| `a_city_besieged` | ashfall_crossing | Halveth Aldric | Main |
| `the_crimson_tide_rises` | whispering_fields | Halveth | Main |
| `shadows_in_the_wood` | old_hollow_woods | Sylvena Mosswhisper | Main |
| `the_barrowmancers_work` | forgotten_barrows | Halveth (letter) | Main |
| `a_road_runs_red` | the_broken_road | Mira Halveth | Main |
| `the_iron_and_the_fire` | iron_quarry | Torven Ironmark | Main |
| `bones_of_the_marsh` | sunken_marsh | Vael the Wanderer | Main |
| `echoes_of_the_architects` | temple_of_echoes | Archivist Selye | Main |
| `the_red_commanders_pass` | crimson_pass | WARDEN-7 | Main |
| `breach_the_citadel` | citadel_of_ash | Halveth | Main |
| `the_ashen_gate` | citadel_of_ash | Halveth | Main (Final) |

---

## Act 1 Boss Encounters

| Boss | Zone | Level | Phase Trigger |
|---|---|---|---|
| Vira the Faithless | forgotten_barrows | 12 | 50% HP |
| Durk the Unyielding | iron_quarry | 16 | 40% HP |
| Helrath the Last Marshal | crimson_pass | 19 | 35% HP |
| Ignathar the Ashen | citadel_of_ash | 20 | 60%/30% HP |

Ignathar drops 3 unique items at 50% unique chance each, plus guaranteed `ignathar_ash` quest item.

---

## Narrative Completeness

- Full dialogue available for all 8 story-critical NPCs
- Halveth's completion dialogue fires "Three Gates remain open" → Act 2 hook planted
- Moral choice quests (`barrowmancers_offer`, `a_question_of_faith`) available and branching
- All 4 Act 2 hooks embedded in NPC dialogue

---

## Replay/Persistence

After completing Act 1:
- Character level: ~18–20 (depending on side quest completion)
- Zone unlock state: all 10 zones accessible via waypoints
- Waypoints persist in `character_waypoints` table
- Progress survives logout/login cycle verified in Phase 6.25 test suite (Section S11)
