# Tenten — brief de la versión profesional

Escrito el 2026-12-01 por la sesión que cerró el experimento (`../tenten-lab`).
Es el traspaso completo: léelo entero antes de escribir código.

## 1. Qué es y para qué

Tenten hace animaciones como las de Clawd en los videos de Radio Claude: un
personaje de pixel art simple y antropomorfizado sobre un fondo denso de
puntitos que respira. Las crea un agente de IA y las retoca un humano a mano.

Referencias (el criterio de aceptación es parecerse a esto):

- `docs/refs/clawd-bote-lago.png` — luna, pinos en silueta, reflejo en el agua,
  Clawd remando en un bote pequeño.
- `docs/refs/clawd-bote-pesca.png` — detalle del personaje pescando.

Referencias añadidas por el dueño el 2026-12-01, con la instrucción "no tienen
que depender de fondo, también debe poderse sin fondo":

- `docs/refs/clawd-libros.png` — sin fondo: Clawd con gafas entre pilas de libros.
- `docs/refs/clawd-chispa.png` — rejilla cuadrada de puntos grises; el árbol y
  las nubes se dibujan CON puntos (más gordos en el borde); chispas más finas
  que el personaje.
- `docs/refs/clawd-confeti.png` — rejilla tenue, sombreado de dos tonos, confeti.
- `docs/refs/clawd-canasta-claro.png` — fondo claro con puntos negros (semitono).
- `docs/refs/clawd-halfpipe.png` — puntos cuadrados; Clawd girado 90°.

Lo que enseñan: el fondo es opcional; la rejilla es un estilo por escena
(anisótropa de terminal, cuadrada, puntos redondos o cuadrados, claro u
oscuro), no una constante; el tamaño del personaje frente al lienzo varía
mucho. Las cinco tienen ya una escena de ejemplo en `scenes/`.

Lo que se mide en las imágenes del lago:

- Fondo = campo de tono continuo y denso, puntos blancos sobre casi negro.
  El tono se expresa con el tamaño/densidad del punto.
- Rejilla anisótropa: los puntos están más juntos en horizontal que en
  vertical. Por eso las zonas claras (la luna) se funden en barras
  horizontales. Una rejilla cuadrada no da ese look.
- Las formas del fondo son siluetas en negativo (los pinos son ausencia de
  puntos), no contornos dibujados.
- Lienzo grande (más de 200 puntos de ancho) y personaje pequeño (Clawd mide
  unos 12×10 píxeles de arte). Un paso de 1 píxel se ve suave.
- Personaje plano: un color de cuerpo, ojos cuadrados, sin sombreado ni
  contorno. La gracia está en el timing.
- Todo se mueve siempre un poco: el agua titila, el bote se mece.

## 2. Qué enseñó el experimento

`../tenten-lab` son 329 commits y ~23.000 líneas que nunca produjeron una pieza
parecida a la referencia. Causas medidas:

- Modelo "pose + espera": holds de 200–500 ms, 2–4 dibujos por segundo.
- Casi nada viajaba (en una pieza, 3 de 77 beats) y el movimiento continuo
  solo movía el sprite entero. No había partes.
- 17 de 21 piezas tenían el fondo completamente quieto.
- Fondos compuestos con primitivas (rectángulos, elipses) sobre rejilla
  cuadrada: salían dibujos de contorno, no atmósfera.
- Formato YAML con matrices tecleadas a mano: 1.097 líneas para un pingüino.
  La mejor pieza la generó un script de Python, no el formato.
- Se apostó a que el agente "mide, no mira" (lint, métricas). Al dejarlo mirar
  imágenes, los jueces ciegos pasaron de 0/6 a 2/2.
- El editor no tenía ratón y solo editaba píxeles, no movimiento ni fondos.
- Cada problema se resolvió añadiendo un concepto. Nunca se comparó un frame
  propio contra un frame de la referencia.

## 3. Decisiones tomadas (no reabrir sin evidencia nueva)

- **TypeScript.** Núcleo sin dependencias que corre igual en Node y en el
  navegador. Rust y Go se descartaron: la velocidad no es el cuello (exportar
  tardaba 78 ms) y romperían el ciclo rápido del agente y la web.
- **Sin render en terminal.** Nada de half-block, braille, kitty ni TUI. Las
  salidas son canvas web y archivos (PNG, GIF, MP4).
- **Studio en canvas web local**, con estética de terminal (monoespaciado,
  oscuro, puntos). Es pieza clave del producto y tiene que ser nivel pro:
  ratón, zoom, relleno, línea, cuentagotas, arrastrar frames, editar
  movimiento.
- **El agente escribe un programa contra una librería pequeña y tipada**, mira
  el resultado como imagen y corrige. Nada de teclear matrices ni contar
  columnas.
- **Sin MCP.** Skill de una página + CLI. Un adaptador MCP de una sola
  herramienta es opcional y posterior.
- **Movimiento por píxel entero.** Nada de blends, fades ni sub-píxel.
- **Las obras viejas no importan.** No se migra la galería del experimento.
- **Purgar antes que añadir.** Si un problema pide un concepto nuevo, primero
  se busca cuál se puede quitar o replantear.

## 4. Modelo propuesto

Tres ideas reemplazan el formato viejo:

1. **Todo es función del tiempo.** La posición de algo es una expresión
   (mecerse = seno del tiempo), no una lista de valores por beat.
2. **Un personaje son partes** (cuerpo, brazo, remo, bote), cada una con su
   movimiento. Solo se redibuja lo que cambia de forma.
3. **El fondo es un campo de tono vivo**: una función de luminancia por punto
   y tiempo, convertida a puntos en un solo paso fijo sobre la rejilla
   anisótropa.

Dos rejillas y nada más: una de puntos para fondos, una de píxeles para
personajes.

### Pregunta abierta (la más difícil)

Cómo conviven el código del agente y los retoques a mano. Propuesta de partida:

- Lo que el humano retoca es **dato**: sprites, partes, claves de movimiento.
  El Studio edita esos archivos directamente, sin traducción.
- Lo que solo hace el agente es **código**: el fondo y los movimientos
  especiales.

El paso 1 existe para probar esta división. Si no aguanta, se replantea ahí,
antes de construir encima.

## 5. Cómo debe trabajar la IA (lo más importante del proyecto)

1. Superficie = librería tipada. Los tipos son el manual (meta: ~150 líneas de
   declaraciones, no miles de tokens de doctrina).
2. Vocabulario de animador: mecer, remar, parpadear, caminar hasta. Personajes
   con partes nombradas tomados de una librería.
3. Un comando para ver: `tenten look <escena>` devuelve en menos de un segundo
   una tira de frames con la estela del movimiento, y la referencia al lado si
   se le pasa una.
4. Ejemplos antes que reglas: 8–10 escenas cortas como código.
5. Errores que enseñan: qué, dónde, qué se esperaba, cómo arreglarlo. (Esto sí
   funcionó en el experimento.)
6. Evaluación desde el día uno: encargos fijos con referencia, agente fresco,
   juez ciego. Un cambio de API que no sube el puntaje no entra.

## 6. Pasos

Uno a la vez. Cada paso termina mostrándole al dueño una imagen o un GIF.

1. **Modelo, render y campo de tono.** Puerta: `clawd-bote-lago.png` animada
   (agua titilando, bote meciéndose, Clawd remando) y exportada a GIF, puesta
   al lado de la referencia. Si no se siente fluida, se corrige el modelo.
2. **`look` y `export`** como comandos, más un visor web con recarga en vivo.
3. **Evaluación de agente**: cinco encargos, agente fresco, juez ciego.
4. **Studio web.**
5. **Skill del agente, ejemplos y empaquetado.**

Presupuesto orientativo: el núcleo (modelo + render + campo de tono) debería
caber en menos de 1.500 líneas. Si se pasa, algo se está complicando.

## 7. Qué rescatar de `../tenten-lab`

Se copia y se adapta; no se importa como dependencia.

| Qué | Dónde |
|---|---|
| Codificador PNG | `packages/core/src/png.ts` |
| Codificador y export GIF | `packages/core/src/gif.ts`, `gifExport.ts` |
| Export MP4 (ffmpeg) | `packages/core/src/videoExport.ts` |
| Sintetizador chiptune y reproductor | `packages/core/src/sound/synth.ts`, `player.ts` |
| PRNG con semilla, utilidades de color | `packages/core/src/prng.ts`, `color.ts` |
| Máscaras de disco para puntos | `packages/core/src/dots.ts` |
| Vigilancia de archivos robusta | `packages/core/src/watch.ts` |
| Arte de los personajes | `characters/` (clawd, maru, koten, tenbo) |
| Estilo de la casa | `poses/pixel-art.md`, sección 0 |

Todo lo demás (formato YAML, lint, generadores, MCP, TUI, plugin, docs) es
historia. Se puede leer para entender un error, no para copiarlo.

## 8. Cómo trabaja el dueño

- Habla español. El código y los docs públicos van en inglés.
- Quiere ver capturas o GIFs antes de dar algo por bueno.
- Ante un fallo visual en su pantalla, preguntarle qué ve antes de montar
  sondas.
- No commitear, pushear ni publicar sin que lo pida.
- Clawd sirve como prueba de fidelidad privada. Las piezas públicas usan
  personajes propios (maru y compañía).
