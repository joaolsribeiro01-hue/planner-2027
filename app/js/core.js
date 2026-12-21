'use strict';
/* Dados, datas e cálculos. Nada aqui desenha tela. */

// ---------- datas (sempre locais, no formato AAAA-MM-DD) ----------
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const ymOf = s => s.slice(0, 7);
const thisYm = () => ymOf(today());
const addYm = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
const ymDiff = (a, b) => { const [y, m] = a.split('-').map(Number), [Y, M] = b.split('-').map(Number); return (y - Y) * 12 + m - M; };
const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const monthDays = ym => Array.from({ length: daysIn(ym) }, (_, i) => `${ym}-${pad(i + 1)}`);
const dow = s => toDate(s).getDay();
const monday = s => addDays(s, -((dow(s) + 6) % 7));
const weekDays = s => { const m = monday(s); return Array.from({ length: 7 }, (_, i) => addDays(m, i)); };
const yearLen = y => (new Date(y, 1, 29).getMonth() === 1 ? 366 : 365);
const dayOfYear = s => Math.round((Date.UTC(...s.split('-').map((v, i) => i === 1 ? v - 1 : +v)) - Date.UTC(+s.slice(0, 4), 0, 1)) / 864e5) + 1;
const dueDate = (ym, day) => `${ym}-${pad(Math.min(Math.max(1, day || 1), daysIn(ym)))}`;

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const sum = (a, f) => a.reduce((t, x) => t + num(f(x)), 0);
const pct = (a, b) => b > 0 ? Math.min(100, Math.max(0, Math.round(a / b * 100))) : 0;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** "1.234,56", "1234.56" e "1234" viram número; vazio vira null; texto inválido vira NaN. */
function parseNum(v) {
  let s = String(v ?? '').replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}

// ---------- estado ----------
const KEY = 'planner2027';
const HABITS = ['sleep', 'water', 'workout', 'diet', 'habit', 'deep', 'read'];
const AREAS = ['Trabalho/Negócio', 'Financeiro', 'Saúde', 'Pessoal', 'Estudos'];
const CARD_CAT = 'Cartões de crédito';

const blank = () => ({
  v: 1, ready: false, start: today(), lastBackup: null,
  prefs: {
    name: 'João', theme: 'dark', accent: '#2563EB', wishSort: 'auto',
    cards: HABITS.map(id => ({ id, on: true })),
    taskCats: ['Trabalho', 'Prospecção', 'Conteúdo', 'Saúde', 'Pessoal', 'Financeiro'],
    billCats: [CARD_CAT, 'MEI', 'Dízimo', 'Assinaturas/ferramentas', 'Moradia', 'Transporte', 'Alimentação', 'Saúde/academia', 'Outros'],
  },
  goals: { sleep: 7.5, water: 3, workout: 5, deep: 3, read: 20 },
  habit: { name: '', base: 0, baseDate: null },
  log: [],        // histórico de metas diárias: mudar a meta hoje não altera dias passados
  days: {}, tasks: [], metas: [], flows: [], cards: [], parcels: [], spends: [], wishes: [], reserves: [], reviews: {},
});

/** Completa e saneia um estado vindo do disco ou de um backup. */
function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('formato');
  const b = blank(), out = { ...b };
  for (const k of Object.keys(b)) {
    const v = raw[k];
    if (v === undefined) continue;
    if (Array.isArray(b[k])) { if (Array.isArray(v)) out[k] = v.filter(x => x && typeof x === 'object'); }
    else if (b[k] && typeof b[k] === 'object') { if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = { ...b[k], ...v }; }
    else out[k] = v;
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(out.start)) out.start = today();
  if (!/^#[0-9a-f]{6}$/i.test(out.prefs.accent)) out.prefs.accent = b.prefs.accent;
  for (const k of ['taskCats', 'billCats']) if (!Array.isArray(out.prefs[k]) || !out.prefs[k].length) out.prefs[k] = b.prefs[k];
  const cards = (Array.isArray(out.prefs.cards) ? out.prefs.cards : []).filter(c => c && HABITS.includes(c.id));
  for (const id of HABITS) if (!cards.some(c => c.id === id)) cards.push({ id, on: true });
  out.prefs.cards = cards;
  for (const k of Object.keys(b.goals)) out.goals[k] = num(out.goals[k]) > 0 ? num(out.goals[k]) : b.goals[k];
  out.log = out.log.filter(l => l.goals && Array.isArray(l.on) && l.from);
  out.tasks.forEach(t => { t.done ||= {}; t.skip ||= {}; t.wd ||= []; });
  out.metas.forEach(m => { if (!Array.isArray(m.steps)) m.steps = []; });
  out.flows.forEach(f => { f.months ||= {}; });
  out.cards.forEach(c => { c.inv ||= {}; });
  out.wishes.forEach(w => { if (!Array.isArray(w.units)) w.units = []; w.qty = Math.max(1, Math.round(num(w.qty)) || 1); });
  out.reserves.forEach(r => { if (!Array.isArray(r.moves)) r.moves = []; });
  return out;
}

let S = blank();
let saveError = false;

function load() {
  let txt = null;
  try { txt = localStorage.getItem(KEY); } catch { saveError = true; return; }
  if (!txt) return;
  try { S = normalize(JSON.parse(txt)); }
  catch {
    // arquivo ilegível: guarda uma cópia antes de seguir, para nunca sobrescrever dados
    try { localStorage.setItem(KEY + '.ilegivel', txt); } catch { /* sem espaço */ }
  }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveError = false; }
  catch { saveError = true; }
}

// ---------- rotina ----------
const day = d => S.days[d] || {};
const dayW = d => (S.days[d] ||= {});
const activeHabits = () => S.prefs.cards.filter(c => c.on).map(c => c.id);

function logConfig() {
  const e = { from: today(), goals: { ...S.goals }, on: activeHabits() };
  S.log = S.log.filter(l => l.from !== e.from);
  S.log.push(e);
  S.log.sort((a, b) => a.from < b.from ? -1 : 1);
}
function cfg(d) {
  let r = S.log[0];
  for (const l of S.log) if (l.from <= d) r = l;
  return r || { goals: S.goals, on: activeHabits() };
}

const mins = t => { const m = /^(\d\d):(\d\d)/.exec(t || ''); return m ? m[1] * 60 + +m[2] : null; };
function sleepHours(r) {
  const a = mins(r.bed), b = mins(r.wake);
  return a === null || b === null ? 0 : ((b - a + 1440) % 1440) / 60;
}

function habitDone(h, d) {
  const r = day(d), g = cfg(d).goals;
  switch (h) {
    case 'sleep': return sleepHours(r) >= g.sleep;
    case 'water': return num(r.cups) * 0.25 >= g.water;
    case 'deep': return num(r.deep) >= g.deep * 60;
    case 'read': return num(r.pages) >= g.read;
    default: return !!r[h];
  }
}
/** Treino é meta semanal: dias de descanso só contam contra quando já não cabem na semana. */
function habitPlanned(h, d) {
  const c = cfg(d);
  if (!c.on.includes(h)) return false;
  if (h !== 'workout' || day(d).workout) return true;
  const rests = weekDays(d).filter(x => x < d && !day(x).workout).length;
  return rests >= 7 - c.goals.workout;
}

function occurs(t, d) {
  if (t.skip[d]) return false;
  if (t.repeat === 'daily' || t.repeat === 'weekly') {
    if (d < t.date || (t.end && d > t.end)) return false;
    return t.repeat === 'daily' || t.wd.includes(dow(d));
  }
  return t.date === d;
}
const tasksOn = d => S.tasks.filter(t => occurs(t, d)).sort((a, b) => num(a.order) - num(b.order));
const overdue = () => { const n = today(); return S.tasks.filter(t => !['daily', 'weekly'].includes(t.repeat) && t.date < n && !t.done[t.date]).sort((a, b) => a.date < b.date ? -1 : 1); };

function dayCount(d) {
  const t = tasksOn(d), h = HABITS.filter(x => habitPlanned(x, d));
  return { done: t.filter(x => x.done[d]).length + h.filter(x => habitDone(x, d)).length, total: t.length + h.length };
}
/** % do dia, ou null quando o dia ainda não aconteceu ou é anterior ao início do uso. */
function score(d) {
  if (d > today() || (d < S.start && !S.days[d])) return null;
  const c = dayCount(d);
  return c.total ? Math.round(c.done / c.total * 100) : null;
}
const avgScore = ds => { const v = ds.map(score).filter(x => x !== null); return v.length ? Math.round(sum(v, x => x) / v.length) : null; };

function habitRate(h, ds) {
  const p = ds.filter(d => d <= today() && (d >= S.start || S.days[d]) && habitPlanned(h, d));
  return p.length ? pct(p.filter(d => habitDone(h, d)).length, p.length) : null;
}

/** Dias seguidos até d. O dia corrente ainda sem marca não quebra a sequência. */
function streak(d) {
  let n = 0, x = day(d).habit ? d : addDays(d, -1);
  const { base, baseDate } = S.habit;
  while (x !== baseDate && day(x).habit) { n++; x = addDays(x, -1); }
  if (base > 0 && baseDate && (x === baseDate)) n += num(base);
  return n;
}
const nextMark = n => [7, 14, 30, 60, 90, 180, 365].find(m => m > n) || (Math.floor(n / 365) + 1) * 365;

const totals = (ds) => ({
  workouts: ds.filter(d => day(d).workout).length,
  deep: sum(ds, d => day(d).deep),
  pages: sum(ds, d => day(d).pages),
});
const yearDays = y => Object.keys(S.days).filter(d => d.startsWith(y + '-'));

// ---------- metas ----------
const reserveTotal = r => num(r.initial) + sum(r.moves, m => m.value);
function metaCurrent(m) {
  const y = (m.due || today()).slice(0, 4);
  if (m.link === 'pages') return totals(yearDays(y)).pages;
  if (m.link === 'workouts') return totals(yearDays(y)).workouts;
  if (m.link === 'deep') return Math.round(totals(yearDays(y)).deep / 60);
  if (m.link?.startsWith('reserve:')) { const r = S.reserves.find(x => 'reserve:' + x.id === m.link); return r ? reserveTotal(r) : 0; }
  return num(m.current);
}
function metaPct(m) {
  if (m.type === 'number') return pct(metaCurrent(m), num(m.target));
  if (m.done) return 100;
  return m.steps.length ? pct(m.steps.filter(s => s.done).length, m.steps.length) : 0;
}

/** Divide o caminho até o prazo em marcos semanais ou mensais. */
function buildPlan(m, cadence) {
  const jan = m.due.slice(0, 4) + '-01-01';
  const from = today() > jan ? today() : jan;
  let dates = [];
  if (cadence === 'weekly') for (let d = addDays(from, 6); d < m.due; d = addDays(d, 7)) dates.push(d);
  else for (let ym = ymOf(from); ym < ymOf(m.due); ym = addYm(ym, 1)) dates.push(dueDate(ym, 31));
  dates.push(m.due);
  const step = (text, when) => ({ id: uid(), text, when, done: false });
  if (m.type === 'number') {
    const a = metaCurrent(m), b = num(m.target), n = dates.length;
    const round = v => b >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
    const seen = new Set();
    return dates.map((d, i) => [round(a + (b - a) * (i + 1) / n), d])
      .filter(([v]) => !seen.has(v) && seen.add(v))
      .map(([v, d]) => step(`Chegar a ${v.toLocaleString('pt-BR')}${m.unit ? ' ' + m.unit : ''}`, d));
  }
  const phases = ['Escrever o resultado exato e o primeiro passo', 'Reservar horário na agenda e começar', 'Concluir a primeira parte',
    'Rever o que funcionou e ajustar', 'Concluir a segunda parte', 'Finalizar e registrar o resultado'];
  const n = Math.min(phases.length, dates.length);
  const use = n === phases.length ? phases : [...phases.slice(0, n - 1), phases[5]];
  return use.map((p, i) => step(p, dates[Math.round((i + 1) * dates.length / n) - 1]));
}

// ---------- dinheiro ----------
const flowOn = (f, ym) => ym >= f.ym && (f.recur ? (!f.end || ym <= f.end) : ym === f.ym) && !f.months[ym]?.skip;
const flowsFor = (ym, kind) => S.flows.filter(f => f.kind === kind && flowOn(f, ym));
const incomeExpected = ym => sum(flowsFor(ym, 'income'), f => f.months[ym]?.amount ?? f.amount);
function flowAmount(f, ym) {
  const own = f.months[ym]?.amount;
  if (own !== undefined && own !== null) return num(own);
  return f.tithe ? Math.round(incomeExpected(ym) * 10) / 100 : num(f.amount);
}

const parcelNo = (p, ym) => ymDiff(ym, p.ym) + 1;
const parcelsFor = (cardId, ym) => S.parcels.filter(p => p.cardId === cardId && parcelNo(p, ym) >= 1 && parcelNo(p, ym) <= p.total);
const invoiceAmount = (c, ym) => num(c.inv[ym]?.amount ?? sum(parcelsFor(c.id, ym), p => p.value));
const futureParcels = (c, ym) => sum(S.parcels.filter(p => p.cardId === c.id), p => num(p.value) * Math.max(0, p.total - Math.max(0, parcelNo(p, ym))));
const limitUsed = (c, ym) => (c.inv[ym]?.paid ? 0 : invoiceAmount(c, ym)) + futureParcels(c, ym);

/** Tudo que vence no mês: contas cadastradas + faturas dos cartões. */
function billRows(ym) {
  const rows = flowsFor(ym, 'bill').map(f => {
    const m = f.months[ym] || {};
    return { src: 'flow', id: f.id, name: f.name, cat: f.cat, recur: f.recur, tithe: f.tithe, due: dueDate(ym, f.day), amount: flowAmount(f, ym), paid: !!m.paid, date: m.date, method: m.method };
  });
  for (const c of S.cards) {
    const amount = invoiceAmount(c, ym), m = c.inv[ym] || {};
    if (amount > 0 && (!c.since || ym >= c.since || m.paid)) rows.push({ src: 'card', id: c.id, name: 'Fatura ' + c.name, cat: CARD_CAT, recur: true, due: dueDate(ym, c.day), amount, paid: !!m.paid, date: m.date, method: m.method });
  }
  return rows.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
}
function billStatus(b) {
  const n = today();
  if (b.paid) return 'paid';
  if (b.due < n) return 'late';
  if (b.due === n) return 'today';
  return b.due <= addDays(n, 3) ? 'soon' : 'open';
}

const allUnits = () => S.wishes.flatMap(w => w.units.map(u => ({ ...u, wish: w })));
function money(ym) {
  const inc = flowsFor(ym, 'income'), bills = billRows(ym);
  const inExp = incomeExpected(ym);
  const inRec = sum(inc.filter(f => f.months[ym]?.paid), f => flowAmount(f, ym));
  const out = sum(bills, b => b.amount), outPaid = sum(bills.filter(b => b.paid), b => b.amount);
  const spent = sum(S.spends.filter(s => ymOf(s.date) === ym), s => s.value);
  const wishCash = sum(allUnits().filter(u => ymOf(u.date) === ym && u.pay !== 'Crédito'), u => u.paid);
  const saving = sum(S.reserves, r => Math.max(num(r.monthly), sum(r.moves.filter(m => ymOf(m.date) === ym), m => m.value)));
  const balance = inExp - out - spent - wishCash;
  return { inExp, inRec, out, outPaid, spent, wishCash, saving, balance, free: balance - saving, bills };
}

// ---------- lista de desejos ----------
const PRIO = ['Alta', 'Média', 'Baixa'];
const prioRank = p => { const i = PRIO.indexOf(p); return i < 0 ? 1 : i; };
const wishLeft = w => Math.max(0, w.qty - w.units.length);
function wishList() {
  const a = [...S.wishes];
  if (S.prefs.wishSort === 'manual') return a.sort((x, y) => num(x.order) - num(y.order));
  return a.sort((x, y) => prioRank(x.prio) - prioRank(y.prio) || (x.price ?? Infinity) - (y.price ?? Infinity) || x.name.localeCompare(y.name));
}
function wishStats() {
  const total = sum(S.wishes, w => w.qty), got = sum(S.wishes, w => Math.min(w.qty, w.units.length));
  const pend = S.wishes.filter(w => wishLeft(w));
  const month = pend.filter(w => w.ym && w.ym <= thisYm());
  const cost = a => sum(a, w => num(w.price) * wishLeft(w));
  return { total, got, left: total - got, pct: pct(got, total), cost: cost(pend), noPrice: pend.filter(w => w.price == null).length, month, monthCost: cost(month) };
}

/** Troca um item de lugar com o vizinho e regrava a ordem da lista visível. */
function moveInList(list, id, dir) {
  const i = list.findIndex(x => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const orders = list.map(x => num(x.order)).sort((a, b) => a - b);
  for (let k = 1; k < orders.length; k++) if (orders[k] <= orders[k - 1]) orders[k] = orders[k - 1] + 0.001;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((x, k) => { x.order = orders[k]; });
}
