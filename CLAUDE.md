# Ruta al cálculo — instrucciones para Claude

## Qué es
Un sitio de estudio de matemáticas para **el propio maestro** (no para alumnos). Quiere
repasar y entender a fondo las bases hasta el cálculo diferencial e integral, por si le
toca dar esas materias. Debe poder estudiar **desde cualquier lugar**: celular y
computadora, también sin internet.

- Idioma: **español** (México). Notación de los libros de bachillerato de México: punto
  decimal, «sen» para seno, «cos», «tan», «ln» y «log».
- El maestro da clases de bachillerato (entre otras, inglés). Trabaja con Claude; no hace
  falta que él escriba código.
- El temario y el estado de cada tema están en **PLAN.md**. Mantenerlo al día al terminar algo.

## Decisiones ya tomadas (17 de diciembre de 2026)
- **Publicación:** GitHub Pages, gratis. Repositorio público en la cuenta `luisaguirred`
  (aún NO creado en GitHub; crearlo solo cuando el maestro lo confirme, con
  `gh repo create luisaguirred/ruta-al-calculo --public --source . --push` y activar Pages).
- **Sitio estático, sin servidor ni cuentas.** El avance se guarda en el navegador
  (`localStorage`); no se sincroniza entre dispositivos (el maestro lo sabe y lo aceptó).
  Si después lo pide: exportar/importar avance en un archivo.
- **Sin internet:** todas las bibliotecas copiadas en `vendor/` (nada de CDN) y un
  service worker para que el sitio quede guardado en el celular (PWA instalable).
- **Gráficas interactivas:** JSXGraph 1.10.1 ya está en `vendor/jsxgraph/` (copiado de
  EduOffline). Deslizadores para parámetros, puntos que se arrastran, tangentes,
  sumas de Riemann, círculo unitario, etc.
- **Fórmulas:** KaTeX (falta descargarlo a `vendor/katex/`, con sus fuentes).
- **Contenido separado del diseño:** cada tema en un archivo de contenido con el mismo
  formato, para poder exportar los ejercicios después a los bancos de EduOffline
  (`../EduPlay/V17Refactorizado`, ver su formato de reactivos) si algún día lo da en clase.
- Plan acordado: **primero la estructura del sitio y UN tema completo de muestra
  (funciones cuadráticas)**; el maestro revisa estilo y profundidad antes de hacer los demás.

## Formato propuesto (confirmar al empezar la siguiente sesión)
Recomendación: contenido en Markdown con bloques especiales + un script de Node sin
dependencias pesadas que genera las páginas HTML en `docs/` (lo que publica Pages).
Alternativa sin compilación: un archivo JS por tema que un motor dibuja en el navegador
(más fácil de publicar, más incómodo de escribir por las `\\` de LaTeX).

Cada tema lleva, en este orden:
1. **Para qué sirve** (dónde aparece en cálculo y en la vida real).
2. **Lo que necesitas antes** (enlaces a temas previos).
3. **Explicación** paso a paso, con intuición antes de la fórmula.
4. **Gráficas interactivas** donde ayuden a entender (no de adorno).
5. **Ejemplos resueltos** (de fácil a difícil).
6. **Errores comunes**.
7. **Ejercicios** por nivel (básico, intermedio, reto) que se califican solos
   (número, expresión equivalente, opción múltiple, arrastrar en la gráfica) con
   **solución paso a paso** que se muestra al responder o al pedirla.
8. **Autoevaluación** corta: dice si ya puede pasar al siguiente tema.
9. **Resumen / hoja de fórmulas** imprimible.

Ejercicios con respuesta algebraica: comparar evaluando la expresión en varios puntos
al azar (no por texto), aceptar formas equivalentes.

## Estilo
- Sin emojis en la interfaz salvo que el maestro los pida.
- Casillas y radios: `width:14px;height:14px;accent-color:var(--accent)` explícito.
- Tema claro y oscuro; legible en celular (estudia «donde sea»).
- Todo el contenido escrito desde cero (no copiar libros ni sitios con derechos de autor).
- Verificar las matemáticas: cada respuesta de ejercicio comprobada (por ejemplo con un
  script que evalúe las soluciones) antes de darla por buena.

## Cómo probar
Servidor local para ver el sitio: `python3 -m http.server 8080` dentro de la carpeta
publicada. Para capturas o pruebas automáticas hay Playwright en
`~/.npm/_npx/e41f203b7505f1fb/node_modules/playwright` y Chromium en `/usr/bin/chromium`.
No usar el Chrome real del maestro para pruebas.

## Git
- Rama principal: `main`. Commit y push solo cuando el maestro lo pida.
