'use strict';
/* Telas: cada função devolve o HTML da aba a partir dos registros. */

const TABS = [
  ['hoje', 'Hoje', 'sun', 'Hoje'], ['metas', 'Metas 2027', 'target', 'Metas'], ['semana', 'Semana', 'week', 'Semana'],
  ['mes', 'Mês', 'month', 'Mês'], ['dinheiro', 'Dinheiro', 'wallet', 'Dinheiro'], ['revisao', 'Revisão do mês', 'pen', 'Revisão'],
  ['ajustes', 'Do seu jeito', 'sliders', 'Meu jeito'],
];
const MONEY_TABS = [['resumo', 'Resumo'], ['contas', 'Contas'], ['cartoes', 'Cartões'], ['desejos', 'Lista de desejos'], ['reservas', 'Reservas']];
const HNAME = { sleep: 'Sono', water: 'Água', workout: 'Treino', diet: 'Dieta', deep: 'Deep work', read: 'Leitura' };
const habitName = h => h === 'habit' ? (S.habit.name || 'Hábito de sequência') : HNAME[h];
const QUESTIONS = [['good', 'O que deu certo esse mês?'], ['stuck', 'O que travou?'], ['repeat', 'Uma coisa que eu quero repetir?'], ['money', 'Como foi o dinheiro do mês?'], ['adjust', 'O que ajustar no próximo mês?']];

const heat = p => p === null ? 'h-' : p >= 80 ? 'h4' : p >= 60 ? 'h3' : p >= 40 ? 'h2' : p > 0 ? 'h1' : 'h0';
const kpi = (v, label, sub = '') => `<div class="kpi"><b>${v}</b><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;

// ---------- Hoje ----------
function yearStrip(d) {
  const y = d.slice(0, 4), n = yearLen(+y), t = today();
  let r = '';
  for (let i = 0; i < n; i++) {
    const x = addDays(`${y}-01-01`, i), p = x <= t ? score(x) : null;
    r += `<rect class="${x === t ? 'now' : p !== null ? heat(p) : x < t ? 'past' : 'fut'}" x="${i * 3}" y="${x === t ? 0 : 6}" width="2" height="${x === t ? 34 : 22}"/>`;
  }
  const months = Array.from({ length: 12 }, (_, i) => `<span>${ymShort(`${y}-${pad(i + 1)}`)}</span>`).join('');
  return `<div class="strip" role="img" aria-label="Dia ${dayOfYear(d)} de ${n} do ano ${y}"><svg viewBox="0 0 ${n * 3} 34" preserveAspectRatio="none">${r}</svg><div>${months}</div></div>`;
}

function taskRow(t, d, late) {
  const on = !!t.done[late ? t.date : d];
  const meta = [t.time && `<b>${esc(t.time)}</b>`, esc(t.cat), t.prio !== 'Média' && `<span class="p-${prioRank(t.prio)}">Prioridade ${esc(t.prio.toLowerCase())}</span>`,
    t.repeat === 'daily' ? `${ic('repeat')}todo dia` : t.repeat === 'weekly' ? `${ic('repeat')}${t.wd.map(i => WD[i]).join(', ')}` : '', late && `<span class="late">era ${dShort(t.date)}</span>`].filter(Boolean).join('<i>·</i>');
  return `<li class="row${on ? ' done' : ''}${late ? ' is-late' : ''}" data-key="${esc(t.id)}">${chk(on, 'task', { id: t.id, d: late ? t.date : d }, 'Concluir ' + t.title)}
    <button type="button" class="body" data-act="editTask" data-id="${esc(t.id)}" data-d="${d}"><strong>${esc(t.title)}</strong><small>${meta}</small></button>
    <div class="tools">${late ? btn('Trazer para hoje', 'bringToday', { id: t.id }, 'small') : iconBtn('up', 'moveTask', { id: t.id, n: -1, d }, 'Subir') + iconBtn('down', 'moveTask', { id: t.id, n: 1, d }, 'Descer')}</div></li>`;
}

function habitCard(h, d) {
  const r = day(d), g = cfg(d).goals, done = habitDone(h, d), future = d > today();
  let main = '', p = 0, status = '', body = '';
  const near = (v, goal, rest) => done ? 'Meta batida' : v / goal >= 0.6 ? `Quase lá, ${rest}` : v ? cap(rest) : 'Ainda sem registro';
  const nudges = a => `<div class="nudge">${a.map(([n, txt, label]) => `<button type="button" class="btn" data-act="add" data-h="${h}" data-n="${n}" aria-label="${esc(label)}"${future ? ' disabled' : ''}>${txt}</button>`).join('')}</div>`;
  if (h === 'sleep') {
    const v = sleepHours(r); p = pct(v, g.sleep);
    main = `${v ? hm(v * 60) : '0h'} <small>de ${hm(g.sleep * 60)}</small>`;
    status = near(v, g.sleep, `faltaram ${hm((g.sleep - v) * 60)}`);
    body = `<div class="pair"><label>Deitei<input id="bed" type="time" data-chg="sleep" data-k="bed" value="${esc(r.bed)}"${future ? ' disabled' : ''}></label><label>Acordei<input id="wake" type="time" data-chg="sleep" data-k="wake" value="${esc(r.wake)}"${future ? ' disabled' : ''}></label></div>`;
  } else if (h === 'water') {
    const c = num(r.cups), goal = Math.ceil(g.water * 4 - 1e-9); p = pct(c, goal);
    main = `${nf(c * .25, 2)} L <small>de ${nf(g.water, 2)} L</small>`;
    status = near(c, goal, `faltam ${plural(goal - c, 'copo', 'copos')}`);
    body = nudges([[-1, ic('minus'), 'Tirar um copo'], [1, ic('plus') + 'Copo de 250 ml', 'Somar um copo de 250 ml']]);
  } else if (h === 'deep') {
    const v = num(r.deep), goal = g.deep * 60; p = pct(v, goal);
    main = `${hm(v)} <small>de ${hm(goal)}</small>`;
    status = near(v, goal, `faltam ${hm(goal - v)}`) + `. ${hm(totals(weekDays(d)).deep)} na semana`;
    body = nudges([[-25, ic('minus') + '25', 'Tirar 25 minutos'], [25, ic('plus') + '25 min', 'Somar 25 minutos'], [60, ic('plus') + '1h', 'Somar uma hora']]);
  } else if (h === 'read') {
    const v = num(r.pages); p = pct(v, g.read);
    main = `${nf(v)} <small>de ${nf(g.read)} páginas</small>`;
    status = near(v, g.read, `faltam ${nf(g.read - v)}`) + `. ${nf(totals(yearDays(d.slice(0, 4))).pages)} no ano`;
    body = nudges([[-1, ic('minus'), 'Tirar uma página'], [1, ic('plus') + '1', 'Somar uma página'], [10, ic('plus') + '10', 'Somar dez páginas']]);
  } else {
    const on = !!r[h];
    if (h === 'workout') {
      const n = totals(weekDays(d)).workouts; p = pct(n, g.workout);
      main = `${n} <small>de ${nf(g.workout)} na semana</small>`;
      status = n >= g.workout ? 'Meta da semana batida' : on ? `Feito. ${n / g.workout >= .6 ? 'Quase lá, faltam' : 'Faltam'} ${g.workout - n}` : `Faltam ${g.workout - n} na semana`;
    } else if (h === 'diet') { p = on ? 100 : 0; main = on ? 'No plano' : 'A marcar'; status = on ? 'Meta batida' : 'Marque no fim do dia'; }
    else {
      const n = streak(d), m = nextMark(n); p = pct(n, m);
      main = `${nf(n)} <small>${n === 1 ? 'dia seguido' : 'dias seguidos'}</small>`;
      status = `Próxima marca: ${m} dias, faltam ${m - n}`;
    }
    body = `<button type="button" class="btn toggle" aria-pressed="${on}" data-act="toggle" data-h="${h}" data-d="${d}"${future ? ' disabled' : ''}>${ic('check')}${on ? 'Feito' : 'Marcar o dia'}</button>`;
  }
  return `<section class="card habit${done ? ' ok' : ''}" data-key="${h}"><header>${ic(h)}<h3>${esc(habitName(h))}</h3>${h === 'diet' ? '' : iconBtn('sliders', 'editGoal', { h }, 'Editar ' + habitName(h))}</header><p class="big">${main}</p>${bar(p, habitName(h))}<p class="status">${esc(status)}</p>${body}</section>`;
}

function viewHoje() {
  const d = ui.date, isToday = d === today(), c = dayCount(d), ts = tasksOn(d), late = isToday ? overdue() : [], y = d.slice(0, 4);
  const h = new Date().getHours();
  const hi = `${h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'}${S.prefs.name ? ', ' + S.prefs.name : ''}.`;
  const bills = isToday ? [...billRows(addYm(thisYm(), -1)), ...billRows(thisYm()), ...billRows(addYm(thisYm(), 1))].filter(b => ['late', 'today', 'soon'].includes(billStatus(b))) : [];
  const dated = ymOf(d);
  const showStreak = activeHabits().includes('habit');
  return `<section class="hero"><div class="hello"><h1>${esc(isToday ? hi : dLong(d).split(',')[0])}</h1>
      <div class="when">${iconBtn('left', 'goDay', { n: -1 }, 'Dia anterior')}<span>${esc(dLong(d))}</span>${iconBtn('right', 'goDay', { n: 1 }, 'Próximo dia')}${isToday ? '' : btn('Voltar para hoje', 'openDay', { d: today() }, 'small')}</div>
      <div class="kpis">${kpi(`${ts.filter(t => t.done[d]).length}/${ts.length}`, 'tarefas do dia')}${kpi(`${dayOfYear(d)}/${yearLen(+y)}`, 'dia do ano')}${showStreak ? kpi(streak(d), streak(d) === 1 ? 'dia seguido' : 'dias seguidos', habitName('habit')) : ''}</div></div>
      ${ring(pct(c.done, c.total), 'do dia')}${yearStrip(d)}</section>
    ${bills.length ? `<section class="notice"><strong>${plural(bills.length, 'conta pede', 'contas pedem')} atenção</strong><span>${bills.slice(0, 4).map(b => `${esc(b.name)} (${b.due < today() ? 'venceu' : 'vence'} ${b.due === today() ? 'hoje' : dShort(b.due)})`).join(', ')}${bills.length > 4 ? ` e mais ${bills.length - 4}` : ''}</span>${btn('Ver contas', 'moneyTab', { t: 'contas', ym: bills.some(b => ymOf(b.due) === dated) ? dated : ymOf(bills[0].due) }, 'small')}</section>` : ''}
    <div class="split"><section class="tasks"><header class="sec"><h2>Tarefas do dia</h2>${btn('Nova tarefa', 'newTask', { d }, 'main', 'plus')}</header>
      ${late.length ? `<h3 class="late">Atrasadas</h3><ul class="list">${late.map(t => taskRow(t, d, true)).join('')}</ul>` : ''}
      ${ts.length ? `<ul class="list">${ts.map(t => taskRow(t, d)).join('')}</ul>` : empty('Nenhuma tarefa para este dia.')}</section>
    <section class="routine"><header class="sec"><h2>Seu dia</h2></header><div class="cards">${activeHabits().map(x => habitCard(x, d)).join('') || empty('Todos os cards estão ocultos.', btn('Escolher cards', 'tab', { t: 'ajustes' }))}</div></section></div>`;
}

// ---------- Metas ----------
function viewMetas() {
  const ms = S.metas, avg = ms.length ? Math.round(sum(ms, metaPct) / ms.length) : 0, areas = new Set(ms.map(m => m.area));
  const card = m => {
    const p = metaPct(m), cur = metaCurrent(m), steps = [...m.steps].sort((a, b) => (a.when || '9') < (b.when || '9') ? -1 : 1), open = ui.open.has(m.id);
    return `<article class="card meta${p >= 100 ? ' ok' : ''}" data-key="${esc(m.id)}"><header>${m.type === 'check' ? chk(m.done, 'metaDone', { id: m.id }, 'Concluir meta ' + m.title) : ''}<div><h3>${esc(m.title)}</h3><small>${m.due ? 'Até ' + dFull(m.due) : 'Sem prazo'}${m.link ? ', atualiza sozinha pelos registros' : ''}</small></div><b class="pc">${p}%</b>${iconBtn('pen', 'editMeta', { id: m.id }, 'Editar meta ' + m.title)}</header>${bar(p, m.title)}
      ${m.type === 'number' ? `<div class="line"><span>${nf(cur, 2)} de ${nf(m.target, 2)} ${esc(m.unit)}</span>${m.link ? '' : btn('Atualizar valor', 'metaValue', { id: m.id }, 'small')}</div>` : ''}
      <button type="button" class="fold" aria-expanded="${open}" data-act="fold" data-id="${esc(m.id)}">${ic(open ? 'up' : 'down')}Plano de ação${steps.length ? ` (${steps.filter(s => s.done).length}/${steps.length})` : ''}</button>
      ${open ? `<div class="plan">${steps.length ? `<ul class="list">${steps.map(s => `<li class="row${s.done ? ' done' : ''}" data-key="${esc(s.id)}">${chk(s.done, 'step', { id: m.id, s: s.id }, 'Concluir passo ' + s.text)}<button type="button" class="body" data-act="editStep" data-id="${esc(m.id)}" data-s="${esc(s.id)}"><strong>${esc(s.text)}</strong><small class="${!s.done && s.when && s.when < today() ? 'late' : ''}">${s.when ? 'até ' + dFull(s.when) : 'sem data'}</small></button></li>`).join('')}</ul>` : '<p class="muted">Ainda sem passos.</p>'}
        <div class="acts">${btn('Gerar plano', 'genPlan', { id: m.id }, 'main')}${btn('Novo passo', 'editStep', { id: m.id }, '', 'plus')}${btn('Colar plano', 'pastePlan', { id: m.id })}</div></div>` : ''}</article>`;
  };
  return `<header class="top"><h1>Metas 2027</h1>${btn('Nova meta', 'editMeta', {}, 'main', 'plus')}</header>
    ${ms.length ? `<section class="band"><p class="big">${avg}% <small>do caminho feito</small></p><p>${plural(ms.length, 'meta', 'metas')} em ${plural(areas.size, 'área', 'áreas')}</p>${bar(avg, 'Caminho geral')}</section>` + [...new Set([...AREAS, ...areas])].filter(a => areas.has(a)).map(a => `<section><h2>${esc(a)}</h2><div class="grid2">${ms.filter(m => m.area === a).map(card).join('')}</div></section>`).join('')
    : empty('Escreva a primeira meta do ano. Depois o app divide o caminho em passos até o prazo.', btn('Nova meta', 'editMeta', {}, 'main', 'plus'))}`;
}

// ---------- Semana ----------
function viewSemana() {
  const ds = weekDays(ui.week), t = totals(ds), avg = avgScore(ds), now = today();
  const hs = activeHabits();
  return `<header class="top"><h1>Semana</h1>${stepper('week', 0, `${dShort(ds[0])} a ${dShort(ds[6])}`)}${ds.includes(now) ? '' : btn('Esta semana', 'thisWeek', {}, 'small')}</header>
    <section class="band kpis">${kpi(`${t.workouts}/${nf(cfg(ds[6]).goals.workout)}`, 'treinos')}${kpi(hm(t.deep), 'de deep work')}${kpi(nf(t.pages), 'páginas lidas')}${kpi(avg === null ? 'Sem dados' : avg + '%', 'consistência média')}</section>
    <div class="week">${ds.map(d => {
      const p = score(d), ts = tasksOn(d);
      return `<section class="wday${d === now ? ' now' : ''}" data-key="${d}"><header><button type="button" class="dayname" data-act="openDay" data-d="${d}" aria-label="Abrir ${esc(dLong(d))}"><b>${cap(WD[dow(d)])}</b> ${dShort(d)}</button>${p === null ? '' : `<span class="pill ${heat(p)}">${p}%</span>`}</header>
        <ul>${ts.map(x => `<li class="${x.done[d] ? 'done' : ''}" data-key="${esc(x.id)}">${chk(x.done[d], 'task', { id: x.id, d }, `Concluir ${x.title}, ${WD[dow(d)]}`, 'sm')}<button type="button" class="body" data-act="editTask" data-id="${esc(x.id)}" data-d="${d}">${x.time ? `<small>${esc(x.time)}</small> ` : ''}${esc(x.title)}</button></li>`).join('')}</ul>
        ${btn('Tarefa', 'newTask', { d }, 'small ghost', 'plus')}
        <ul class="wh">${hs.map(h => `<li data-key="${h}">${chk(habitDone(h, d), 'gridHabit', { h, d }, `${habitName(h)}, ${WD[dow(d)]}`, 'sm', d > now)}<span>${esc(habitName(h))}</span></li>`).join('')}</ul></section>`;
    }).join('')}</div>`;
}

// ---------- Mês ----------
function viewMes() {
  const ym = ui.ym, ds = monthDays(ym), avg = avgScore(ds), good = ds.filter(d => (score(d) ?? 0) >= 80).length;
  const bills = billRows(ym), lead = (dow(ds[0]) + 6) % 7, sel = bills;
  const past = Array.from({ length: 6 }, (_, i) => addYm(ym, i - 5));
  const before = avgScore(monthDays(addYm(ym, -1)));
  const rates = activeHabits().map(h => [h, habitRate(h, ds)]);
  return `<header class="top"><h1>Mês</h1>${stepper('ym', 0, ymLong(ym))}</header>
    <section class="band kpis">${kpi(avg === null ? 'Sem dados' : avg + '%', 'consistência média', avg !== null && before !== null ? `${avg >= before ? '+' : '−'}${Math.abs(avg - before)} pontos contra ${ymShort(addYm(ym, -1))}` : '')}${kpi(good, good === 1 ? 'dia acima de 80%' : 'dias acima de 80%')}${kpi(totals(ds).workouts, totals(ds).workouts === 1 ? 'treino' : 'treinos')}${kpi(nf(totals(ds).pages), 'páginas lidas')}</section>
    <div class="split even"><section><div class="cal" role="grid" aria-label="Calendário de ${esc(ymLong(ym))}">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span class="wdn">${WD[i]}</span>`).join('')}${'<span></span>'.repeat(lead)}${ds.map(d => {
      const p = score(d), b = bills.filter(x => x.due === d);
      return `<button type="button" class="cell ${heat(p)}${d === today() ? ' now' : ''}" data-act="openDay" data-d="${d}" aria-label="${esc(dLong(d))}${p === null ? '' : `, ${p}%`}${b.length ? `, vence ${esc(b.map(x => x.name).join(', '))}` : ''}"><b>${+d.slice(8)}</b>${p === null ? '' : `<small>${p}%</small>`}${b.length ? `<i class="${b.every(x => x.paid) ? 'paid' : b.some(x => billStatus(x) === 'late') ? 'late' : ''}">R$</i>` : ''}</button>`;
    }).join('')}</div>
      <div class="scale"><span class="h0">0%</span><span class="h1">até 39</span><span class="h2">40 a 59</span><span class="h3">60 a 79</span><span class="h4">80 ou mais</span></div></section>
    <section><h2>Consistência por hábito</h2>${rates.map(([h, r]) => `<div class="rate" data-key="${h}"><span>${esc(habitName(h))}</span>${bar(r ?? 0, habitName(h))}<b>${r === null ? 'sem dados' : r + '%'}</b></div>`).join('') || '<p class="muted">Nenhum hábito ativo.</p>'}
      <h2>Últimos seis meses</h2>${columns(past.map(x => { const a = avgScore(monthDays(x)); return { label: ymShort(x), value: a ?? 0, text: a === null ? 'sem dados' : a + '%', hot: x === ym }; }))}</section></div>
    <section><h2>Vencimentos do mês</h2>${sel.length ? `<ul class="list">${sel.map(b => billRow(b, ym)).join('')}</ul>` : empty('Nenhuma conta neste mês.', btn('Cadastrar conta', 'editFlow', { kind: 'bill', ym }))}</section>`;
}

// ---------- Revisão ----------
function viewRevisao() {
  const ym = ui.rev, r = S.reviews[ym] || {}, ds = monthDays(ym), t = totals(ds), avg = avgScore(ds), bills = billRows(ym), paid = bills.filter(b => b.paid);
  const onTime = paid.filter(b => b.date && b.date <= b.due).length, got = allUnits().filter(u => ymOf(u.date) === ym);
  const hist = Object.keys(S.reviews).filter(k => k !== ym && QUESTIONS.some(([q]) => S.reviews[k][q])).sort().reverse();
  return `<header class="top"><h1>Revisão do mês</h1>${stepper('rev', 0, ymLong(ym))}</header>
    <div class="split"><section class="qs">${QUESTIONS.map(([k, q]) => `<div class="f" data-key="${ym + k}"><label for="q-${k}">${q}</label><textarea id="q-${k}" rows="3" data-inp="review" data-k="${k}">${esc(r[k])}</textarea></div>`).join('')}<p class="muted">Salva sozinho enquanto você escreve.</p></section>
    <section class="card sum"><h2>Resumo de ${esc(ymLong(ym).toLowerCase())}</h2><dl>
      <dt>Consistência média</dt><dd>${avg === null ? 'sem dados' : avg + '%'}</dd><dt>Treinos</dt><dd>${t.workouts}</dd><dt>Leitura</dt><dd>${plural(t.pages, 'página', 'páginas')}</dd><dt>Deep work</dt><dd>${hm(t.deep)}</dd>
      <dt>Contas pagas</dt><dd>${paid.length} de ${bills.length}</dd><dt>Pagas em dia</dt><dd>${onTime}</dd><dt>Saldo previsto</dt><dd>${brl(money(ym).balance)}</dd><dt>Desejos comprados</dt><dd>${got.length}${got.length ? ` (${brl(sum(got, u => u.paid))})` : ''}</dd></dl></section></div>
    <section><h2>Revisões anteriores</h2>${hist.length ? hist.map(k => `<details class="card" data-key="${esc(k)}"><summary>${esc(ymLong(k))}<span>${avgScore(monthDays(k)) === null ? '' : avgScore(monthDays(k)) + '% de consistência'}</span></summary>${QUESTIONS.filter(([q]) => S.reviews[k][q]).map(([q, l]) => `<h3>${l}</h3><p class="pre">${esc(S.reviews[k][q])}</p>`).join('')}${btn('Abrir e editar', 'openReview', { ym: k }, 'small')}</details>`).join('') : '<p class="muted">As revisões de outros meses aparecem aqui.</p>'}</section>`;
}

// ---------- Do seu jeito ----------
function viewAjustes() {
  const p = S.prefs, sw = [['#2563EB', 'Azul'], ['#7C3AED', 'Violeta'], ['#0F766E', 'Verde'], ['#BE185D', 'Rosa'], ['#C2410C', 'Laranja']];
  const goal = (k, l, u) => `<label>${l}<span><input id="g-${k}" type="text" inputmode="decimal" data-chg="goal" data-k="${k}" value="${inNum(S.goals[k])}">${u}</span></label>`;
  const cats = (k, title) => `<div><h3>${title}</h3><div class="chips">${p[k].map((c, i) => `<span class="chip">${esc(c)}${c === CARD_CAT ? '' : iconBtn('x', 'delCat', { k, i }, 'Remover ' + c)}</span>`).join('')}${btn('Categoria', 'addCat', { k }, 'small', 'plus')}</div></div>`;
  const ex = ['tasks', 'metas', 'flows', 'cards', 'wishes', 'reserves'].some(k => S[k].some(x => x.ex));
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const how = ui.install ? btn('Instalar app', 'install', {}, 'main', 'plus') : ios
    ? '<p>No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. Abra pelo ícone antes de preencher: no iPhone, o ícone guarda os dados separado do Safari.</p>'
    : '<p>Abra o menu do navegador e escolha Instalar app ou Adicionar à tela inicial.</p>';
  return `<header class="top"><h1>Do seu jeito</h1></header>${app ? '' : `<section class="card inst"><h2>Instalar neste aparelho</h2>${how}</section>`}<div class="grid2 set">
    <section class="card"><h2>Aparência</h2><label>Seu nome<input id="s-name" type="text" data-chg="name" value="${esc(p.name)}"></label>
      <div><h3>Cor de destaque</h3><div class="sw">${sw.map(([c, n]) => `<button type="button" style="background:${c}" aria-label="${n}" title="${n}" aria-pressed="${p.accent.toUpperCase() === c}" data-act="accent" data-c="${c}"></button>`).join('')}<label class="custom">Outra<input id="s-accent" type="color" data-chg="accent" value="${esc(p.accent)}"></label></div></div>
      <div><h3>Tema</h3><div class="seg">${[['dark', 'Escuro'], ['light', 'Claro']].map(([v, l]) => `<button type="button" aria-pressed="${p.theme === v}" data-act="theme" data-v="${v}">${l}</button>`).join('')}</div></div></section>
    <section class="card"><h2>Metas diárias</h2>${goal('sleep', 'Sono', 'horas')}${goal('water', 'Água', 'litros')}${goal('workout', 'Treinos por semana', 'vezes')}${goal('deep', 'Deep work', 'horas')}${goal('read', 'Leitura', 'páginas')}<p class="muted">A mudança vale de hoje em diante. Os dias passados mantêm a meta da época.</p></section>
    <section class="card"><h2>Hábito de sequência</h2><label>Nome<input id="s-habit" type="text" data-chg="habitName" value="${esc(S.habit.name)}" placeholder="Ex.: Sem açúcar"></label><p class="muted">Sequência atual: ${plural(streak(today()), 'dia', 'dias')}.</p>${btn('Já venho de antes', 'habitBase')}</section>
    <section class="card"><h2>Cards da aba Hoje</h2><ul class="list">${p.cards.map((c, i) => `<li class="row" data-key="${c.id}">${chk(c.on, 'cardOn', { id: c.id }, 'Mostrar ' + habitName(c.id))}<span class="body"><strong>${esc(habitName(c.id))}</strong></span><div class="tools">${iconBtn('up', 'moveCard', { id: c.id, n: -1 }, 'Subir ' + habitName(c.id), !i)}${iconBtn('down', 'moveCard', { id: c.id, n: 1 }, 'Descer ' + habitName(c.id), i === p.cards.length - 1)}</div></li>`).join('')}</ul><p class="muted">Card oculto deixa de contar na consistência a partir de hoje.</p></section>
    <section class="card"><h2>Categorias</h2>${cats('taskCats', 'Tarefas')}${cats('billCats', 'Contas')}</section>
    <section class="card"><h2>Backup dos dados</h2><p>Tudo fica guardado só neste navegador. Exporte um arquivo de vez em quando e use-o para levar os dados a outro aparelho.</p><p class="muted">${S.lastBackup ? 'Último backup em ' + dFull(S.lastBackup) + '.' : 'Nenhum backup feito ainda.'}</p>
      <div class="acts">${btn('Exportar backup', 'export', {}, 'main')}<label class="btn file">Importar backup<input id="s-import" type="file" data-chg="import"></label></div>
      <h3>Exemplos</h3><div class="acts">${ex ? btn('Remover exemplos', 'delExamples') : btn('Carregar exemplos', 'examples')}${btn('Apagar tudo', 'wipe', {}, 'danger')}</div></section></div>`;
}

// ---------- primeiro uso ----------
function viewSetup() {
  const o = ui.setup, n = o.step;
  const field = (k, l, u, attr = 'inputmode="decimal"') => `<label>${l}<span><input id="o-${k}" type="text" ${attr} data-inp="setup" data-k="${k}" value="${esc(o[k])}">${u}</span></label>`;
  const rows = (k, cols) => `${o[k].map((r, i) => `<div class="orow" data-key="${k}${r.id}">${cols.map(([c, l, w]) => `<label class="${w || ''}">${l}<input id="o-${k}-${r.id}-${c}" type="text"${c === 'name' ? '' : ' inputmode="decimal"'} data-inp="setupRow" data-l="${k}" data-i="${i}" data-k="${c}" value="${esc(r[c])}"></label>`).join('')}${iconBtn('x', 'setupDel', { l: k, i }, 'Remover linha')}</div>`).join('')}${btn(k === 'bills' ? 'Mais uma conta' : 'Novo item', 'setupAdd', { l: k }, '', 'plus')}`;
  const steps = [
    ['Como você se chama?', `${field('name', 'Nome', '', '')}<h3>Suas metas de rotina</h3><div class="ogrid">${field('sleep', 'Sono', 'horas')}${field('water', 'Água', 'litros')}${field('workout', 'Treinos', 'por semana')}${field('deep', 'Deep work', 'horas')}${field('read', 'Leitura', 'páginas')}</div>`],
    ['O que você quer acompanhar?', `<ul class="list">${HABITS.map(h => `<li class="row" data-key="${h}">${chk(o.on[h], 'setupHabit', { h }, h === 'habit' ? 'Hábito de sequência' : HNAME[h])}<span class="body"><strong>${h === 'habit' ? 'Hábito de sequência' : HNAME[h]}</strong></span></li>`).join('')}</ul>
      ${o.on.habit ? `<div class="ogrid">${field('habitName', 'Nome do hábito de sequência', '', 'placeholder="Ex.: Sem açúcar"')}${field('habitBase', 'Dias seguidos até ontem', 'dias', 'inputmode="numeric"')}</div>` : ''}
      <h3>Blocos de trabalho</h3><p class="muted">Viram tarefas de segunda a sexta. Você pode editar depois.</p><ul class="list">${o.blocks.map((b, i) => `<li class="row" data-key="b${i}">${chk(b.on, 'setupBlock', { i }, b.title)}<span class="body"><strong>${esc(b.title)}</strong><small>${esc(b.cat)}</small></span></li>`).join('')}</ul>`],
    ['Quais contas se repetem todo mês?', `<p class="muted">Pode pular e cadastrar depois. Faturas de cartão ficam na aba Cartões.</p>${rows('bills', [['name', 'Conta', 'grow'], ['day', 'Dia'], ['amount', 'Valor (R$)']])}`],
    ['O que está na sua lista de desejos?', `<p class="muted">Só o nome já basta. A lista fica aberta para novos itens.</p>${rows('wishes', [['name', 'Item', 'grow'], ['qty', 'Qtd.'], ['price', 'Preço (R$)']])}`],
  ];
  return `<div class="setup"><div class="brand"><i>27</i><div><b>Planner 2027</b><span>Passo ${n + 1} de ${steps.length}</span></div></div>${bar(Math.round((n + 1) / steps.length * 100), 'Configuração')}${!n && !navigator.standalone && /iPhone|iPad|iPod/.test(navigator.userAgent) ? '<p class="notice"><span>No iPhone, instale antes de preencher: no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois abra pelo ícone.</span></p>' : ''}<h1>${steps[n][0]}</h1><div class="obody" data-key="s${n}">${steps[n][1]}</div>${o.err ? `<p class="err" role="alert">${esc(o.err)}</p>` : ''}
    <footer>${n ? btn('Voltar', 'setupGo', { n: -1 }) : `<label class="btn file">Já tenho um backup<input id="o-import" type="file" data-chg="import"></label>`}${btn(n === steps.length - 1 ? 'Abrir meu planner' : 'Continuar', 'setupGo', { n: 1 }, 'main')}</footer></div>`;
}
