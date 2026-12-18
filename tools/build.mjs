// Genera el sitio en docs/ a partir de PLAN.md (temario) y content/temas/*.md.
// Uso: node tools/build.mjs        (sin dependencias externas)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bloques, inline, esc, formula, slugify } from './md.mjs';
import { comprobar } from './verificar.mjs';

const require = createRequire(import.meta.url);
const Mate = require('../src/mate.js');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(RAIZ, 'docs');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

// ---------- Temario desde PLAN.md ----------
function temario() {
  const grupos = [];
  let grupo = null, bloque = null;
  for (const l of leer('PLAN.md').split('\n')) {
    let m;
    if ((m = /^# (Nivel .*?)\s*(\(.*\))?$/.exec(l))) { grupo = { titulo: m[1], nota: m[2] || '', bloques: [] }; grupos.push(grupo); continue; }
    if ((m = /^## (\d+)\. (.+)$/.exec(l))) {
      if (!grupo) { grupo = { titulo: 'De las bases al cálculo', nota: '', bloques: [] }; grupos.push(grupo); }
      bloque = { num: m[1], titulo: m[2], temas: [] }; grupo.bloques.push(bloque); continue;
    }
    if (/^## /.test(l)) { bloque = null; continue; }
    if (bloque && (m = /^- \[[ x]\] (\d+\.\d+) (.+)$/.exec(l))) {
      const titulo = m[2].replace(/\s+—.*$/, '').replace(/\*\*/g, '');
      bloque.temas.push({ id: m[1], titulo });
    }
  }
  return grupos;
}

// ---------- Lectura de un tema ----------
function frontMatter(src) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(src);
  if (!m) throw new Error('Falta el encabezado --- del tema');
  const meta = {};
  let lista = null;
  for (const l of m[1].split('\n')) {
    let k;
    if ((k = /^(\w+):\s*(.*)$/.exec(l))) {
      if (k[2] === '') { lista = meta[k[1]] = []; } else { meta[k[1]] = k[2]; lista = null; }
    } else if (lista && (k = /^\s+-\s+([\w-]+):\s*(.*)$/.exec(l))) lista.push({ id: k[1], texto: k[2] });
  }
  return { meta, cuerpo: src.slice(m[0].length) };
}

function argumentos(s) {
  const a = { _: [] };
  const re = /(\w+)=("([^"]*)"|\S+)|("([^"]*)"|\S+)/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) a[m[1]] = m[3] !== undefined ? m[3] : m[2];
    else a._.push(m[5] !== undefined ? m[5] : m[4]);
  }
  if (a.titulo === undefined) a.titulo = a._.join(' ');
  return a;
}

const NIVELES = { basico: 'Básico', intermedio: 'Intermedio', reto: 'Reto', auto: 'Pregunta' };

function leerEjercicio(src, args, ctx) {
  const ej = { id: args.id, nivel: args.nivel || 'basico', tipo: args.tipo || 'numero', meta: {}, enunciado: [], solucion: [], opciones: [] };
  if (!ej.id) throw new Error(`${ctx}: ejercicio sin id`);
  let zona = 'enunciado';
  for (const l of src.split('\n')) {
    let m;
    if ((m = /^@(\w+)\s*(.*)$/.exec(l))) {
      if (m[1] === 'solucion') { zona = 'solucion'; continue; }
      if (m[1] === 'opciones') { zona = 'opciones'; continue; }
      ej.meta[m[1]] = m[2].trim(); continue;
    }
    if (zona === 'opciones' && (m = /^- \[( |x)\] (.*)$/.exec(l))) { ej.opciones.push({ ok: m[1] === 'x', texto: m[2] }); continue; }
    if (zona === 'opciones' && /^\s*$/.test(l)) continue;
    if (zona === 'opciones') zona = 'enunciado';
    ej[zona].push(l);
  }
  return ej;
}

function respuestaDe(ej, ctx) {
  const r = ej.meta.respuesta;
  const lista = (s) => s.split(/\s*;\s*/).filter(Boolean);
  switch (ej.tipo) {
    case 'numero': return { R: Mate.numero(r), datos: { r: Mate.numero(r), tol: +(ej.meta.tolerancia || 1e-6) } };
    case 'campos': {
      const v = lista(r).map(Mate.numero), c = lista(ej.meta.campos || '');
      if (v.length !== c.length) throw new Error(`${ctx}: @campos y @respuesta no tienen el mismo número de partes`);
      return { R: v, datos: { r: v, tol: +(ej.meta.tolerancia || 1e-6) } };
    }
    case 'conjunto': {
      const v = /^ninguna$/i.test(r.trim()) ? [] : lista(r).map(Mate.numero).sort((a, b) => a - b);
      return { R: v, datos: { r: v, tol: +(ej.meta.tolerancia || 1e-6) } };
    }
    case 'expresion': {
      const vars = (ej.meta.variables || 'x').split(/\s*,\s*/);
      Mate.analizar(r, vars);
      const forma = ej.meta.forma;
      if (forma) { const av = Mate.revisarForma(r, forma, r, vars); if (av) throw new Error(`${ctx}: la respuesta no cumple @forma: ${av}`); }
      // El enunciado copiado tal cual (equiv(R, "…")) no debe pasar como respuesta.
      const orig = forma && (ej.meta.verificar || '').match(/equiv(?:XY)?\(R, "([^"]+)"\)/);
      if (orig && !Mate.revisarForma(orig[1], forma, r, vars)) throw new Error(`${ctx}: @forma ${forma} acepta la expresión original «${orig[1]}» sin trabajarla`);
      return { R: r, datos: forma ? { r, vars, forma } : { r, vars } };
    }
    case 'antiderivada': Mate.analizar(r, ['x', 'C', 'c']); return { R: r, datos: { r } };
    case 'limite': {
      const v = Mate.limite(r);
      return { R: v, datos: { r: v, tol: +(ej.meta.tolerancia || 1e-6) } };
    }
    case 'opcion': {
      const ok = ej.opciones.map((o, i) => (o.ok ? i : -1)).filter((i) => i >= 0);
      if (!ok.length) throw new Error(`${ctx}: opción múltiple sin respuesta marcada [x]`);
      const textos = ok.map((i) => ej.opciones[i].texto);
      return { R: textos.length === 1 ? textos[0] : textos, datos: { r: ok, multiple: ok.length > 1 } };
    }
    case 'punto': {
      const v = lista(r).map(Mate.numero);
      return { R: v, datos: { r: v, f: ej.meta.funcion, ventana: (ej.meta.ventana || '-6,8,6,-6').split(',').map(Number),
        inicio: (ej.meta.inicio || '0,0').split(',').map(Number), paso: +(ej.meta.paso || 0.5) } };
    }
  }
  throw new Error(`${ctx}: tipo de ejercicio desconocido «${ej.tipo}»`);
}

function htmlEjercicio(ej, etiqueta, datos) {
  const entrada = (lbl, clase = '') =>
    `<label class="campo ${clase}"><span class="campo-et">${lbl}</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text"><span class="vista" aria-hidden="true"></span></label>`;
  let ent = '';
  if (ej.tipo === 'numero') ent = entrada(ej.meta.etiqueta ? inline(ej.meta.etiqueta) : 'Respuesta:');
  if (ej.tipo === 'campos') ent = ej.meta.campos.split(/\s*;\s*/).map((c) => entrada(inline(c))).join('');
  if (ej.tipo === 'conjunto') ent = entrada(ej.meta.etiqueta ? inline(ej.meta.etiqueta) : 'Valores:', 'ancho') +
    '<p class="ayuda">Separa los valores con coma. Si no hay ninguno, escribe <kbd>ninguna</kbd>.</p>';
  if (ej.tipo === 'expresion') ent = entrada(inline(ej.meta.etiqueta || '$f(x)=$'), 'ancho expr') +
    '<div class="teclas"><button type="button" data-t="x">x</button><button type="button" data-t="^2">x²</button><button type="button" data-t="^">^</button><button type="button" data-t="sqrt(">√</button><button type="button" data-t="(">(</button><button type="button" data-t=")">)</button></div>';
  if (ej.tipo === 'antiderivada') ent = entrada(inline(ej.meta.etiqueta || '$F(x)=$'), 'ancho expr') +
    '<div class="teclas"><button type="button" data-t="x">x</button><button type="button" data-t="^">^</button><button type="button" data-t="sqrt(">√</button><button type="button" data-t="ln(">ln</button><button type="button" data-t="e^(">eˣ</button><button type="button" data-t="+C">+C</button></div>' +
    '<p class="ayuda">Se acepta cualquier antiderivada correcta, con o sin <kbd>+C</kbd>.</p>';
  if (ej.tipo === 'limite') ent = entrada(inline(ej.meta.etiqueta || 'Límite:')) +
    '<p class="ayuda">Escribe un número, <kbd>infinito</kbd>, <kbd>-infinito</kbd> o <kbd>no existe</kbd>.</p>';
  if (ej.tipo === 'expresion' && (ej.meta.variables || '').includes('y')) ent = ent.replace('<button type="button" data-t="x">x</button>', '<button type="button" data-t="x">x</button><button type="button" data-t="y">y</button>');
  if (ej.tipo === 'opcion') {
    const tipo = datos.multiple ? 'checkbox' : 'radio';
    ent = '<div class="opciones">' + ej.opciones.map((o, i) =>
      `<label class="opcion"><input type="${tipo}" name="op-${ej.id}" value="${i}"><span>${inline(o.texto)}</span></label>`).join('') + '</div>' +
      (datos.multiple ? '<p class="ayuda">Puede haber más de una respuesta correcta.</p>' : '');
  }
  if (ej.tipo === 'punto') ent = `<div class="tablero tablero-ej" id="tab-${ej.id}"></div><p class="ayuda punto-pos"></p>`;
  return `<div class="ejercicio" id="ej-${ej.id}" data-id="${ej.id}" data-tipo="${ej.tipo}" data-nivel="${ej.nivel}"${ej.meta.repasar ? ` data-repasar="${esc(ej.meta.repasar)}"` : ''} data-r="${esc(JSON.stringify(datos))}">
<div class="ej-cab"><span class="ej-nivel nivel-${ej.nivel}">${etiqueta}</span><span class="ej-estado" aria-live="polite"></span></div>
<div class="ej-enunciado">${bloques(ej.enunciado.join('\n'))}</div>
<div class="ej-entrada">${ent}</div>
<div class="ej-botones"><button type="button" class="btn comprobar">Comprobar</button><button type="button" class="btn sec ver-sol">Ver solución</button></div>
<div class="ej-retro" aria-live="polite"></div>
<div class="ej-solucion" hidden><h5>Solución paso a paso</h5>${bloques(ej.solucion.join('\n'))}</div>
</div>`;
}

// ---------- Página de un tema ----------
function renderTema(archivo, mapaTemas) {
  const ctx = path.basename(archivo);
  const { meta, cuerpo } = frontMatter(fs.readFileSync(archivo, 'utf8'));
  const casos = meta.casos || [];
  const coberturaAuto = {};
  const cobertura = Object.fromEntries(casos.map((c) => [c.id, []]));
  const graficas = [];
  const ejercicios = [];
  const verificados = { ejemplos: 0 };
  const cont = { basico: 0, intermedio: 0, reto: 0, auto: 0, ejemplo: 0 };
  const secciones = [];
  let actual = null, texto = [];

  const vaciar = () => { if (texto.length && actual) actual.html.push(bloques(texto.join('\n'))); texto = []; };
  const lines = cuerpo.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    if ((m = /^## (.+?)\s*(?:\{#([\w-]+)\})?\s*$/.exec(l))) {
      vaciar();
      actual = { titulo: m[1], id: m[2] || slugify(m[1]), html: [] };
      secciones.push(actual); continue;
    }
    if ((m = /^:::(\w+)\s*(.*)$/.exec(l))) {
      vaciar();
      const tipo = m[1], args = argumentos(m[2]), buf = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) buf.push(lines[i++]);
      const src = buf.join('\n');
      const where = `${ctx} (:::${tipo} ${m[2]})`;
      if (!actual) throw new Error(`${where}: bloque antes del primer título ##`);
      actual.html.push(renderBloque(tipo, args, src, where));
      continue;
    }
    texto.push(l);
  }
  vaciar();

  function renderBloque(tipo, args, src, where) {
    if (tipo === 'ejemplo') {
      cont.ejemplo++;
      // Líneas @verificar dentro de un ejemplo: se comprueban y no se muestran.
      src = src.split('\n').filter((l) => {
        const m = /^@verificar\s+(.*)$/.exec(l);
        if (m) { comprobar(m[1], null, `${where} ejemplo ${cont.ejemplo}`); verificados.ejemplos++; return false; }
        return true;
      }).join('\n');
      const [enun, ...sol] = src.split(/^---\s*$/m);
      return `<div class="caja ejemplo" id="ejemplo-${cont.ejemplo}"><h4>Ejemplo ${cont.ejemplo}${args.titulo ? '. ' + inline(args.titulo) : ''}</h4>${bloques(enun)}
${sol.length ? `<details class="resolucion"><summary>Ver resolución</summary>${bloques(sol.join('\n'))}</details>` : ''}</div>`;
    }
    if (['nota', 'calculo', 'error', 'idea'].includes(tipo)) {
      const def = { nota: 'Nota', calculo: 'Puente al cálculo', error: 'Error común', idea: 'Idea clave' }[tipo];
      return `<div class="caja ${tipo}"><h4>${inline(args.titulo || def)}</h4>${bloques(src)}</div>`;
    }
    if (tipo === 'previos') {
      const ids = (meta.previos || '').split(/\s*,\s*/).filter(Boolean);
      return '<ul class="previos">' + ids.map((id) => {
        const t = mapaTemas[id];
        if (!t) throw new Error(`${where}: el tema previo ${id} no existe en PLAN.md`);
        return t.archivo ? `<li><a href="${t.archivo}">${id} ${esc(t.titulo)}</a></li>`
          : `<li><span class="pendiente">${id} ${esc(t.titulo)}</span> <small>(aún no escrito)</small></li>`;
      }).join('') + '</ul>' + bloques(src);
    }
    if (tipo === 'grafica') {
      const cm = /```js\n([\s\S]*?)\n```/.exec(src);
      if (!cm || !args.id) throw new Error(`${where}: la gráfica necesita id= y un bloque \`\`\`js`);
      graficas.push({ id: args.id, codigo: cm[1] });
      const pie = src.replace(cm[0], '').trim();
      return `<figure class="grafica" data-g="${args.id}" data-ventana="${args.ventana || '-6,8,6,-6'}"${args.cuadrado === 'no' ? ' data-libre="1"' : ''}>
${args.titulo ? `<h4>${inline(args.titulo)}</h4>` : ''}<div class="tablero" id="g-${args.id}"></div><div class="controles"></div>${pie ? `<figcaption>${bloques(pie)}</figcaption>` : ''}</figure>`;
    }
    if (tipo === 'ejercicio') {
      const ej = leerEjercicio(src, args, where);
      const w = `${ctx} ejercicio ${ej.id}`;
      if (ejercicios.some((e) => e.id === ej.id)) throw new Error(`${w}: id repetido`);
      const { R, datos } = respuestaDe(ej, w);
      if (!ej.meta.verificar) throw new Error(`${w}: falta @verificar (toda respuesta se comprueba)`);
      comprobar(ej.meta.verificar, R, w);
      if (!ej.solucion.join('').trim()) throw new Error(`${w}: falta @solucion`);
      const sus = (ej.meta.casos || '').split(/\s*,\s*/).filter(Boolean);
      for (const c of sus) {
        if (!cobertura[c]) throw new Error(`${w}: el caso «${c}» no está en la lista casos: del tema`);
        if (ej.nivel !== 'auto') cobertura[c].push(ej.id);
        else coberturaAuto[c] = (coberturaAuto[c] || []).concat(ej.id);
      }
      cont[ej.nivel]++;
      const etiqueta = `${NIVELES[ej.nivel]} ${cont[ej.nivel]}`;
      ejercicios.push({ id: ej.id, nivel: ej.nivel, etiqueta });
      return htmlEjercicio(ej, etiqueta, datos);
    }
    if (tipo === 'casos') {
      return () => '<div class="tabla"><table class="casos"><thead><tr><th>Caso</th><th>Ejercicios donde aparece</th></tr></thead><tbody>' +
        casos.map((c) => `<tr><td>${inline(c.texto)}</td><td>${cobertura[c.id].map((id) => {
          const e = ejercicios.find((x) => x.id === id);
          return `<a href="#ej-${id}">${e.etiqueta}</a>`;
        }).join(', ')}</td></tr>`).join('') + '</tbody></table></div>' + bloques(src);
    }
    if (tipo === 'autoevaluacion') {
      return `<div class="auto-resumen" data-umbral="${args.umbral || 0.8}"><p>Responde todas las preguntas de abajo. Cuenta solo el <strong>primer intento</strong> de cada una.</p><div class="auto-estado"></div><button type="button" class="btn sec auto-reiniciar">Reiniciar autoevaluación</button></div>`;
    }
    if (tipo === 'imprimir') return `<p class="no-imprimir"><button type="button" class="btn sec imprimir-resumen">Imprimir hoja de fórmulas</button></p>`;
    throw new Error(`${where}: bloque desconocido`);
  }

  // En las autoevaluaciones de bloque (solo preguntas «auto») esas preguntas sí cuentan como cobertura.
  if (ejercicios.length && ejercicios.every((e) => e.nivel === 'auto')) Object.assign(cobertura, coberturaAuto);
  // La tabla de casos se arma al final, cuando ya se leyeron todos los ejercicios.
  for (const s of secciones) s.html = s.html.map((h) => (typeof h === 'function' ? h() : h));
  const sinCubrir = casos.filter((c) => !cobertura[c.id].length);
  if (sinCubrir.length) throw new Error(`${ctx}: casos sin ningún ejercicio: ${sinCubrir.map((c) => c.id).join(', ')}`);
  return { meta, secciones, graficas, ejercicios, casos, cobertura, verificados };
}

// ---------- Plantilla común ----------
function pagina({ titulo, base, cuerpo, extraHead = '', scripts = '', claseBody = '' }) {
  return `<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="theme-color" content="#1f5fa8">
<link rel="manifest" href="${base}manifest.webmanifest">
<link rel="icon" href="${base}iconos/icono.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}iconos/icono-192.png">
<script>try{var t=localStorage.getItem('rac-tema');document.documentElement.dataset.tema=t||(matchMedia('(prefers-color-scheme: dark)').matches?'oscuro':'claro')}catch(e){}</script>
<link rel="stylesheet" href="${base}vendor/katex/katex.min.css">
<link rel="stylesheet" href="${base}css/estilos.css">
${extraHead}
</head>
<body class="${claseBody}" data-base="${base}">
<header class="barra">
  <a class="marca" href="${base}index.html">Ruta al cálculo</a>
  <button type="button" class="btn-icono" id="cambiar-tema" aria-label="Cambiar tema claro u oscuro" title="Tema claro / oscuro"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9c0-.5 0-.9-.1-1.4A5.5 5.5 0 0 1 13.4 3.1 9 9 0 0 0 12 3z"/></svg></button>
</header>
${cuerpo}
<footer class="pie">Sitio de estudio personal. Contenido escrito desde cero; verifica con las referencias de cada tema.</footer>
<script src="${base}js/app.js"></script>
${scripts}
</body>
</html>
`;
}

// ---------- Generación ----------
function copiar(desde, hacia, filtro = () => true) {
  fs.mkdirSync(hacia, { recursive: true });
  for (const f of fs.readdirSync(desde)) {
    const a = path.join(desde, f), b = path.join(hacia, f);
    if (fs.statSync(a).isDirectory()) copiar(a, b, filtro);
    else if (filtro(a)) fs.copyFileSync(a, b);
  }
}

function listar(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel)).flatMap((f) => {
    const r = path.posix.join(rel, f);
    return fs.statSync(path.join(dir, r)).isDirectory() ? listar(dir, r) : [r];
  });
}

function main() {
  fs.rmSync(DOCS, { recursive: true, force: true });
  fs.mkdirSync(path.join(DOCS, 'temas'), { recursive: true });
  const grupos = temario();
  const mapa = {};
  const orden = [];
  for (const g of grupos) for (const b of g.bloques) for (const t of b.temas) { mapa[t.id] = { ...t, bloque: b }; orden.push(t.id); }

  // Primero se descubre qué temas existen (para poder enlazarlos entre sí).
  const dirTemas = path.join(RAIZ, 'content', 'temas');
  const archivos = fs.existsSync(dirTemas) ? fs.readdirSync(dirTemas).filter((f) => f.endsWith('.md')).sort() : [];
  for (const f of archivos) {
    const { meta } = frontMatter(fs.readFileSync(path.join(dirTemas, f), 'utf8'));
    if (!mapa[meta.id]) throw new Error(`${f}: el id ${meta.id} no está en PLAN.md`);
    mapa[meta.id].archivo = f.replace(/\.md$/, '.html').replace(/^(\d+)\.(\d+)/, '$1-$2');
    mapa[meta.id].fuente = f;
  }

  const resumenTemas = {};
  for (const id of orden) {
    const t = mapa[id];
    if (!t.fuente) continue;
    const r = renderTema(path.join(dirTemas, t.fuente), Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, { ...v, archivo: v.archivo ? v.archivo : null }])));
    resumenTemas[id] = { archivo: t.archivo, total: r.ejercicios.filter((e) => e.nivel !== 'auto').length, auto: r.ejercicios.filter((e) => e.nivel === 'auto').length,
      umbral: +((/class="auto-resumen" data-umbral="([\d.]+)"/.exec(r.secciones.map((x) => [].concat(x.html).join('')).join('')) || [])[1] || 0.8) };
    const i = orden.indexOf(id);
    const ant = mapa[orden[i - 1]], sig = mapa[orden[i + 1]];
    const nav = (x, rotulo) => (x ? (x.archivo ? `<a href="${x.archivo}">${rotulo}: ${x.id} ${esc(x.titulo)}</a>` : `<span class="pendiente">${rotulo}: ${x.id} ${esc(x.titulo)} (aún no escrito)</span>`) : '<span></span>');
    const indice = r.secciones.map((s) => `<li><a href="#${s.id}">${inline(s.titulo)}</a></li>`).join('');
    const cuerpo = `<main class="tema" data-tema="${t.archivo.replace(/\.html$/, '')}" data-id="${id}" data-titulo="${esc(t.titulo)}">
<div class="tema-cab">
  <p class="migas"><a href="../index.html">Temario</a> › ${t.bloque.num}. ${esc(t.bloque.titulo)}</p>
  <h1><span class="num">${id}</span> ${esc(r.meta.titulo || t.titulo)}</h1>
  ${r.meta.descripcion ? `<p class="entrada">${inline(r.meta.descripcion)}</p>` : ''}
  <div class="avance-tema"><div class="barra-avance"><span></span></div><span class="avance-texto"></span></div>
</div>
<details class="indice-tema" open><summary>Contenido</summary><ol>${indice}</ol></details>
${r.secciones.map((s) => `<section id="${s.id}" class="seccion${s.id === 'resumen' ? ' resumen' : ''}"><h2>${inline(s.titulo)}</h2>\n${s.html.join('\n')}\n</section>`).join('\n')}
<nav class="nav-temas">${nav(ant, 'Anterior')}${nav(sig, 'Siguiente')}</nav>
</main>`;
    const scripts = `<script src="../vendor/katex/katex.min.js"></script>
<script src="../vendor/jsxgraph/jsxgraphcore.js"></script>
<script src="../js/mate.js"></script>
<script src="../js/graficas.js"></script>
<script src="../js/ejercicios.js"></script>
<script>
${r.graficas.map((g) => `RAC.graficas[${JSON.stringify(g.id)}] = function (board, ctl, JXG) {\n${g.codigo}\n};`).join('\n')}
</script>`;
    fs.writeFileSync(path.join(DOCS, 'temas', t.archivo), pagina({
      titulo: `${id} ${r.meta.titulo || t.titulo} · Ruta al cálculo`, base: '../', cuerpo, scripts,
      extraHead: '<link rel="stylesheet" href="../vendor/jsxgraph/jsxgraph.css">', claseBody: 'pagina-tema',
    }));
    console.log(`  tema ${id}: ${r.ejercicios.length} ejercicios y ${r.verificados.ejemplos} datos de ejemplos comprobados, ${r.casos.length} casos cubiertos, ${r.graficas.length} gráficas`);
  }

  // Índice
  const listaGrupos = grupos.map((g) => `<section class="grupo"><h2>${esc(g.titulo)}</h2>${g.nota ? `<p class="nota-grupo">${esc(g.nota.replace(/[()]/g, ''))}</p>` : ''}
${g.bloques.map((b) => `<details class="bloque"${b.temas.some((t) => mapa[t.id].archivo) ? ' open' : ''}><summary><span class="num">${b.num}</span> ${esc(b.titulo)} <span class="cuenta">${b.temas.length ? `${b.temas.filter((t) => mapa[t.id].archivo).length}/${b.temas.length}` : 'aún no escrito'}</span></summary>
<ul class="temas">${b.temas.map((t) => {
    const x = mapa[t.id];
    return x.archivo
      ? `<li class="listo" data-tema="${x.archivo.replace(/\.html$/, '')}" data-total="${resumenTemas[t.id].total}" data-auto="${resumenTemas[t.id].auto}" data-umbral="${resumenTemas[t.id].umbral}"><a href="temas/${x.archivo}"><span class="num">${t.id}</span> ${esc(t.titulo)}</a><span class="estado"></span></li>`
      : `<li class="pendiente"><span class="num">${t.id}</span> ${esc(t.titulo)}<span class="estado">aún no escrito</span></li>`;
  }).join('')}</ul></details>`).join('\n')}</section>`).join('\n');
  const totalTemas = orden.length, hechos = Object.keys(resumenTemas).length;
  fs.writeFileSync(path.join(DOCS, 'index.html'), pagina({
    titulo: 'Ruta al cálculo', base: '', claseBody: 'pagina-indice',
    cuerpo: `<main class="indice">
<h1>Ruta al cálculo</h1>
<p class="entrada">De las bases de álgebra al cálculo diferencial e integral, y después el cálculo de ingeniería. Cada tema explica la idea antes de la fórmula, trae gráficas que se mueven, ejemplos resueltos, ejercicios que se califican solos con su solución paso a paso, una autoevaluación y referencias gratuitas para verificar.</p>
<div class="continuar" hidden></div>
<p class="estado-sitio"><span id="estado-offline">Comprobando si ya está guardado para usar sin internet…</span> · ${hechos} de ${totalTemas} temas escritos.</p>
${listaGrupos}
<section class="ayuda-uso"><h2>Cómo se usa</h2>
<ul><li>Tu avance se guarda en este navegador (en el celular y en la computadora se lleva por separado).</li>
<li>Para usarlo sin internet: ábrelo una vez con conexión; en el celular puedes «Agregar a la pantalla de inicio».</li>
<li>En las respuestas puedes escribir expresiones como <code>2(x-3)^2+1</code>, <code>sqrt(5)/2</code> o <code>-1/4</code>. Se aceptan formas equivalentes.</li></ul>
<p><button type="button" class="btn sec" id="borrar-avance">Borrar mi avance</button></p></section>
</main>`,
  }));

  // Archivos estáticos
  copiar(path.join(RAIZ, 'src'), path.join(DOCS, 'css'), (f) => f.endsWith('.css'));
  copiar(path.join(RAIZ, 'src'), path.join(DOCS, 'js'), (f) => f.endsWith('.js') && !f.endsWith('sw.js'));
  copiar(path.join(RAIZ, 'src', 'iconos'), path.join(DOCS, 'iconos'));
  copiar(path.join(RAIZ, 'vendor'), path.join(DOCS, 'vendor'));
  fs.writeFileSync(path.join(DOCS, 'manifest.webmanifest'), JSON.stringify({
    name: 'Ruta al cálculo', short_name: 'Cálculo', lang: 'es-MX', start_url: './index.html', scope: './',
    display: 'standalone', background_color: '#ffffff', theme_color: '#1f5fa8',
    icons: [
      { src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 1));
  fs.writeFileSync(path.join(DOCS, '.nojekyll'), '');

  // Service worker: guarda todo el sitio para usarlo sin internet.
  const archivosSitio = listar(DOCS).filter((f) => !f.startsWith('.') && f !== 'sw.js');
  const hash = crypto.createHash('sha256');
  for (const f of archivosSitio.sort()) hash.update(f).update(fs.readFileSync(path.join(DOCS, f)));
  const version = hash.digest('hex').slice(0, 10);
  const sw = leer('src/sw.js').replace('__VERSION__', version).replace('__ARCHIVOS__', JSON.stringify(['./', ...archivosSitio], null, 0));
  fs.writeFileSync(path.join(DOCS, 'sw.js'), sw);
  console.log(`Sitio generado en docs/ (${archivosSitio.length} archivos, versión ${version}).`);
}

try { main(); } catch (e) { console.error('\nERROR: ' + e.message + '\n'); process.exit(1); }
