// Comprobación numérica de las respuestas de los ejercicios.
// Cada ejercicio trae una línea @verificar con una expresión de JavaScript que debe dar
// verdadero. Estas ayudas calculan las cosas por métodos numéricos (no con las mismas
// fórmulas del texto), para que la comprobación sea independiente de la solución escrita.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Mate = require('../src/mate.js');

const F = (s) => (typeof s === 'function' ? s : Mate.compilar(s, ['x']));

function cerca(a, b, tol = 1e-6) {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => cerca(v, b[i], tol));
  }
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
}

// Extremo (máximo o mínimo) de una función con un solo extremo, por sección áurea.
function vertice(s, lo = -1000, hi = 1000) {
  const f = F(s);
  const esMin = f(10) + f(-10) - 2 * f(0) > 0;
  const g = esMin ? f : (x) => -f(x);
  const r = (Math.sqrt(5) - 1) / 2;
  let a = lo, b = hi;
  for (let k = 0; k < 200; k++) {
    const c = b - r * (b - a), d = a + r * (b - a);
    if (g(c) < g(d)) b = d; else a = c;
  }
  const h = (a + b) / 2;
  return [redondea(h), redondea(f(h))];
}

function redondea(v) {
  const r = Math.round(v * 1e8) / 1e8;
  return Object.is(r, -0) ? 0 : r;
}

// Raíces reales por cambio de signo + bisección; incluye la raíz doble del vértice.
function raices(s, lo = -60, hi = 60, paso = 1e-3) {
  const f = F(s), out = [];
  let x0 = lo, y0 = f(x0);
  for (let x1 = lo + paso; x1 <= hi; x1 += paso) {
    const y1 = f(x1);
    if (y0 === 0) out.push(x0);
    else if (y0 * y1 < 0) {
      let a = x0, b = x1;
      for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; }
      out.push((a + b) / 2);
    }
    x0 = x1; y0 = y1;
  }
  if (esCuadratica(f)) { const [h, k] = vertice(f); if (Math.abs(k) < 1e-9) out.push(h); }
  return [...new Set(out.map(redondea))].sort((a, b) => a - b)
    .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 1e-6);
}

// Coeficientes a, b, c de un polinomio de grado ≤ 2, a partir de tres valores.
function coefs(s) {
  const f = F(s), f0 = f(0), f1 = f(1), fm = f(-1);
  return [redondea((f1 + fm - 2 * f0) / 2), redondea((f1 - fm) / 2), redondea(f0)];
}

// Comprueba que una expresión es de verdad cuadrática (segundas diferencias constantes ≠ 0).
function esCuadratica(s) {
  const f = F(s);
  const d2 = (x) => f(x + 1) - 2 * f(x) + f(x - 1);
  return Math.abs(d2(0)) > 1e-9 && [-3, 2, 5].every((x) => cerca(d2(x), d2(0), 1e-8));
}

const disc = (a, b, c) => b * b - 4 * a * c;

// ---- Cálculo numérico ----
// Derivada por diferencias centrales de 5 puntos.
function deriv(s, x, h = 1e-3) {
  const f = F(s);
  return (-f(x + 2 * h) + 8 * f(x + h) - 8 * f(x - h) + f(x - 2 * h)) / (12 * h);
}
function deriv2(s, x, h = 1e-3) {
  const f = F(s);
  return (-f(x + 2 * h) + 16 * f(x + h) - 30 * f(x) + 16 * f(x - h) - f(x - 2 * h)) / (12 * h * h);
}
// Integral definida por Simpson compuesto.
function integral(s, a, b, n = 20000) {
  const f = F(s), h = (b - a) / n;
  let suma = f(a) + f(b);
  for (let i = 1; i < n; i++) suma += f(a + i * h) * (i % 2 ? 4 : 2);
  return suma * h / 3;
}
// Puntos de prueba donde la función está definida, dentro de [lo, hi].
function puntos(lo = -3, hi = 3, n = 9) {
  return Array.from({ length: n }, (_, i) => lo + (hi - lo) * (i + 0.37) / n);
}
const relativo = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
// ¿R es la derivada de f? Compara R(x) con la derivada numérica de f.
function esDerivada(R, f, lo = -3, hi = 3, vars) {
  const g = F(R);
  let ok = 0;
  for (const x of puntos(lo, hi)) {
    const d = deriv(f, x), v = g(x);
    if (!isFinite(d) || !isFinite(v)) continue;
    if (!relativo(d, v, 1e-5)) return false;
    ok++;
  }
  return ok >= 5;
}
// ¿R es una antiderivada de f? (admite +C)
function esAntiderivada(R, f, lo = 0.2, hi = 3) {
  const arbol = Mate.analizar(R, ['x', 'C', 'c']);
  const G = (x) => Mate.evaluar(arbol, { x, C: 0, c: 0 });
  const g = F(f);
  let ok = 0;
  for (const x of puntos(lo, hi)) {
    const d = deriv(G, x), v = g(x);
    if (!isFinite(d) || !isFinite(v)) continue;
    if (!relativo(d, v, 1e-5)) return false;
    ok++;
  }
  return ok >= 5;
}
// Límite numérico en a (por ambos lados); NaN si los lados no coinciden.
function limite(s, a, lado = 0) {
  const f = F(s);
  const val = (sg) => { const hs = [1e-4, 1e-5, 1e-6].map((h) => f(a + sg * h)); return hs[2] + (hs[2] - hs[1]) * 0.1; };
  if (lado) return val(lado);
  const i = val(-1), d = val(1);
  return relativo(i, d, 1e-3) ? (i + d) / 2 : NaN;
}
// Límite al infinito (o -infinito)
function limiteInf(s, sg = 1) {
  const f = F(s);
  return f(sg * 1e7);
}
// Ceros de una función g en [lo, hi]: cruces (cambio de signo) y toques (mínimo de |g| ≈ 0).
function ceros(g, lo, hi, paso = 1e-3) {
  const out = [];
  let x0 = lo, y0 = g(lo), x1 = lo + paso, y1 = g(x1);
  for (let x2 = x1 + paso; x2 <= hi + 1e-12; x2 += paso) {
    const y2 = g(x2);
    if (isFinite(y0) && isFinite(y1) && y0 * y1 < 0 && Math.abs(y0 - y1) < 1e6) {
      let a = x0, b = x1;
      for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; }
      out.push((a + b) / 2);
    } else if (Math.abs(y1) < 1e-5 && Math.abs(y1) <= Math.abs(y0) && Math.abs(y1) <= Math.abs(y2)) {
      let a = x0, b = x2; const r = (Math.sqrt(5) - 1) / 2;
      for (let k = 0; k < 80; k++) { const c = b - r * (b - a), d = a + r * (b - a); if (Math.abs(g(c)) < Math.abs(g(d))) b = d; else a = c; }
      out.push((a + b) / 2);
    }
    x0 = x1; y0 = y1; x1 = x2; y1 = y2;
  }
  const r = out.map((v) => Math.round(v * 1e5) / 1e5).sort((a, b) => a - b);
  return r.filter((v, i) => i === 0 || Math.abs(v - r[i - 1]) > 1e-3).map((v) => (Object.is(v, -0) ? 0 : v));
}
// Puntos críticos (f' = 0) en [lo, hi].
function criticos(s, lo = -10, hi = 10) { return ceros((x) => deriv(s, x), lo, hi); }
// Extremos locales: puntos críticos donde f' cambia de signo. Devuelve [{x, tipo}].
function extremosLocales(s, lo = -10, hi = 10) {
  return criticos(s, lo, hi).map((x) => {
    const izq = deriv(s, x - 1e-2), der = deriv(s, x + 1e-2);
    return { x, tipo: izq > 0 && der < 0 ? 'max' : izq < 0 && der > 0 ? 'min' : 'ninguno' };
  }).filter((e) => e.tipo !== 'ninguno');
}
// Puntos de inflexión: donde f'' cambia de signo.
function inflexiones(s, lo = -10, hi = 10) {
  return ceros((x) => deriv2(s, x, 1e-2), lo, hi).filter((x) => deriv2(s, x - 1e-2, 1e-3) * deriv2(s, x + 1e-2, 1e-3) < 0);
}
// Máximo y mínimo de f en [a, b] por muestreo fino (para extremos absolutos).
function extremosEn(s, a, b, n = 200000) {
  const f = F(s);
  let max = -Infinity, min = Infinity, xmax = a, xmin = a;
  for (let i = 0; i <= n; i++) {
    const x = a + (b - a) * i / n, y = f(x);
    if (y > max) { max = y; xmax = x; }
    if (y < min) { min = y; xmin = x; }
  }
  return { max: redondea(max), min: redondea(min), xmax: Math.round(xmax * 1e4) / 1e4, xmin: Math.round(xmin * 1e4) / 1e4 };
}
// Suma de Riemann: tipo 'izq', 'der' o 'medio'
function riemann(s, a, b, n, tipo = 'der') {
  const f = F(s), dx = (b - a) / n;
  let suma = 0;
  for (let i = 0; i < n; i++) {
    const x = tipo === 'izq' ? a + i * dx : tipo === 'der' ? a + (i + 1) * dx : a + (i + 0.5) * dx;
    suma += f(x) * dx;
  }
  return suma;
}
const equiv = (a, b) => Mate.equivalentes(a, b, ['x']);
const pasaPor = (s, x, y) => cerca(F(s)(x), y);

const equivXY = (a, b) => Mate.equivalentes(a, b, ['x', 'y']);
// Derivación implícita: para F(x, y) = 0, dy/dx = -Fx/Fy (parciales numéricas).
function pendImplicita(Fs, x, y, h = 1e-4) {
  const G = Mate.compilar(Fs, ['x', 'y']);
  const Fx = (G(x + h, y) - G(x - h, y)) / (2 * h), Fy = (G(x, y + h) - G(x, y - h)) / (2 * h);
  return -Fx / Fy;
}
// ¿R(x, y) es dy/dx para la curva F(x, y) = 0? Se compara en puntos (x, y) cualesquiera.
function esImplicita(R, Fs, puntos = [[1.3, 0.7], [-0.6, 1.9], [2.2, -1.1], [0.4, 0.9], [-1.7, -0.8], [1.1, 2.4]]) {
  const g = Mate.compilar(R, ['x', 'y']);
  let ok = 0;
  for (const [x, y] of puntos) {
    const a = pendImplicita(Fs, x, y), b = g(x, y);
    if (!isFinite(a) || !isFinite(b)) continue;
    if (Math.abs(a - b) > 1e-5 * Math.max(1, Math.abs(a))) return false;
    ok++;
  }
  return ok >= 4;
}
const salvoC = (a, b) => Mate.salvoConstante(a, b);

export const ayudas = { F, cerca, vertice, raices, coefs, esCuadratica, disc, equiv, pasaPor, Mate,
  deriv, deriv2, integral, esDerivada, esAntiderivada, limite, limiteInf, criticos, inflexiones, ceros, extremosLocales,
  extremosEn, riemann, equivXY, pendImplicita, esImplicita, salvoC, PI: Math.PI, E: Math.E, sqrt: Math.sqrt, ln: Math.log,
  sen: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, exp: Math.exp };

export function comprobar(expr, R, contexto) {
  const nombres = Object.keys(ayudas);
  let ok;
  try {
    ok = new Function(...nombres, 'R', `return (${expr});`)(...nombres.map((n) => ayudas[n]), R);
  } catch (e) {
    throw new Error(`${contexto}: error al evaluar @verificar: ${e.message}`);
  }
  if (!ok) throw new Error(`${contexto}: la comprobación «${expr}» falló con R = ${JSON.stringify(R)}`);
}
