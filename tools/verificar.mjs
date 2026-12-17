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
  const [h, k] = vertice(f);
  if (Math.abs(k) < 1e-9) out.push(h);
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
const equiv = (a, b) => Mate.equivalentes(a, b, ['x']);
const pasaPor = (s, x, y) => cerca(F(s)(x), y);

export const ayudas = { F, cerca, vertice, raices, coefs, esCuadratica, disc, equiv, pasaPor, Mate };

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
