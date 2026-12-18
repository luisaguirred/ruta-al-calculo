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
      Con `@variables x, y` la expresión puede llevar también y (derivación implícita).
      `@forma factorizada 3` (al menos 3 factores con variable y sin factor común pendiente),
      `@forma desarrollada` o `@forma simple` exigen además esa forma; si es equivalente pero no
      la tiene, se avisa sin contar el intento. Pon la expresión del enunciado en
      `@verificar equiv(R, "…")`: el generador comprueba que copiarla no pase como respuesta.
    - `antiderivada`: se acepta cualquier antiderivada correcta, con o sin `+C`.
    - `limite`: un número, `infinito`, `-infinito` o `no existe` (en `@verificar`, `R` vale
      el número, `"inf"`, `"-inf"` o `"ne"`).
    - `opcion`: `@opciones` y líneas `- [x] correcta` / `- [ ] incorrecta` (varias [x] = casillas).
    - `punto`: arrastrar en la gráfica; `@funcion`, `@ventana`, `@inicio x,y`, `@respuesta x; y`, `@paso 0.5`.

### @verificar
Expresión de JavaScript que debe dar verdadero. `R` es la respuesta escrita (número, lista
ordenada, texto de la expresión o texto de la opción correcta). Ayudas numéricas, independientes
de la solución escrita: `F("expr")(x)`, `vertice("expr")`, `raices("expr")`, `coefs("expr")`,
`esCuadratica`, `disc(a,b,c)`, `equiv(e1,e2)`, `pasaPor(expr,x,y)`, `cerca(a,b[,tol])`.
Para cálculo: `deriv(e,x)`, `deriv2(e,x)`, `esDerivada(R,f[,lo,hi])` (R es la derivada de f),
`esAntiderivada(R,f[,lo,hi])`, `integral(e,a,b)`, `riemann(e,a,b,n,'izq'|'der'|'medio')`,
`limite(e,a[,lado])`, `limiteInf(e[,signo])`, `criticos`, `inflexiones`, `extremosLocales(e)`,
`extremosEn(e,a,b)`, `pendImplicita(F,x,y)`, `esImplicita(R,F)`, `PI`, `E`.
Las expresiones admiten también `senh`, `cosh`, `tanh`, `sech`, `csch`, `coth` y `arcsenh`,
`arccosh`, `arctanh`. Se pueden añadir más ayudas en `tools/verificar.mjs`.

Una línea `@verificar` dentro de un `:::ejemplo` también se comprueba (no se muestra).
Conviene que repita el cálculo por otro camino, no que copie la respuesta escrita.

## Autoevaluación de bloque
Página solo con preguntas `nivel=auto` (ver 8.15 y 9.14): un caso y una pregunta por tema, y
`@repasar` apunta a un título de la sección «Qué repasar», que enlaza al tema.

## Probar
Con `docs/` servido en el puerto 8080: `node tools/probar.cjs [filtro]` abre cada tema, contesta
todos los ejercicios y revisa las gráficas y los errores de consola.
