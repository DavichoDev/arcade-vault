# SPEC 05 — Juego Asteroids real en el Player (`asteroids`)

> **Status:** Approved
> **Depends on:** SPEC 01
> **Date:** 2026-12-27
> **Objective:** Portar el juego de `references/started-games/02-asteroids/` a un motor TypeScript con callbacks y montarlo en `/games/asteroids/play`, con su HUD de canvas intacto y notificando a React para el HUD, la pausa, el botón END y el modal GAME OVER del Player.

---

## Por qué existe este spec

El Player del SPEC 01 es una maqueta: la puntuación sube con un `setInterval` y no hay juego real. `references/started-games/02-asteroids/` es un juego completo en canvas puro (`game.js`, ~510 líneas) que usa globals, lee `document.getElementById('canvas')`, registra listeners en `window` sin cleanup, dibuja su propio HUD en español y se reinicia con la tecla Espacio (el HUD se conserva, traducido; el reinicio pasa al modal). Nada de eso convive bien con React y con navegación cliente. Este spec es el primer juego real de la plataforma y fija el patrón (motor sin React + callbacks) que seguirán los siguientes.

---

## Scope

**In:**

- Motor en `lib/games/asteroids/` portado de `game.js` a TypeScript: clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, estado de partida y loop con `requestAnimationFrame`. Sin globals ni acceso a `document`: recibe el `<canvas>` por constructor.
- Comportamiento original intacto: 3 vidas, invencibilidad con parpadeo al reaparecer, asteroides que se parten (3 → 2 → 1), puntos 20 / 50 / 100, niveles con `3 + level` asteroides, partículas y power-up de triple disparo (con su contador `3x` dibujado en el canvas).
- Controles originales: `←` `→` rotar, `↑` propulsar, `Espacio` disparar.
- El motor notifica a React por callbacks: puntuación, vidas, nivel y game over.
- `GamePlayer` monta el motor solo cuando `id === "asteroids"` y alimenta su HUD existente con los valores reales (puntuación, vidas, nivel).
- PAUSE/RESUME detiene y reanuda el loop de verdad; END termina la partida; al perder la última vida se abre el modal GAME OVER con la puntuación real; PLAY AGAIN reinicia el motor.
- El canvas conserva su HUD propio (`SCORE`, `LEVEL`, iconos de vidas, contador `3x`) y su overlay `GAME OVER`, traducidos a inglés. Es una capa del juego y coexiste con el HUD y el modal de React.
- El overlay del canvas muestra `GAME OVER` y `SCORE: {n}` sin la instrucción de reiniciar con Espacio; reiniciar se hace desde `PLAY AGAIN` del modal.
- Bloqueo de `preventDefault` en flechas y Espacio solo mientras la partida corre.
- Canvas con resolución lógica 800×600, escalado con CSS manteniendo 4:3 dentro de `.crt-screen`.
- Los otros 7 juegos conservan la simulación actual del Player sin cambios.
- Renombrar el id del juego de `rocks` a `asteroids` en `lib/games.ts` (la ruta pasa a `/games/asteroids` y `/games/asteroids/play`) y actualizar su referencia `gameId` en `lib/home.ts`. Título, textos, `cover-rocas`, `best` y `plays` no cambian.

**Out of scope (para futuros specs):**

- Guardar la puntuación: `SAVE SCORE` sigue siendo el toast simulado (irá con el spec de auth/puntuaciones sobre Supabase).
- Controles táctiles o gamepad; en móvil el canvas se ve pero no se juega.
- Sonido, tecla de pausa por teclado, ajustes de dificultad.
- Mostrar el power-up 3x en el HUD de React (se queda en el canvas).
- Reiniciar con Espacio desde el overlay del canvas.
- Portar los otros juegos de `references/started-games/` (`03-tetris`, `04-arkanoid`).
- Otros cambios en `lib/games.ts`: el título `ROCKS`, la descripción (menciona UFOs, que el juego no tiene), `cover`, `best` y `plays` no se tocan.
- Copiar `index.html`, `favicon.svg`, `README.md` y `CLAUDE.md` de la referencia.
- Tests automatizados.

---

## Data model

Esta feature no introduce datos persistentes ni tipos nuevos de catálogo. El único cambio de datos es el id del juego (`"rocks"` → `"asteroids"`) en `lib/games.ts` y su referencia en `lib/home.ts`. `lib/scores.ts` no cambia, pero `seededScores` depende de `id.length`, así que el ranking de este juego variará (es aceptable, como en SPEC 01). Además define el contrato del motor:

```ts
// lib/games/asteroids/engine.ts
export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};

export class AsteroidsEngine {
  constructor(canvas: HTMLCanvasElement, callbacks: AsteroidsCallbacks);
  start(): void; // registra listeners y arranca el loop
  pause(): void; // detiene update/draw y deja de bloquear teclas
  resume(): void;
  end(): void; // termina la partida y llama a onGameOver
  destroy(): void; // cancela el loop y quita los listeners
}
```

Archivos:

| Archivo                           | Contenido                                                                                                                                                |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/games/asteroids/entities.ts` | `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, constantes (`RADII`, `SPEEDS`, `POINTS`, power-up) y utilidades (`wrap`, `dist`, `rand`, `randInt`) |
| `lib/games/asteroids/engine.ts`   | `AsteroidsEngine`, estado de partida, input, update, draw y loop                                                                                         |
| `components/asteroids-canvas.tsx` | Client Component: crea el motor en `useEffect`, lo pausa según prop y lo destruye en el cleanup                                                          |

Convenciones:

- Resolución lógica fija `W = 800`, `H = 600`; el escalado visual es solo CSS.
- Las entidades reciben el `CanvasRenderingContext2D` en `draw(ctx)`; no lo guardan en un módulo.
- El motor llama a `onScore`, `onLives` y `onLevel` solo cuando el valor cambia, no en cada frame.
- `dt` se limita a 50 ms, como en el original.
- Estado interno del motor: `'playing' | 'dead' | 'gameover'`, igual que el original.
- Todo texto del canvas está en inglés: `SCORE  {n}`, `LEVEL {n}`, `3x  4.2s`, `GAME OVER` y `SCORE: {n}`.
- El HUD de canvas y el de React muestran los mismos valores; la fuente de verdad es el motor y React solo los refleja por callbacks.

---

## Implementation plan

Antes de empezar: leer en `node_modules/next/dist/docs/` las guías de Client Components y de `cacheComponents` / `partialPrefetching` aplicables a `/games/[id]/play`, según `CLAUDE.md` / `AGENTS.md`. Para cualquier ajuste de UI usar `/frontend-design` (CLAUDE.md).

1. **Renombrar el id.** Cambiar `id: "rocks"` por `id: "asteroids"` en `lib/games.ts` y `gameId: "rocks"` por `gameId: "asteroids"` en `lib/home.ts`. Verificación: `npx tsc --noEmit` pasa y `/games/asteroids` muestra el detalle del juego.
2. **Utilidades y entidades simples.** Crear `lib/games/asteroids/entities.ts` con constantes, utilidades, `Particle` y `Bullet`, tipadas y con `draw(ctx)`. Verificación: `npx tsc --noEmit` pasa.
3. **Resto de entidades.** Añadir `Asteroid` (con `split()`), `PowerUp` y `Ship` a `entities.ts`; `Ship` recibe el objeto de teclas por parámetro en `update` en vez de leer un global. Verificación: `npx tsc --noEmit` pasa.
4. **Motor.** Crear `lib/games/asteroids/engine.ts` con `AsteroidsEngine`: input (`keydown`/`keyup` con `preventDefault` en flechas y Espacio solo mientras `playing` o `dead` y sin pausa), estado, colisiones, niveles, loop y callbacks; `draw` conserva el HUD y el overlay del original, traducidos, con el overlay de game over sin la línea de reinicio y sin reiniciar con Espacio. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
5. **Componente de canvas.** Crear `components/asteroids-canvas.tsx` (`"use client"`): `<canvas width={800} height={600}>`, motor creado en `useEffect`, `pause()`/`resume()` según la prop `paused`, `destroy()` en el cleanup. Verificación: compila sin errores.
6. **Integrar en el Player.** En `components/game-player.tsx`, cuando `id === "asteroids"`, renderizar `<AsteroidsCanvas>` en lugar de `.game-arena` y no arrancar el `setInterval`; vidas, puntuación y nivel del HUD salen de los callbacks; END llama a `end()`; `onGameOver` abre el modal; PLAY AGAIN remonta el canvas con un `key` nuevo. Los demás ids no cambian. Verificación: `/games/asteroids/play` es jugable de principio a fin.
7. **Escalado.** En `app/globals.css`, añadir las reglas del canvas dentro de `.crt-screen` (`width: 100%`, `aspect-ratio: 4 / 3`, `display: block`). Verificación: a 1280 px y a 375 px de ancho el canvas se ve completo y sin scroll horizontal.

---

## Acceptance criteria

**General**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `/games/asteroids/play` no muestra errores ni warnings de hydration en la consola.
- [ ] `/games/block-buster/play` (y los otros 6 ids) se ven y se comportan igual que antes: puntuación simulada, pausa y END.
- [ ] No hay `fetch`, Server Action ni API route nueva, y no se escribe nada nuevo en `localStorage`.
- [ ] `/games/asteroids` muestra el detalle de ROCKS y `/games/rocks` y `/games/rocks/play` devuelven 404.
- [ ] La actividad reciente del Home sigue mostrando ROCKS y enlaza a `/games/asteroids`.
- [ ] No quedan referencias a `"rocks"` como id en `lib/` ni `components/`.
- [ ] `lib/scores.ts` y las demás rutas no tienen cambios.

**Juego**

- [ ] Al entrar en `/games/asteroids/play` aparecen la nave en el centro y 4 asteroides grandes, sin pulsar nada.
- [ ] `←` `→` rotan la nave, `↑` la propulsa y `Espacio` dispara.
- [ ] Destruir un asteroide grande suma 20, uno mediano 50 y uno pequeño 100, y el HUD de React lo refleja.
- [ ] Un asteroide grande se parte en medianos y uno mediano en pequeños; uno pequeño desaparece.
- [ ] Al chocar con un asteroide se pierde una vida, el HUD baja de 3 a 2 corazones y la nave reaparece parpadeando e invencible.
- [ ] Al destruir todos los asteroides el nivel del HUD sube de 01 a 02.
- [ ] El power-up de triple disparo, al recogerlo, dispara 3 balas y muestra el contador `3x` en el canvas.
- [ ] El canvas dibuja `SCORE`, `LEVEL` y los iconos de vidas, con los mismos valores que el HUD de React en todo momento.
- [ ] Al perder la última vida, el canvas muestra `GAME OVER` y `SCORE: {n}` y el modal de React se abre a la vez.
- [ ] Ningún texto del canvas está en español y pulsar Espacio con el overlay visible no reinicia la partida.

**Integración con el Player**

- [ ] PAUSE congela asteroides, balas y nave; RESUME continúa desde el mismo punto.
- [ ] Con el juego en marcha, flechas y Espacio no hacen scroll en la página.
- [ ] Con el juego en pausa o en GAME OVER, Espacio escribe un espacio en el campo de nombre del modal.
- [ ] Al perder la tercera vida se abre el modal GAME OVER con la puntuación real.
- [ ] END abre el modal GAME OVER con la puntuación actual.
- [ ] PLAY AGAIN deja puntuación en 0, 3 vidas, nivel 01 y una partida nueva en marcha.
- [ ] `SAVE SCORE` muestra `▸ SCORE SAVED_` y no persiste nada.
- [ ] EXIT, BACK TO THE VAULT y la navegación del Nav destruyen el motor: tras salir, no quedan listeners de teclado ni `requestAnimationFrame` activos y no hay warnings.
- [ ] Salir y volver a entrar a `/games/asteroids/play` arranca una partida limpia (sin velocidad doble ni dobles disparos).

**Responsive**

- [ ] A 1280 px el canvas llena `.crt-screen` manteniendo 4:3 y sin deformar la nave.
- [ ] A 375 px no hay scroll horizontal en `/games/asteroids/play`.

---

## Decisions

- **Yes:** motor TypeScript sin React que recibe el `<canvas>` y notifica por callbacks. Es lo que pidió el usuario ("el canvas notifica a React") y permite probar y reiniciar el motor sin depender del árbol de React.
- **No:** `game.js` en `public/` con `<script>` o `<iframe>`. Los globals y los listeners sin cleanup se duplican al navegar, y no puede alimentar el HUD ni la pausa.
- **Yes:** mantener el HUD y el overlay del canvas y, además, notificar a React, que conserva su HUD. Decisión del usuario: el juego trae su propia capa de UI y debe seguir siendo completo por sí mismo.
- **No:** quitar el HUD del canvas para dejar solo el de React. Se propuso primero y el usuario lo descartó.
- **Yes:** traducir el HUD y el overlay del canvas al inglés. `CLAUDE.md` exige UI en inglés.
- **Yes:** el overlay de game over no reinicia con Espacio; el reinicio es `PLAY AGAIN`. Con el modal abierto, Espacio reiniciaría la partida mientras se escribe el nombre.
- **No:** overlay con `ESPACIO PARA REINICIAR`. Choca con el campo de nombre del modal.
- **Yes:** el power-up 3x conserva su contador en el canvas. No obliga a añadir un stat nuevo al HUD de React que compartirían todos los juegos.
- **No:** quitar el power-up. Es parte del juego original aunque el README no lo mencione.
- **Yes:** conectar PAUSE, END y GAME OVER a los controles del Player. Si no, el Player quedaría con botones sin función.
- **No:** dejar el overlay del canvas con "ESPACIO PARA REINICIAR". Compite con el modal existente.
- **Yes:** renombrar el id a `asteroids` (pedido del usuario). La URL describe el juego y coincide con la carpeta de referencia `02-asteroids`.
- **No:** mantener `rocks` como alias o redirección. No hay URLs publicadas que proteger y añadiría una ruta más.
- **Yes:** dejar el título `ROCKS` y `cover-rocas`. El usuario pidió cambiar solo la ruta.
- **Yes:** solo `asteroids` es real; los otros 7 ids siguen simulados. Es el "primer juego" que se pidió; el resto tendrá su propio spec.
- **No:** usar el motor en todos los ids. Falsearía el catálogo.
- **No:** ruta dedicada para asteroides. Duplicaría el Player y se alejaría del catálogo.
- **Yes:** `SAVE SCORE` sigue simulado. La persistencia real depende de auth y tablas (fuera de SPEC 04).
- **No:** `localStorage` para mejor puntuación. Desincronizaría con `seededScores` y el Hall of Fame.
- **Yes:** `preventDefault` en flechas y Espacio solo mientras el juego corre. Evita el scroll sin romper la escritura en el modal.
- **Yes:** escalado CSS con resolución lógica 800×600. La física y las colisiones no cambian con el tamaño de pantalla.
- **No:** controles táctiles en este spec. Es una feature de UI propia.
- **Yes:** `key` para remontar el canvas en PLAY AGAIN. Garantiza estado limpio sin lógica de reset duplicada en React.
- **Yes:** verificación por checklist manual más lint/tsc/build, como en SPEC 01–03.

---

## Risks

| Riesgo                                                                                                                                  | Mitigación                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Los listeners de teclado o el loop sobreviven al desmontar (StrictMode monta dos veces en dev) y el juego duplica velocidad o disparos. | `destroy()` cancela el `requestAnimationFrame` y quita los listeners; el `useEffect` crea y destruye el motor simétricamente. Comprobar en `npm run dev` con StrictMode. |
| `preventDefault` en Espacio impide escribir en el campo de nombre del modal.                                                            | El motor solo bloquea teclas en estado `playing`/`dead` y sin pausa; tras game over deja de bloquear.                                                                    |
| `dt` enorme al volver de otra pestaña teletransporta la nave o rompe colisiones.                                                        | Mantener el tope de 50 ms del original y, al reanudar tras pausa, resetear la marca de tiempo del loop.                                                                  |
| Los callbacks de React (`onScore`, etc.) cambian de identidad en cada render y el motor guarda una versión vieja.                       | El motor recibe los callbacks por referencia estable (`useRef`/`useEffectEvent`) y el `useEffect` no depende de ellos.                                                   |
| `cacheComponents` / `partialPrefetching` afectan a una ruta con Client Component de canvas.                                             | Leer las guías antes de empezar; `/games/[id]/play` ya usa `generateStaticParams` y el canvas solo se monta en cliente.                                                  |
| El canvas escalado se ve borroso o deformado en pantallas con `devicePixelRatio` alto.                                                  | Se acepta la resolución lógica 800×600 en este spec; escalar por DPR queda para un spec de pulido.                                                                       |

---

## What is **not** in this spec

- Guardar puntuaciones (Supabase o `localStorage`).
- Controles táctiles, gamepad, sonido o pausa por teclado.
- Los otros juegos de `references/started-games/` ni el resto de ids del catálogo.
- Cambios en los textos o datos de `lib/games.ts` distintos del id.
- Power-up 3x en el HUD de React.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
