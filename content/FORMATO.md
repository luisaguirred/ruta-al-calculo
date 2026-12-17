# Formato de un tema

Archivo: `content/temas/N.M-nombre.md` (el número debe existir en PLAN.md). Se publica como
`docs/temas/N-M-nombre.html`. Después de editar: `node tools/build.mjs`.

## Encabezado
```
---
id: 3.4
titulo: Funciones cuadráticas
descripcion: Una frase (admite $fórmulas$).
previos: 1.6, 1.7, 2.2          # ids de PLAN.md; se enlazan solos si ya existen
casos:                           # TODOS los casos posibles del tema
  - a-pos: $a>0$: abre hacia arriba
  - d-neg: $\Delta<0$: no corta el eje x
---
```

## Secciones (en este orden)
`## Para qué sirve`, `## Lo que necesitas antes` (con `:::previos`), `## Explicación`,
`## Ejemplos resueltos`, `## Errores comunes`, `## Ejercicios` (con `:::casos` al inicio),
`## Autoevaluación` (con `:::autoevaluacion`), `## Resumen y hoja de fórmulas {#resumen}`
(con `:::imprimir`) y `## Referencias para verificar`. Un `{#id}` al final del título fija el ancla.

Markdown admitido: títulos `##`–`#####`, párrafos, `**negrita**`, `*cursiva*`, `` `código` ``,
`[enlace](url)`, listas, tablas `| |` (sin `|` dentro de fórmulas: usa `\lvert x\rvert`),
`> cita`, `$inline$` y `$$bloque$$`. Macros: `\sen`, `\arcsen`, `\R`. Un `$` literal se escribe `\$`.

## Bloques
Todos empiezan con `:::tipo argumentos` y terminan con una línea `:::`.

- `:::ejemplo Título` — enunciado, una línea `---`, y la resolución (queda plegada).
- `:::nota Título`, `:::idea`, `:::calculo` (Puente al cálculo), `:::error Título`.
- `:::grafica id=nombre ventana=xmin,ymax,xmax,ymin titulo="..." [cuadrado=no]` con un bloque
  ` ```js ` que recibe `board` (JSXGraph), `ctl` y `JXG`. Lo que sigue al código es el pie.
  - `ctl.deslizador('a', min, max, inicial, paso)` → función que da el valor.
  - `ctl.salida(() => 'LaTeX')` o `() => ({html: '...'})`: se actualiza sola.
  - `ctl.colores` (`curva`, `curva2`, `punto`, `aux`), `ctl.num(v)`, `ctl.n(v)` (para LaTeX), `ctl.coef(v)`.
- `:::ejercicio id=b1 nivel=basico|intermedio|reto|auto tipo=...` — enunciado y luego:
  - `@respuesta` (varias partes separadas con `;`), `@verificar` (obligatorio),
    `@casos` (ids del encabezado), `@solucion` (todo lo que sigue es la solución paso a paso).
  - Opcionales: `@etiqueta $x=$`, `@tolerancia 0.006` (para respuestas con decimales),
    `@repasar #ancla` (en la autoevaluación, a dónde mandar si falla).
  - Tipos:
    - `numero`: un número (se acepta `3/2`, `sqrt(5)`, `-1.5`).
    - `campos`: varios números; `@campos $h=$; $k=$` y `@respuesta 3; -5`.
    - `conjunto`: valores en cualquier orden (raíces); `@respuesta ninguna` si no hay.
    - `expresion`: expresión en x; se acepta cualquier forma equivalente. Si la forma importa,
      usa `campos` (por ejemplo, pedir a, h, k).
    - `opcion`: `@opciones` y líneas `- [x] correcta` / `- [ ] incorrecta` (varias [x] = casillas).
    - `punto`: arrastrar en la gráfica; `@funcion`, `@ventana`, `@inicio x,y`, `@respuesta x; y`, `@paso 0.5`.

### @verificar
Expresión de JavaScript que debe dar verdadero. `R` es la respuesta escrita (número, lista
ordenada, texto de la expresión o texto de la opción correcta). Ayudas numéricas, independientes
de la solución escrita: `F("expr")(x)`, `vertice("expr")`, `raices("expr")`, `coefs("expr")`,
`esCuadratica`, `disc(a,b,c)`, `equiv(e1,e2)`, `pasaPor(expr,x,y)`, `cerca(a,b[,tol])`.
Se pueden añadir más en `tools/verificar.mjs` para otros temas (límites, derivadas, integrales…).
