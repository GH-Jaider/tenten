# Qué probar

Lista para recorrer Tenten entero. Todo se corre desde la raíz del repo.
Marca lo que falle y dime qué viste.

`tenten` es el comando. En este repo: `npm link` una vez (o escribe
`node src/node/cli.ts` en su lugar).

## 0. Arranque

```
npm install
npm test          # deben pasar 16
npm run check     # sin salida = bien
```

## 1. Mirar las animaciones

Abre `out/galeria.html` en el navegador: las ocho escenas en bucle.
`out/antes-despues.html` pone cada escena rehecha el 2026-12-02 al lado de
como estaba (partículas, movimientos con nombre, lienzo fino, 25 fps).
Lo que solo tú puedes juzgar, porque ni yo ni los jueces vimos movimiento:

- [ ] ¿Se sienten fluidas o a saltos?
- [ ] ¿El bucle cierra sin tirón en cada una?
- [ ] Lago: ¿el agua titila y el bote se mece como en la referencia?
- [ ] Pesca: ¿el sedal cuelga y se tensa de forma creíble?
- [ ] Halfpipe: ¿el paso de la pared al piso se ve bien o brusco?
- [ ] Confeti: ¿molesta que los papelitos crucen por delante?
- [ ] Chispa: ¿las chispitas cuadradas se sienten como las de la referencia?
- [ ] Pesca: ¿la salpicadura al caer el flotador ayuda o sobra?
- [ ] Mosca: ¿el timing de la lengua funciona?

Para regenerar un GIF: `tenten export scenes/lago/scene.ts -o out/lago.gif`
(también `.mp4` y `.png`).

## 2. Visor con recarga

```
tenten view scenes/chispa/scene.ts
```

- [ ] Espacio pausa, flechas pasan frame a frame, la barra arrastra el tiempo.
- [ ] Cambia un número en `scenes/chispa/scene.ts` y guarda: debe recargar solo.
- [ ] Rompe algo a propósito (un `period` que no quepa en el bucle): el error
      debe salir en la página y decir cómo arreglarlo.

## 3. Studio

```
tenten new scenes/prueba
tenten studio scenes/prueba/scene.ts
```

Usa una escena de prueba para no tocar las buenas. Nada se escribe hasta Guardar.

Pulsa `?` dentro del Studio para ver los atajos y cómo funciona cada zona.

Probado por mí en el navegador (2026-12-02, tras la auditoría):
- [ ] Clic selecciona; un clic con temblor no mueve; arrastrar de verdad sí.
- [ ] El recuadro de selección se ve sobre cualquier color y se quita al reproducir.
- [ ] La etiqueta sobre el escenario dice qué mueve el arrastre (base o clave).
- [ ] Lápiz, relleno y línea; el escenario cambia al instante.
- [ ] Añadir parte, duplicar dibujo, reordenar dibujos arrastrando, redimensionar.
- [ ] Añadir color, renombrar una parte, poner un punto con nombre.
- [ ] Borrar una parte con otras encima explica por qué no se puede.
- [ ] El ojo de la lista oculta una parte solo mientras trabajas.
- [ ] Doble clic en la línea de tiempo añade una clave; arrastrarla cambia su tiempo.
- [ ] Deshacer, Guardar, y la ayuda con `?`.
- [ ] Dos pestañas del mismo Studio ya no se pisan.

Probado por mí el 2026-12-02 (segunda tanda):
- [ ] Lápiz y borrador pintan directo sobre la parte en el escenario, también
      si está espejada; `v` vuelve a mover.
- [ ] Desplazar el dibujo con las flechas; zoom del editor de píxeles.
- [ ] Movimientos: la sección "moves" de la parte (jump, go, shake, swing,
      orbit) y su barra en la línea de tiempo.
- [ ] `+ particles` y los números del emisor a la izquierda.
- [ ] Shift+clic elige varias claves; se arrastran juntas; `delete` las borra;
      cmd+c / cmd+v las copia a otra parte en el cursor de tiempo.

Escrito pero SIN probar por mí:
- [ ] Pintar en el escenario sobre una parte girada (`turn`).
- [ ] `+ line`, y el campo "mirror" de una clave.
- [ ] Relleno, línea y cuentagotas sobre el escenario.
- [ ] Cambiar un color existente con doble clic.
- [ ] Borrador y cuentagotas (clic derecho también recoge color).
- [ ] "Ghost" del dibujo anterior.
- [ ] Balanceo, mecerse, capa, espejo y giro desde los campos.
- [ ] Con una clave seleccionada, arrastrar la parte mueve esa clave.
- [ ] Mover el lienzo con alt + arrastrar; ajustar con `0`.
- [ ] Editar `cast.json` a mano con el Studio abierto: debe recargarse solo
      si no tienes cambios sin guardar.
- [ ] Abrir el Studio sobre `scenes/pesca` (tiene líneas) y `scenes/lago` (fondo denso).

Lo que el Studio todavía no hace: editar el fondo (es código), y los puntos
con nombre por dibujo se afinan mejor en el JSON.

## 4. Que un agente haga una escena

En una carpeta vacía cualquiera:

```
tenten init        # deja el skill en .claude/skills/tenten
```

Abre ahí una sesión nueva de Claude Code y pide por ejemplo: "haz una escena
de maru saltando un charco". Debe usar el skill `tenten`, leer la guía,
mirar con `look` unas pocas veces y entregarte un GIF. (También funciona
dentro de este repo, como antes.)

- [ ] ¿Usó `cast.json` para lo dibujado?
- [ ] ¿El resultado se parece a la familia de las referencias?
- [ ] ¿Cuántas veces miró? (lo pactado: tres o cuatro)

## 5. Copiar un dibujo de una imagen

```
tenten trace docs/refs/clawd-libros.png --grid 112,102,11.45,11.5 --size 44,16
```

- [ ] Imprime las filas del dibujo y una paleta listas para pegar.

## Lo que sé que falta

- El Studio no edita fondos (son código).
- No hay rotación fina, solo cuartos de vuelta.
- Una parte no puede cambiar de padre a mitad del bucle (la manzana que cae
  en la canasta se resuelve escondiendo una y mostrando su gemela).
- Las partículas mueren por tiempo, no al chocar con algo.
- La nota de los agentes frescos frente a las escenas de la casa: ver
  `eval/runs/2026-12-02-e/RESULTS.md`.
- El repo está en GitHub como privado (GH-Jaider/tenten). No está publicado
  en npm; se instala desde el repo o desde un paquete (`npm pack`).
