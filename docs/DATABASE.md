# Database

## Storage model
- Database/provider: **None in core scope.** All fight state lives in memory in the player's client for the duration of the visit and is lost on reload, which is intended (a run is under 5 minutes). Stretch F-12 only: Decentraland authoritative Multiplayer Server `Storage` (see ARCHITECTURE.md).
- Ownership model: single player per client.
- Data classification: core stores nothing. Stretch leaderboard would store public data: a wallet address (public on-chain identity) and a clear time.

## Entities
| Entity | Purpose | Owner | Retention |
| --- | --- | --- | --- |
| FightState (in memory) | Current run state, see ARCHITECTURE.md Interfaces | Player's client | Until reload or Play Again |
| BestTime (stretch F-12) | Player's best clear | System (server), keyed by player address | Until the World is taken down |
| Leaderboard (stretch F-12) | Top 10 clear times | System (server) | Until the World is taken down |

## Schema
- Core: no persistent schema.
- Stretch F-12 (Proposal - needs approval, only if F-12 is built):
  - `Storage.player` key `best` per address: `{ timeMs: int, deaths: int, at: string (ISO 8601 UTC) }`.
  - Scene `Storage` key `leaderboard`: `Array<{ address: string (lower-case), name: string, timeMs: int }>`, max 10 entries, sorted ascending by `timeMs`.

## Relationships
- Leaderboard entry references a player address; one entry per address (best only). Updating a player's best replaces their entry.

## Access rules
- Core: n.a.
- Stretch: only the server writes. Clients send a "run finished" message; the server times the run itself from its own start/finish messages and rejects times under a floor (e.g. 60 s) to limit spoofing. Clients read the top 10 via a server message.

## Queries and indexes
- Stretch: read top 10 (single key), read one player's best (single key). No indexes.

## Migrations and seed data
- None. Seed data for demos: none needed (fight state starts fresh).

## Data validation
- Logic module clamps: `bossHp` 0..4, `hearts` 0..3, pylon charge 0..1, vent progress 0..1. Unit tests cover clamps (TESTING.md).
- Stretch: server validates `timeMs` is an integer within [60_000, 1_800_000] and that `Storage.set` returned true.
