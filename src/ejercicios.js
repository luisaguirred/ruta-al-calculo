/* Ejercicios que se califican solos. Tipos: numero, campos, conjunto, expresion,
   opcion y punto (arrastrar en la gráfica). Las respuestas algebraicas se comparan
   evaluando en varios puntos, así que se acepta cualquier forma equivalente. */
(function () {
  'use strict';
  var RAC = window.RAC;
  var main = document.querySelector('main.tema');
  if (!main) return;
  var slug = main.dataset.tema;
  var MACROS = { '\\sen': '\\operatorname{sen}' };

  function cerca(a, b, tol) {
    return Math.abs(a - b) <= Math.max(tol || 1e-6, 1e-9 * Math.abs(b));
  }

  function vistaPrevia(inp, vars) {
    var vista = inp.parentNode.querySelector('.vista');
    if (!vista) return;
    var v = inp.value.trim();
    if (!v || /^(ninguna|ninguno|no hay|no tiene|no existe|-?\s*infinito|-?inf)$/i.test(v)) { vista.innerHTML = ''; vista.classList.remove('error'); return; }
    try {
      var partes = vars ? [v] : v.split(/\s*[,;]\s*/).filter(Boolean);
      var tex = partes.map(function (p) { return Mate.tex(Mate.analizar(p, vars || [])); }).join(',\\; ');
      katex.render(tex, vista, { throwOnError: false, macros: MACROS });
      vista.classList.remove('error');
    } catch (e) {
      vista.textContent = e.mate ? e.message : '';
      vista.classList.add('error');
    }
  }

  function leerLista(txt) {
    var t = txt.trim();
    if (/^(ninguna|ninguno|no hay|no tiene|∅|vac[ií]o)/i.test(t)) return [];
    if (!t) throw Object.assign(new Error('Escribe los valores o «ninguna».'), { mate: true });
    return t.split(/\s*(?:[,;]|\sy\s)\s*/).filter(Boolean).map(Mate.numero);
  }

  function unicos(arr, tol) {
    var s = arr.slice().sort(function (a, b) { return a - b; });
    return s.filter(function (v, i) { return i === 0 || !cerca(v, s[i - 1], tol); });
  }

  // Devuelve { ok, msg } o lanza un error de lectura con mensaje para el usuario.
  function calificar(el, d, tablero) {
    var tipo = el.dataset.tipo;
    var inps = el.querySelectorAll('.ej-entrada input[type=text]');
    if (tipo === 'numero') {
      var v = Mate.numero(inps[0].value);
      return { ok: cerca(v, d.r, d.tol), msg: '' };
    }
    if (tipo === 'campos') {
      var malos = [];
      d.r.forEach(function (r, i) {
        var et = inps[i].parentNode.querySelector('.campo-et').textContent.trim();
        var val;
        try { val = Mate.numero(inps[i].value); } catch (e) { throw Object.assign(new Error(et + ' ' + e.message), { mate: true }); }
        var bien = cerca(val, r, d.tol);
        inps[i].classList.toggle('mal', !bien);
        inps[i].classList.toggle('bien', bien);
        if (!bien) malos.push(et.replace(/\s*[=:]\s*$/, '').trim());
      });
      return { ok: !malos.length, msg: malos.length && malos.length < d.r.length ? 'Revisa: ' + malos.join(', ') + '.' : '' };
    }
    if (tipo === 'conjunto') {
      var u = unicos(leerLista(inps[0].value), d.tol), r = d.r;
      if (!r.length) return { ok: !u.length, msg: u.length ? 'Fíjate en el discriminante antes de buscar valores.' : '' };
      if (!u.length) return { ok: false, msg: 'Sí hay valores reales.' };
      var aciertos = u.filter(function (x) { return r.some(function (y) { return cerca(x, y, d.tol); }); }).length;
      var ok = aciertos === r.length && u.length === r.length;
      var msg = '';
      if (!ok && aciertos) msg = 'Tienes ' + aciertos + ' de ' + r.length + (u.length > aciertos ? ', y sobra algún valor.' : '.');
      else if (!ok && u.length !== r.length) msg = 'Son ' + r.length + (r.length === 1 ? ' valor.' : ' valores.');
      return { ok: ok, msg: msg };
    }
    if (tipo === 'expresion') {
      Mate.compilar(inps[0].value, d.vars);
      var igual = Mate.equivalentes(inps[0].value, d.r, d.vars);
      // Equivalente pero sin la forma pedida (p. ej. sin factorizar): se avisa y no cuenta como intento.
      var aviso = igual && d.forma ? Mate.revisarForma(inps[0].value, d.forma, d.r, d.vars) : '';
      if (aviso) throw Object.assign(new Error(aviso), { mate: true });
      return { ok: igual, msg: '' };
    }
    if (tipo === 'antiderivada') {
      Mate.analizar(inps[0].value, ['x', 'C', 'c']);
      return { ok: Mate.salvoConstante(inps[0].value, d.r), msg: '' };
    }
    if (tipo === 'limite') {
      var l = Mate.limite(inps[0].value);
      if (typeof d.r === 'string' || typeof l === 'string') return { ok: l === d.r, msg: '' };
      return { ok: cerca(l, d.r, d.tol), msg: '' };
    }
    if (tipo === 'opcion') {
      var sel = Array.prototype.map.call(el.querySelectorAll('.opciones input:checked'), function (x) { return +x.value; });
      if (!sel.length) throw Object.assign(new Error('Elige una opción.'), { mate: true });
      var okO = sel.length === d.r.length && sel.every(function (i) { return d.r.indexOf(i) >= 0; });
      return { ok: okO, msg: '' };
    }
    if (tipo === 'punto') {
      var p = tablero.punto;
      return { ok: cerca(p.X(), d.r[0], 1e-6) && cerca(p.Y(), d.r[1], 1e-6), msg: '' };
    }
  }

  function guardarRespuesta(el) {
    var tipo = el.dataset.tipo;
    if (tipo === 'opcion') return Array.prototype.map.call(el.querySelectorAll('.opciones input:checked'), function (x) { return x.value; });
    if (tipo === 'punto') return el._tab ? [el._tab.punto.X(), el._tab.punto.Y()] : null;
    return Array.prototype.map.call(el.querySelectorAll('.ej-entrada input[type=text]'), function (x) { return x.value; });
  }

  function restaurar(el, resp) {
    if (!resp) return;
    var tipo = el.dataset.tipo;
    if (tipo === 'opcion') { resp.forEach(function (v) { var i = el.querySelector('.opciones input[value="' + v + '"]'); if (i) i.checked = true; }); return; }
    if (tipo === 'punto') { el._resp = resp; return; }
    el.querySelectorAll('.ej-entrada input[type=text]').forEach(function (inp, i) { inp.value = resp[i] || ''; inp.dispatchEvent(new Event('input')); });
  }

  function marcar(el, e) {
    var est = el.querySelector('.ej-estado');
    el.classList.toggle('resuelto', !!e.ok);
    if (el.dataset.nivel === 'auto') {
      est.textContent = e.primero ? 'bien a la primera' : (e.intentos ? 'contestada' : '');
    } else est.textContent = e.ok ? 'resuelto' : (e.intentos ? 'intentado' : '');
  }

  function mostrarSolucion(el) {
    var s = el.querySelector('.ej-solucion');
    s.hidden = false;
    el.querySelector('.ver-sol').textContent = 'Ocultar solución';
  }

  function tableroPunto(el, d) {
    var div = el.querySelector('.tablero-ej');
    if (el._tab) { JXG.JSXGraph.freeBoard(el._tab.board); div.innerHTML = ''; }
    var c = RAC.colores();
    var board = RAC.tablero(div.id, d.ventana);
    var f = Mate.compilar(d.f, ['x']);
    board.create('functiongraph', [function (x) { return f(x); }], { strokeColor: c.curva, strokeWidth: 3, highlight: false });
    var ini = el._resp || d.inicio;
    var p = board.create('point', ini, { name: '', size: 6, fillColor: c.punto, strokeColor: c.punto,
      snapToGrid: true, snapSizeX: d.paso, snapSizeY: d.paso, showInfobox: false });
    var pos = el.querySelector('.punto-pos');
    var mostrar = function () { pos.textContent = 'Punto en (' + RAC.num(p.X()) + ', ' + RAC.num(p.Y()) + '). Arrástralo.'; };
    p.on('drag', mostrar); p.on('up', mostrar); mostrar();
    el._tab = { board: board, punto: p };
  }

  function actualizarAvance() {
    var t = RAC.avance.tema(slug);
    var normales = main.querySelectorAll('.ejercicio:not([data-nivel=auto])').length;
    var autos = main.querySelectorAll('.ejercicio[data-nivel=auto]').length;
    var auto = main.querySelector('.auto-resumen');
    var umbral = auto ? +auto.dataset.umbral : 0.8;
    var s = RAC.estadoTema(t, normales, autos, umbral);
    var barra = main.querySelector('.barra-avance span');
    if (barra) barra.style.width = (normales ? 100 * s.bien / normales : 0) + '%';
    var txt = main.querySelector('.avance-texto');
    if (txt) txt.textContent = s.bien + ' de ' + normales + ' ejercicios resueltos' +
      (s.dominado ? ' · autoevaluación aprobada' : s.autoResp ? ' · autoevaluación: ' + s.autoBien + ' de ' + autos + ' a la primera' : '');
    if (auto) {
      var estado = auto.querySelector('.auto-estado');
      var h = '<p>Respondidas: ' + s.autoResp + ' de ' + autos + '. Bien a la primera: ' + s.autoBien + '.</p>';
      if (s.autoResp >= autos) {
        if (s.autoBien / autos >= umbral) {
          var sig = main.querySelector('.nav-temas > :last-child');
          h += '<p class="veredicto bien">Aprobada (' + Math.round(100 * s.autoBien / autos) + ' %). Ya puedes pasar al siguiente tema' +
            (sig && sig.tagName === 'A' ? ': <a href="' + sig.getAttribute('href') + '">' + sig.textContent.replace(/^Siguiente:\s*/, '') + '</a>.' : '.') + '</p>';
        } else {
          var repasar = [];
          main.querySelectorAll('.ejercicio[data-nivel=auto]').forEach(function (el) {
            var e = t.ej[el.dataset.id];
            if (e && !e.primero && el.dataset.repasar) {
              var sec = document.querySelector(el.dataset.repasar);
              var nombre = sec ? (sec.querySelector('h2,h3,h4') || sec).textContent : el.dataset.repasar;
              if (repasar.indexOf(el.dataset.repasar) < 0) { repasar.push(el.dataset.repasar); repasar.push(nombre); }
            }
          });
          var lista = '';
          for (var i = 0; i < repasar.length; i += 2) lista += '<li><a href="' + repasar[i] + '">' + repasar[i + 1] + '</a></li>';
          h += '<p class="veredicto mal">Necesitas ' + Math.ceil(umbral * autos) + ' de ' + autos + ' a la primera. Repasa esto y vuelve a intentarlo:</p>' + (lista ? '<ul>' + lista + '</ul>' : '');
        }
      }
      estado.innerHTML = h;
    }
  }

  function preparar(el) {
    var d = JSON.parse(el.dataset.r);
    var id = el.dataset.id, esAuto = el.dataset.nivel === 'auto';
    var retro = el.querySelector('.ej-retro');
    var vars = el.dataset.tipo === 'expresion' ? d.vars : el.dataset.tipo === 'antiderivada' ? ['x', 'C', 'c'] : null;
    var inps = el.querySelectorAll('.ej-entrada input[type=text]');

    inps.forEach(function (inp) {
      inp.addEventListener('input', function () { vistaPrevia(inp, vars); inp.classList.remove('mal', 'bien'); });
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); el.querySelector('.comprobar').click(); } });
    });
    el.querySelectorAll('.teclas button').forEach(function (b) {
      b.addEventListener('click', function () {
        var inp = inps[0], ini = inp.selectionStart || inp.value.length, fin = inp.selectionEnd || ini;
        inp.value = inp.value.slice(0, ini) + b.dataset.t + inp.value.slice(fin);
        inp.focus(); inp.selectionStart = inp.selectionEnd = ini + b.dataset.t.length;
        inp.dispatchEvent(new Event('input'));
      });
    });

    var guardado = RAC.avance.tema(slug).ej[id];
    if (guardado) { restaurar(el, guardado.resp); marcar(el, guardado); if (guardado.ok || (esAuto && guardado.intentos)) mostrarSolucion(el); }

    if (el.dataset.tipo === 'punto') {
      var crear = function () { tableroPunto(el, d); };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (ents) { if (ents[0].isIntersecting) { io.disconnect(); crear(); } }, { rootMargin: '300px' });
        io.observe(el);
      } else crear();
      document.addEventListener('rac-tema', function () { if (el._tab) { el._resp = [el._tab.punto.X(), el._tab.punto.Y()]; crear(); } });
    }

    el.querySelector('.comprobar').addEventListener('click', function () {
      var res;
      try { res = calificar(el, d, el._tab); }
      catch (e) {
        retro.className = 'ej-retro aviso';
        retro.textContent = e.mate ? e.message : 'No pude leer la respuesta. Revisa cómo está escrita.';
        return;
      }
      var previo = RAC.avance.tema(slug).ej[id];
      if (esAuto && previo && previo.intentos) {
        retro.className = 'ej-retro ' + (res.ok ? 'bien' : 'mal');
        retro.textContent = (res.ok ? 'Correcto. ' : 'No es correcto. ') + 'En la autoevaluación cuenta solo el primer intento.';
        return;
      }
      var e = RAC.avance.actualizar(slug, function (t) {
        var x = t.ej[id] || { intentos: 0 };
        x.intentos++;
        if (x.intentos === 1) x.primero = res.ok;
        x.ok = x.ok || res.ok;
        x.resp = guardarRespuesta(el);
        if (esAuto) x.auto = true;
        t.ej[id] = x;
      }).ej[id];
      marcar(el, e);
      retro.className = 'ej-retro ' + (res.ok ? 'bien' : 'mal');
      if (res.ok) { retro.textContent = 'Correcto.' + (res.msg ? ' ' + res.msg : ''); mostrarSolucion(el); }
      else {
        retro.textContent = 'Todavía no.' + (res.msg ? ' ' + res.msg : '') +
          (esAuto ? ' Abajo está la solución.' : e.intentos >= 2 ? ' Si quieres, abre la solución paso a paso.' : ' Inténtalo otra vez.');
        if (esAuto) mostrarSolucion(el);
      }
      actualizarAvance();
    });

    el.querySelector('.ver-sol').addEventListener('click', function () {
      var s = el.querySelector('.ej-solucion');
      if (s.hidden) {
        if (esAuto && !(RAC.avance.tema(slug).ej[id] || {}).intentos) {
          // Ver la solución antes de contestar cuenta como respuesta incorrecta.
          RAC.avance.actualizar(slug, function (t) { t.ej[id] = { intentos: 1, primero: false, ok: false, auto: true }; });
          marcar(el, RAC.avance.tema(slug).ej[id]);
          actualizarAvance();
        }
        mostrarSolucion(el);
      } else { s.hidden = true; this.textContent = 'Ver solución'; }
    });
  }

  main.querySelectorAll('.ejercicio').forEach(preparar);

  var reiniciar = main.querySelector('.auto-reiniciar');
  if (reiniciar) reiniciar.addEventListener('click', function () {
    RAC.avance.actualizar(slug, function (t) {
      Object.keys(t.ej).forEach(function (id) { if (t.ej[id].auto) delete t.ej[id]; });
    });
    main.querySelectorAll('.ejercicio[data-nivel=auto]').forEach(function (el) {
      el.classList.remove('resuelto');
      el.querySelector('.ej-estado').textContent = '';
      el.querySelector('.ej-retro').textContent = ''; el.querySelector('.ej-retro').className = 'ej-retro';
      el.querySelector('.ej-solucion').hidden = true;
      el.querySelector('.ver-sol').textContent = 'Ver solución';
      el.querySelectorAll('input').forEach(function (i) { if (i.type === 'text') i.value = ''; else i.checked = false; i.dispatchEvent(new Event('input')); });
    });
    actualizarAvance();
  });

  RAC.avance.actualizar(slug, function () {});
  actualizarAvance();
})();
