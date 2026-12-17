/* Gráficas interactivas con JSXGraph. Cada gráfica del tema registra una función
   RAC.graficas[id] = function (board, ctl, JXG) { ... }.
   ctl ofrece controles HTML (más cómodos en el celular que los deslizadores dentro
   del tablero) y salidas con fórmulas KaTeX que se actualizan solas. */
(function () {
  'use strict';
  var RAC = window.RAC = window.RAC || {};
  RAC.graficas = RAC.graficas || {};

  function css(nombre) {
    return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  }

  RAC.colores = function () {
    return {
      curva: css('--g-curva'), curva2: css('--g-curva2'), punto: css('--g-punto'),
      aux: css('--g-aux'), texto: css('--texto'), suave: css('--suave'), ejes: css('--g-ejes'), rejilla: css('--g-rejilla'),
      bien: css('--bien'), mal: css('--mal')
    };
  };

  function numTex(v, dec) {
    if (dec === undefined) dec = 2;
    var r = Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec);
    if (Object.is(r, -0)) r = 0;
    return String(r);
  }
  RAC.num = numTex;
  // Coeficiente delante de una expresión: 1 -> '', -1 -> '-', 2.5 -> '2.5'
  RAC.coef = function (v) { var s = numTex(v); return s === '1' ? '' : s === '-1' ? '-' : s; };

  // Crea un tablero con los colores del tema actual.
  RAC.tablero = function (id, ventana, libre) {
    var c = RAC.colores();
    JXG.Options.text.strokeColor = c.texto;
    JXG.Options.label.strokeColor = c.texto;
    var eje = { strokeColor: c.ejes, highlightStrokeColor: c.ejes,
      ticks: { strokeColor: c.rejilla, majorHeight: -1, label: { strokeColor: c.suave, highlightStrokeColor: c.suave } } };
    return JXG.JSXGraph.initBoard(id, {
      boundingbox: ventana, axis: true, keepAspectRatio: !libre, showCopyright: false,
      showNavigation: false, pan: { enabled: false }, zoom: { enabled: false },
      defaultAxes: { x: eje, y: eje },
      grid: false
    });
  };

  function hacerCtl(fig, board) {
    var cont = fig.querySelector('.controles');
    cont.innerHTML = '';
    var salidas = [];
    var ctl = {
      colores: RAC.colores(),
      num: numTex,
      coef: RAC.coef,
      // número listo para LaTeX: los negativos van entre llaves para que el signo no se separe
      n: function (v, dec) { return '{' + numTex(v, dec) + '}'; },
      deslizador: function (nombre, min, max, ini, paso) {
        var lab = document.createElement('label');
        lab.className = 'deslizador';
        lab.innerHTML = '<span class="d-nombre"></span><input type="range"><output></output>';
        var inp = lab.querySelector('input'), out = lab.querySelector('output');
        katex.render(nombre, lab.querySelector('.d-nombre'), { throwOnError: false });
        inp.min = min; inp.max = max; inp.step = paso || 0.1; inp.value = ini;
        var mostrar = function () { out.textContent = numTex(+inp.value, 2) + ''; };
        mostrar();
        inp.addEventListener('input', function () { mostrar(); board.update(); });
        cont.appendChild(lab);
        var g = function () { return +inp.value; };
        g.fijar = function (v) { inp.value = v; mostrar(); board.update(); };
        return g;
      },
      boton: function (texto, fn) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn sec'; b.textContent = texto;
        b.addEventListener('click', function () { fn(); board.update(); });
        cont.appendChild(b);
        return b;
      },
      // fn devuelve LaTeX (o un objeto {html: '...'})
      salida: function (fn) {
        var d = document.createElement('div');
        d.className = 'salida';
        cont.appendChild(d);
        salidas.push({ el: d, fn: fn, ultimo: null });
        return d;
      }
    };
    function refrescar() {
      salidas.forEach(function (s) {
        var v;
        try { v = s.fn(); } catch (e) { v = '\\text{—}'; }
        var clave = typeof v === 'string' ? v : v.html;
        if (clave === s.ultimo) return;
        s.ultimo = clave;
        if (typeof v === 'string') katex.render(v, s.el, { throwOnError: false, displayMode: false, macros: { '\\sen': '\\operatorname{sen}' } });
        else s.el.innerHTML = v.html;
      });
    }
    board.on('update', refrescar);
    ctl.refrescar = refrescar;
    return ctl;
  }

  function iniciar(fig) {
    var id = fig.dataset.g, fn = RAC.graficas[id];
    if (!fn) return;
    var div = fig.querySelector('.tablero');
    if (fig._board) { JXG.JSXGraph.freeBoard(fig._board); div.innerHTML = ''; }
    var ventana = fig.dataset.ventana.split(',').map(Number);
    var board = RAC.tablero(div.id, ventana, fig.dataset.libre);
    fig._board = board;
    var ctl = hacerCtl(fig, board);
    board.suspendUpdate();
    try { fn(board, ctl, JXG); } catch (e) { console.error('Gráfica ' + id, e); }
    board.unsuspendUpdate();
    ctl.refrescar();
  }

  function todas() { return document.querySelectorAll('figure.grafica'); }

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.JXG) return;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (e) {
          if (e.isIntersecting) { io.unobserve(e.target); iniciar(e.target); }
        });
      }, { rootMargin: '300px' });
      todas().forEach(function (f) { io.observe(f); });
    } else todas().forEach(iniciar);
  });

  // Al cambiar de tema se redibujan las gráficas ya abiertas con los nuevos colores.
  document.addEventListener('rac-tema', function () {
    todas().forEach(function (f) { if (f._board) iniciar(f); });
  });
  window.addEventListener('beforeprint', function () {
    todas().forEach(function (f) { if (!f._board) iniciar(f); });
  });
})();
