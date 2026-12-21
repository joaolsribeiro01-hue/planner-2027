'use strict';
/* Aba Dinheiro: resumo, contas, cartões, lista de desejos e reservas. */

const METHODS = ['Pix', 'Débito', 'Crédito'];
const STATUS = { paid: 'Paga', late: 'Vencida', today: 'Vence hoje', soon: 'Vence logo', open: 'Em aberto' };

function billRow(b, ym) {
  const st = billStatus(b);
  return `<li class="row bill s-${st}${b.paid ? ' done' : ''}" data-key="${esc(b.src + b.id)}">${chk(b.paid, 'payBill', { src: b.src, id: b.id, ym }, 'Marcar como paga: ' + b.name)}
    <button type="button" class="body" data-act="${b.src === 'card' ? 'editInvoice' : 'editFlow'}" data-id="${esc(b.id)}" data-ym="${ym}"><strong>${esc(b.name)}</strong><small>${b.recur ? ic('repeat') : ''}${esc(b.cat)}<i>·</i>${b.paid && b.date ? `paga em ${dShort(b.date)}${b.method ? ' no ' + esc(b.method.toLowerCase()) : ''}` : 'vence ' + dShort(b.due)}</small></button>
    <span class="amt"><b>${b.amount ? brl(b.amount) : 'sem valor'}</b><span class="tag">${STATUS[st]}</span></span></li>`;
}

function moneyResumo(ym) {
  const m = money(ym), w = wishStats(), inc = flowsFor(ym, 'income'), sp = S.spends.filter(s => ymOf(s.date) === ym).sort((a, b) => a.date < b.date ? 1 : -1);
  const parts = [['Receitas previstas', m.inExp], ['Contas do mês', -m.out], ['Gastos variáveis já feitos', -m.spent], ['Compras da lista à vista', -m.wishCash], ['Guardar nas reservas', -m.saving]].filter(([, v], i) => i < 2 || v);
  const any = m.inExp || m.out;
  return `<div class="split even"><section class="free${m.free < 0 ? ' neg' : ''}"><h2>Posso gastar com variáveis</h2><p class="huge">${any ? brl(m.free) : 'R$ 0,00'}</p><p>${!any ? 'Cadastre receitas e contas para calcular.' : m.free < 0 ? 'O mês fecha no vermelho com o que está cadastrado.' : 'É o que sobra sem quebrar o mês.'}</p>
      <dl>${parts.map(([l, v]) => `<dt>${l}</dt><dd>${brl(v)}</dd>`).join('')}</dl>${btn('Lançar gasto', 'editSpend', { ym }, 'main', 'plus')}</section>
    <section class="flow"><div><h3>Receitas recebidas</h3><p class="big">${brl(m.inRec)} <small>de ${brl(m.inExp)}</small></p>${bar(pct(m.inRec, m.inExp), 'Receitas recebidas')}</div><div><h3>Contas pagas</h3><p class="big">${brl(m.outPaid)} <small>de ${brl(m.out)}</small></p>${bar(pct(m.outPaid, m.out), 'Contas pagas')}<p class="status">Falta pagar ${brl(m.out - m.outPaid)}</p></div><div><h3>Saldo previsto do mês</h3><p class="big ${m.balance < 0 ? 'late' : ''}">${brl(m.balance)}</p></div>
      <div><h3>Lista de desejos</h3><p class="big">${w.pct}% <small>${w.got} de ${w.total} itens</small></p>${bar(w.pct, 'Lista de desejos')}</div></section></div>
    <div class="split even"><section><header class="sec"><h2>Receitas</h2>${btn('Nova receita', 'editFlow', { kind: 'income', ym }, '', 'plus')}</header>${inc.length ? `<ul class="list">${inc.map(f => { const p = f.months[ym]?.paid; return `<li class="row${p ? ' got' : ''}" data-key="${esc(f.id)}">${chk(p, 'payIncome', { id: f.id, ym }, 'Marcar como recebida: ' + f.name)}<button type="button" class="body" data-act="editFlow" data-id="${esc(f.id)}" data-ym="${ym}"><strong>${esc(f.name)}</strong><small>${f.recur ? ic('repeat') : ''}${p ? 'recebida' : 'prevista para ' + dShort(dueDate(ym, f.day))}</small></button><span class="amt"><b>${brl(flowAmount(f, ym))}</b></span></li>`; }).join('')}</ul>` : empty('Nenhuma receita neste mês.')}</section>
    <section><header class="sec"><h2>Gastos variáveis</h2>${btn('Lançar gasto', 'editSpend', { ym }, '', 'plus')}</header>${sp.length ? `<ul class="list">${sp.map(s => `<li class="row" data-key="${esc(s.id)}"><button type="button" class="body" data-act="editSpend" data-id="${esc(s.id)}"><strong>${esc(s.name)}</strong><small>${dShort(s.date)}</small></button><span class="amt"><b>${brl(s.value)}</b></span></li>`).join('')}</ul>` : empty('Nenhum gasto lançado neste mês.')}</section></div>`;
}

function moneyContas(ym) {
  const rows = billRows(ym), urgent = rows.filter(b => ['late', 'today'].includes(billStatus(b)));
  const groups = [['Pedem atenção', urgent], ['A pagar', rows.filter(b => ['soon', 'open'].includes(billStatus(b)))], ['Pagas', rows.filter(b => b.paid)]].filter(g => g[1].length);
  const cats = Object.entries(rows.reduce((o, b) => { o[b.cat] = (o[b.cat] || 0) + b.amount; return o; }, Object.create(null))).filter(c => c[1]).sort((a, b) => b[1] - a[1]), max = cats[0]?.[1] || 1;
  return `<header class="sec"><h2>Contas de ${esc(ymLong(ym).toLowerCase())}</h2>${btn('Nova conta', 'editFlow', { kind: 'bill', ym }, 'main', 'plus')}</header>
    ${rows.length ? `<div class="split"><section>${groups.map(([t, r]) => `<h3 class="${t === 'Pedem atenção' ? 'late' : ''}">${t} <small>${brl(sum(r, b => b.amount))}</small></h3><ul class="list">${r.map(b => billRow(b, ym)).join('')}</ul>`).join('')}</section>
    <section><h3>Por categoria</h3>${cats.map(([c, v]) => `<div class="rate"><span>${esc(c)}</span>${bar(pct(v, max), c)}<b>${brl(v)}</b></div>`).join('') || '<p class="muted">As contas ainda estão sem valor.</p>'}</section></div>` : empty('Nenhuma conta neste mês. As que se repetem aparecem sozinhas todo mês.')}`;
}

function moneyCartoes(ym) {
  return `<header class="sec"><h2>Cartões</h2>${btn('Novo cartão', 'editCard', {}, 'main', 'plus')}</header>${S.cards.length ? `<div class="grid2">${S.cards.map(c => {
    const inv = invoiceAmount(c, ym), used = limitUsed(c, ym), p = pct(used, num(c.limit)), ps = S.parcels.filter(x => x.cardId === c.id && parcelNo(x, ym) <= x.total), i = c.inv[ym] || {};
    return `<article class="card credit" data-key="${esc(c.id)}"><header><h3>${esc(c.name)}</h3><small>vence dia ${c.day}</small>${iconBtn('pen', 'editCard', { id: c.id }, 'Editar ' + c.name)}</header>
      <div class="line"><p class="big">${brl(inv)} <small>fatura de ${ymShort(ym)}${i.paid ? ', paga' : ''}</small></p>${btn('Informar fatura', 'editInvoice', { id: c.id, ym }, 'small')}</div>
      ${num(c.limit) ? `<div class="${p >= 80 ? 'hot' : ''}">${bar(p, 'Limite usado')}</div><p class="status">${p}% do limite de ${brl(c.limit)}. Conta a fatura em aberto e as parcelas futuras.</p>` : '<p class="status">Sem limite informado.</p>'}
      <h4>Parcelamentos</h4>${ps.length ? `<ul class="list">${ps.map(x => { const n = parcelNo(x, ym); return `<li class="row" data-key="${esc(x.id)}"><button type="button" class="body" data-act="editParcel" data-id="${esc(x.id)}" data-ym="${ym}"><strong>${esc(x.item)}</strong><small>${n < 1 ? `começa em ${esc(ymLong(x.ym).toLowerCase())}, ${x.total}x` : `parcela ${n} de ${x.total}`}</small></button><span class="amt"><b>${brl(x.value)}</b></span></li>`; }).join('')}</ul>` : '<p class="muted">Nenhum em andamento.</p>'}${btn('Parcelamento', 'editParcel', { card: c.id, ym }, 'small', 'plus')}</article>`;
  }).join('')}</div>` : empty('Cadastre um cartão para acompanhar fatura, limite e parcelas.')}`;
}

function wishRow(w, i, n, reorder) {
  const left = wishLeft(w), done = !left;
  const meta = [`<span class="p-${prioRank(w.prio)}">Prioridade ${esc(w.prio.toLowerCase())}</span>`, w.cat && esc(w.cat), w.store && esc(w.store), w.ym && `para ${ymShort(w.ym)}/${w.ym.slice(2, 4)}`,
    w.pay === 'Crédito' ? `crédito ${w.parts || 1}x${w.partValue ? ' de ' + brl(w.partValue) : ''}` : esc(w.pay)].filter(Boolean).join('<i>·</i>');
  const link = /^https?:\/\//i.test(w.link || '') ? `<a href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">Abrir na loja</a>` : '';
  return `<li class="row wish${done ? ' bought' : ''}" data-key="${esc(w.id)}">${w.qty === 1 ? chk(done, 'buy', { id: w.id, u: 0 }, (done ? 'Desfazer compra: ' : 'Marcar como comprado: ') + w.name, 'xl') : `<span class="count"><b>${w.units.length}</b>de ${w.qty}</span>`}
    <div class="wb"><button type="button" class="body" data-act="editWish" data-id="${esc(w.id)}"><strong>${esc(w.name)}</strong><small>${meta}</small>${w.note ? `<small>${esc(w.note)}</small>` : ''}</button>${link}
      ${w.qty > 1 ? `<div class="units">${Array.from({ length: w.qty }, (_, u) => chk(u < w.units.length, 'buy', { id: w.id, u }, `Unidade ${u + 1} de ${w.qty}: ${w.name}`, 'sm')).join('')}</div>` : ''}
      ${w.units.length ? `<ul class="hist">${w.units.map((u, k) => `<li>${w.qty > 1 ? `${k + 1}ª: ` : 'Comprado: '}${dFull(u.date)}, ${brl(u.paid)}, ${esc(u.pay)}</li>`).join('')}</ul>` : ''}</div>
    <span class="amt"><b>${done ? brl(sum(w.units, u => u.paid)) : w.price == null ? 'sem preço' : brl(w.price)}</b>${w.qty > 1 && !done && w.price != null ? `<small>cada</small>` : ''}</span>
    ${reorder ? `<div class="tools">${iconBtn('up', 'moveWish', { id: w.id, n: -1 }, 'Subir ' + w.name, !i)}${iconBtn('down', 'moveWish', { id: w.id, n: 1 }, 'Descer ' + w.name, i === n - 1)}</div>` : ''}</li>`;
}

function moneyDesejos() {
  const st = wishStats(), q = ui.wq.trim().toLowerCase(), f = ui.wf;
  const all = wishList(), list = all.filter(w => (f === 'todos' || (f === 'pendentes') === !!wishLeft(w)) && (!q || w.name.toLowerCase().includes(q)));
  if (f === 'comprados') list.sort((a, b) => (a.units.at(-1)?.date || '') < (b.units.at(-1)?.date || '') ? 1 : -1);
  const reorder = f === 'pendentes' && !q;
  return `<div class="wbar"><h2>Lista de desejos</h2>${btn('Novo item', 'editWish', {}, 'main', 'plus')}</div>
    <section class="band kpis">${kpi(st.pct + '%', 'da lista concluída', `${st.got} de ${st.total}`)}${kpi(st.left, st.left === 1 ? 'item falta' : 'itens faltam')}${kpi(brl(st.cost), 'para completar', st.noPrice ? `${plural(st.noPrice, 'item', 'itens')} sem preço` : '')}${kpi(brl(st.monthCost), 'planejado até este mês', plural(st.month.length, 'item', 'itens'))}</section>
    ${st.month.length ? `<p class="plan-now"><b>Para ${esc(ymLong(thisYm()).toLowerCase())}:</b> ${st.month.map(w => esc(w.name) + (w.ym < thisYm() ? ' (ficou de antes)' : '')).join(', ')}</p>` : ''}
    <div class="filters"><div class="seg">${[['pendentes', 'Pendentes'], ['comprados', 'Comprados'], ['todos', 'Todos']].map(([v, l]) => `<button type="button" aria-pressed="${f === v}" data-act="wishFilter" data-v="${v}">${l}</button>`).join('')}</div><input id="wq" type="search" placeholder="Buscar por nome" aria-label="Buscar por nome" data-inp="wishSearch" value="${esc(ui.wq)}">${S.prefs.wishSort === 'manual' ? btn('Voltar à ordem por prioridade e preço', 'wishAuto', {}, 'small') : ''}</div>
    ${list.length ? `<ul class="list">${list.map((w, i) => wishRow(w, i, list.length, reorder)).join('')}</ul>` : empty(q ? 'Nada encontrado com esse nome.' : f === 'comprados' ? 'O que você comprar aparece aqui, com data e valor pago.' : S.wishes.length && f === 'pendentes' ? 'Lista completa. Tudo comprado.' : 'Sua lista está vazia. Acrescente quantos itens quiser.')}`;
}

function moneyReservas(ym) {
  const y = ym.slice(0, 4);
  return `<header class="sec"><h2>Reservas</h2>${btn('Nova reserva', 'editReserve', {}, 'main', 'plus')}</header>${S.reserves.length ? `<div class="grid2">${S.reserves.map(r => {
    const t = reserveTotal(r), p = pct(t, num(r.target)), ms = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`), v = ms.map(k => sum(r.moves.filter(m => ymOf(m.date) === k), m => m.value)), mx = Math.max(1, ...v);
    return `<article class="card reserve${p >= 100 ? ' ok' : ''}" data-key="${esc(r.id)}"><header><h3>${esc(r.name)}</h3><b class="pc">${p}%</b>${iconBtn('pen', 'editReserve', { id: r.id }, 'Editar ' + r.name)}</header><p class="big">${brl(t)} <small>de ${brl(r.target)}</small></p>${bar(p, r.name)}<p class="status">${t >= num(r.target) ? 'Meta batida' : `Faltam ${brl(num(r.target) - t)}`}</p>
      <h4>Guardado mês a mês em ${y}</h4>${columns(ms.map((k, i) => ({ label: ymShort(k), value: Math.max(0, Math.round(v[i] / mx * 100)), text: v[i] ? nf(v[i], 0) : '', hot: k === ym })))}
      <div class="acts">${btn('Guardar', 'move', { id: r.id, n: 1 }, 'main', 'plus')}${btn('Retirar', 'move', { id: r.id, n: -1 })}</div>
      ${r.moves.length ? `<details data-key="mv"><summary>Movimentos (${r.moves.length})</summary><ul class="list">${[...r.moves].sort((a, b) => a.date < b.date ? 1 : -1).map(m => `<li class="row" data-key="${esc(m.id)}"><span class="body"><strong>${m.value < 0 ? 'Retirada' : 'Guardado'}</strong><small>${dFull(m.date)}</small></span><span class="amt"><b>${brl(m.value)}</b></span>${iconBtn('x', 'delMove', { id: r.id, m: m.id }, 'Excluir movimento')}</li>`).join('')}</ul></details>` : ''}</article>`;
  }).join('')}</div>` : empty('Crie uma reserva com valor-alvo, como emergência ou computador novo.')}`;
}

function viewDinheiro() {
  const t = ui.money, ym = ui.mym;
  return `<header class="top"><h1>Dinheiro</h1>${t === 'desejos' ? '' : stepper('mym', 0, ymLong(ym))}</header><nav class="sub" aria-label="Partes do dinheiro">${MONEY_TABS.map(([k, l]) => `<button type="button" aria-current="${k === t}" data-act="moneyTab" data-t="${k}">${l}</button>`).join('')}</nav>
    <div data-key="m-${t}" class="mbody">${{ resumo: moneyResumo, contas: moneyContas, cartoes: moneyCartoes, desejos: moneyDesejos, reservas: moneyReservas }[t](ym)}</div>`;
}
