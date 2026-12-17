# Ruta al cálculo

Sitio de estudio personal de matemáticas: álgebra, funciones, geometría, trigonometría,
geometría analítica, límites, cálculo diferencial e integral. Explicaciones, gráficas
interactivas y ejercicios que se califican solos. Funciona en celular y sin internet.

- Temario y avance: [PLAN.md](PLAN.md)
- Bibliotecas incluidas: JSXGraph 1.10.1 (LGPL/MIT, `vendor/jsxgraph/`) y KaTeX 0.16.47 (MIT, `vendor/katex/`).

## Generar y ver el sitio
```
node tools/build.mjs                       # genera docs/ y comprueba los ejercicios
cd docs && python3 -m http.server 8080     # abrir http://localhost:8080
```
Cómo se escribe un tema: [content/FORMATO.md](content/FORMATO.md).
