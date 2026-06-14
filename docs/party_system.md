# Aethermoor — Party System (Phase 2 · System 6)

> **Status:** Implemented. `PartyService`, `PartyRepository`, `PartyController`.
> Max 4 members, create/invite/leave/kick/promote/disband/chat/loot-rule.

## Data model

```sql
parties (id, leader_id, loot_rule, max_size=4, is_active, created_at)
party_members (party_id, character_id, joined_at)   -- UNIQUE on character_id
party_chat (id, party_id, character_id, character_name, message, sent_at)
```

A character can only be in **one active party** at a time (enforced by the
`UNIQUE KEY uq_party_member_char` on `party_members.character_id`).

## Lifecycle

```
Leader creates party ──► invite members (by character_id)
                          members join (auto-join in MVP; no async invite flow needed)
                              │
                              ▼
                         party active (up to 4 members)
                              │
              ┌───────────────┼───────────────┐
         member leaves   leader leaves    leader disbands
              │          (auto-promote)       │
              ▼              │               ▼
        still active    next member      party deleted
                       becomes leader
```

## Loot rules

| Rule | Behaviour |
|---|---|
| `free_for_all` | Any member can pick up any item (default) |
| `round_robin` | Items are assigned in rotation |
| `need_greed` | Members declare; highest need wins |
| `leader_assign` | Leader manually assigns items |

Phase 2 MVP: loot rule is stored and returned; full client-side enforcement is
Phase 3 (needs a loot window UI + server-side assignment API).

## XP sharing

`PartyService::shareXP(partyId, zoneKey, totalXP)` splits XP equally among members
in the same zone who are alive. Each member receives `floor(xp / count)`.
Minimum 1 XP per member.

This is called by combat controllers after a kill when a character is in a party.

## API

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/party` | POST | player | Create a new party |
| `/api/party` | GET | player | Get your current party |
| `/api/party` | DELETE | player | Leave your party |
| `/api/party/invite` | POST | player | Invite a character (leader only) |
| `/api/party/kick` | POST | player | Kick a member (leader only) |
| `/api/party/promote` | POST | player | Promote a member to leader |
| `/api/party/disband` | DELETE | player | Disband the party (leader only) |
| `/api/party/loot-rule` | PUT | player | Set loot rule (leader only) |
| `/api/party/chat` | POST | player | Send party chat message |
| `/api/party/chat` | GET | player | Get recent chat (up to 100 msgs) |

## Instance joining

When a party member calls `POST /api/instance/enter`, the service checks for an
existing active instance for the party+zone pair and returns it (or creates a new one).
All party members share the same instance.

## Admin controls

```
GET    /api/admin/parties       — list active parties
DELETE /api/admin/parties/{id} — force-disband a party
```
