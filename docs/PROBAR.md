# Qué probar

Lista para recorrer Tenten entero. Todo se corre desde la raíz del repo.
Marca lo que falle y dime qué viste.

## 0. Arranque

```
npm install
npm test          # deben pasar 12
npm run check     # sin salida = bien
```

## 1. Mirar las animaciones

Abre `out/galeria.html` en el navegador: las ocho escenas en bucle.
Lo que solo tú puedes juzgar, porque ni yo ni los jueces vimos movimiento:

- [ ] ¿Se sienten fluidas o a saltos?
- [ ] ¿El bucle cierra sin tirón en cada una?
- [ ] Lago: ¿el agua titila y el bote se mece como en la referencia?
- [ ] Pesca: ¿el sedal cuelga y se tensa de forma creíble?
- [ ] Halfpipe: ¿el paso de la pared al piso se ve bien o brusco?
- [ ] Confeti: ¿molesta que los papelitos crucen por delante?
- [ ] Mosca: ¿el timing de la lengua funciona?

Para regenerar un GIF: `node src/node/cli.ts export scenes/lago/scene.ts -o out/lago.gif`
(también `.mp4` y `.png`).

## 2. Visor con recarga

```
node src/node/cli.ts view scenes/chispa/scene.ts
```

- [ ] Espacio pausa, flechas pasan frame a frame, la barra arrastra el tiempo.
- [ ] Cambia un número en `scenes/chispa/scene.ts` y guarda: debe recargar solo.
- [ ] Rompe algo a propósito (un `period` que no quepa en el bucle): el error
      debe salir en la página y decir cómo arreglarlo.

## 3. Studio

```
node src/node/cli.ts new scenes/prueba
node src/node/cli.ts studio scenes/prueba/scene.ts
```

Usa una escena de prueba para no tocar las buenas. Nada se escribe hasta Guardar.

Probado por mí en el navegador:
- [ ] Clic en una parte la selecciona; arrastrarla la mueve (y a lo que lleva encima).
- [ ] Lápiz, relleno y línea en el editor de píxeles; el escenario cambia al instante.
- [ ] Añadir una parte; duplicar un dibujo.
- [ ] Clic en una clave la selecciona y lleva el tiempo a ese instante.
- [ ] Arrastrar una clave en la línea de tiempo.
- [ ] Deshacer (cmd+z) y Guardar (cmd+s).

Escrito pero SIN probar por mí (aquí espero fallos):
- [ ] Reordenar dibujos arrastrando las miniaturas.
- [ ] Añadir un color (+) y cambiar uno con doble clic.
- [ ] Borrador y cuentagotas (clic derecho también recoge color).
- [ ] Cambiar el tamaño del dibujo y desplazarlo con las flechas.
- [ ] Renombrar una parte o un dibujo; borrar; subir y bajar de orden.
- [ ] Campos de balanceo (sway), mecerse (rock), escala, capa, espejo y giro.
- [ ] Poner un punto con nombre (escribe el nombre, "place", clic en un píxel).
- [ ] "Ghost" del dibujo anterior.
- [ ] Doble clic en una fila de la línea de tiempo para añadir una clave;
      editar su dibujo, su posición y cómo llega; borrarla.
- [ ] Con una clave seleccionada, arrastrar la parte mueve esa clave.
- [ ] Zoom con los botones o ctrl/cmd + rueda; mover el lienzo con alt + arrastrar.
- [ ] Editar `cast.json` a mano con el Studio abierto: debe recargarse solo
      si no tienes cambios sin guardar.
- [ ] Abrir el Studio sobre `scenes/pesca` (tiene líneas) y `scenes/lago` (fondo denso).

Lo que el Studio todavía no hace: editar el fondo (es código), y los puntos
con nombre por dibujo se afinan mejor en el JSON.

## 4. Que un agente haga una escena

En una sesión nueva de Claude Code en este repo, pide por ejemplo:
"haz una escena de maru saltando un charco". Debe usar el skill `tenten`,
leer `docs/AGENT.md`, mirar con `look` unas pocas veces y entregarte un GIF.

- [ ] ¿Usó `cast.json` para lo dibujado?
- [ ] ¿El resultado se parece a la familia de las referencias?
- [ ] ¿Cuántas veces miró? (lo pactado: tres o cuatro)

## 5. Copiar un dibujo de una imagen

```
node src/node/cli.ts trace docs/refs/clawd-libros.png --grid 112,102,11.45,11.5 --size 44,16
```

- [ ] Imprime las filas del dibujo y una paleta listas para pegar.

## Lo que sé que falta

- El Studio no edita fondos.
- No hay rotación fina, solo cuartos de vuelta.
- Los agentes frescos sacan 15–16 de 20 frente a 18 de las escenas de la casa.
- No está empaquetado para instalar fuera de este repo (`npm link` sirve en tu máquina).
- El repo está en GitHub como privado (GH-Jaider/tenten).
