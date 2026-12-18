/* Común a todas las páginas: tema claro/oscuro, avance en localStorage,
   índice con estado de cada tema, impresión del resumen y modo sin internet. */
(function () {
  'use strict';
  var RAC = window.RAC = window.RAC || {};
  var CLAVE = 'rac-avance-v1';
  var base = document.body.dataset.base || '';

  // ---------- Avance ----------
  RAC.avance = {
    leer: function () {
      try { return JSON.parse(localStorage.getItem(CLAVE)) || { temas: {} }; } catch (e) { return { temas: {} }; }
    },
    guardar: function (d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} },
    tema: function (slug) {
      var d = this.leer();
      return d.temas[slug] || { ej: {} };
    },
    actualizar: function (slug, fn) {
      var d = this.leer();
      var t = d.temas[slug] || { ej: {} };
      fn(t);
      t.visto = Date.now();
      d.temas[slug] = t; d.ultimo = slug;
      this.guardar(d);
      return t;
    }
  };

  // Resumen del estado de un tema: cuántos ejercicios bien y si ya pasó la autoevaluación.
  RAC.estadoTema = function (t, total, totalAuto, umbral) {
    umbral = umbral || 0.8;
    var bien = 0, autoResp = 0, autoBien = 0;
    Object.keys(t.ej || {}).forEach(function (id) {
      var e = t.ej[id];
      if (e.auto) { autoResp++; if (e.primero) autoBien++; }
      else if (e.ok) bien++;
    });
    var dominado = totalAuto > 0 && autoResp >= totalAuto && autoBien / totalAuto >= umbral;
    return { bien: bien, total: total, autoResp: autoResp, autoBien: autoBien, totalAuto: totalAuto, dominado: dominado };
  };

  // ---------- Tema claro / oscuro ----------
  var btnTema = document.getElementById('cambiar-tema');
  if (btnTema) btnTema.addEventListener('click', function () {
    var nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
    document.documentElement.dataset.tema = nuevo;
    try { localStorage.setItem('rac-tema', nuevo); } catch (e) {}
    document.dispatchEvent(new CustomEvent('rac-tema'));
  });

  // ---------- Índice ----------
  if (document.body.classList.contains('pagina-indice')) {
    var datos = RAC.avance.leer();
    document.querySelectorAll('li.listo').forEach(function (li) {
      var t = datos.temas[li.dataset.tema];
      var est = li.querySelector('.estado');
      if (!t) { est.textContent = 'sin empezar'; return; }
      var s = RAC.estadoTema(t, +li.dataset.total, +li.dataset.auto, +li.dataset.umbral);
      if (s.dominado) { est.textContent = 'dominado'; li.classList.add('dominado'); }
      else if (!s.total) est.textContent = s.autoResp + ' de ' + s.totalAuto + ' preguntas';
      else est.textContent = s.bien + ' de ' + s.total + ' ejercicios';
    });
    if (datos.ultimo) {
      var li = document.querySelector('li.listo[data-tema="' + datos.ultimo + '"] a');
      var cont = document.querySelector('.continuar');
      if (li && cont) {
        cont.hidden = false;
        cont.innerHTML = 'Continuar donde te quedaste: <a href="' + li.getAttribute('href') + '">' + li.textContent + '</a>';
      }
    }
    var borrar = document.getElementById('borrar-avance');
    if (borrar) borrar.addEventListener('click', function () {
      if (confirm('¿Borrar todo tu avance guardado en este navegador? No se puede deshacer.')) {
        localStorage.removeItem(CLAVE); location.reload();
      }
    });
  }

  // ---------- Imprimir solo la hoja de fórmulas ----------
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('.imprimir-resumen')) return;
    document.body.classList.add('solo-resumen');
    window.print();
  });
  window.addEventListener('afterprint', function () { document.body.classList.remove('solo-resumen'); });

  // ---------- Sin internet (service worker) ----------
  var estado = document.getElementById('estado-offline');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(base + 'sw.js').then(function () {
      return navigator.serviceWorker.ready;
    }).then(function () {
      if (estado) estado.textContent = 'Guardado en este dispositivo: funciona sin internet.';
    }).catch(function () {
      if (estado) estado.textContent = 'No se pudo guardar para usar sin internet en este navegador.';
    });
  } else if (estado) {
    estado.textContent = 'Este navegador no permite guardarlo para usar sin internet.';
  }
})();
