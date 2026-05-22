# Pokémon Battle Rooms

Aplicación web full-stack para batallas Pokémon **1 vs 1** en tiempo real mediante salas privadas con código. Los datos de Pokémon, movimientos y tipos son importados desde **PokéAPI** y persistidos en **MongoDB**. El motor de combate corre íntegramente en el backend (Hono + Bun).

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Runtime | Bun ≥ 1.1 |
| Frontend | Vite + React + TanStack Router (SPA) |
| Backend / API | Hono + WebSockets nativos de Bun |
| Base de datos | MongoDB 7 |
| Infraestructura | Docker + Docker Compose |
| UI | TailwindCSS + Framer Motion + GSAP |

> **Nota sobre el stack**: el enunciado menciona TanStack Start; se optó por Vite SPA + TanStack Router por compatibilidad directa con Clerk (SDK de cliente) y simplicidad del contenedor sin servidor SSR. El ruteo, lazy-loading y estructura de módulos son equivalentes. Ver sección [Decisiones técnicas](#decisiones-técnicas).

---

## Estructura del repositorio

```
apps/
  api/          → Hono backend, motor de batalla, seed, WebSocket hub
  web/          → Frontend React (Vite + TanStack Router)
docs/
  BATTLE_RULES.md   → Fórmulas exactas, estados, orden de turno, validaciones
  API.md            → Endpoints REST y eventos WebSocket
  ASSETS.md         → Assets visuales y de audio
docker/
  api.Dockerfile
  web.Dockerfile
docker-compose.yml
```

---

## Requisitos previos

- [Docker](https://www.docker.com/) ≥ 24 con Docker Compose v2

---

## Quickstart (Docker — recomendado)

```bash
# 1. Clonar y configurar variables de entorno
cp .env.example .env

# 2. Levantar todo: base de datos, seed, api y web
docker compose up -d
```

La primera vez Docker construye las imágenes e importa los 300 Pokémon automáticamente.  
Abre **[http://localhost:3000](http://localhost:3000)** en dos navegadores distintos (uno en modo incógnito) para simular dos jugadores.

> Si la DB ya contiene datos de un run anterior y querés re-seedear:
> ```bash
> docker compose --profile seed run --rm seed
> ```

---

## Variables de entorno

Copiá `.env.example` a `.env`. Los valores por defecto funcionan en local con Docker:

| Variable | Descripción |
|---|---|
| `MONGO_URL` | Cadena de conexión MongoDB (default: `mongodb://mongo:27017`) |
| `VITE_CLERK_PUBLISHABLE_KEY` | PK de Clerk para autenticación frontend |
| `CLERK_SECRET_KEY` | SK de Clerk para verificar tokens en el backend |
| `STRIPE_SECRET_KEY` | SK de Stripe (para compras de shinies/megas) |
| `STRIPE_WEBHOOK_SECRET` | Secret del webhook de Stripe CLI |
| `VITE_STRIPE_PUBLISHABLE_KEY` | PK de Stripe para el frontend |

---

## Flujo de juego

1. **Home** — Iniciar sesión con Clerk. Crear sala (genera código de 6 caracteres) o unirse con un código existente.
2. **Lobby** — Ambos jugadores ven la sala. Se lanza una moneda para decidir quién pickea primero.
3. **Draft (selección)** — Sistema de ban/pick alternado: cada jugador banea 2 Pokémon y pickea 6. El timer de selección es de 30 segundos por turno.
4. **Batalla** — Turnos simultáneos: ambos jugadores eligen acción (ataque, cambio o rendirse). El servidor resuelve el turno, calcula el daño y emite el nuevo estado.
5. **Victoria** — Gana quien deje sin Pokémon al rival.

---

## Fuente de datos — PokéAPI

Todos los datos de juego provienen de **[https://pokeapi.co](https://pokeapi.co)** y se persisten en MongoDB durante el seed:

| Colección MongoDB | Origen en PokéAPI | Contenido |
|---|---|---|
| `pokemon` | `/pokemon/{id}` | id, nombre, tipos, estadísticas base, sprites, moveIds |
| `moves` | `/move/{id}` | nombre, tipo, poder, precisión, prioridad, categoría de daño, efectos |
| `types` | `/type/{name}` → `damage_relations` | `doubleDamageTo`, `halfDamageTo`, `noDamageTo` por tipo |

Las **vulnerabilidades, resistencias e inmunidades** se leen directamente desde `damage_relations` de la API — no hay ninguna tabla hardcodeada en el código. En tiempo de ejecución, el servidor carga el chart desde MongoDB en memoria (`setTypeCache`) para lookups O(1) durante el combate.

---

## Importación desde PokéAPI

**Script:** `apps/api/src/seed/importPokeApi.ts`

```bash
# Con Docker
docker compose --profile seed run --rm seed

# Local
bun run seed
```

El seed:
- Importa los primeros **300 Pokémon** (configurable con `SEED_LIMIT`)
- Descarga y guarda como URL todos los sprites (front/back animados de Showdown, shiny, static, icon)
- Importa todos los **movimientos únicos** referenciados por esos 300 Pokémon
- Importa las relaciones de daño de los **18 tipos** desde `/type/{name}`
- Es **idempotente** (`upsert`), con reintentos automáticos (hasta 3 veces) y concurrencia limitada a 8

---

## Reglas de batalla implementadas

Detalle completo en [`docs/BATTLE_RULES.md`](docs/BATTLE_RULES.md). Resumen:

### Estadísticas (nivel 50, IVs = 24)
```
HP   = floor(((2 × baseHp + iv) × 50) / 100) + 50 + 10
Stat = floor(((2 × base   + iv) × 50) / 100) + 5
```

### Cálculo de daño (backend — el frontend nunca calcula)
```
base   = floor(floor(floor((2×50/5)+2) × power × (atk/def)) / 50) + 2
final  = floor(base × STAB × efectividad × crítico × random)
```
- **STAB**: ×1.5 si el tipo del movimiento coincide con un tipo del atacante
- **Efectividad**: producto de relaciones del chart de tipos (×0, ×0.5, ×1, ×2, ×4)
- **Crítico**: probabilidad 1/16, multiplicador ×1.5
- **Random**: factor aleatorio entre 0.85 y 1.0
- Daño mínimo = 1 (salvo inmunidad ×0)

### Estados alterados — duran exactamente 3 turnos
| Estado | Efecto |
|---|---|
| poison | Pierde `maxHp/8` al final de cada turno |
| burn | Pierde `maxHp/16` al final de cada turno; ataque físico a la mitad |
| paralysis | 25% de no actuar; velocidad reducida a la mitad |
| sleep | No puede actuar |
| freeze | No puede actuar; 20% de descongelarse por turno |

**Si el Pokémon es cambiado o se retira, el estado se elimina inmediatamente.**

### Orden de turno
1. Switch y rendirse tienen prioridad máxima
2. Movimientos se ordenan por `priority` del move
3. A igual prioridad: mayor velocidad efectiva (con parálisis aplicada)
4. A empate: aleatorio

### Validaciones del servidor
El backend valida en cada acción:
- El jugador pertenece a la sala
- No tiene acción registrada en el turno en curso (evita doble acción)
- El Pokémon activo está vivo
- El movimiento pertenece al Pokémon y tiene PP disponibles
- El switch apunta a un Pokémon vivo y distinto al activo

---

## Interfaz y animaciones

- Sprites 2D animados consistentes (GIFs de Pokémon Showdown) en todas las pantallas
- Barras de HP animadas con drenaje progresivo
- Animaciones de ataque, daño recibido, cambio de Pokémon y debilitamiento (Framer Motion + GSAP)
- Log de batalla en tiempo real con eficacia del ataque, estados aplicados y críticos
- BGM contextual por pantalla (Home / Pokédex / Lobby / Draft / Batalla) con toggle de mute

---

## Demo en clase

```
1. docker compose up -d
2. Abrir http://localhost:3000 en dos navegadores (uno incógnito)
3. Jugador 1: crear sala → copiar el código de 6 caracteres
4. Jugador 2: unirse con ese código
5. Coin flip → draft (ban/pick alternado) → ambos READY
6. Demostrar:
   - Sprites animados y exactamente 4 movimientos por Pokémon
   - Ataque normal y ataque súper efectivo (se muestra la etiqueta en el log)
   - Aplicación de estado (poison/burn/paralysis) — log indica turno actual
   - Tick de daño por estado al final del turno
   - Cambio de Pokémon — el estado del Pokémon saliente desaparece
   - Debilitamiento y victoria
```

---

## Decisiones técnicas

- **Vite SPA + TanStack Router en lugar de TanStack Start**: se optó por CSR puro para compatibilidad directa con el SDK de Clerk en el cliente y simplicidad del despliegue containerizado (sin servidor SSR de Node). El ruteo y estructura de módulos son equivalentes; lo único que se omite es el server-side rendering inicial.
- **Clerk en lugar de nombres temporales**: supera el requisito mínimo del enunciado. Autenticación real con Google/email, sesiones persistentes y perfil de entrenador derivado automáticamente. Habilita además un sistema de inventario (shinies/megas desbloqueables via Stripe).
- **WebSockets nativos de Bun** en lugar de Socket.IO: menor overhead, sin polyfills, sin dependencias externas.
- **Type chart en memoria**: al iniciar el servidor se carga la colección `types` de MongoDB en un `Map` (via `setTypeCache`). El cálculo de efectividad es O(1) sin queries en cada turno.
- **Sprites como URLs** (no assets locales): los GIFs se sirven en runtime desde `play.pokemonshowdown.com/sprites/ani/`. Esto garantiza consistencia visual 2D pixel-art sin aumentar el tamaño del repositorio.

---

## Limitaciones conocidas del MVP

- Sin habilidades (Levitate, Sturdy, etc.), objetos ni clima
- IVs fijos (24), sin EVs
- Movimientos multi-turno (Hyper Beam, Solar Beam) se tratan como mono-turno
- Sin reconexión automática: si un jugador cierra la pestaña durante el combate, la sala queda en estado inconcluso hasta expirar su TTL
- Botón BAG decorativo (sin items funcionales)

Ver detalle completo en [`docs/BATTLE_RULES.md`](docs/BATTLE_RULES.md).

---

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `bun run seed` | Importa 300 Pokémon + moves + tipos desde PokéAPI |
| `bun run dev:api` | API en modo watch en :3001 |
| `bun run dev:web` | Web en modo dev en :3000 |
| `bun run build:web` | Build de producción del frontend |
| `bun run start:api` | Inicia la API (producción) |
| `bun run start:web` | Sirve el build del frontend |
