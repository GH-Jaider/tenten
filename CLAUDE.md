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
- El criterio de aceptación es comparar contra `docs/refs/` (capturas de
  Clawd: solo en el disco del dueño, fuera de git desde 2026-12-03 porque el
  repo es público y no son nuestras).
- No commitear ni publicar sin que el dueño lo pida.

Estado (2026-12-02): los cinco pasos del brief están construidos.
El fondo es opcional y la rejilla de puntos es un estilo por escena (ver las
referencias añadidas en la sección 1 del brief). Escenas: `lago` (terminal),
`libros` (sin fondo), `chispa` (rejilla cuadrada, chispas), `pesca` (líneas),
`confeti` (salto y dos emisores), `canasta` (tema claro), `halfpipe` (giro,
polvo), `mosca` (maru; movimientos con nombre). Todas a 25 fps.

Modelo actual (el brief describe la propuesta inicial; esto es lo que hay):
una parte tiene dibujos, `moves` (jump, go, shake, swing, orbit) y `keys` en
segundos con pistas de dibujo, posición, giro y espejo, más `repeat`,
`delay`, `sway`, `rock`, `scale`, `flip`, `z` y `anchors`; una `line` une dos
puntos que se mueven; un `emit` suelta partículas cuadradas. La guía del
agente es `docs/AGENT.md` (incluye reglas de puesta en escena) y
`characters/props.json` es la utilería lista. Personajes propios en
`characters/`: maru, koten (shiba), tenbo (llama), piyo (pollito) y moku
(nube), cada uno una parte con 17–34 dibujos y los mismos nombres de pose;
`tenten sheet` los muestra enteros y `scenes/presentacion` los presenta.
`scenes/maru-*` son las siete escenas de la casa rehechas con maru por
agentes con Opus (2026-12-03).

Evaluación (paso 3), cinco rondas en `eval/runs/`, cada una con su
`RESULTS.md`. Lo aprendido: tres rondas de API no movieron la nota (15–16 de
20 frente a 18 de la casa); movimientos y partículas solos tampoco (ronda d);
utilería + reglas de puesta en escena sí (ronda e: 17,0 frente a 15,8 de la
ronda c con el mismo juez, 4–1, casa 17,7). Lo que decide la nota es dibujo
y puesta en escena. Las escenas de las rondas a y b usan API vieja y ya no
corren. A todo subagente se le fija tope de rondas desde el prompt (ver
`eval/README.md`).

Studio (paso 4): `src/studio/` (página) y `src/node/studio.ts` (servidor).
Edita `cast.json`: escenario con arrastre, pintar sobre el escenario o en la
rejilla, dibujos, paleta, línea de tiempo con claves (selección múltiple,
copiar y pegar), movimientos, emisores, líneas, puntos con nombre, deshacer
y guardar. No edita fondos (son código).

Empaquetado (paso 5): `tenten` corre los `.ts` tal cual en el repo; instalado
bajo `node_modules` usa `dist/` (lo genera `scripts/build.js` en
`postinstall`). Se instala con `npm install -g
https://github.com/GH-Jaider/tenten/archive/main.tar.gz`; la forma
`github:GH-Jaider/tenten` deja un enlace roto con npm 11 (probado
2026-12-03).
El comando resuelve `import "tenten"` para cualquier escena, así que una
carpeta de escenas no necesita instalar nada. `tenten init` escribe el skill
en la carpeta actual. El servidor sirve lo propio bajo `/@tenten/`. No está
publicado en npm (el nombre `tenten` está libre); el repo es público desde
2026-12-03.

Web (2026-12-02): `site/` es la página (inglés/español) y `npm run site`
la arma en `_site/` junto con el núcleo y diez escenas pasadas a JavaScript,
así que el navegador las dibuja en vivo, sin video. Solo muestra personajes
propios (nada de Clawd). `.github/workflows/pages.yml` la publica en GitHub
Pages al empujar a `main`; `docs/media/` son las imágenes del README.
`scenes/luciernaga` es el corto largo (seis escenas encadenadas).

CLI (2026-12-03): `tenten` solo muestra una cabecera (un personaje en
medios bloques y el título), los comandos en una línea cada uno y el paso
que sigue según la carpeta; `tenten help <comando>` da las opciones. Los
colores y dibujos viven en `src/node/term.ts` y se apagan fuera de una
terminal. `tenten character <nombre>` empieza un personaje, `new --with`
lo mete en una escena y el Studio abre `characters/x.json` directo. El
comando global en la máquina del dueño es `npm link` de este repo.
Licencia MIT.

Pendiente del dueño: su veredicto del movimiento (nadie más lo ha visto
moverse) y del Studio; `docs/PROBAR.md` lista qué recorrer y separa lo
probado en navegador de lo que solo está escrito. Límites conocidos: sin
rotación fina, una parte no cambia de padre a mitad del bucle, las
partículas mueren por tiempo.

Comandos (desde la raíz):

- `node src/node/cli.ts look scenes/lago/scene.ts --ref docs/refs/clawd-bote-lago.png`
- `node src/node/cli.ts export scenes/lago/scene.ts -o out/lago.gif` (o `.mp4`, `.png`)
- `node src/node/cli.ts view scenes/lago/scene.ts` (visor con recarga en vivo)
- `node src/node/cli.ts studio scenes/libros/scene.ts` (Studio, puerto 4174)
- `node src/node/cli.ts character gato` (personaje nuevo), `... new scenes/x --with gato` (maru por defecto), `... studio characters/gato.json`
- `node src/node/cli.ts new scenes/x` y `... trace imagen.png --grid … --size …`
- `node src/node/cli.ts init` (skill en la carpeta actual; NO correrlo en este repo: pisa el skill propio)
- `npm run check` (tipos), `npm test` (20 pruebas: núcleo y comandos), `npm run build` (`dist/`), `npm run site` (`_site/`)
