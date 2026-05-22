# Pokémon Battle Rooms

Aplicación web full-stack para batallas Pokémon **1v1** en tiempo real con salas privadas, datos importados de **PokéAPI** a **MongoDB** y una interfaz pixel-art inspirada en `active_battle_scene_ui.png`.

## Stack

- **Runtime:** Bun
- **Frontend:** TanStack Start (React + TanStack Router + SSR)
- **Backend:** Hono + WebSockets nativos de Bun
- **Base de datos:** MongoDB
- **Infra:** Docker + Docker Compose
- **UI:** TailwindCSS + Framer Motion + GSAP

## Estructura

```
apps/api/   → Hono backend + battle engine + seed
apps/web/   → TanStack Start frontend
docs/       → ASSETS.md, BATTLE_RULES.md, API.md
docker/     → Dockerfiles
```

## Requisitos

- [Bun](https://bun.sh/) ≥ 1.1 (modo local)
- [Docker](https://www.docker.com/) ≥ 24 (modo containerizado)

## Quickstart con Docker

```bash
cp .env.example .env
docker compose up -d mongo
docker compose --profile seed run --rm seed       # importa 300 pokémon, moves y type chart
docker compose up api web
```

Abre [http://localhost:3000](http://localhost:3000) en dos navegadores distintos (o ventanas incógnito) para simular dos jugadores.

## Modo local (sin Docker)

```bash
# 1. Mongo local en :27017 (asume instalado)
# 2. Instalar deps
bun install
cp .env.example .env

# 3. Seed
MONGO_URL=mongodb://localhost:27017 bun run seed

# 4. API y Web en paralelo
bun run dev:api   # :3001
bun run dev:web   # :3000
```

## Flujo de juego

1. **Home**: introduce un nombre y crea/únete a una sala.
2. **Lobby**: comparte el código (6 caracteres). Cada jugador elige 1–6 Pokémon en el TeamBuilder y marca *READY*.
3. **Battle**: cuando ambos están listos, comienza el combate. Selecciona FIGHT/POKÉMON/RUN; el servidor resuelve cada turno cuando ambos han elegido.
4. Gana quien deja al rival sin Pokémon.

## Reglas implementadas

Ver [`docs/BATTLE_RULES.md`](docs/BATTLE_RULES.md) para fórmulas exactas, estados alterados, orden de turnos y limitaciones.

Resumen:
- Nivel fijo 50, IVs = 24.
- 4 movimientos por Pokémon, selección determinística por `pokedexId`.
- Daño calculado **siempre en backend** con la fórmula del PRD + STAB + efectividad + crítico (1/16) + random (0.85–1.0).
- Estados alterados duran 3 turnos. Se eliminan al cambiar de Pokémon.
- Switch tiene prioridad sobre ataques.

## API y eventos

Ver [`docs/API.md`](docs/API.md) para endpoints REST y catálogo de eventos WebSocket.

## Importación PokéAPI

Script: `apps/api/src/seed/importPokeApi.ts` — ejecutar con `bun run seed`.

- Trae los primeros 300 pokémon (`SEED_LIMIT` configurable).
- Resuelve sprites animados desde PokéAPI Showdown (`https://play.pokemonshowdown.com/sprites/ani/{slug}.gif` y `ani-back/...`) y los persiste como URLs.
- Trae el catálogo único de movimientos referenciados.
- Trae el chart de los 18 tipos.
- Idempotente (`upsert`), reintenta hasta 3 veces, concurrencia limitada a 8.

## Assets

Ver [`docs/ASSETS.md`](docs/ASSETS.md) para la lista completa de assets visuales y de audio que el juego puede consumir, con **rutas exactas** y **nombres exactos**. Mientras estén pendientes, la UI usa placeholders CSS que mantienen el estilo pixel-art.

> Los **sprites de los Pokémon NO son assets locales** — se sirven en runtime desde PokéAPI/Showdown. Solo necesitas proveer UI, iconos de tipo, escenarios, efectos y opcionalmente audio.

## Demo en clase

1. Levanta `docker compose up`.
2. Abre dos pestañas en `localhost:3000` (una incógnito).
3. En una crea sala → comparte código.
4. La otra se une, ambos eligen equipo → READY.
5. Demuestra: ataque normal, ataque súper efectivo, fallo, crítico, aplicación de estado (poison/burn/paralysis), tick de estado, cambio de Pokémon (que limpia estado), debilitamiento y victoria.

## Decisiones técnicas

- **TanStack Router + Vite SPA en lugar de TanStack Start**: optamos por CSR puro (Vite + TanStack Router) por compatibilidad inmediata con el SDK de Clerk en el cliente y simplicidad del despliegue containerizado (sin server SSR de Node). El ruteo, lazy-loading y data-loading de TanStack Router se preservan; lo único que se omite es el render del lado servidor.
- **Clerk en lugar de "nombres temporales"**: superamos el requisito mínimo del enunciado con autenticación real (Google/email + sesiones persistentes) para que cada jugador tenga un perfil estable y un inventario propio (shinies / megas desbloqueadas). El `trainerName` mostrado en la batalla se deriva automáticamente del perfil de Clerk.
- **MongoDB como única fuente para la batalla**: tras el `seed`, el motor de combate no vuelve a consultar PokéAPI. El type chart se carga en memoria al iniciar el servidor (`hub.ts:99` → `setTypeCache`) desde la colección `types` para garantizar latencia O(1) en el cálculo de efectividad.
- **WebSockets nativos de Bun**: en lugar de Socket.IO. Más liviano, sin polyfills y sin dependencias externas.
- **Sprites animados de Showdown**: para mantener consistencia visual 2D pixel-art, todos los sprites son GIFs animados de `play.pokemonshowdown.com/sprites/ani/`. Se persisten como URLs (no se descargan al servidor).

## Limitaciones del MVP

- Sin habilidades, items, clima, terrenos ni movimientos multi-hit.
- IVs fijos, sin EVs.
- Botón BAG decorativo.
- Sin reconexión avanzada (si se cierra la pestaña en mitad del combate, la sala queda inconclusa hasta TTL).

Detalles en `docs/BATTLE_RULES.md`.

## Scripts npm

| Comando | Descripción |
|---|---|
| `bun run dev:api` | API en modo watch en :3001 |
| `bun run dev:web` | Web (TanStack Start) en :3000 |
| `bun run seed` | Ejecuta el importer |
| `bun run build:web` | Build producción del frontend |
| `bun run start:api` | Inicia API |
| `bun run start:web` | Inicia web (post-build) |
