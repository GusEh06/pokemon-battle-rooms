# Reglas de batalla implementadas

## Equipos
- Cada jugador elige entre **1 y 6 Pokémon**.
- Solo **1 Pokémon activo** por jugador a la vez.
- Cada Pokémon activo tiene **exactamente 4 movimientos** (sin repetidos):
  - Selección automática durante el seed, **determinística** (semilla = `pokedexId`).
  - Prioriza primero movimientos del mismo tipo del Pokémon (STAB), luego variedad de tipos.
  - Si el Pokémon no posee 4 movimientos válidos, se rellena con **Tackle** (regla de fallback documentada).

## Nivel y estadísticas
- Todos los Pokémon entran a combate a **nivel 50** con **IVs uniformes = 24**.
- Fórmulas implementadas exactamente como pide el PRD:
  - `HP = floor(((2·baseHp + ivHp) · level) / 100) + level + 10`
  - `Stat = floor(((2·base + iv) · level) / 100) + 5`

## Cálculo de daño
```
base = floor(floor(floor((2·level/5)+2) · power · (atk/def)) / 50) + 2
final = floor(base · STAB · efectividad · crítico · random)
```
- **STAB**: ×1.5 si el tipo del movimiento coincide con uno del atacante.
- **Efectividad**: producto de relaciones tipo (×0, ×0.5, ×1, ×2, ×4) usando el chart importado de PokéAPI.
- **Crítico**: probabilidad 1/16, multiplicador ×1.5.
- **Random**: factor uniforme entre 0.85 y 1.0.
- Daño mínimo = 1 (excepto inmunidad ×0).
- **Daño físico vs especial**: usa `atk`/`def` o `spAtk`/`spDef` según `damageClass` del move.
- **Status moves** (`damageClass = status`): no calculan daño, solo aplican efecto.

## Precisión
- Cada uso del movimiento tira un d100 contra `move.accuracy` (100 por defecto). Si falla → "miss".

## Orden de turno
1. Acciones de **switch** y **run** tienen prioridad alta artificial (6 y 7).
2. Movimientos se ordenan por `priority` declarado en el move.
3. A igualdad de prioridad, mayor **velocidad efectiva**.
4. A empate, aleatorio.

**Velocidad efectiva**: `spe / 2` si está paralizado.

## Estados alterados
Duración fija: **3 turnos**. Se eliminan automáticamente al expirar **o al cambiar de Pokémon** (regla del PRD).

| Estado | Efecto |
|---|---|
| **poison** | Pierde `maxHp/8` al final de cada turno |
| **burn** | Pierde `maxHp/16` al final de cada turno; `atk` físico se reduce a la mitad |
| **paralysis** | 25% no actúa; velocidad reducida a la mitad |
| **sleep** | No puede actuar mientras dure |
| **freeze** | No puede actuar; 20% de descongelarse al inicio del turno |
| **confusion** | (Reservado, no aplicado por moves actuales) |

Inmunidades: tipo Fuego no se quema; tipo Veneno y Acero no se envenenan.

## Aplicación de efectos secundarios
Tras el daño, si `move.effect.kind === "status"`, se hace una tirada vs `effect.chance`. Si pasa y el objetivo no tiene ya un estado, se aplica.

## Cambio de Pokémon
- El switch **siempre se resuelve antes** que cualquier ataque del turno.
- Al cambiar, el estado alterado del Pokémon que sale se **borra**.
- No se puede cambiar a un Pokémon debilitado o al que ya está activo.

## Debilitamiento (faint)
- HP llega a 0 → `fainted = true`.
- El siguiente turno, ese jugador **debe** elegir un switch.

## Condición de victoria
- Cuando todos los Pokémon de un jugador están debilitados → el rival gana.
- **Run / forfeit**: el rival gana automáticamente.

## Validaciones del servidor
El backend valida en cada acción:
- El jugador pertenece a la sala.
- No tiene ya una acción registrada para ese turno.
- El Pokémon activo está vivo (excepto si la acción es switch).
- El movimiento existe en el Pokémon activo y `ppCurrent > 0`.
- El switch apunta a un teamIndex válido, distinto al activo y no debilitado.

El **frontend nunca calcula daño**. Solo manda intenciones.

## Limitaciones explícitas (fuera de alcance del MVP)
- No hay habilidades (`Levitate`, `Sturdy`, etc.).
- No hay objetos equipados ni `BAG` funcional (botón decorativo).
- No hay clima, terrenos ni screens.
- Sin movimientos multi-hit, multi-turn (`Hyper Beam`, `Solar Beam` se tratan como mono-turno).
- IVs fijos, sin EVs.
- Confusión definida en el motor pero no aplicada por moves del seed.

Todas estas decisiones están documentadas y son intencionales para mantener el alcance del MVP en 1 semana.
