# Assets requeridos — Pokémon Battle Rooms

Este documento lista TODOS los assets de arte/audio que el juego necesita para verse al 100% como la referencia (`active_battle_scene_ui.png`). Cada asset incluye **ruta exacta**, **nombre exacto**, dimensiones recomendadas y estado.

> Mientras un asset esté `[PENDIENTE]`, la UI usa **placeholders generados por CSS** (paneles con bordes y colores) que mantienen el layout y el estilo pixel-art sin romper. Reemplazar el placeholder es tan simple como dejar caer el PNG con el nombre indicado en la ruta correspondiente.

## Sprites de Pokémon

**No hay que proveerlos.** Se sirven en runtime desde:

1. `https://play.pokemonshowdown.com/sprites/ani/{slug}.gif`  (front animado)
2. `https://play.pokemonshowdown.com/sprites/ani-back/{slug}.gif`  (back animado)
3. Fallback estático: `sprites.front_default` / `sprites.back_default` de PokéAPI gen-V.
4. Fallback final: PNG estático oficial.

El **importer** persiste las 4 URLs por pokémon en MongoDB (`sprites.frontAnimated`, `sprites.backAnimated`, `sprites.frontStatic`, `sprites.backStatic`, `sprites.icon`). El frontend usa `<img>` con `image-rendering: pixelated` y degrada con `onError` si una URL falla.

CORS: Showdown sirve abierto, no requiere proxy.

---

## UI principal

Carpeta base: `apps/web/src/assets/ui/`

| Archivo | Tamaño | Estado | Descripción |
|---|---|---|---|
| `topbar-bg.png` | 1376×60 | [PENDIENTE] | Fondo barra superior, mosaico horizontal |
| `tab-active.png` | nine-slice | [PENDIENTE] | Tab seleccionada (cian con glow) |
| `tab-inactive.png` | nine-slice | [PENDIENTE] | Tabs inactivas |
| `menu-button.png` | 96×40 | [PENDIENTE] | Botón ≡ MENU esquina superior derecha |
| `nameplate-player.png` | 480×110 | [PENDIENTE] | Tarjeta paralelogramo izquierda con HP |
| `nameplate-enemy.png` | 480×110 | [PENDIENTE] | Tarjeta paralelogramo derecha (espejada) |
| `hp-bar-frame.png` | 320×16 | [PENDIENTE] | Marco de la barra de HP |
| `pokeball-mini.png` | 16×16 | [PENDIENTE] | Mini pokébola en nameplate |
| `dialog-box.png` | nine-slice | [PENDIENTE] | Caja inferior izquierda de diálogo |
| `dialog-arrow.png` | 16×16 | [PENDIENTE] | Triángulo parpadeante "continuar" |
| `moves-panel-bg.png` | nine-slice | [PENDIENTE] | Contenedor de los 4 botones de move |
| `move-btn-physical.png` | nine-slice | [PENDIENTE] | Botón naranja/rojo |
| `move-btn-special.png` | nine-slice | [PENDIENTE] | Botón púrpura/azul |
| `move-btn-status.png` | nine-slice | [PENDIENTE] | Botón verde/gris |
| `action-fight.png` | 200×60 | [PENDIENTE] | Botón rojo FIGHT |
| `action-bag.png` | 200×60 | [PENDIENTE] | Botón azul BAG |
| `action-pokemon.png` | 200×60 | [PENDIENTE] | Botón verde POKÉMON |
| `action-run.png` | 200×60 | [PENDIENTE] | Botón gris RUN |
| `cursor.png` | 16×16 | [PENDIENTE] | Cursor pixel personalizado |

### Iconos de estado alterado
Carpeta: `apps/web/src/assets/ui/status-icons/` — 24×24 cada uno.

| Archivo | Estado |
|---|---|
| `poison.png` | [PENDIENTE] |
| `burn.png` | [PENDIENTE] |
| `paralysis.png` | [PENDIENTE] |
| `sleep.png` | [PENDIENTE] |
| `freeze.png` | [PENDIENTE] |
| `confusion.png` | [PENDIENTE] |

---

## Iconos de tipo

Carpeta: `apps/web/src/assets/types/` — 32×32 cada uno, paleta oficial Pokémon.

| Archivo | Estado | Archivo | Estado |
|---|---|---|---|
| `normal.png` | [PENDIENTE] | `ground.png` | [PENDIENTE] |
| `fire.png` | [PENDIENTE] | `flying.png` | [PENDIENTE] |
| `water.png` | [PENDIENTE] | `psychic.png` | [PENDIENTE] |
| `electric.png` | [PENDIENTE] | `bug.png` | [PENDIENTE] |
| `grass.png` | [PENDIENTE] | `rock.png` | [PENDIENTE] |
| `ice.png` | [PENDIENTE] | `ghost.png` | [PENDIENTE] |
| `fighting.png` | [PENDIENTE] | `dragon.png` | [PENDIENTE] |
| `poison.png` | [PENDIENTE] | `dark.png` | [PENDIENTE] |
|  |  | `steel.png` | [PENDIENTE] |
|  |  | `fairy.png` | [PENDIENTE] |

> Mientras estén [PENDIENTE], `<TypeBadge>` renderiza un badge CSS coloreado con la paleta oficial.

---

## Escenario

Carpeta: `apps/web/src/assets/stages/`

| Archivo | Tamaño | Estado | Descripción |
|---|---|---|---|
| `arena-night.png` | 1376×500 | [PENDIENTE] | Fondo nocturno con estrellas |
| `platform-player.png` | 360×100 | [PENDIENTE] | Isla flotante de césped (jugador, grande) |
| `platform-enemy.png` | 280×80 | [PENDIENTE] | Isla flotante (enemigo, pequeña) |
| `clouds-layer.png` | tileable | [PENDIENTE] | Banda de nubes para parallax |
| `stars-overlay.png` | 256×256 | [PENDIENTE] | Capa adicional de estrellas |

> Mientras estén [PENDIENTE], el escenario se compone con `radial-gradient` para las islas + `starfield` por CSS.

---

## Efectos visuales

Carpeta: `apps/web/src/assets/effects/`

| Archivo | Estado | Uso |
|---|---|---|
| `hit-flash.png` | [PENDIENTE] | Flash blanco al impactar |
| `dust-cloud.png` | [PENDIENTE] | Nube de polvo al aparecer |
| `particle-fire.png` | [PENDIENTE] | Partículas para moves de fuego |
| `particle-water.png` | [PENDIENTE] | Partículas para moves de agua |
| `particle-electric.png` | [PENDIENTE] | Partículas para moves eléctricos |
| `particle-grass.png` | [PENDIENTE] | Partículas para moves de planta |
| `particle-shadow.png` | [PENDIENTE] | Partículas para moves de fantasma/siniestro |
| `crit-burst.png` | [PENDIENTE] | Estallido de crítico |
| `faint-smoke.png` | [PENDIENTE] | Humo al debilitar |

---

## Fuentes

Carpeta: `apps/web/src/assets/fonts/`

| Archivo | Estado | Notas |
|---|---|---|
| `PressStart2P-Regular.ttf` | [USA CDN] | Cargado vía Google Fonts; opcional descarga local |
| `VT323-Regular.ttf` | [USA CDN] | Cargado vía Google Fonts; opcional descarga local |

---

## Audio (opcional)

Carpeta: `apps/web/src/assets/audio/`

### SFX (`sfx/`)

| Archivo | Estado | Uso |
|---|---|---|
| `click.wav` | [PENDIENTE] | Click 8-bit en botones |
| `hover.wav` | [PENDIENTE] | Beep suave al hover |
| `hit-normal.wav` | [PENDIENTE] | Impacto normal |
| `hit-super.wav` | [PENDIENTE] | Impacto súper efectivo |
| `faint.wav` | [PENDIENTE] | Pokémon debilitado |
| `select.wav` | [PENDIENTE] | Confirmar selección |

### BGM (`bgm/`)

| Archivo | Estado | Uso |
|---|---|---|
| `battle-loop.ogg` | [PENDIENTE] | Loop de combate |

---

## Cómo reemplazar un asset

1. Crear/conseguir el PNG con las dimensiones indicadas (paleta limitada, 4–5 colores por elemento, sin antialiasing).
2. Copiarlo a la ruta exacta de la tabla.
3. Actualizar `[PENDIENTE]` → `[OK]` en este archivo.
4. (Opcional) Si el componente correspondiente tiene un placeholder CSS, reemplazar el `bg-*` por `<img src=…>` en el componente listado en la columna *Componente* (ver `apps/web/src/components/`).

## Resumen de placeholders activos

- Pokébolas, barras HP, paneles, tabs, botones de acción y de movimiento → **CSS puro** (estilo pixel mantenido).
- Estrellas, nubes, islas → **CSS** (radial gradients + filtros).
- Iconos de tipo → **badges CSS coloreados** (paleta oficial).
- Iconos de estado → **etiqueta de texto** (PSN, BRN, PAR, SLP, FRZ, CNF) con color del tipo asociado.
- Sprites Pokémon → **GIF Showdown** (no son assets locales).
