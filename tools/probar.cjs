// Prueba en Chromium cada tema de docs/temas: gráficas sin errores y que el calificador
// acepte la respuesta correcta de cada ejercicio. Requiere el servidor en :8080.
// Uso: node tools/probar.cjs [filtro ...]   (inicio del nombre: 7- 8-12)
const { chromium } = require(process.env.HOME + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');
const fs = require('fs'), path = require('path');
const filtros = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium' });
  const temas = fs.readdirSync(path.join(__dirname, '..', 'docs', 'temas')).filter(f => !filtros.length || filtros.some(x => f.startsWith(x)));
  if (!temas.length) { console.log('FALLA: ningún tema coincide'); await b.close(); process.exit(1); }
  let fallos = 0;
  const probar = async (t) => {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 800 } });
    const p = await ctx.newPage();
    const errores = [];
    p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
    p.on('pageerror', e => errores.push(e.message));
    await p.goto('http://localhost:8080/temas/' + t);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 25)); } });
    // Espera a que se dibujen las gráficas (si alguna no aparece, se reporta abajo).
    await p.waitForFunction(() => [...document.querySelectorAll('figure.grafica')].every(f => f._board) && [...document.querySelectorAll('.ejercicio[data-tipo=punto]')].every(e => e._tab), null, { timeout: 10000 }).catch(() => {});
    const res = await p.evaluate(() => {
      const malos = [];
      const graf = [...document.querySelectorAll('figure.grafica')].filter(f => !f._board).map(f => f.dataset.g);
      document.querySelectorAll('.ejercicio').forEach(el => {
        const d = JSON.parse(el.dataset.r), tipo = el.dataset.tipo;
        const ins = el.querySelectorAll('.ej-entrada input[type=text]');
        const fmt = v => typeof v === 'string' ? ({ inf: 'infinito', '-inf': '-infinito', ne: 'no existe' }[v] || v) : String(v);
        if (tipo === 'numero' || tipo === 'limite') ins[0].value = fmt(d.r);
        if (tipo === 'campos') d.r.forEach((v, i) => ins[i].value = String(v));
        if (tipo === 'conjunto') ins[0].value = d.r.length ? d.r.join(', ') : 'ninguna';
        if (tipo === 'expresion' || tipo === 'antiderivada') ins[0].value = d.r;
        if (tipo === 'opcion') d.r.forEach(i => el.querySelector('.opciones input[value="' + i + '"]').checked = true);
        if (tipo === 'punto') { if (!el._tab) { malos.push(el.dataset.id + ': tablero sin crear'); return; } el._tab.punto.setPosition(JXG.COORDS_BY_USER, d.r); el._tab.board.update(); }
        el.querySelector('.comprobar').click();
        const txt = el.querySelector('.ej-retro').textContent;
        if (!/^Correcto/.test(txt)) malos.push(el.dataset.id + ': ' + txt);
      });
      return { n: document.querySelectorAll('.ejercicio').length, malos, graf, g: document.querySelectorAll('figure.grafica').length };
    });
    const ok = !res.malos.length && !errores.length && !res.graf.length;
    if (!ok) fallos++;
    console.log(`${ok ? 'ok  ' : 'FALLA'} ${t}: ${res.n} ejercicios, ${res.g} gráficas` +
      (res.malos.length ? '\n   rechazados: ' + res.malos.join('\n   ') : '') +
      (res.graf.length ? '\n   gráficas sin dibujar: ' + res.graf.join(', ') : '') +
      (errores.length ? '\n   errores: ' + errores.join('\n   ') : ''));
    await ctx.close();
  };
  // Cuatro páginas a la vez, cada una en su propio contexto.
  const cola = temas.slice();
  await Promise.all([1, 2, 3, 4].map(async () => { while (cola.length) await probar(cola.shift()); }));
  await b.close();
  process.exit(fallos ? 1 : 0);
})();
