# API — Pokémon Battle Rooms

Base: `http://localhost:3001`

## REST

### `GET /health`
Healthcheck. → `{ ok: true }`

### `GET /api/pokemon?limit=&offset=&type=&q=`
Lista paginada del pokédex.
- `limit` (≤300, default 30)
- `offset` (default 0)
- `type` filtro por tipo (`fire`, `water`, …)
- `q` substring del nombre

Response:
```json
{ "items": [PokemonDoc...], "total": 300, "offset": 0, "limit": 30 }
```

### `GET /api/pokemon/:id`
Detalle + sus 4 movimientos.
```json
{ "pokemon": PokemonDoc, "moves": [MoveDoc...] }
```

### `GET /api/types`
Chart completo de tipos.
```json
{ "items": [{ "name": "fire", "doubleDamageTo": [...], "halfDamageTo": [...], "noDamageTo": [...] }] }
```

### `POST /api/rooms`
Crea sala. Body: `{ name }`. → `{ code, playerId }`.

### `POST /api/rooms/:code/join`
Body: `{ name }`. → `{ code, playerId }`. 404 si no existe; 400 si llena.

### `GET /api/rooms/:code`
Snapshot completo de la sala.

### `POST /api/rooms/:code/team`
Body: `{ playerId, pokedexIds: [number...1..6] }`. Construye e instancia el equipo a nivel 50.

### `POST /api/rooms/:code/ready`
Body: `{ playerId, ready: boolean }`. Cuando ambos jugadores están `ready` con equipo cargado, el servidor inicia la batalla automáticamente.

---

## WebSocket

Endpoint: `ws://localhost:3001/ws/rooms/:code?playerId=...`

### Cliente → servidor

| `type` | Payload |
|---|---|
| `ping` | (sin) — mantiene la conexión |
| `action` | `{ action: { kind: "move", moveIndex } }` |
| `action` | `{ action: { kind: "switch", teamIndex } }` |
| `action` | `{ action: { kind: "run" } }` |

### Servidor → cliente

| `type` | Payload |
|---|---|
| `room:state` | `{ room }` snapshot saneado |
| `battle:start` | `{ room }` |
| `turn:resolved` | `{ events: BattleEvent[], room }` lista ordenada de eventos del turno |
| `battle:end` | `{ winnerId }` |
| `error` | `{ error: string }` |
| `pong` | — |

### `BattleEvent` (kinds)

```ts
| { kind: "turn-start"; turn }
| { kind: "use-move"; playerId; moveName }
| { kind: "miss"; playerId }
| { kind: "damage"; playerId; amount; hpAfter; effectiveness; critical }
| { kind: "status-applied"; playerId; status }
| { kind: "status-tick"; playerId; status; amount; hpAfter }
| { kind: "status-cleared"; playerId }
| { kind: "switch"; playerId; teamIndex }
| { kind: "faint"; playerId }
| { kind: "message"; text }
```

El frontend recorre `events` secuencialmente y aplica animaciones (lunge, screen shake, drain HP, toasts) sincronizadas con cada evento.
