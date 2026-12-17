// Markdown mínimo con fórmulas KaTeX dibujadas al generar el sitio.
// Soporta: # títulos {#id}, párrafos, **negritas**, *cursivas*, `código`, [enlaces](url),
// listas (- y 1.), tablas con |, notas con >, $fórmula$ y $$fórmula$$.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const katex = require('../vendor/katex/katex.min.js');

export const MACROS = {
  '\\sen': '\\operatorname{sen}',
  '\\arcsen': '\\operatorname{arcsen}',
  '\\R': '\\mathbb{R}',
};

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function formula(tex, display) {
  return katex.renderToString(tex, { displayMode: !!display, throwOnError: true, macros: { ...MACROS }, strict: 'ignore' });
}

export function slugify(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function inline(txt) {
  const guard = [];
  const keep = (html) => `\u0000${guard.push(html) - 1}\u0000`;
  let s = txt
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => keep(formula(t.trim(), true)))
    .replace(/(^|[^\\])\$([^$\n]+?)\$/g, (_, pre, t) => pre + keep(formula(t, false)))
    .replace(/\\\$/g, '$');
  s = s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const ext = /^https?:/.test(u);
    return `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => guard[+i]);
}

// Convierte bloques de markdown (sin los ::: especiales) a HTML.
export function bloques(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  const isBlank = (l) => /^\s*$/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (isBlank(l)) { i++; continue; }
    let m;
    if ((m = /^(#{2,5})\s+(.*?)\s*(?:\{#([\w-]+)\})?\s*$/.exec(l))) {
      const n = m[1].length, id = m[3] || slugify(m[2].replace(/\$[^$]*\$/g, ''));
      out.push(`<h${n} id="${id}">${inline(m[2])}</h${n}>`); i++; continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      let html = '<div class="tabla"><table>';
      let body = rows;
      if (rows[1] && /^\s*\|[\s:|-]+\|\s*$/.test(rows[1])) {
        html += '<thead><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead>';
        body = rows.slice(2);
      }
      html += '<tbody>' + body.map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
      out.push(html); continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items = [];
      while (i < lines.length && !isBlank(lines[i])) {
        if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        else items[items.length - 1] += '\n' + lines[i].trim();
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map((it) => `<li>${inline(it)}</li>`).join('') + `</${tag}>`);
      continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${bloques(buf.join('\n'))}</blockquote>`); continue;
    }
    const buf = [];
    let enDisplay = false;
    while (i < lines.length) {
      const cur = lines[i];
      if (!enDisplay && buf.length && (isBlank(cur) || /^(#{2,5}\s|\s*\||\s*([-*]|\d+\.)\s+|>)/.test(cur))) break;
      buf.push(cur);
      if (((lines[i].match(/\$\$/g) || []).length) % 2 === 1) enDisplay = !enDisplay;
      i++;
    }
    const txt = buf.join('\n');
    if (/^\s*\$\$[\s\S]*\$\$\s*$/.test(txt) && (txt.match(/\$\$/g) || []).length === 2) out.push(`<div class="ecuacion">${inline(txt)}</div>`);
    else out.push(`<p>${inline(txt)}</p>`);
  }
  return out.join('\n');
}
