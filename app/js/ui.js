'use strict';
/* Peças de interface: textos, ícones, atualização da tela, formulários e avisos. */

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const nf = (v, d = 1) => num(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const inNum = v => v == null || v === '' ? '' : num(v).toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false });
const hm = m => { m = Math.round(num(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? pad(r) : ''}` : `${r}min`; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, a, b) => `${nf(n)} ${n === 1 ? a : b}`;
const dLong = s => cap(toDate(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const dShort = s => { const [, m, d] = s.split('-'); return `${d}/${m}`; };
const dFull = s => s ? s.split('-').reverse().join('/') : '';
const ymLong = ym => cap(toDate(ym + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
const ymShort = ym => toDate(ym + '-01').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  week: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  month: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>',
  workout: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  diet: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3zM17 3v18"/>',
  habit: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"/>',
  deep: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  read: '<path d="M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', repeat: '<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
};
PATHS.sleep = PATHS.moon;
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

// ---------- pequenos componentes ----------
const data = o => Object.entries(o).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const iconBtn = (icon, act, d, label, dis) => `<button type="button" class="ib" data-act="${act}"${data(d)} aria-label="${esc(label)}" title="${esc(label)}"${dis ? ' disabled' : ''}>${ic(icon)}</button>`;
const btn = (text, act, d = {}, cls = '', icon = '') => `<button type="button" class="btn ${cls}" data-act="${act}"${data(d)}>${icon ? ic(icon) : ''}${esc(text)}</button>`;
const chk = (on, act, d, label, cls = '', dis = false) => `<button type="button" class="chk ${cls}" role="checkbox" aria-checked="${!!on}" data-act="${act}"${data(d)} aria-label="${esc(label)}"${dis ? ' disabled' : ''}>${ic('check')}</button>`;
const bar = (p, label = 'Progresso') => `<div class="bar${p >= 100 ? ' full' : ''}" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div>`;
const empty = (text, action = '') => `<div class="empty"><p>${text}</p>${action}</div>`;
function ring(p, label) {
  const c = 2 * Math.PI * 52;
  return `<div class="ring" role="img" aria-label="${esc(label)}: ${p}%"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}"${p ? '' : ' opacity="0"'}/></svg><b>${p}%</b><span>${esc(label)}</span></div>`;
}
const stepper = (kind, val, title) => `<div class="stepper"><button type="button" class="ib" data-act="shift" data-kind="${kind}" data-n="-1" aria-label="Voltar">${ic('left')}</button><b>${esc(title)}</b><button type="button" class="ib" data-act="shift" data-kind="${kind}" data-n="1" aria-label="Avançar">${ic('right')}</button></div>`;
/** Colunas verticais: [{label, value(0-100), text, hot}] */
const columns = a => `<div class="cols">${a.map(c => `<div class="col${c.hot ? ' hot' : ''}"><small>${esc(c.text)}</small><div><i style="height:${c.value}%"></i></div><span>${esc(c.label)}</span></div>`).join('')}</div>`;

// ---------- atualização da tela: troca só o que mudou, mantendo foco e rolagem ----------
function morph(from, to) {
  const a = [...from.childNodes], b = [...to.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) return from.appendChild(n);
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.dataset?.key || '') !== (n.dataset?.key || '')) return o.replaceWith(n);
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    for (const at of [...o.attributes]) if (!n.hasAttribute(at.name) && !(at.name === 'open' && o.nodeName === 'DETAILS')) o.removeAttribute(at.name);
    for (const at of [...n.attributes]) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
    if (n.nodeName === 'TEXTAREA') { if (o !== document.activeElement && o.value !== n.value) o.value = n.value; return; }
    const val = /^(INPUT|SELECT)$/.test(n.nodeName) && n.type !== 'file' ? n.value : null;
    morph(o, n);
    if (val !== null && o !== document.activeElement && o.value !== val) o.value = val;
  });
  a.slice(b.length).forEach(n => n.remove());
}
function paint(el, html) { const t = document.createElement(el.nodeName); t.innerHTML = html; morph(el, t); }

// ---------- avisos ----------
let toastTimer;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Desfazer</button>' : ''}`;
  t.classList.add('on');
  if (undo) t.lastChild.onclick = () => { t.classList.remove('on'); undo(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), undo ? 8000 : 4000);
}

// ---------- formulários ----------
/* campo: {k, label, type, value, opts, req, hint, show(valores), min, max}
   tipos: text, textarea, num, int, date, month, time, select, check, days */
function openForm({ title, fields, save: onSave, del, delText = 'Excluir', extra, ok = 'Salvar' }) {
  const dlg = $('#dlg');
  const opt = (o, v) => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${String(val) === String(v ?? '') ? ' selected' : ''}>${esc(txt)}</option>`; };
  const control = f => {
    const id = `id="f-${f.k}" name="${f.k}"`, v = f.value;
    if (f.type === 'textarea') return `<textarea ${id} rows="${f.rows || 3}">${esc(v)}</textarea>`;
    if (f.type === 'select') return `<select ${id}>${f.opts.map(o => opt(o, v)).join('')}</select>`;
    if (f.type === 'days') return `<div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" name="${f.k}" value="${i}"${v?.includes(i) ? ' checked' : ''}><span>${WD[i]}</span></label>`).join('')}</div>`;
    if (['date', 'month', 'time'].includes(f.type)) return `<input ${id} type="${f.type}" value="${esc(v)}">`;
    const n = f.type === 'num' || f.type === 'int';
    return `<input ${id} type="text" autocomplete="off"${n ? ` inputmode="${f.type === 'int' ? 'numeric' : 'decimal'}"` : ''} value="${esc(n ? inNum(v) : v)}">`;
  };
  dlg.innerHTML = `<form method="dialog" novalidate><header><h2>${esc(title)}</h2><button type="button" class="ib" data-close aria-label="Fechar">${ic('x')}</button></header><div class="fields">${fields.map(f =>
    f.type === 'check'
      ? `<div class="f wide" data-f="${f.k}"><label class="ck"><input id="f-${f.k}" type="checkbox" name="${f.k}"${f.value ? ' checked' : ''}> ${esc(f.label)}</label>${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`
      : `<div class="f${f.half ? '' : ' wide'}" data-f="${f.k}"><label for="f-${f.k}">${esc(f.label)}${f.req ? ' <em>obrigatório</em>' : ''}</label>${control(f)}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}<p class="err" role="alert"></p></div>`).join('')}</div>
    <footer>${del ? `<button type="button" class="btn danger" data-del>${esc(delText)}</button>` : ''}${extra ? `<button type="button" class="btn" data-extra>${esc(extra.text)}</button>` : ''}<button class="btn main">${esc(ok)}</button></footer></form>`;
  const form = $('form', dlg);
  const read = () => {
    const out = {};
    for (const f of fields) {
      if (f.type === 'days') { out[f.k] = [...form.querySelectorAll(`[name="${f.k}"]:checked`)].map(e => +e.value); continue; }
      const e = $(`#f-${f.k}`, form); // por id: form.elements.item é função do navegador
      out[f.k] = f.type === 'check' ? e.checked : f.type === 'num' || f.type === 'int' ? parseNum(e.value) : e.value.trim();
    }
    return out;
  };
  const refresh = () => { const v = read(); for (const f of fields) if (f.show) $(`[data-f="${f.k}"]`, form).hidden = !f.show(v); };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  refresh();
  const close = () => dlg.close();
  form.onsubmit = e => {
    e.preventDefault();
    const v = read();
    let first = null;
    for (const f of fields) {
      const box = $(`[data-f="${f.k}"]`, form), p = $('.err', box);
      if (!p) continue;
      let m = '';
      const x = v[f.k];
      if (!box.hidden) {
        const isNum = f.type === 'num' || f.type === 'int', none = x === '' || x === null || (Array.isArray(x) && !x.length);
        if (f.req && none) m = 'Preencha este campo.';
        else if (isNum && Number.isNaN(x)) m = 'Digite só números, como 1.234,56.';
        else if (isNum && !none && f.type === 'int' && !Number.isInteger(x)) m = 'Use um número inteiro.';
        else if (isNum && !none && x < (f.min ?? 0)) m = `O mínimo é ${nf(f.min ?? 0, 2)}.`;
        else if (isNum && !none && f.max && x > f.max) m = `O máximo é ${nf(f.max)}.`;
        else if (f.type === 'month' && !none && !/^\d{4}-(0[1-9]|1[0-2])$/.test(x)) m = 'Use ano e mês, como 2027-03.';
      } else if (typeof x === 'number' && Number.isNaN(x)) v[f.k] = null;
      p.textContent = m;
      if (m && !first) first = box;
    }
    if (first) { $('input,select,textarea', first)?.focus(); return; }
    close();
    onSave(v);
  };
  $('[data-close]', dlg).onclick = close;
  if (del) $('[data-del]', dlg).onclick = () => { close(); del(); };
  if (extra) $('[data-extra]', dlg).onclick = () => { close(); extra.run(); };
  dlg.showModal();
  if (matchMedia('(hover:hover)').matches) $('.fields input,.fields select,.fields textarea', dlg)?.focus();
}
