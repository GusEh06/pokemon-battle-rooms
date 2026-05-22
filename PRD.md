# PRD: Pokémon Battle Rooms

## 1. Resumen Ejecutivo

**Pokémon Battle Rooms** es una aplicación web full-stack diseñada para facilitar batallas Pokémon 1P vs 1P en tiempo real a través de un sistema de salas privadas con código. La plataforma utilizará datos reales extraídos de la PokéAPI, los cuales serán persistidos en una base de datos propia para independizar el motor de batalla de consultas externas. El proyecto tiene una duración estimada de desarrollo de 1 semana y culminará con una demostración funcional.

---

## 2. Stack Tecnológico Obligatorio

El sistema debe construirse rigurosamente utilizando las siguientes tecnologías:

* 
**Frontend:** TanStack Start.


* 
**Entorno de Ejecución:** Bun.


* 
**Backend / API:** Hono.


* 
**Base de Datos:** MongoDB.


* 
**Infraestructura:** Docker y Docker Compose.



---

## 3. Requisitos Funcionales

### 3.1. Gestión e Importación de Datos (PokéAPI)

* 
**Extracción:** Importar un mínimo de 300 Pokémon desde la PokéAPI (`https://pokeapi.co/api/v2/pokemon`).


* 
**Persistencia:** La información debe guardarse obligatoriamente en MongoDB; no se permite hardcodear los datos en el código fuente.


* 
**Datos de Pokémon:** Se debe almacenar el ID, nombre, tipos, estadísticas base, URL del sprite y los movimientos disponibles.


* 
**Datos de Movimientos:** Guardar nombre, tipo, poder, precisión, prioridad, categoría de daño y efectos relevantes.


* 
**Relaciones de Tipos:** Importar las vulnerabilidades, resistencias e inmunidades desde el endpoint de tipos para el cálculo de daño.



### 3.2. Sistema de Salas y Matchmaking

* 
**Creación y Acceso:** Un jugador debe poder crear una sala, lo que generará un código único. El segundo jugador ingresará usando dicho código.


* 
**Lobby:** Mostrar una pantalla de espera hasta que ambos jugadores estén conectados y listos para iniciar.


* 
**Autenticación:** No se requiere inicio de sesión formal; el sistema admitirá nombres temporales.



### 3.3. Motor de Batalla (Backend-driven)

* 
**Composición de Equipos:** Formato 1P vs 1P, donde cada jugador puede tener hasta 6 Pokémon en su equipo y solo un Pokémon activo en la arena.


* 
**Movimientos Restringidos:** Cada Pokémon activo debe poseer exactamente 4 movimientos válidos sin repeticiones. Si no cumple la cuota, debe ser excluido o manejado mediante una regla documentada.


* 
**Validación de Turnos:** El servidor tiene la responsabilidad absoluta de validar las acciones, asegurando que el jugador pertenece a la sala, el Pokémon está vivo, el movimiento le pertenece y no hay doble actuación por turno.


* 
**Cálculo de Daño:** El frontend tiene prohibido calcular daño. El backend aplicará una fórmula que considere: poder del movimiento, tipo, estadísticas (Ataque/Defensa), STAB (Same-Type Attack Bonus), efectividad, factor aleatorio y probabilidad de golpe crítico.


* 
**Estados Alterados:** Los estados aplicados (ej. veneno, parálisis) durarán exactamente 3 turnos. Si el Pokémon afectado es cambiado o retirado, el estado se elimina inmediatamente.


* 
**Condición de Victoria:** La partida finaliza cuando todos los Pokémon del equipo de un jugador son debilitados.



### 3.4. Interfaz de Usuario (UI) y Animaciones

* 
**Consistencia Visual:** Los sprites de los Pokémon deben pertenecer al mismo estilo artístico (por ejemplo, evitar mezclar renders 3D con pixel art 2D).


* 
**Elementos en Pantalla:** La vista de batalla debe incluir los sprites activos, los tipos de cada Pokémon, barras de vida actualizadas, botones para los 4 movimientos y la opción de cambiar de Pokémon.


* 
**Feedback Visual:** Implementar animaciones básicas para ejecutar ataques, recibir daño, realizar cambios, drenar la barra de vida y debilitamiento.


* 
**Registro (Log):** Mostrar un historial de acciones que indique la eficacia de los ataques (súper efectivo, poco efectivo, sin efecto) y los cambios de estado.



---

## 4. Fórmulas Matemáticas Sugeridas

Para mantener la coherencia sin replicar al 100% los juegos originales, el backend debe implementar las siguientes lógicas de cálculo:

* **Puntos de Salud (HP):**


$$hp = \lfloor \frac{((2 \times baseHp + ivHp) \times level)}{100} \rfloor + level + 10$$





* **Estadísticas Base:**


$$stat = \lfloor \frac{((2 \times baseStat + ivStat) \times level)}{100} \rfloor + 5$$





* **Fórmula Base de Daño:**


$$baseDamage = \lfloor \lfloor \lfloor \frac{2 \times level}{5} + 2 \rfloor \times movePower \times \frac{attackStat}{defenseStat} \rfloor / 50 \rfloor + 2$$






---

## 5. Modelo de Datos Sugerido

| Modelo | Campos |
| --- | --- |
| <br>**Pokemon** | id, pokedexId, name, types, baseStats, spriteUrl, moveIds 

 |
| <br>**Move** | id, name, type, power, accuracy, priority, damageClass, effect 

 |
| <br>**Room** | code, status, players, createdAt 

 |
| <br>**Battle** | roomCode, turn, status, players, activePokemonId, selectedAction, battleLog, winnerPlayerId 

 |

---

## 6. Entregables

1. 
**Código Fuente:** Repositorio que albergue el proyecto completo.


2. 
**Infraestructura:** Archivo `docker-compose.yml` plenamente funcional para levantar la aplicación y servicios.


3. 
**Documentación:** Archivo `README` que detalle instrucciones de ejecución, explicación de las reglas de batalla implementadas, limitaciones del sistema y el proceso de importación de la PokéAPI.


4. 
**Scripts:** Proceso o script documentado responsable de la migración de datos desde la PokéAPI.


5. 
**Demostración (Demo en Clase):** Presentación del juego en funcionamiento simulando a dos jugadores mediante sesiones o navegadores distintos, evidenciando el uso de movimientos, cálculo de daño, aplicación de estados, cambios y la condición de victoria.
