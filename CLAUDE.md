# Tenten

Animaciones estilo Clawd (personaje pixel art + fondo denso de puntitos vivo),
creadas por un agente de IA y retocadas a mano en un Studio web.

Este repo es la versión profesional, empezada de cero el 2026-12-01. El
experimento anterior vive en `../tenten-lab` y es solo material de consulta.

**Antes de hacer nada, lee `docs/BRIEF.md` completo.** Tiene la razón de ser,
lo que enseñó el experimento, las decisiones ya tomadas, el modelo propuesto y
los pasos.

Reglas que no se discuten:

- TypeScript; el núcleo no tiene dependencias y corre en Node y en navegador.
- Sin render en terminal y sin MCP.
- Purgar antes que añadir.
- Un paso a la vez; cada paso termina con una imagen o GIF para el dueño.
- El criterio de aceptación es comparar contra `docs/refs/`.
- No commitear ni publicar sin que el dueño lo pida.

Estado (2026-12-01): pasos 1 y 2 construidos. El dueño vio el GIF del lago y
dijo seguir (el bote aún no se parece al de la referencia, pero le gusta).
El fondo es opcional y la rejilla de puntos es un estilo por escena (ver las
referencias añadidas en la sección 1 del brief). Escenas: `lago` (terminal),
`libros` (sin fondo), `chispa` (rejilla cuadrada), `pesca` (líneas),
`confeti` (desfase), `canasta` (tema claro), `halfpipe` (giro), `mosca` (maru).
Paso 3 corrido tres veces (`eval/runs/2026-12-01-a`, `-b`, `-c`, cada una con
su `RESULTS.md`). Los agentes frescos sacan 15–16 de 20 frente a 18 de las
escenas de la casa, y dos rondas de mejoras de API no movieron esa nota. Lo
que sí cambió: 5/5 dejan lo dibujado en `cast.json` (antes 0/5). Lo que separa
15 de 18 es dibujo y puesta en escena (proporciones, utilería, composición),
no movimiento. Las escenas de las rondas a y b usan API vieja y ya no corren.
A todo subagente se le fija tope de rondas desde el prompt (ver `eval/README.md`).

Modelo actual (el brief describe la propuesta inicial; esto es lo que hay):
una parte tiene dibujos y `keys` en segundos con dos pistas (dibujo y
posición), más `repeat`, `delay`, `sway`, `rock`, `scale`, `flip`, `z` y
`anchors`; una `line` une dos puntos que se mueven. El fondo es opcional y su
rejilla es un estilo por escena. La guía del agente es `docs/AGENT.md`.

Paso 4 (Studio): `src/studio/` (página) y `src/node/studio.ts` (servidor).
Edita `cast.json`: escenario con arrastre, editor de píxeles, dibujos, paleta,
línea de tiempo con claves, puntos con nombre, deshacer y guardar. No edita
fondos. Paso 5 a medias: skill en `.claude/skills/tenten/`, ocho escenas de
ejemplo, `README.md`, comandos `new` y `trace`; falta empaquetar para instalar
fuera del repo.

Versión de prueba entregada al dueño el 2026-12-01: `docs/PROBAR.md` lista qué
recorrer y separa lo que se probó en navegador de lo que solo está escrito.
Pendiente su veredicto, sobre todo del movimiento (nadie lo ha visto moverse
salvo él) y del Studio.

Comandos (desde la raíz):

- `node src/node/cli.ts look scenes/lago/scene.ts --ref docs/refs/clawd-bote-lago.png`
- `node src/node/cli.ts export scenes/lago/scene.ts -o out/lago.gif` (o `.mp4`, `.png`)
- `node src/node/cli.ts view scenes/lago/scene.ts` (visor con recarga en vivo)
- `node src/node/cli.ts studio scenes/libros/scene.ts` (Studio, puerto 4174)
- `node src/node/cli.ts new scenes/x` y `... trace imagen.png --grid … --size …`
- `npm run check` (tipos) y `npm test` (12 pruebas del núcleo)
