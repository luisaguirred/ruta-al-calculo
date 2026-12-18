/* Mate: lee expresiones escritas a mano (2(x-3)^2+1, sqrt(5)/2, sen(x), 3x²)
   y las evalúa o las convierte a LaTeX. Se usa en el navegador (calificar) y en
   Node (verificar las respuestas al generar el sitio). Sin dependencias. */
(function (raiz) {
  'use strict';

  var FUNCIONES = {
    sqrt: Math.sqrt, raiz: Math.sqrt, sen: Math.sin, sin: Math.sin, cos: Math.cos,
    tan: Math.tan, ln: Math.log, log: function (v) { return Math.log10(v); },
    abs: Math.abs, exp: Math.exp, arcsen: Math.asin, arcsin: Math.asin,
    arccos: Math.acos, arctan: Math.atan, sec: function (v) { return 1 / Math.cos(v); },
    csc: function (v) { return 1 / Math.sin(v); }, cot: function (v) { return 1 / Math.tan(v); },
    senh: Math.sinh, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sech: function (v) { return 1 / Math.cosh(v); }, csch: function (v) { return 1 / Math.sinh(v); },
    coth: function (v) { return 1 / Math.tanh(v); },
    arcsenh: Math.asinh, arcsinh: Math.asinh, arccosh: Math.acosh, arctanh: Math.atanh
  };
  var NOMBRES_F = Object.keys(FUNCIONES).sort(function (a, b) { return b.length - a.length; });
  var CONSTANTES = { pi: Math.PI, 'π': Math.PI, e: Math.E };

  function ErrorMate(msg) { var e = new Error(msg); e.mate = true; return e; }

  function normalizar(txt) {
    return String(txt)
      .replace(/[−–—]/g, '-').replace(/[×·⋅]/g, '*').replace(/÷/g, '/')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt')
      .replace(/\*\*/g, '^').replace(/\s+/g, ' ').trim();
  }

  function tokenizar(txt, variables) {
    var s = normalizar(txt), i = 0, t = [];
    while (i < s.length) {
      var c = s[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (!m) throw ErrorMate('Número mal escrito cerca de «' + s.slice(i, i + 4) + '»');
        t.push({ t: 'num', v: parseFloat(m[1]), s: m[1] }); i += m[1].length; continue;
      }
      if (/[a-zA-Zπ]/.test(c)) {
        var resto = s.slice(i).toLowerCase(), hallado = null;
        for (var k = 0; k < NOMBRES_F.length; k++) {
          if (resto.indexOf(NOMBRES_F[k]) === 0) { hallado = NOMBRES_F[k]; break; }
        }
        if (hallado) { t.push({ t: 'fun', v: hallado }); i += hallado.length; continue; }
        if (resto.indexOf('pi') === 0) { t.push({ t: 'con', v: 'pi' }); i += 2; continue; }
        if (c === 'π') { t.push({ t: 'con', v: 'pi' }); i++; continue; }
        if (variables.indexOf(c) >= 0) { t.push({ t: 'var', v: c }); i++; continue; }
        if (c === 'e') { t.push({ t: 'con', v: 'e' }); i++; continue; }
        throw ErrorMate('No reconozco «' + c + '». ' +
          (variables.length ? 'La variable es ' + variables.join(', ') + '.' : 'Aquí va solo un número.'));
      }
      if ('+-*/^()|'.indexOf(c) >= 0) { t.push({ t: c }); i++; continue; }
      if (c === ',') throw ErrorMate('Usa punto decimal (3.5), no coma.');
      throw ErrorMate('No reconozco el símbolo «' + c + '»');
    }
    return t;
  }

  /* Gramática:
     suma    := producto (('+'|'-') producto)*
     producto:= unario (('*'|'/'|implícito) unario)*
     unario  := ('-'|'+') unario | potencia
     potencia:= primario ('^' unario)?            (asocia a la derecha; -x^2 = -(x^2)) */
  function analizar(txt, variables) {
    variables = variables || [];
    var t = tokenizar(txt, variables), p = 0;
    if (!t.length) throw ErrorMate('Escribe una respuesta.');
    function ver() { return t[p]; }
    function tomar(tipo) {
      if (!t[p] || t[p].t !== tipo) throw ErrorMate(tipo === ')' ? 'Falta cerrar un paréntesis.' :
        tipo === '|' ? 'Falta cerrar el valor absoluto | |.' : 'Expresión incompleta.');
      return t[p++];
    }
    function suma() {
      var n = producto();
      while (ver() && (ver().t === '+' || ver().t === '-')) {
        var op = t[p++].t; n = { op: op, a: n, b: producto() };
      }
      return n;
    }
    function empiezaFactor(k) {
      return k && (k.t === 'num' || k.t === 'var' || k.t === 'con' || k.t === 'fun' || k.t === '(');
    }
    function producto() {
      var n = unario();
      for (;;) {
        var k = ver();
        if (k && (k.t === '*' || k.t === '/')) { p++; n = { op: k.t, a: n, b: unario() }; }
        else if (empiezaFactor(k)) { n = { op: '*', a: n, b: potencia(), impl: true }; }
        else break;
      }
      return n;
    }
    function unario() {
      var k = ver();
      if (k && k.t === '-') { p++; return { op: 'neg', a: unario() }; }
      if (k && k.t === '+') { p++; return unario(); }
      return potencia();
    }
    function potencia() {
      var b = primario();
      if (ver() && ver().t === '^') { p++; return { op: '^', a: b, b: unario() }; }
      return b;
    }
    function primario() {
      var k = t[p++];
      if (!k) throw ErrorMate('Expresión incompleta.');
      if (k.t === 'num') return { num: k.v, s: k.s };
      if (k.t === 'var') return { vr: k.v };
      if (k.t === 'con') return { con: k.v };
      if (k.t === '(') { var n = suma(); tomar(')'); return { par: n }; }
      if (k.t === '|') { var a = suma(); tomar('|'); return { fn: 'abs', a: a }; }
      if (k.t === 'fun') {
        if (ver() && ver().t === '(') { p++; var arg = suma(); tomar(')'); return { fn: k.v, a: arg }; }
        // sqrt5, sen x: aplica al siguiente factor
        return { fn: k.v, a: potencia() };
      }
      throw ErrorMate('Sobra o falta algo cerca de «' + (k.t === 'num' ? k.s : k.t) + '».');
    }
    var arbol = suma();
    if (p < t.length) throw ErrorMate(t[p].t === ')' ? 'Sobra un paréntesis «)».' : 'Sobra algo al final de la expresión.');
    return arbol;
  }

  function evaluar(n, ctx) {
    if (n.num !== undefined) return n.num;
    if (n.vr) return ctx[n.vr];
    if (n.con) return CONSTANTES[n.con];
    if (n.par) return evaluar(n.par, ctx);
    if (n.fn) return FUNCIONES[n.fn](evaluar(n.a, ctx));
    var a = evaluar(n.a, ctx);
    switch (n.op) {
      case 'neg': return -a;
      case '+': return a + evaluar(n.b, ctx);
      case '-': return a - evaluar(n.b, ctx);
      case '*': return a * evaluar(n.b, ctx);
      case '/': return a / evaluar(n.b, ctx);
      case '^': return Math.pow(a, evaluar(n.b, ctx));
    }
    return NaN;
  }

  var TEX_F = { sqrt: null, raiz: null, sen: '\\operatorname{sen}', sin: '\\operatorname{sen}', cos: '\\cos',
    tan: '\\tan', ln: '\\ln', log: '\\log', exp: '\\exp', arcsen: '\\operatorname{arcsen}',
    arcsin: '\\operatorname{arcsen}', arccos: '\\arccos', arctan: '\\arctan', sec: '\\sec', csc: '\\csc', cot: '\\cot',
    senh: '\\operatorname{senh}', sinh: '\\operatorname{senh}', cosh: '\\cosh', tanh: '\\tanh',
    sech: '\\operatorname{sech}', csch: '\\operatorname{csch}', coth: '\\coth',
    arcsenh: '\\operatorname{arcsenh}', arcsinh: '\\operatorname{arcsenh}', arccosh: '\\operatorname{arccosh}',
    arctanh: '\\operatorname{arctanh}' };

  function tex(n) {
    if (n.num !== undefined) return n.s;
    if (n.vr) return n.vr;
    if (n.con) return n.con === 'pi' ? '\\pi' : 'e';
    if (n.par) return '\\left(' + tex(n.par) + '\\right)';
    if (n.fn === 'sqrt' || n.fn === 'raiz') return '\\sqrt{' + tex(sinPar(n.a)) + '}';
    if (n.fn === 'abs') return '\\left|' + tex(sinPar(n.a)) + '\\right|';
    if (n.fn) return TEX_F[n.fn] + '\\left(' + tex(sinPar(n.a)) + '\\right)';
    switch (n.op) {
      case 'neg': return '-' + tex(n.a);
      case '+': return tex(n.a) + '+' + tex(n.b);
      case '-': return tex(n.a) + '-' + tex(n.b);
      case '*':
        var b = tex(n.b);
        if (n.impl && !(n.b.num !== undefined)) return tex(n.a) + ' ' + b;
        return tex(n.a) + '\\cdot ' + b;
      case '/': return '\\frac{' + tex(sinPar(n.a)) + '}{' + tex(sinPar(n.b)) + '}';
      case '^': return '{' + tex(n.a) + '}^{' + tex(sinPar(n.b)) + '}';
    }
    return '?';
  }
  function sinPar(n) { return n.par ? n.par : n; }

  function compilar(txt, variables) {
    var arbol = analizar(txt, variables || ['x']);
    var f = function (x, y) {
      var ctx = {}; (variables || ['x']).forEach(function (v, i) { ctx[v] = i === 0 ? x : y; });
      return evaluar(arbol, ctx);
    };
    f.arbol = arbol; f.tex = tex(arbol);
    return f;
  }

  function numero(txt) {
    var v = evaluar(analizar(txt, []), {});
    if (!isFinite(v)) throw ErrorMate('Ese número no está definido.');
    return v;
  }

  function cerca(a, b, tol) {
    tol = tol === undefined ? 1e-6 : tol;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
  }

  // Dos expresiones son equivalentes si coinciden en muchos puntos al azar.
  function equivalentes(e1, e2, variables) {
    variables = variables || ['x'];
    var f = typeof e1 === 'function' ? e1 : compilar(e1, variables);
    var g = typeof e2 === 'function' ? e2 : compilar(e2, variables);
    var buenos = 0, semilla = 12345;
    function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
    for (var i = 0; i < 40 && buenos < 12; i++) {
      var x = -4 + 8 * azar(), y = -4 + 8 * azar();
      var a = f(x, y), b = g(x, y);
      if (!isFinite(a) && !isFinite(b)) continue;
      if (!isFinite(a) || !isFinite(b)) return false;
      if (Math.abs(a - b) > 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))) return false;
      buenos++;
    }
    return buenos >= 6;
  }

  // Antiderivadas: iguales salvo una constante. Se permite escribir +C (o +c).
  function salvoConstante(e1, e2) {
    var vars = ['x', 'C', 'c'];
    var a1 = analizar(e1, vars), a2 = analizar(e2, vars);
    var dif = null, buenos = 0, semilla = 777;
    function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
    for (var i = 0; i < 40 && buenos < 12; i++) {
      var x = 0.15 + 3.7 * azar();
      var ctx = { x: x, C: 0, c: 0 };
      var a = evaluar(a1, ctx), b = evaluar(a2, ctx);
      if (!isFinite(a) || !isFinite(b)) continue;
      var d = a - b;
      if (dif === null) dif = d;
      else if (Math.abs(d - dif) > 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))) return false;
      buenos++;
    }
    return buenos >= 6;
  }

  // Límites: número, «infinito», «-infinito» o «no existe».
  function limite(txt) {
    var t = normalizar(txt).toLowerCase().replace(/\s+/g, '');
    if (/^(noexiste|ne|dne)$/.test(t)) return 'ne';
    if (/^\+?(inf|infinito|∞|oo)$/.test(t)) return 'inf';
    if (/^-(inf|infinito|∞|oo)$/.test(t)) return '-inf';
    return numero(txt);
  }

  // ---- Forma de una expresión (factorizada, desarrollada, simple) ----
  function quitar(n) { while (n.par) n = n.par; return n; }
  function tieneVar(n) { n = quitar(n); return !!n.vr || (n.a ? tieneVar(n.a) : false) || (n.b ? tieneVar(n.b) : false); }
  function esSuma(n) { n = quitar(n); return n.op === '+' || n.op === '-'; }
  function tamano(n) { n = quitar(n); return 1 + (n.a ? tamano(n.a) : 0) + (n.b ? tamano(n.b) : 0); }
  // Polinomio como {monomio: coeficiente}; null si no es polinomio.
  function polinomio(n) {
    n = quitar(n); var r = {}, a, b, k;
    if (n.num !== undefined) { r['0,0'] = n.num; return r; }
    if (n.vr) { r[n.vr === 'y' ? '0,1' : '1,0'] = 1; return r; }
    if (n.op === 'neg') { a = polinomio(n.a); if (!a) return null; for (k in a) r[k] = -a[k]; return r; }
    if (n.op === '+' || n.op === '-') {
      a = polinomio(n.a); b = polinomio(n.b); if (!a || !b) return null;
      for (k in a) r[k] = a[k];
      for (k in b) r[k] = (r[k] || 0) + (n.op === '+' ? b[k] : -b[k]);
      return r;
    }
    if (n.op === '/') { a = polinomio(n.a); if (!a || tieneVar(n.b)) return null; b = evaluar(n.b, {}); for (k in a) r[k] = a[k] / b; return r; }
    if (n.op === '*') { a = polinomio(n.a); b = polinomio(n.b); return a && b ? porPol(a, b) : null; }
    if (n.op === '^') {
      a = polinomio(n.a); var e = tieneVar(n.b) ? -1 : evaluar(n.b, {});
      if (!a || e < 0 || e > 12 || e !== Math.round(e)) return null;
      r['0,0'] = 1; while (e-- > 0) r = porPol(r, a);
      return r;
    }
    return null;
  }
  function porPol(a, b) {
    var r = {};
    for (var i in a) for (var j in b) {
      var p = i.split(','), q = j.split(','), k = (+p[0] + +q[0]) + ',' + (+p[1] + +q[1]);
      r[k] = (r[k] || 0) + a[i] * b[j];
    }
    return r;
  }
  function mcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  // Factores con variable (con multiplicidad); anota si a alguno todavía le cabe factor común.
  function factores(n, nota) {
    n = quitar(n);
    if (!tieneVar(n)) return 0;
    if (n.op === 'neg') return factores(n.a, nota);
    if (n.op === '*') return factores(n.a, nota) + factores(n.b, nota);
    if (n.op === '/' && !tieneVar(n.b)) return factores(n.a, nota);
    if (n.op === '^' && !tieneVar(n.b)) { var e = evaluar(n.b, {}); if (e >= 1 && e === Math.round(e)) return e * factores(n.a, nota); }
    if (esSuma(n)) {
      var p = polinomio(n), g = 0, mx = 99, my = 99, entero = !!p;
      for (var k in p || {}) {
        if (!p[k]) continue;
        if (p[k] !== Math.round(p[k])) entero = false;
        g = mcd(Math.abs(p[k]), g); mx = Math.min(mx, +k.split(',')[0]); my = Math.min(my, +k.split(',')[1]);
      }
      if (p && (mx > 0 || my > 0 || (entero && g > 1))) nota.comun = true;
    }
    return 1;
  }
  function sumandos(n) { n = quitar(n); if (n.op === 'neg') return sumandos(n.a); return esSuma(n) ? sumandos(n.a).concat(sumandos(n.b)) : [n]; }
  function contieneSuma(n) { n = quitar(n); return (esSuma(n) && tieneVar(n)) || (n.a ? contieneSuma(n.a) : false) || (n.b ? contieneSuma(n.b) : false); }
  // Veces que aparece una variable, y divisiones (o exponentes negativos) con variable abajo.
  function cuentaVar(n) { n = quitar(n); return (n.vr ? 1 : 0) + (n.a ? cuentaVar(n.a) : 0) + (n.b ? cuentaVar(n.b) : 0); }
  function denominadores(n) {
    n = quitar(n);
    var aqui = (n.op === '/' && tieneVar(n.b)) || (n.op === '^' && tieneVar(n.a) && !tieneVar(n.b) && evaluar(n.b, {}) < 0);
    return (aqui ? 1 : 0) + (n.a ? denominadores(n.a) : 0) + (n.b ? denominadores(n.b) : 0);
  }
  // Devuelve '' si txt tiene la forma pedida, o un aviso. Se usa después de comprobar que es equivalente.
  function revisarForma(txt, forma, modelo, variables) {
    var n = analizar(txt, variables), partes = forma.split(/\s+/);
    if (partes[0] === 'factorizada') {
      var nota = {}, f = factores(n, nota);
      if (f < (+partes[1] || 2)) return 'Es equivalente, pero todavía no está factorizada por completo.';
      return nota.comun ? 'Es equivalente, pero a un factor todavía le puedes sacar factor común.' : '';
    }
    if (partes[0] === 'desarrollada') {
      var s = sumandos(n);
      if (s.some(contieneSuma)) return 'Es equivalente, pero falta hacer los productos.';
      return s.length > sumandos(analizar(modelo, variables)).length ? 'Es equivalente, pero falta reducir términos semejantes.' : '';
    }
    if (partes[0] === 'simple') {
      var m = analizar(modelo, variables);
      if (denominadores(n) > Math.max(1, denominadores(m)) || (cuentaVar(m) === 1 && cuentaVar(n) > 1) ||
        tamano(n) > 1.3 * tamano(m) + 3) return 'Es equivalente, pero todavía se puede simplificar.';
      return '';
    }
    throw new Error('Forma desconocida: ' + forma);
  }

  var Mate = { revisarForma: revisarForma, analizar: analizar, evaluar: evaluar, tex: tex, compilar: compilar,
    numero: numero, cerca: cerca, equivalentes: equivalentes, normalizar: normalizar,
    salvoConstante: salvoConstante, limite: limite };
  if (typeof module !== 'undefined' && module.exports) module.exports = Mate;
  else raiz.Mate = Mate;
})(typeof window !== 'undefined' ? window : globalThis);
