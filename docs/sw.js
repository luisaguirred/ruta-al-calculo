/* Guarda todo el sitio en el dispositivo para usarlo sin internet.
   Se genera con la lista de archivos y una versión nueva en cada publicación. */
var VERSION = 'rac-3a699957de';
var ARCHIVOS = ["./","css/estilos.css","iconos/icono-192.png","iconos/icono-512.png","iconos/icono.svg","index.html","js/app.js","js/ejercicios.js","js/graficas.js","js/mate.js","manifest.webmanifest","temas/1-1-numeros-reales.html","temas/1-2-fracciones.html","temas/1-3-exponentes.html","temas/1-4-radicales.html","temas/1-5-expresiones-algebraicas.html","temas/1-6-productos-notables.html","temas/1-7-factorizacion.html","temas/1-8-fracciones-algebraicas.html","temas/1-9-autoevaluacion-algebra.html","temas/3-4-funciones-cuadraticas.html","temas/7-1-idea-de-limite.html","temas/7-2-limites-laterales.html","temas/7-3-calculo-algebraico.html","temas/7-4-limites-al-infinito.html","temas/7-5-limites-trigonometricos.html","temas/7-6-continuidad.html","temas/7-7-autoevaluacion-limites.html","temas/8-1-la-derivada.html","temas/8-10-trazado-de-curvas.html","temas/8-11-optimizacion.html","temas/8-12-lhopital.html","temas/8-13-aproximacion-lineal-newton.html","temas/8-14-teorema-del-valor-medio.html","temas/8-15-autoevaluacion-diferencial.html","temas/8-2-derivada-por-definicion.html","temas/8-3-reglas-de-derivacion.html","temas/8-4-regla-de-la-cadena.html","temas/8-5-derivadas-trascendentes.html","temas/8-6-derivacion-implicita.html","temas/8-7-razones-relacionadas.html","temas/8-8-maximos-y-minimos.html","temas/8-9-concavidad.html","temas/9-1-antiderivadas.html","temas/9-10-area-entre-curvas.html","temas/9-11-volumenes.html","temas/9-12-otras-aplicaciones.html","temas/9-13-funciones-hiperbolicas.html","temas/9-14-autoevaluacion-integral.html","temas/9-2-integrales-inmediatas.html","temas/9-3-sustitucion.html","temas/9-4-sumas-de-riemann.html","temas/9-5-integral-definida.html","temas/9-6-teorema-fundamental.html","temas/9-7-por-partes.html","temas/9-8-trigonometricas.html","temas/9-9-fracciones-parciales.html","vendor/jsxgraph/jsxgraph.css","vendor/jsxgraph/jsxgraphcore.js","vendor/jsxgraph/jsxgraphcore.js.LICENSE.txt","vendor/katex/LICENSE.txt","vendor/katex/fonts/KaTeX_AMS-Regular.woff2","vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2","vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2","vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2","vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2","vendor/katex/fonts/KaTeX_Main-Bold.woff2","vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2","vendor/katex/fonts/KaTeX_Main-Italic.woff2","vendor/katex/fonts/KaTeX_Main-Regular.woff2","vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2","vendor/katex/fonts/KaTeX_Math-Italic.woff2","vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2","vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2","vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2","vendor/katex/fonts/KaTeX_Script-Regular.woff2","vendor/katex/fonts/KaTeX_Size1-Regular.woff2","vendor/katex/fonts/KaTeX_Size2-Regular.woff2","vendor/katex/fonts/KaTeX_Size3-Regular.woff2","vendor/katex/fonts/KaTeX_Size4-Regular.woff2","vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2","vendor/katex/katex.min.css","vendor/katex/katex.min.js"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('rac-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request);
  }));
});
