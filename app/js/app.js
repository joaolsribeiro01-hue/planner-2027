'use strict';
/* Ações: tudo que um toque, clique ou campo faz. */

const ui = {
  tab: 'hoje', date: today(), week: today(), ym: thisYm(), mym: thisYm(), rev: thisYm(),
  money: 'resumo', wf: 'pendentes', wq: '', open: new Set(), setup: null, now: today(), install: null,
};
const VIEWS = { hoje: viewHoje, metas: viewMetas, semana: viewSemana, mes: viewMes, dinheiro: viewDinheiro, revisao: viewRevisao, ajustes: viewAjustes };
const byId = (list, id) => S[list].find(x => x.id === id);
const nextOrder = list => list.reduce((m, x) => Math.max(m, num(x.order)), 0) + 1;

function applyTheme() {
  const r = document.documentElement, a = S.prefs.accent;
  const [x, y, z] = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  r.dataset.theme = S.prefs.theme === 'light' ? 'light' : 'dark';
  r.style.setProperty('--accent', a);
  r.style.setProperty('--on', .2126 * x + .7152 * y + .0722 * z > .3 ? '#0B132B' : '#ffffff');
  $('meta[name=theme-color]').content = S.prefs.theme === 'light' ? '#ffffff' : '#0B132B';
}

function render() {
  applyTheme();
  document.body.classList.toggle('in-setup', !S.ready);
  if (!S.ready) { ui.setup ||= newSetup(); paint($('#main'), viewSetup()); paint($('#nav'), ''); return; }
  const light = S.prefs.theme === 'light';
  paint($('#nav'), `<div class="brand"><i>27</i><div><b>Planner 2027</b><span>${esc(S.prefs.name)}</span></div></div><ul>${TABS.map(([k, l, i, s]) => `<li><a href="#${k}"${k === ui.tab ? ' aria-current="page"' : ''}>${ic(i)}<span class="l">${l}</span><span class="s">${s}</span></a></li>`).join('')}</ul>
    <div class="foot">${ui.install ? btn('Instalar app', 'install', {}, '', 'plus') : ''}<button type="button" class="btn ghost" data-act="theme" data-v="${light ? 'dark' : 'light'}">${ic(light ? 'moon' : 'sun')}${light ? 'Modo escuro' : 'Modo claro'}</button></div>`);
  paint($('#main'), `${saveError ? '<p class="notice bad" role="alert"><strong>Não consegui salvar</strong><span>O navegador bloqueou ou encheu o armazenamento. Exporte um backup em Do seu jeito antes de fechar.</span></p>' : ''}<div class="view v-${ui.tab}" data-key="${ui.tab}">${VIEWS[ui.tab]()}</div>`);
  document.title = `${TABS.find(t => t[0] === ui.tab)[1]} | Planner 2027`;
}

/** Altera os dados, salva e redesenha. Com mensagem, oferece desfazer. */
function commit(fn, msg) {
  const before = msg ? JSON.stringify(S) : null;
  fn(); save(); render();
  if (msg) toast(msg, () => { S = normalize(JSON.parse(before)); save(); render(); });
}
function go(tab) {
  if (!VIEWS[tab]) tab = 'hoje';
  const moved = ui.tab !== tab;
  ui.tab = tab;
  if (location.hash.slice(1) !== tab) location.hash = tab;
  render();
  if (moved) scrollTo(0, 0);
}

// ---------- primeiro uso ----------
function newSetup() {
  const b = blank(), g = b.goals;
  const row = o => ({ id: uid(), name: '', ...o });
  return {
    step: 0, err: '', name: b.prefs.name, sleep: inNum(g.sleep), water: inNum(g.water), workout: inNum(g.workout), deep: inNum(g.deep), read: inNum(g.read),
    on: Object.fromEntries(HABITS.map(h => [h, true])), habitName: '', habitBase: '',
    blocks: [{ title: 'Gestão de tráfego dos clientes', cat: 'Trabalho', on: true }, { title: 'Prospecção SDR/Closer', cat: 'Prospecção', on: true }, { title: 'Conteúdo e redes sociais', cat: 'Conteúdo', on: true }],
    bills: [row({ day: '', amount: '' })], wishes: [row({ qty: '1', price: '' })],
  };
}
function setupError(o) {
  const bad = (v, min = 0) => { const n = parseNum(v); return n !== null && (Number.isNaN(n) || n < min); };
  if (o.step === 0) {
    if (['sleep', 'water', 'workout', 'deep', 'read'].some(k => !(parseNum(o[k]) > 0))) return 'As metas precisam ser números maiores que zero.';
    if (parseNum(o.sleep) > 16 || parseNum(o.workout) > 7 || parseNum(o.deep) > 24) return 'Confira as metas: sono até 16 horas, treinos até 7 por semana e deep work até 24 horas.';
  }
  if (o.step === 1 && bad(o.habitBase)) return 'Os dias seguidos precisam ser um número.';
  if (o.step === 2) for (const b of o.bills) {
    if (!b.name.trim() && (b.day || b.amount)) return 'Há uma conta sem nome.';
    if (b.name.trim() && !(parseNum(b.day) >= 1 && parseNum(b.day) <= 31)) return `Informe o dia de vencimento de "${b.name.trim()}", de 1 a 31.`;
    if (bad(b.amount)) return `Confira o valor de "${b.name.trim()}".`;
  }
  if (o.step === 3) for (const w of o.wishes) {
    if (!w.name.trim() && w.price) return 'Há um item sem nome.';
    if (w.name.trim() && (bad(w.price) || bad(w.qty, 1) || parseNum(w.qty) > 200)) return `Confira o preço e a quantidade de "${w.name.trim()}".`;
  }
  return '';
}
function finishSetup(o) {
  const n = today();
  S = blank();
  S.ready = true;
  S.prefs.name = o.name.trim();
  for (const k of Object.keys(S.goals)) S.goals[k] = parseNum(o[k]);
  S.prefs.cards.forEach(c => { c.on = o.on[c.id]; });
  const base = Math.floor(parseNum(o.habitBase) || 0);
  S.habit = { name: o.habitName.trim(), base, baseDate: base ? addDays(n, -1) : null };
  logConfig();
  o.blocks.filter(b => b.on).forEach((b, i) => S.tasks.push({ id: uid(), title: b.title, cat: b.cat, prio: 'Média', time: '', repeat: 'weekly', wd: [1, 2, 3, 4, 5], date: n, end: null, done: {}, skip: {}, order: i + 1 }));
  o.bills.filter(b => b.name.trim()).forEach(b => S.flows.push({ id: uid(), kind: 'bill', name: b.name.trim(), cat: 'Outros', day: Math.round(parseNum(b.day)), amount: parseNum(b.amount), recur: true, ym: thisYm(), end: null, months: {} }));
  o.wishes.filter(w => w.name.trim()).forEach((w, i) => S.wishes.push({ id: uid(), name: w.name.trim(), price: parseNum(w.price), qty: Math.round(parseNum(w.qty) || 1), prio: 'Média', pay: 'Pix', units: [], order: i + 1 }));
  ui.setup = null;
  save();
  navigator.storage?.persist?.().catch(() => {});
  go('hoje');
}

// ---------- tarefas ----------
function taskForm(t, d) {
  const isNew = !t, rec = t && t.repeat !== 'none';
  openForm({
    title: isNew ? 'Nova tarefa' : 'Editar tarefa',
    fields: [
      { k: 'title', label: 'Tarefa', type: 'text', value: t?.title, req: true },
      { k: 'date', label: rec ? 'Começa em' : 'Dia', type: 'date', value: t?.date || d, req: true, half: true },
      { k: 'time', label: 'Horário', type: 'time', value: t?.time, half: true },
      { k: 'cat', label: 'Categoria', type: 'select', opts: [...new Set([...S.prefs.taskCats, ...(t ? [t.cat] : [])])], value: t?.cat, half: true },
      { k: 'prio', label: 'Prioridade', type: 'select', opts: PRIO, value: t?.prio || 'Média', half: true },
      { k: 'repeat', label: 'Repetir', type: 'select', opts: [['none', 'Não repete'], ['daily', 'Todo dia'], ['weekly', 'Em dias da semana']], value: t?.repeat || 'none' },
      { k: 'wd', label: 'Dias da semana', type: 'days', value: t?.wd?.length ? t.wd : [dow(d)], req: true, show: v => v.repeat === 'weekly' },
    ],
    save: v => commit(() => {
      if (isNew) {
        const x = { id: uid(), ...v, end: null, done: {}, skip: {}, order: nextOrder(S.tasks) };
        const after = v.time && tasksOn(v.date).find(o => o.time && o.time > v.time);
        S.tasks.push(x);
        if (after) { // entra antes da primeira tarefa com horário mais tarde
          const l = tasksOn(v.date), i = l.indexOf(after), prev = l[i - 1];
          x.order = prev ? (num(prev.order) + num(after.order)) / 2 : num(after.order) - 1;
        }
        return;
      }
      const cur = byId('tasks', t.id); if (!cur) return;
      const n = today(), changed = v.repeat !== cur.repeat || v.date !== cur.date || (v.repeat === 'weekly' && v.wd.join() !== cur.wd.join());
      if (rec && changed && cur.date < n) { // preserva o histórico: encerra a antiga e começa outra
        const start = v.repeat === 'none' ? (v.date >= n ? v.date : d >= n ? d : n) : (v.date > n ? v.date : n);
        const keep = o => Object.fromEntries(Object.entries(o).filter(([k]) => k >= start));
        S.tasks.push({ ...cur, ...v, id: uid(), date: start, done: keep(cur.done), skip: keep(cur.skip) });
        cur.end = addDays(n, -1);
        return;
      }
      if (!rec && v.repeat === 'none' && v.date !== cur.date && cur.done[cur.date]) cur.done = { [v.date]: true };
      Object.assign(cur, v);
    }, isNew ? null : 'Tarefa salva.'),
    delText: rec ? 'Encerrar a partir deste dia' : 'Excluir',
    del: isNew ? null : () => commit(() => {
      if (rec && d > t.date) byId('tasks', t.id).end = addDays(d, -1);
      else S.tasks = S.tasks.filter(x => x.id !== t.id);
    }, rec ? 'Repetição encerrada.' : 'Tarefa excluída.'),
    extra: rec ? { text: 'Pular só este dia', run: () => commit(() => { byId('tasks', t.id).skip[d] = true; }, 'Tarefa pulada neste dia.') } : null,
  });
}

// ---------- metas ----------
const LINKS = { pages: 'páginas', workouts: 'treinos', deep: 'horas' };
function metaForm(m) {
  const num_ = v => v.type === 'number';
  openForm({
    title: m ? 'Editar meta' : 'Nova meta',
    fields: [
      { k: 'title', label: 'Meta', type: 'text', value: m?.title, req: true },
      { k: 'area', label: 'Área', type: 'select', opts: AREAS, value: m?.area, half: true },
      { k: 'due', label: 'Prazo', type: 'date', value: m ? m.due : '2027-12-31', half: true },
      { k: 'type', label: 'Como medir', type: 'select', opts: [['number', 'Por número'], ['check', 'Feita ou não feita']], value: m?.type || 'number' },
      { k: 'link', label: 'De onde vem o progresso', type: 'select', opts: [['', 'Eu atualizo à mão'], ['pages', 'Páginas lidas no ano'], ['workouts', 'Treinos no ano'], ['deep', 'Horas de deep work no ano'], ...S.reserves.map(r => ['reserve:' + r.id, 'Reserva: ' + r.name])], value: m?.link, show: num_ },
      { k: 'target', label: 'Valor-alvo', type: 'num', value: m?.target, req: true, min: .01, half: true, show: num_ },
      { k: 'current', label: 'Valor atual', type: 'num', value: m?.current, half: true, show: v => num_(v) && !v.link },
      { k: 'unit', label: 'Unidade', type: 'text', value: m?.unit, hint: 'Ex.: livros, clientes, reais', show: v => num_(v) && !v.link },
    ],
    save: v => commit(() => {
      if (v.type !== 'number') v.link = '';
      if (v.link) v.unit = LINKS[v.link] || 'reais';
      if (m) Object.assign(byId('metas', m.id), v);
      else { const x = { id: uid(), ...v, steps: [], done: false }; S.metas.push(x); ui.open.add(x.id); }
    }),
    del: m ? () => commit(() => { S.metas = S.metas.filter(x => x.id !== m.id); }, 'Meta excluída.') : null,
  });
}

// ---------- dinheiro ----------
function flowForm(f, ym, kind) {
  const income = kind === 'income', isNew = !f, own = f?.months[ym] || {}, later = f && f.recur && ym > f.ym;
  const isTithe = v => !income && v.tithe;
  openForm({
    title: `${isNew ? 'Nova' : 'Editar'} ${income ? 'receita' : 'conta'}`,
    fields: [
      { k: 'name', label: income ? 'De onde vem' : 'Conta', type: 'text', value: f?.name, req: true },
      ...(income ? [] : [{ k: 'cat', label: 'Categoria', type: 'select', opts: [...new Set([...S.prefs.billCats, ...(f ? [f.cat] : [])])], value: f?.cat || 'Outros', hint: 'Fatura de cartão cadastrado entra sozinha pela parte Cartões.' },
        { k: 'tithe', label: 'Calcular como 10% das receitas previstas do mês', type: 'check', value: f?.tithe, show: v => v.cat === 'Dízimo' || v.tithe }]),
      { k: 'amount', label: `Valor em ${ymLong(ym).toLowerCase()} (R$)`, type: 'num', value: f ? (f.tithe ? own.amount : own.amount ?? f.amount) : null, half: true, hint: income ? '' : 'Pode ficar vazio. No dízimo automático, vazio usa os 10%.' },
      { k: 'day', label: income ? 'Dia que entra' : 'Dia do vencimento', type: 'int', value: f?.day, req: true, min: 1, max: 31, half: true },
      { k: 'recur', label: 'Repete todo mês', type: 'check', value: f ? f.recur : true },
      ...(later ? [{ k: 'scope', label: 'Aplicar a mudança', type: 'select', opts: [['future', 'Deste mês em diante'], ['month', 'Só o valor deste mês']], value: 'future' }] : []),
    ],
    save: v => commit(() => {
      const base = { name: v.name, cat: v.cat, day: v.day, recur: v.recur, tithe: !!isTithe(v) };
      let x = f && byId('flows', f.id);
      if (!x) { x = { id: uid(), kind, ym, end: null, months: {}, ...base, amount: v.amount }; S.flows.push(x); if (x.tithe) { x.amount = null; if (v.amount !== null) x.months[ym] = { amount: v.amount }; } return; }
      if (v.scope === 'month') { x.months[ym] = { ...x.months[ym], amount: v.amount ?? undefined, frozen: false }; return; }
      if (later) { // meses anteriores ficam como estavam
        const months = Object.fromEntries(Object.entries(x.months).filter(([k]) => k >= ym));
        const nx = { ...x, id: uid(), ym, months };
        x.end = addYm(ym, -1); x.months = Object.fromEntries(Object.entries(x.months).filter(([k]) => k < ym));
        S.flows.push(nx); x = nx;
      }
      Object.assign(x, base);
      const m = x.months[ym] || {};
      if (x.tithe || m.paid) { x.months[ym] = { ...m, amount: v.amount ?? undefined, frozen: false }; if (!x.tithe) x.amount = v.amount; }
      else { x.amount = v.amount; if (x.months[ym]) delete x.months[ym].amount; }
    }, isNew ? null : 'Alteração salva.'),
    delText: later ? 'Encerrar a partir deste mês' : 'Excluir',
    del: isNew ? null : () => commit(() => {
      if (later) byId('flows', f.id).end = addYm(ym, -1); else S.flows = S.flows.filter(x => x.id !== f.id);
    }, later ? 'Encerrada a partir deste mês.' : 'Excluída.'),
    extra: f?.recur ? { text: 'Tirar só deste mês', run: () => commit(() => { const x = byId('flows', f.id); x.months[ym] = { ...x.months[ym], skip: true }; }, 'Retirada deste mês.') } : null,
  });
}

/** Marca conta, fatura ou receita como paga, guardando data, forma e valor real. */
function payForm(book, ym, name, amount, income) {
  const m = book()[ym];
  if (m?.paid) return commit(() => {
    const x = book()[ym]; delete x.paid; delete x.date; delete x.method;
    if (x.frozen) { delete x.amount; delete x.frozen; }
  }, income ? 'Recebimento desfeito.' : 'Pagamento desfeito.');
  openForm({
    title: `${income ? 'Recebi' : 'Paguei'}: ${name}`, ok: 'Confirmar',
    fields: [
      { k: 'amount', label: 'Valor (R$)', type: 'num', value: amount || null, req: true, half: true },
      { k: 'date', label: 'Data', type: 'date', value: today(), req: true, half: true },
      ...(income ? [] : [{ k: 'method', label: 'Forma de pagamento', type: 'select', opts: METHODS, value: 'Pix', hint: 'No crédito, o valor volta na fatura. Desconte-o ao informar a fatura para não contar duas vezes.' }]),
    ],
    save: v => commit(() => {
      const b = book(), old = b[ym] || {};
      b[ym] = { ...old, paid: true, date: v.date, method: v.method, frozen: old.amount === undefined || old.amount === null, amount: v.amount };
    }, income ? 'Receita recebida.' : 'Conta paga.'),
  });
}

function wishForm(w) {
  const credit = v => v.pay === 'Crédito';
  openForm({
    title: w ? 'Editar item' : 'Novo item',
    fields: [
      { k: 'name', label: 'Nome', type: 'text', value: w?.name, req: true },
      { k: 'price', label: 'Preço estimado por unidade (R$)', type: 'num', value: w?.price, half: true },
      { k: 'qty', label: 'Quantidade', type: 'int', value: w?.qty || 1, req: true, min: Math.max(1, w?.units.length || 0), max: 200, half: true },
      { k: 'prio', label: 'Prioridade', type: 'select', opts: PRIO, value: w?.prio || 'Média', half: true },
      { k: 'ym', label: 'Mês planejado', type: 'month', value: w?.ym, half: true },
      { k: 'store', label: 'Loja', type: 'text', value: w?.store, half: true },
      { k: 'cat', label: 'Categoria', type: 'text', value: w?.cat, half: true },
      { k: 'link', label: 'Link', type: 'text', value: w?.link },
      { k: 'pay', label: 'Forma pretendida', type: 'select', opts: METHODS, value: w?.pay || 'Pix' },
      { k: 'parts', label: 'Parcelas', type: 'int', value: w?.parts || 1, min: 1, max: 60, half: true, show: credit },
      { k: 'partValue', label: 'Valor da parcela (R$)', type: 'num', value: w?.partValue, half: true, show: credit },
      { k: 'note', label: 'Observação', type: 'textarea', value: w?.note, rows: 2 },
    ],
    save: v => commit(() => {
      if (v.link && !/^[a-z][a-z0-9+.-]*:/i.test(v.link)) v.link = 'https://' + v.link;
      if (credit(v) && v.partValue === null && v.price !== null) v.partValue = Math.round(v.price / (v.parts || 1) * 100) / 100;
      if (w) Object.assign(byId('wishes', w.id), v);
      else S.wishes.push({ id: uid(), ...v, units: [], order: nextOrder(S.wishes) });
    }, w ? 'Item salvo.' : 'Item adicionado.'),
    del: w ? () => commit(() => { S.wishes = S.wishes.filter(x => x.id !== w.id); }, 'Item excluído.') : null,
  });
}

function buy(w, u) {
  if (u < w.units.length) return commit(() => {
    const [gone] = byId('wishes', w.id).units.splice(u, 1);
    if (gone.parcel) S.parcels = S.parcels.filter(p => p.id !== gone.parcel);
  }, 'Compra desfeita. O item voltou para a lista.');
  const credit = v => v.pay === 'Crédito', card = v => credit(v) && !!v.card;
  openForm({
    title: `Comprei: ${w.name}`, ok: 'Marcar como comprado',
    fields: [
      { k: 'paid', label: 'Valor real pago (R$)', type: 'num', value: w.price, req: true, half: true, hint: w.qty > 1 ? 'Valor desta unidade.' : '' },
      { k: 'date', label: 'Data da compra', type: 'date', value: today(), req: true, half: true },
      { k: 'pay', label: 'Forma', type: 'select', opts: METHODS, value: w.pay || 'Pix' },
      { k: 'card', label: 'Cartão', type: 'select', opts: [['', S.cards.length ? 'Não lançar na fatura' : 'Nenhum cartão cadastrado'], ...S.cards.map(c => [c.id, c.name])], value: S.cards[0]?.id || '', show: credit, hint: 'Escolhendo um cartão, as parcelas entram sozinhas nas faturas.' },
      { k: 'parts', label: 'Parcelas', type: 'int', value: w.parts || 1, req: true, min: 1, max: 60, half: true, show: card },
      { k: 'first', label: 'Primeira fatura', type: 'month', value: addYm(thisYm(), 1), req: true, half: true, show: card },
    ],
    save: v => commit(() => {
      const unit = { id: uid(), date: v.date, paid: v.paid, pay: v.pay };
      if (card(v)) {
        const p = { id: uid(), cardId: v.card, item: w.name, total: v.parts, value: Math.round(v.paid / v.parts * 100) / 100, ym: v.first };
        S.parcels.push(p); unit.parcel = p.id;
      }
      byId('wishes', w.id).units.push(unit);
    }, 'Comprado. A lista foi atualizada.'),
  });
}

const EXAMPLES = () => {
  const n = today(), ym = thisYm(), ex = o => ({ id: uid(), ex: true, ...o });
  S.tasks.push(ex({ title: 'Exemplo: revisar a agenda', cat: 'Pessoal', prio: 'Alta', time: '09:00', repeat: 'none', wd: [], date: n, done: {}, skip: {}, order: nextOrder(S.tasks) }));
  S.metas.push(ex({ title: 'Exemplo: ler 12 livros', area: 'Estudos', due: '2027-12-31', type: 'number', target: 12, current: 0, unit: 'livros', link: '', steps: [], done: false }));
  S.flows.push(ex({ kind: 'income', name: 'Exemplo: receita', day: 5, amount: 1000, recur: false, ym, months: {} }), ex({ kind: 'bill', name: 'Exemplo: internet', cat: 'Moradia', day: 28, amount: 100, recur: false, ym, months: {} }));
  S.wishes.push(ex({ name: 'Exemplo: livros', price: 50, qty: 10, prio: 'Média', pay: 'Pix', units: [], order: nextOrder(S.wishes) }), ex({ name: 'Exemplo: tênis', price: 300, qty: 1, prio: 'Alta', pay: 'Crédito', parts: 3, partValue: 100, units: [], order: nextOrder(S.wishes) + 1 }));
  S.reserves.push(ex({ name: 'Exemplo: emergência', target: 1000, monthly: 100, initial: 0, moves: [] }));
};

// ---------- cliques ----------
const A = {
  tab: x => go(x.t),
  shift: x => { const n = +x.n; if (x.kind === 'week') ui.week = addDays(ui.week, 7 * n); else ui[x.kind] = addYm(ui[x.kind], n); render(); },
  thisWeek: () => { ui.week = today(); render(); },
  goDay: x => { ui.date = addDays(ui.date, +x.n); render(); },
  openDay: x => { ui.date = x.d; go('hoje'); },
  openReview: x => { ui.rev = x.ym; render(); scrollTo(0, 0); },
  theme: x => commit(() => { S.prefs.theme = x.v; }),
  accent: x => commit(() => { S.prefs.accent = x.c; }),
  install: async () => { const p = ui.install; ui.install = null; await p.prompt(); render(); },

  task: x => commit(() => { const t = byId('tasks', x.id); if (t.done[x.d]) delete t.done[x.d]; else t.done[x.d] = true; }, ui.tab === 'hoje' && x.d !== ui.date ? 'Tarefa atrasada concluída.' : null),
  newTask: x => taskForm(null, x.d),
  editTask: x => taskForm(byId('tasks', x.id), x.d),
  bringToday: x => commit(() => { byId('tasks', x.id).date = today(); }, 'Tarefa trazida para hoje.'),
  moveTask: x => commit(() => moveInList(tasksOn(x.d), x.id, +x.n)),

  add: x => commit(() => {
    const r = dayW(ui.date), k = { water: 'cups', deep: 'deep', read: 'pages' }[x.h], max = { water: 60, deep: 1440, read: 5000 }[x.h];
    r[k] = Math.min(max, Math.max(0, num(r[k]) + +x.n));
  }),
  toggle: x => commit(() => { const r = dayW(x.d); r[x.h] = !r[x.h]; }),
  gridHabit: x => {
    if (x.h === 'sleep') return openForm({
      title: `Sono de ${dShort(x.d)}`, fields: [{ k: 'bed', label: 'Deitei', type: 'time', value: day(x.d).bed, req: true, half: true }, { k: 'wake', label: 'Acordei', type: 'time', value: day(x.d).wake, req: true, half: true }],
      save: v => commit(() => Object.assign(dayW(x.d), v)),
    });
    const k = { water: 'cups', deep: 'deep', read: 'pages' }[x.h];
    if (!k) return A.toggle(x);
    const g = cfg(x.d).goals, goal = { water: Math.ceil(g.water * 4 - 1e-9), deep: g.deep * 60, read: g.read }[x.h];
    commit(() => {
      const r = dayW(x.d); r.prev ||= {};
      if (habitDone(x.h, x.d)) { r[k] = num(r.prev[k]) < goal ? num(r.prev[k]) : 0; delete r.prev[k]; }
      else { r.prev[k] = num(r[k]); r[k] = goal; }
    }, habitDone(x.h, x.d) ? `${habitName(x.h)} desmarcado.` : `${habitName(x.h)}: meta do dia registrada.`);
  },
  editGoal: ({ h }) => {
    if (h === 'habit') return openForm({ title: 'Hábito de sequência', fields: [{ k: 'name', label: 'Nome', type: 'text', value: S.habit.name, req: true }], save: v => commit(() => { S.habit.name = v.name; }) });
    const label = { sleep: 'Horas de sono por noite', water: 'Litros de água por dia', workout: 'Treinos por semana', deep: 'Horas de deep work por dia', read: 'Páginas por dia' }[h];
    openForm({ title: 'Meta: ' + habitName(h), fields: [{ k: 'v', label, type: h === 'workout' ? 'int' : 'num', value: S.goals[h], req: true, min: h === 'workout' ? 1 : .25, max: GOAL_MAX[h], hint: 'Vale de hoje em diante.' }], save: v => commit(() => { S.goals[h] = v.v; logConfig(); }) });
  },
  habitBase: () => openForm({
    title: 'Sequência anterior ao app', fields: [{ k: 'n', label: 'Dias seguidos até ontem', type: 'int', value: S.habit.base || null, req: true, hint: 'O app soma esses dias à sequência enquanto você não falhar.' }],
    save: v => commit(() => { S.habit.base = v.n; S.habit.baseDate = v.n ? addDays(today(), -1) : null; }),
  }),

  fold: x => { ui.open.has(x.id) ? ui.open.delete(x.id) : ui.open.add(x.id); render(); },
  editMeta: x => metaForm(x.id && byId('metas', x.id)),
  metaDone: x => commit(() => { const m = byId('metas', x.id); m.done = !m.done; }),
  metaValue: x => { const m = byId('metas', x.id); openForm({ title: m.title, fields: [{ k: 'v', label: `Valor atual${m.unit ? ` (${m.unit})` : ''}`, type: 'num', value: m.current, req: true }], save: v => commit(() => { byId('metas', x.id).current = v.v; }) }); },
  step: x => commit(() => { const s = byId('metas', x.id).steps.find(k => k.id === x.s); s.done = !s.done; }),
  editStep: x => {
    const s = x.s && byId('metas', x.id).steps.find(k => k.id === x.s);
    openForm({
      title: s ? 'Editar passo' : 'Novo passo', fields: [{ k: 'text', label: 'Passo', type: 'text', value: s?.text, req: true }, { k: 'when', label: 'Até quando', type: 'date', value: s?.when }],
      save: v => commit(() => { const m = byId('metas', x.id), o = m.steps.find(k => k.id === x.s); if (o) Object.assign(o, v); else m.steps.push({ id: uid(), ...v, done: false }); }),
      del: s ? () => commit(() => { const m = byId('metas', x.id); m.steps = m.steps.filter(k => k.id !== x.s); }, 'Passo excluído.') : null,
    });
  },
  genPlan: x => {
    const m = byId('metas', x.id);
    if (!m.due || m.due <= today()) { toast('Coloque um prazo futuro na meta para gerar o plano.'); return metaForm(m); }
    openForm({
      title: 'Gerar plano', ok: 'Gerar', fields: [{ k: 'c', label: 'Dividir o caminho em passos', type: 'select', opts: [['monthly', 'Mensais'], ['weekly', 'Semanais']], hint: m.type === 'number' ? 'O app calcula quanto falta e distribui até o prazo. Passos concluídos ficam.' : 'O app cria um roteiro inicial até o prazo, para você ajustar. Passos concluídos ficam.' }],
      save: v => commit(() => { const o = byId('metas', x.id); o.steps = [...o.steps.filter(s => s.done), ...buildPlan(o, v.c)]; }, 'Plano gerado. Toque em um passo para editar.'),
    });
  },
  pastePlan: x => {
    const m = byId('metas', x.id);
    openForm({
      title: 'Colar plano', ok: 'Adicionar passos', fields: [{ k: 't', label: 'Um passo por linha', type: 'textarea', rows: 8, req: true, hint: 'Para um plano mais detalhado, copie o pedido, cole no Claude e traga a resposta para cá. Data no fim da linha, como 31/03/2027, vira o prazo do passo.' }],
      extra: {
        text: 'Copiar pedido para o Claude', run: () => {
          const ask = `Monte um plano de ação para esta meta: "${m.title}".${m.type === 'number' ? ` Alvo: ${nf(m.target, 2)} ${m.unit}. Hoje estou em ${nf(metaCurrent(m), 2)}.` : ''}${m.due ? ` Prazo: ${dFull(m.due)}.` : ''} Quero passos concretos, semanais no primeiro mês e mensais depois. Responda só com um passo por linha, sem numeração, terminando cada linha com a data limite em DD/MM/AAAA.`;
          navigator.clipboard.writeText(ask).then(() => toast('Pedido copiado. Cole no Claude e depois traga o plano para cá.'), () => toast('O navegador não deixou copiar.'));
        },
      },
      save: v => commit(() => {
        for (const line of v.t.split('\n')) {
          let text = line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim(), when = '';
          const d = /[\s,;:(–-]*(\d\d)\/(\d\d)\/(\d{4})\)?\.?$/.exec(text);
          if (d) { const c = `${d[3]}-${d[2]}-${d[1]}`; if (iso(toDate(c)) === c) { when = c; text = text.slice(0, d.index).trim(); } }
          if (text) byId('metas', x.id).steps.push({ id: uid(), text, when, done: false });
        }
      }, 'Passos adicionados.'),
    });
  },

  moneyTab: x => { ui.money = x.t; if (x.ym) ui.mym = x.ym; go('dinheiro'); },
  editFlow: x => { const f = x.id && byId('flows', x.id); flowForm(f, x.ym, f ? f.kind : x.kind); },
  payIncome: x => { const f = byId('flows', x.id); payForm(() => byId('flows', x.id).months, x.ym, f.name, flowAmount(f, x.ym), true); },
  payBill: x => {
    if (x.src === 'card') { const c = byId('cards', x.id); return payForm(() => byId('cards', x.id).inv, x.ym, 'Fatura ' + c.name, invoiceAmount(c, x.ym)); }
    const f = byId('flows', x.id); payForm(() => byId('flows', x.id).months, x.ym, f.name, flowAmount(f, x.ym));
  },
  editSpend: x => {
    const s = x.id && byId('spends', x.id);
    openForm({
      title: s ? 'Editar gasto' : 'Lançar gasto', fields: [{ k: 'name', label: 'Com o quê', type: 'text', value: s?.name, req: true }, { k: 'value', label: 'Valor (R$)', type: 'num', value: s?.value, req: true, half: true }, { k: 'date', label: 'Data', type: 'date', value: s?.date || (x.ym === thisYm() ? today() : x.ym + '-01'), req: true, half: true }],
      save: v => commit(() => { if (s) Object.assign(byId('spends', x.id), v); else S.spends.push({ id: uid(), ...v }); }),
      del: s ? () => commit(() => { S.spends = S.spends.filter(k => k.id !== x.id); }, 'Gasto excluído.') : null,
    });
  },
  editCard: x => {
    const c = x.id && byId('cards', x.id);
    openForm({
      title: c ? 'Editar cartão' : 'Novo cartão', fields: [{ k: 'name', label: 'Nome do cartão', type: 'text', value: c?.name, req: true, hint: 'Só um apelido. Não coloque o número do cartão.' }, { k: 'limit', label: 'Limite (R$)', type: 'num', value: c?.limit, half: true }, { k: 'day', label: 'Dia do vencimento', type: 'int', value: c?.day, req: true, min: 1, max: 31, half: true }],
      save: v => commit(() => { if (c) Object.assign(byId('cards', x.id), v); else S.cards.push({ id: uid(), ...v, since: thisYm(), inv: {} }); }),
      del: c ? () => commit(() => { S.cards = S.cards.filter(k => k.id !== x.id); S.parcels = S.parcels.filter(p => p.cardId !== x.id); }, 'Cartão e parcelas excluídos.') : null,
    });
  },
  editInvoice: x => {
    const c = byId('cards', x.id), ps = sum(parcelsFor(c.id, x.ym), p => p.value);
    openForm({
      title: `Fatura ${c.name}, ${ymLong(x.ym).toLowerCase()}`, fields: [{ k: 'amount', label: 'Total da fatura (R$)', type: 'num', value: c.inv[x.ym]?.amount, hint: `Vazio usa a soma das parcelas cadastradas: ${brl(ps)}.` }],
      save: v => commit(() => { const i = byId('cards', x.id).inv; i[x.ym] = { ...i[x.ym], frozen: false, amount: v.amount ?? undefined }; }),
    });
  },
  editParcel: x => {
    const p = x.id && byId('parcels', x.id), n = p ? parcelNo(p, x.ym) : 1, future = p && n < 1;
    openForm({
      title: p ? 'Editar parcelamento' : 'Novo parcelamento',
      fields: [{ k: 'item', label: 'Item', type: 'text', value: p?.item, req: true }, { k: 'value', label: 'Valor da parcela (R$)', type: 'num', value: p?.value, req: true, min: .01 },
        ...(future ? [] : [{ k: 'cur', label: `Parcela em ${ymLong(x.ym).toLowerCase()}`, type: 'int', value: n, req: true, min: 1, max: 120, half: true }]), { k: 'total', label: 'Total de parcelas', type: 'int', value: p?.total, req: true, min: 1, max: 120, half: true }],
      save: v => {
        if (v.cur > v.total) return toast('A parcela atual não pode passar do total. Nada foi salvo.');
        commit(() => {
          const o = { item: v.item, value: v.value, total: v.total, ...(future ? {} : { ym: addYm(x.ym, 1 - v.cur) }) };
          if (p) Object.assign(byId('parcels', x.id), o); else S.parcels.push({ id: uid(), cardId: x.card, ...o });
        });
      },
      del: p ? () => commit(() => { S.parcels = S.parcels.filter(k => k.id !== x.id); }, 'Parcelamento excluído.') : null,
    });
  },

  editWish: x => wishForm(x.id && byId('wishes', x.id)),
  buy: x => buy(byId('wishes', x.id), +x.u),
  moveWish: x => commit(() => {
    const l = wishList().filter(wishLeft);
    if (S.prefs.wishSort !== 'manual') { wishList().forEach((w, i) => { w.order = i + 1; }); S.prefs.wishSort = 'manual'; }
    moveInList(l, x.id, +x.n);
  }),
  wishAuto: () => commit(() => { S.prefs.wishSort = 'auto'; }),
  wishFilter: x => { ui.wf = x.v; render(); },
  editReserve: x => {
    const r = x.id && byId('reserves', x.id);
    openForm({
      title: r ? 'Editar reserva' : 'Nova reserva', fields: [{ k: 'name', label: 'Nome', type: 'text', value: r?.name, req: true }, { k: 'target', label: 'Valor-alvo (R$)', type: 'num', value: r?.target, req: true, min: .01, half: true }, { k: 'monthly', label: 'Guardar por mês (R$)', type: 'num', value: r?.monthly, half: true, hint: 'Separado do que você pode gastar.' }, { k: 'initial', label: 'Já tinha guardado antes do app (R$)', type: 'num', value: r?.initial }],
      save: v => commit(() => { if (r) Object.assign(byId('reserves', x.id), v); else S.reserves.push({ id: uid(), ...v, moves: [] }); }),
      del: r ? () => commit(() => { S.reserves = S.reserves.filter(k => k.id !== x.id); }, 'Reserva excluída.') : null,
    });
  },
  move: x => {
    const r = byId('reserves', x.id), out = +x.n < 0, t = reserveTotal(r);
    if (out && t <= 0) return toast('Ainda não há valor guardado para retirar.');
    openForm({ title: `${out ? 'Retirar de' : 'Guardar em'}: ${r.name}`, fields: [{ k: 'value', label: 'Valor (R$)', type: 'num', req: true, min: .01, max: out ? t : undefined, half: true }, { k: 'date', label: 'Data', type: 'date', value: today(), req: true, half: true }], save: v => commit(() => { byId('reserves', x.id).moves.push({ id: uid(), date: v.date, value: v.value * +x.n }); }, out ? 'Retirada registrada.' : 'Valor guardado.') });
  },
  delMove: x => commit(() => { const r = byId('reserves', x.id); r.moves = r.moves.filter(m => m.id !== x.m); }, 'Movimento excluído.'),

  cardOn: x => commit(() => { const c = S.prefs.cards.find(k => k.id === x.id); c.on = !c.on; logConfig(); }),
  moveCard: x => commit(() => { const l = S.prefs.cards, i = l.findIndex(c => c.id === x.id), j = i + +x.n; if (l[j]) [l[i], l[j]] = [l[j], l[i]]; }),
  addCat: x => openForm({ title: 'Nova categoria', fields: [{ k: 'n', label: 'Nome', type: 'text', req: true }], save: v => commit(() => { if (!S.prefs[x.k].includes(v.n)) S.prefs[x.k].push(v.n); }) }),
  delCat: x => S.prefs[x.k].length < 2 ? toast('Mantenha pelo menos uma categoria.') : commit(() => { S.prefs[x.k].splice(+x.i, 1); }, 'Categoria removida. O que já usava continua com ela.'),
  export: async () => {
    const before = S.lastBackup, name = `planner-2027-backup-${today()}.json`;
    S.lastBackup = today();
    const text = JSON.stringify(S, null, 1);
    // no celular, abre o menu de compartilhar quando o sistema aceita este tipo de arquivo
    const file = new File([text], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); commit(() => {}); return toast('Backup enviado.'); }
      catch (err) { if (err.name === 'AbortError') { S.lastBackup = before; return toast('Backup cancelado.'); } }
    }
    commit(() => {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
    toast('Backup gerado na pasta de downloads.');
  },
  examples: () => commit(EXAMPLES, 'Exemplos adicionados.'),
  delExamples: () => commit(() => { for (const k of ['tasks', 'metas', 'flows', 'cards', 'wishes', 'reserves']) S[k] = S[k].filter(x => !x.ex); }, 'Exemplos removidos.'),
  wipe: () => openForm({ title: 'Apagar todos os dados?', ok: 'Apagar tudo', fields: [{ k: 'sure', label: 'Entendo que tarefas, metas, dinheiro e revisões serão apagados deste aparelho', type: 'check' }], save: v => v.sure ? commit(() => { S = blank(); }, 'Tudo apagado.') : toast('Marque a confirmação para apagar.') }),

  setupHabit: x => { ui.setup.on[x.h] = !ui.setup.on[x.h]; render(); },
  setupBlock: x => { const b = ui.setup.blocks[+x.i]; b.on = !b.on; render(); },
  setupAdd: x => { ui.setup[x.l].push(x.l === 'bills' ? { id: uid(), name: '', day: '', amount: '' } : { id: uid(), name: '', qty: '1', price: '' }); render(); $('.orow:last-of-type input')?.focus(); },
  setupDel: x => { ui.setup[x.l].splice(+x.i, 1); render(); },
  setupGo: x => {
    const o = ui.setup, n = +x.n;
    o.err = n > 0 ? setupError(o) : '';
    if (o.err) return render();
    if (o.step === 3 && n > 0) return finishSetup(o);
    o.step += n; render(); scrollTo(0, 0);
  },
};
const GOAL_MAX = { sleep: 16, water: 15, workout: 7, deep: 24, read: 1000 };

// ---------- campos fora de formulário ----------
const CHG = {
  sleep: (x, e) => commit(() => { dayW(ui.date)[x.k] = e.value; }),
  name: (x, e) => commit(() => { S.prefs.name = e.value.trim(); }),
  habitName: (x, e) => commit(() => { S.habit.name = e.value.trim(); }),
  accent: (x, e) => commit(() => { S.prefs.accent = e.value; }),
  goal: (x, e) => {
    const v = parseNum(e.value);
    if (!(v > 0) || v > GOAL_MAX[x.k] || (x.k === 'workout' && !Number.isInteger(v))) { e.value = inNum(S.goals[x.k]); return toast(`Use um número entre 1 e ${GOAL_MAX[x.k]}.`); }
    commit(() => { S.goals[x.k] = v; logConfig(); });
  },
  import: async (x, e) => {
    const f = e.files[0]; e.value = '';
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      if (!raw || typeof raw !== 'object' || !raw.prefs || !raw.days) throw new Error('formato');
      const next = normalize(raw);
      next.ready = true;
      commit(() => { S = next; ui.setup = null; }, 'Backup importado.');
      go('hoje');
    } catch { toast('Este arquivo não é um backup do Planner 2027. Nada foi alterado.'); }
  },
};
const INP = {
  review: (x, e) => { (S.reviews[ui.rev] ||= {})[x.k] = e.value; save(); },
  wishSearch: (x, e) => { ui.wq = e.value; render(); },
  setup: (x, e) => { ui.setup[x.k] = e.value; },
  setupRow: (x, e) => { ui.setup[x.l][+x.i][x.k] = e.value; },
};

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled) A[el.dataset.act]({ ...el.dataset }, el); });
document.addEventListener('change', e => { const k = e.target.dataset?.chg; if (k) CHG[k]({ ...e.target.dataset }, e.target); });
document.addEventListener('input', e => { const k = e.target.dataset?.inp; if (k) INP[k]({ ...e.target.dataset }, e.target); });
document.addEventListener('focusout', () => setTimeout(() => { if (ui.tab === 'hoje' && S.ready) render(); }, 0));
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== ui.tab && S.ready) go(h); });
addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } }); // outra janela do app salvou
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.install = e; if (S.ready) render(); });
addEventListener('appinstalled', () => { ui.install = null; render(); });

// virada do dia com o app aberto
function tick() {
  const n = today();
  if (n === ui.now) return;
  if (ui.date === ui.now) ui.date = n;
  if (ui.week === ui.now) ui.week = n;
  for (const k of ['ym', 'mym', 'rev']) if (ui[k] === ymOf(ui.now)) ui[k] = ymOf(n);
  ui.now = n; render();
}
setInterval(tick, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

load();
if (VIEWS[location.hash.slice(1)]) ui.tab = location.hash.slice(1);
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
