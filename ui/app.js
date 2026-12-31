{
const TA = window.__TAURI__, inv = (c, a) => TA ? TA.core.invoke(c, a) : Promise.resolve(null);
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const { MIN, H, hm, key, add, pad } = L, today = () => key(Date.now());
const DN = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], DL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], WK = [1, 2, 3, 4, 5, 6, 0];
const COL = ['#b5654a', '#7d8d60', '#c79545', '#6d8896', '#96708c', '#c98d84', '#7b5842', '#5a8278'];
const OLD = ['#ff8468', '#f7c443', '#4fc4b4', '#6ba6f0', '#a68df0', '#f07fb2', '#8cc75f', '#d09a66', '#5b7fd6', '#4f9d8a', '#c08a4a', '#8a72c4', '#b8657a', '#5a9bb8', '#7f9455', '#7d8492']; // cores de versões anteriores, 8 por versão
const dfmt = (k, o = { day: 'numeric', month: 'short' }) => L.day(k).toLocaleDateString('pt-PT', o), cap = s => s[0].toUpperCase() + s.slice(1);
const I = Object.fromEntries(Object.entries({
  play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', check: 'M9.5 17.6 4 12.1l1.8-1.8 3.7 3.7 8.7-8.7L20 7.100z', x: 'M6.4 5 12 10.6 17.6 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600 10.600 12 5 6.400z',
  edit: 'M4 20v-4L15.500 4.500l4 4L8 20z', plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z', left: 'M15 5l1.500 1.500L11 12l5.500 5.500L15 19l-7-7z', right: 'M9 5 7.500 6.500 13 12l-5.500 5.500L9 19l7-7z',
  plan: 'M4 4h6v6H4zm2 2v2h2V6zM12 6h8v2h-8zM4 14h6v6H4zm2 2v2h2v-2zM12 16h8v2h-8z', hoje: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1 4v4.600l3.300 2-1 1.700L11 12.700V7z', sub: 'M4 4h4v16H4zM10 7h4v13h-4zM16 4h4v16h-4z', cal: 'M7 2h2v3h6V2h2v3h4v16H3V5h4zM5 10v9h14v-9z', stats: 'M4 12h4v8H4zM10 4h4v16h-4zM16 9h4v11h-4z', prize: 'M6 3h12v2h3v4a4 4 0 0 1-4 4 5 5 0 0 1-4 3v2h4v3H7v-3h4v-2a5 5 0 0 1-4-3 4 4 0 0 1-4-4V5h3zM5 7v2c0 1 .5 1.600 1 1.900V7zm14 0h-1v3.900c.5-.3 1-.9 1-1.900z',
  set: 'M4 6h8V4h3v2h5v2h-5v2h-3V8H4zM4 15h3v-2h3v2h10v2H10v2H7v-2H4z', mini: 'M3 4h18v16H3zm2 2v12h14V6zm6 6h6v4h-6z',
}).map(([k, p]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`]));

/* ---------- estado ---------- */
const fresh = () => ({ v: 1, subjects: [], sessions: [], tasks: [], plans: [], exams: [], classes: [], events: [], links: {}, hidden: [], cals: [], rewards: [], redeemed: [], badges: {}, goals: [{ from: '2000-01-01', min: 120, rest: [] }],
  set: { study: 25, brk: 5, long: 15, every: 4, autoBreak: true, autoStudy: false, sound: true, remind: true, at: '18:30', nag: true, theme: 'auto' }, timer: null, sent: {}, ready: false });
let st = fresh(), view = 'hoje', per = 'mes', ref = today(), wkRef = today(), plRef = today(), saving = null, dirty = false;
const newTimer = (o = {}) => ({ phase: 'study', free: false, plan: st.set.study * MIN, base: 0, segs: [], on: null, s: null, task: null, n: 0, ...o });
const S = id => st.subjects.find(s => s.id === id), sName = id => S(id)?.name || 'Sem disciplina', sCol = id => S(id)?.color || '#b7a591';
const goal = () => L.goalOn(st.goals, today());

function save() {
  dirty = true; if (saving) return;
  saving = (async () => { await null; while (dirty) { dirty = false; try { if (TA) await inv('save_state', { state: st }); else localStorage.timer = JSON.stringify(st); } catch (e) { toast('Não consegui gravar: ' + e); } } saving = null; })();
  return saving;
}
const commit = () => { save(); render(); };

/* ---------- temporizador ---------- */
const spent = (t = st.timer, now = Date.now()) => t.base + t.segs.reduce((a, [x, y]) => a + y - x, 0) + (t.on ? Math.max(0, now - t.on) : 0);
const live = (t = st.timer) => t.phase === 'study' && (t.on || t.segs.length || t.base);
const todayMs = () => L.sum(st.sessions, today(), today()) + (st.timer.phase === 'study' ? L.split([...st.timer.segs, ...(st.timer.on ? [[st.timer.on, Date.now()]] : [])]).filter(x => key(x.start) === today()).reduce((a, x) => a + x.ms, 0) : 0);
const restMin = n => (n % st.set.every === 0 ? st.set.long : st.set.brk);

function arm() {
  const t = st.timer; if (!t.on || t.free) return inv('disarm');
  const study = t.phase === 'study', at = Math.round(t.on + t.plan - (spent(t, t.on)));
  return inv('arm', { at, title: study ? 'Sessão terminada' : 'Acabou a pausa', body: study ? `Pausa de ${restMin(t.n + 1)} minutos.` : (t.s ? `Volta a ${sName(t.s)}.` : 'De volta ao estudo.') });
}
function start(now = Date.now()) { const t = st.timer; if (t.on) return; t.on = t.seen = now; arm(); sync(); commit(); }
function pause(now = Date.now()) { const t = st.timer; if (!t.on) return; if (now > t.on) t.segs.push([t.on, now]); t.on = null; inv('disarm'); sync(); commit(); }
const toggle = () => st.timer.on ? pause() : start();
// Passa o tempo contado para registos. Menos de 1 minuto não conta.
function flush(now) {
  const t = st.timer; if (t.on) { if (now > t.on) t.segs.push([t.on, now]); t.on = null; }
  const ms = t.segs.reduce((a, [x, y]) => a + y - x, 0), was = L.sum(st.sessions, today(), today());
  if (t.phase === 'study' && ms >= MIN) { for (const p of L.split(t.segs)) st.sessions.push({ id: uid(), s: t.s, task: t.task, ...p }); earned(was); }
  t.base += ms; t.segs = []; return ms;
}
function finish(at) {
  const t = st.timer, study = t.phase === 'study'; if (!t.on || t.free || spent(t, at) < t.plan - 900) return;
  if (st.set.sound) chime(study);
  if (study) {
    flush(at); const n = t.n + 1, long = n % st.set.every === 0;
    st.timer = newTimer({ phase: long ? 'long' : 'break', plan: restMin(n) * MIN, n, s: t.s, task: t.task }); if (st.set.autoBreak) st.timer.on = st.timer.seen = Date.now();
  } else { st.timer = newTimer({ n: t.n, s: t.s, task: t.task }); if (st.set.autoStudy) st.timer.on = st.timer.seen = Date.now(); }
  arm(); sync(); commit();
}
function stop() {
  const t = st.timer, study = t.phase === 'study', ms = study ? flush(Date.now()) : 0;
  st.timer = newTimer({ free: t.free, s: t.s, task: t.task, n: t.n, plan: t.free ? 0 : st.set.study * MIN }); inv('disarm'); sync(); commit();
  if (study) toast(ms >= MIN ? `Guardei ${hm(ms)} de ${sName(t.s)}.` : 'Menos de um minuto: não ficou registado.');
}
function setSubject(id) {
  const t = st.timer; if (t.s === id) id = null;
  if (live(t) && spent(t) - t.base >= MIN) { const on = t.on; flush(Date.now()); if (on) t.on = Date.now(); }
  t.s = id; t.task = null; arm(); sync(); commit();
}
function earned(was) {
  const g = goal().min * MIN, now = L.sum(st.sessions, today(), today()), hit = was < g && now >= g;
  if (hit) { const k = L.streak(st.sessions, st.goals, today()).n; toast(`Objetivo de hoje cumprido. ${k === 1 ? 'Primeiro dia da sequência.' : k + ' dias seguidos.'}`); inv('notify', { title: 'Objetivo de hoje cumprido', body: `${hm(now)} estudados. Sequência: ${k} ${k === 1 ? 'dia' : 'dias'}.` }); }
  badges();
}
function badges(quiet) { const f = L.facts(st, today()); for (const b of L.BADGES) if (!st.badges[b.id] && b.ok(f)) { st.badges[b.id] = today(); if (!quiet) toast(`Nova medalha: ${b.name}`, 'Ver', () => go('premios')); } }
let ac; function chime(up) { try { ac ||= new AudioContext(); ac.resume(); (up ? [523, 659, 784] : [784, 587]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .19; o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1); }); } catch {} }
function sync() { // mini relógio
  const t = st.timer; TA?.event.emitTo('mini', 'mini-state', { on: t.on, elapsed: spent(t, t.on || 0), plan: t.free ? 0 : t.plan, label: t.phase === 'study' ? (t.on || live(t) ? sName(t.s) : 'Pronto: ' + sName(t.s)) + (live(t) && !t.on ? ' (pausa)' : '') : 'Intervalo', color: t.phase === 'study' ? sCol(t.s) : '#b7a591', theme: st.set.theme }).catch(() => {});
}
const clock = () => { const t = st.timer, e = spent(t), s = t.free ? Math.floor(e / 1000) : Math.ceil(Math.max(0, t.plan - e) / 1000); return s >= 3600 && t.free ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
let trayTxt = '', shown = today();
function tick() {
  const t = st.timer, c = clock();
  if ($('clock')) { $('clock').textContent = c; $('track').style.strokeDasharray = `${t.free ? 0 : Math.min(100, spent(t) / t.plan * 100)} 200`; $('clock').classList.toggle('lg', c.length > 5); const ms = todayMs(), g = goal().min * MIN; $('tot').textContent = hm(ms); $('gbar').style.width = Math.min(100, ms / g * 100) + '%'; $('left').textContent = ms >= g ? `Objetivo de ${hm(g)} cumprido` : `Faltam ${hm(Math.ceil((g - ms) / MIN) * MIN)} para o objetivo de ${hm(g)}`; }
  const txt = t.on ? (t.free ? `${sName(t.s)}: ${hm(spent(t))}` : `${t.phase === 'study' ? sName(t.s) : 'Intervalo'}: faltam ${Math.ceil((t.plan - spent(t)) / MIN)} min`) : live(t) ? 'Timer: em pausa' : 'Timer';
  if (txt !== trayTxt) inv('set_tray', { text: trayTxt = txt });
  document.title = t.on ? c + ' Timer' : 'Timer';
  if (t.on && Date.now() - t.seen > 20000) { t.seen = Date.now(); save(); }
  if (!TA && t.on && !t.free && spent(t) >= t.plan) finish(Date.now());
  if (shown !== today()) { shown = today(); if (!$('dlg').open) render(); }
}

/* ---------- lembretes ---------- */
function remind() {
  const s = st.set, k = today(), d = new Date(), m = d.getHours() * 60 + d.getMinutes(), g = goal();
  for (const x of Object.keys(st.sent)) if (x !== 'tray' && x < add(k, -3)) delete st.sent[x];
  const sent = st.sent[k] ||= [], once = (id, a) => { if (sent.includes(id)) return; sent.push(id); save(); inv('notify', { title: a[0], body: a[1] }); };
  if (!s.remind || !st.ready || st.timer.on || L.agenda(st, k).some(c => c.a <= m && c.b > m)) return;
  if (m >= 540) for (const e of L.exams(st, k)) if (e.in === 1) once('ex' + e.id, [`Amanhã: ${e.title}`, `${sName(e.s)}${e.time ? ', às ' + e.time : ''}. Uma última revisão?`]);
  const ms = todayMs(); if (ms >= g.min * MIN || g.rest.includes(d.getDay())) return;
  const q = L.streak(st.sessions, st.goals, k), left = hm(Math.ceil((g.min * MIN - ms) / MIN) * MIN), at = L.mins(s.at);
  if (document.hasFocus()) return; // já está a olhar para a app
  if (s.nag && m >= Math.min(at + 120, 1380)) { if (!sent.includes('a')) sent.push('a'); once('b', q.n ? [`A sequência de ${q.n} ${q.n === 1 ? 'dia' : 'dias'} acaba à meia-noite`, `Ainda vais a tempo: faltam ${left}.`] : ['Última chamada de hoje', `Uma sessão curta ainda conta para hoje.`]); }
  else if (m >= at) once('a', q.n > 1 ? [`${q.n} dias seguidos`, `Faltam ${left} para manter a sequência.`] : ['Ainda não chegaste ao objetivo de hoje', `Faltam ${left}. Uma sessão de ${s.study} minutos já ajuda.`]);
}

/* ---------- peças ---------- */
const taskLi = (t, sub = true) => `<li><button class="tick" role="checkbox" aria-checked="${!!t.done}" data-a="tdone" data-id="${t.id}" aria-label="${esc(t.text)}">${I.check}</button><div class="${t.done ? 'done' : ''}">${esc(t.text)}<small>${[sub && t.s ? esc(sName(t.s)) : '', t.due && !t.done ? `<span class="${t.due < today() ? 'red' : ''}">${t.due === today() ? 'para hoje' : 'até ' + dfmt(t.due)}</span>` : ''].filter(Boolean).join(', ')}</small></div><button class="ic" data-a="task" data-id="${t.id}" aria-label="Editar tarefa">${I.edit}</button></li>`;
const inDays = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? 'já foi' : `${n} dias`;
const examLi = (e, slim) => `<li><i class="dot" style="--c:${sCol(e.s)}"></i><div><b>${esc(e.title)}</b><small>${esc(sName(e.s))}, ${dfmt(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}${e.time ? ' às ' + esc(e.time) : ''}</small></div><span class="${e.in >= 0 && e.in <= 3 ? 'red' : 'soft'}">${inDays(e.in)}</span>${slim === true ? '' : `<button class="ic" data-a="exam" data-id="${esc(e.id)}" aria-label="Editar avaliação">${I.edit}</button>`}</li>`;
const nowTask = t => !t.plan || t.due <= today(); // os tópicos do plano só aparecem nas listas quando chega o dia
const btn = (a, t, c = '', id = '') => `<button class="btn ${c}" data-a="${a}" data-id="${esc(id)}">${t}</button>`;

/* ---------- vistas ---------- */
const V = {
  hoje() {
    const t = st.timer, k = today(), lv = live(t), study = t.phase === 'study', q = L.streak(st.sessions, st.goals, k), wk = L.monday(k), tk = st.tasks.find(x => x.id === t.task);
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), ag = L.agenda(st, k), ex = L.exams(st, k).filter(e => e.in >= 0).slice(0, 3), sg = !lv && study ? L.suggest(st, k) : null;
    const mine = st.tasks.filter(x => !x.done && nowTask(x) && (!t.s || x.s === t.s)).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1), P = [[25, 5], [50, 10], [90, 20]], on = p => !t.free && p[0] === st.set.study && p[1] === st.set.brk, hhmm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
    return `<div class="today"><div class="timer">
      <label class="pick"><i class="dot" style="--c:${sCol(t.s)}"></i><select id="subj" aria-label="Disciplina"><option value="">Sem disciplina</option>${st.subjects.map(s => `<option value="${s.id}" ${s.id === t.s ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}<option value="+">Nova disciplina…</option></select></label>
      <div class="ring ${t.on ? '' : 'off'}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97"/><circle id="track" cx="100" cy="100" r="97" pathLength="100" stroke-dasharray="0 200"/></svg><div><span>${!study ? (t.phase === 'long' ? 'Pausa longa' : 'Pausa') : lv && !t.on ? 'Em pausa' : 'Estudo'}</span><div class="clock" id="clock">${clock()}</div><span>${t.free ? 'Cronómetro livre' : study ? `Sessão ${t.n % st.set.every + 1} de ${st.set.every}` : '&nbsp;'}</span></div></div>
      <div class="row">${btn('toggle', t.on ? 'Pausar' : lv ? 'Continuar' : study ? 'Começar' : 'Começar pausa', 'go')}${lv ? btn('stop', 'Terminar') : ''}${study ? '' : btn('skip', 'Saltar')}${(lv || !study) && !t.free ? btn('plus5', '+5 min') : ''}${TA ? `<button class="btn" data-a="mini" title="Relógio pequeno, sempre por cima" aria-label="Mini relógio">${I.mini}</button>` : ''}</div>
      ${lv || !study ? '' : `<div class="seg">${P.map(p => `<button data-a="preset" data-id="${p}" aria-pressed="${on(p)}">${p[0]}/${p[1]}</button>`).join('')}<button data-a="times" aria-pressed="${!t.free && !P.some(on)}">${t.free || P.some(on) ? 'Ajustar' : `${st.set.study}/${st.set.brk}`}</button><button data-a="free" aria-pressed="${t.free}">Livre</button></div>`}
      ${tk ? `<div class="ontask">${esc(tk.text)}<button class="ic" data-a="untask" aria-label="Tirar tarefa">${I.x}</button></div>` : ''}
      ${sg ? `<p class="tip">${sg.ex ? `${esc(sName(sg.s))}: ${esc(sg.ex.title)} ${sg.ex.in < 2 ? inDays(sg.ex.in) : 'daqui a ' + inDays(sg.ex.in)}, ${sg.done < .02 ? 'ainda sem estudo recente' : hm(sg.done * H) + ' em duas semanas'}.` : `${esc(sName(sg.s))}: faltam ${hm(sg.left * H)} para o objetivo da semana.`} <button data-a="begin" data-id="${sg.s}">Estudar agora</button></p>` : ''}</div>
    <aside><section><h2>Hoje</h2><div class="num" id="tot"></div><div class="goal"><i id="gbar"></i></div><p class="soft" id="left"></p></section>
      <section><h2>${q.n === 1 ? '1 dia seguido' : q.n + ' dias seguidos'}</h2><div class="week">${WK.map((w, i) => { const x = add(wk, i), s = q.days[x]; return `<span>${DN[w][0]}<i class="${s || (x === k ? 'hoje' : '')}" title="${dfmt(x)}${s === 'salvo' ? ': dia de reserva' : ''}">${s === 'ok' ? I.check : L.day(x).getDate()}</i></span>`; }).join('')}</div></section>
      <section><div class="head"><h2>Tarefas</h2><button class="ic" data-a="task" aria-label="Nova tarefa">${I.plus}</button></div>${mine.length ? `<ul>${mine.slice(0, 5).map(x => taskLi(x, !t.s)).join('')}</ul>${mine.length > 5 ? `<p class="soft">e mais ${mine.length - 5}</p>` : ''}` : '<p class="soft">Nada por fazer.</p>'}</section>
      <section><div class="head"><h2>A seguir</h2><button class="ic" data-a="go" data-id="calendario" aria-label="Abrir calendário">${I.right}</button></div>${ag.some(c => c.b > now) || ex.length ? `<ul>${ag.filter(c => c.b > now).map(c => `<li><span class="when">${hhmm(c.a)}</span><div>${esc(c.title || sName(c.s))}<small>${c.room ? esc(c.room) + ', ' : ''}até às ${hhmm(c.b)}</small></div></li>`).join('')}${ex.map(e => examLi(e, true)).join('')}</ul>` : '<p class="soft">Sem aulas nem avaliações marcadas.</p>'}</section></aside></div>`;
  },
  plano() {
    const k = today(), w0 = L.monday(plRef), days = WK.map((_, i) => add(w0, i)), ex = L.exams(st, k), pg = st.plans.map(p => [p, L.progress(st, p, k)]), late = pg.reduce((a, [, g]) => a + g.late, 0);
    const li = t => `<li><button class="tick" role="checkbox" aria-checked="${!!t.done}" data-a="tdone" data-id="${t.id}" aria-label="${esc(t.text)}">${I.check}</button><div class="${t.done ? 'done' : ''}">${esc(t.text)}<small><i class="dot" style="--c:${sCol(t.s)}"></i> ${esc(sName(t.s))}</small></div><button class="ic" data-a="task" data-id="${t.id}" aria-label="Editar tarefa">${I.edit}</button></li>`;
    return `<div class="pg"><div class="head"><h1>Plano de estudo</h1>${btn('plan', I.plus + 'Novo plano', 'go')}</div>
    ${pg.length ? `<ul class="plans">${pg.map(([p, g]) => `<li><i class="dot" style="--c:${sCol(p.s)}"></i><div><b>${esc(p.name || sName(p.s))}</b><small>${p.name ? esc(sName(p.s)) + ', ' : ''}até ${dfmt(p.to)}</small></div><div class="goal" role="img" aria-label="${g.done} de ${g.n}"><i style="--c:${sCol(p.s)};width:${g.n ? g.done / g.n * 100 : 0}%"></i></div><span>${g.done} de ${g.n}<small class="${g.late ? 'red' : ''}">${g.n && g.done === g.n && !g.late ? 'completo' : g.late ? `${g.late} em atraso` : 'em dia'}</small></span><button class="ic" data-a="plan" data-id="${p.id}" aria-label="Editar plano">${I.edit}</button></li>`).join('')}</ul>` : '<p class="soft">Cola a lista da matéria, escolhe até quando queres acabar, e o Timer divide tudo pelos dias. Depois é só ires pondo os vistos.</p>'}
    ${late ? `<div class="late"><p><b>${late === 1 ? 'Ficou 1 coisa' : `Ficaram ${late} coisas`} para trás.</b> Acontece. O Timer volta a dividir o que falta pelos dias que tens.</p>${btn('respread', 'Reorganizar')}</div>` : ''}
    <section><div class="head"><h2>${dfmt(w0)} a ${dfmt(add(w0, 6))}</h2><button class="ic" data-a="pwk" data-id="-7" aria-label="Semana anterior">${I.left}</button>${btn('pwk', 'Hoje', '', '0')}<button class="ic" data-a="pwk" data-id="7" aria-label="Semana seguinte">${I.right}</button></div>
    <div class="days">${days.map(d => { const ts = st.tasks.filter(t => t.due === d).sort((a, b) => !!a.done - !!b.done), n = ts.filter(t => t.done).length, es = ex.filter(e => e.date === d);
      return `<article class="sub ${d === k ? 'now' : ''}"><header><h2>${DL[L.dow(d)]} ${L.day(d).getDate()}</h2>${ts.length ? `<span class="soft">${n} de ${ts.length}</span>` : ''}<button class="ic" data-a="dtask" data-id="${d}" aria-label="Juntar a ${dfmt(d)}">${I.plus}</button></header>${es.map(e => `<p><i class="dot" style="--c:${sCol(e.s)}"></i> <b>${esc(e.title)}</b> <span class="soft">${esc(sName(e.s))}${e.time ? ' às ' + esc(e.time) : ''}</span></p>`).join('')}${ts.length ? `<ul>${ts.map(li).join('')}</ul>` : es.length ? '' : `<p class="soft">${L.goalOn(st.goals, d).rest.includes(L.dow(d)) ? 'Descanso.' : 'Nada marcado.'}</p>`}</article>`; }).join('')}</div></section></div>`;
  },
  disciplinas() {
    const k = today(), m0 = k.slice(0, 8) + '01', w0 = L.monday(k), ex = L.exams(st, k);
    return `<div class="pg"><div class="head"><h1>Disciplinas</h1>${btn('newsub', I.plus + 'Nova disciplina', 'go')}</div>${st.subjects.length ? `<div class="subs">${st.subjects.map(s => { const w = L.sum(st.sessions, w0, k, s.id), e = ex.find(x => x.s === s.id && x.in >= 0), pr = st.plans.filter(p => p.s === s.id).map(p => L.progress(st, p, k)).reduce((a, g) => [a[0] + g.done, a[1] + g.n], [0, 0]), ts = st.tasks.filter(t => t.s === s.id && nowTask(t) && !(t.plan && t.done)).sort((a, b) => !!a.done - !!b.done || ((a.due || '9') < (b.due || '9') ? -1 : 1));
      return `<article class="sub" style="--c:${s.color}"><header><i class="dot"></i><h2>${esc(s.name)}</h2><button class="ic" data-a="begin" data-id="${s.id}" aria-label="Estudar agora" title="Estudar agora">${I.play}</button><button class="ic" data-a="editsub" data-id="${s.id}" aria-label="Editar disciplina">${I.edit}</button></header><div><div class="trio">${[['Semana', w], ['Mês', L.sum(st.sessions, m0, k, s.id)], ['Total', L.sum(st.sessions, '0', '9', s.id)]].map(([a, b]) => `<div><b>${hm(b)}</b><span>${a}</span></div>`).join('')}</div>${s.week ? `<div><div class="goal"><i style="width:${Math.min(100, w / H / s.week * 100)}%"></i></div><small class="soft">Objetivo: ${s.week} h por semana</small></div>` : ''}${e ? `<p><b>${esc(e.title)}</b> <span class="${e.in <= 3 ? 'red' : 'soft'}">${inDays(e.in)}</span></p>` : ''}${pr[1] ? `<div><div class="goal"><i style="width:${pr[0] / pr[1] * 100}%"></i></div><small class="soft">Plano: ${pr[0]} de ${pr[1]} tópicos</small></div>` : ''}
      <ul>${ts.slice(0, 8).map(t => taskLi(t, false)).join('')}</ul><form class="addrow" data-f="qtask" data-id="${s.id}"><input id="qt-${s.id}" name="text" placeholder="O que tens para fazer?" aria-label="Nova tarefa de ${esc(s.name)}" maxlength="200" autocomplete="off"><button class="btn" aria-label="Juntar tarefa">${I.plus}</button></form></div></article>`; }).join('')}</div>` : '<p class="soft">Cria a primeira disciplina para separares as horas e as tarefas de cada uma.</p>'}</div>`;
  },
  calendario() {
    const k = today(), w0 = L.monday(wkRef), days = WK.map((_, i) => add(w0, i)), ag = days.map(d => L.agenda(st, d)), ex = L.exams(st, k), up = ex.filter(e => e.in >= 0), past = ex.filter(e => e.in < 0).slice(-5).reverse();
    const all = ag.flat(), a = Math.floor(Math.min(8 * 60, ...all.map(c => c.a)) / 60), b = Math.ceil(Math.max(20 * 60, ...all.map(c => c.b)) / 60), n = b - a, pos = (x, y) => `top:${(x / 60 - a) / n * 100}%;height:${(y - x) / 60 / n * 100}%`;
    return `<div class="pg"><div class="head"><h1>Calendário</h1>${btn('import', 'Ligar calendário')}${btn('class', I.plus + 'Aula')}${btn('exam', I.plus + 'Avaliação', 'go')}</div>
    <div class="two"><section><div class="head"><h2>${dfmt(w0)} a ${dfmt(add(w0, 6))}</h2><button class="ic" data-a="wk" data-id="-7" aria-label="Semana anterior">${I.left}</button>${btn('wk', 'Hoje', '', '0')}<button class="ic" data-a="wk" data-id="7" aria-label="Semana seguinte">${I.right}</button></div>
    <div class="grid"><span></span>${days.map((d, i) => `<div class="d ${d === k ? 'now' : ''}">${DN[WK[i]]} ${L.day(d).getDate()}</div>`).join('')}<div class="hrs">${Array.from({ length: n - 1 }, (_, i) => `<span style="top:${(i + 1) / n * 100}%">${a + i + 1}h</span>`).join('')}</div>${days.map((d, i) => `<div class="lane" style="--n:${n}">${ag[i].map(c => `<button class="ev" style="--c:${sCol(c.s)};${pos(c.a, c.b)}" data-a="${c.ev ? 'evt' : 'class'}" data-id="${esc(c.ev || c.id)}" title="${esc(c.title || sName(c.s))}"><span>${esc(c.title || sName(c.s))}</span>${c.room ? `<small>${esc(c.room)}</small>` : ''}</button>`).join('')}${ex.filter(e => e.date === d).map(e => { const t = Math.max(a * 60, Math.min(e.time ? L.mins(e.time) : a * 60, b * 60 - 60)); return `<button class="ev ex" style="${pos(t, t + 60)}" data-a="exam" data-id="${esc(e.id)}" title="${esc(e.title)}">${esc(e.title)}</button>`; }).join('')}</div>`).join('')}</div>
    ${all.length ? '' : '<p class="soft">Esta semana está vazia. Junta as aulas uma a uma ou liga o calendário da universidade.</p>'}</section>
    <section><h2>Avaliações</h2>${up.length ? `<ul>${up.map(e => examLi(e)).join('')}</ul>` : '<p class="soft">Nenhuma marcada.</p>'}${past.length ? `<h3 style="margin-top:12px">Já passaram</h3><ul>${past.map(e => examLi(e)).join('')}</ul>` : ''}${st.cals.length ? `<h3 style="margin-top:12px">Calendários ligados</h3><ul>${st.cals.map(c => `<li><div>${esc(c.name)}<small>${st.events.filter(e => e.cal === c.id).length} eventos, lido ${new Date(c.at).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></div>${c.url ? btn('calsync', 'Atualizar', 'txt', c.id) : ''}<button class="ic" data-a="caldel" data-id="${c.id}" aria-label="Remover calendário">${I.x}</button></li>`).join('')}</ul>` : ''}</section></div></div>`;
  },
  estatisticas() {
    const k = today(), d = L.day(ref), y = d.getFullYear(), m = d.getMonth(); let from, to, cols, title, prev;
    const G = (f, t) => L.bySubject(st.sessions, f, t);
    if (per === 'dia') { from = to = ref; prev = [add(ref, -1), add(ref, -1)]; title = ref === k ? 'Hoje' : cap(dfmt(ref, { weekday: 'long', day: 'numeric', month: 'long' }));
      const hs = Array.from({ length: 24 }, () => ({})); for (const s of st.sessions) if (key(s.start) === ref) { const len = s.end - s.start || 1; for (let h = 0; h < 24; h++) { const a = +new Date(y, m, d.getDate(), h), o = Math.min(s.end, a + H) - Math.max(s.start, a); if (o > 0) hs[h][s.s || ''] = (hs[h][s.s || ''] || 0) + s.ms * o / len; } }
      cols = hs.map((v, h) => ({ v, l: h % 3 ? '' : h + 'h', t: h + 'h' })); }
    else if (per === 'sem') { from = L.monday(ref); to = add(from, 6); prev = [add(from, -7), add(from, -1)]; title = `${dfmt(from)} a ${dfmt(to)}`; cols = WK.map((w, i) => { const x = add(from, i); return { v: G(x, x), l: DN[w], t: DL[w], now: x === k }; }); }
    else if (per === 'mes') { from = key(new Date(y, m, 1)); to = key(new Date(y, m + 1, 0)); prev = [key(new Date(y, m - 1, 1)), key(new Date(y, m, 0))]; title = cap(d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })); cols = Array.from({ length: L.day(to).getDate() }, (_, i) => { const x = add(from, i); return { v: G(x, x), l: i % 3 ? '' : i + 1, t: dfmt(x), now: x === k }; }); }
    else { from = '0'; to = '9'; title = 'Desde o início'; const n = new Date(); cols = Array.from({ length: 12 }, (_, i) => { const a = new Date(n.getFullYear(), n.getMonth() - 11 + i, 1), b = new Date(a.getFullYear(), a.getMonth() + 1, 0); return { v: G(key(a), key(b)), l: a.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', ''), t: a.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }), now: i === 11 }; }); }
    const tot = L.sum(st.sessions, from, to), was = prev ? L.sum(st.sessions, ...prev) : 0, pd = L.perDay(st.sessions.filter(s => key(s.start) >= from && key(s.start) <= to)), act = Object.keys(pd).length, met = Object.entries(pd).filter(([x, v]) => v >= L.goalOn(st.goals, x).min * MIN).length, cs = Object.values(cols).map(c => Object.values(c.v).reduce((a, b) => a + b, 0)), top = Math.max(per === 'dia' ? H : 2 * H, ...cs), step = [.25, .5, 1, 2, 5, 10, 20, 50, 100].find(s => top / H / s <= 5) || 200, mx = Math.ceil(top / H / step) * step, gl = goal().min / 60;
    const bs = Object.entries(G(from, to)).sort((a, b) => b[1] - a[1]), list = st.sessions.filter(s => key(s.start) >= from && key(s.start) <= to).sort((a, b) => b.start - a.start);
    return `<div class="pg"><div class="head"><h1>Horas de estudo</h1><div class="seg">${[['dia', 'Dia'], ['sem', 'Semana'], ['mes', 'Mês'], ['tot', 'Total']].map(([a, b]) => `<button data-a="per" data-id="${a}" aria-pressed="${per === a}">${b}</button>`).join('')}</div></div>
    <div class="head"><h2>${title}</h2>${per === 'tot' ? '' : `<button class="ic" data-a="mv" data-id="-1" aria-label="Anterior">${I.left}</button>${btn('mv', 'Agora', '', '0')}<button class="ic" data-a="mv" data-id="1" aria-label="Seguinte" ${to >= k ? 'disabled style="opacity:.3"' : ''}>${I.right}</button>`}</div>
    <div class="kpis"><div><b>${hm(tot)}</b>no total</div><div><b>${hm(act ? tot / act : 0)}</b>por dia com estudo</div><div><b>${met}</b>${met === 1 ? 'dia' : 'dias'} com objetivo cumprido</div><div>${prev ? `<b>${tot - was < 0 ? '−' : '+'}${hm(Math.abs(tot - was))}</b>que ${per === 'dia' ? 'no dia anterior' : per === 'sem' ? 'na semana anterior' : 'no mês anterior'}` : `<b>${act}</b>dias com estudo`}</div></div>
    <div class="chart"><div class="axis">${Array.from({ length: Math.round(mx / step) + 1 }, (_, i) => `<span style="bottom:${i * step / mx * 100}%">${step < 1 ? Math.round(i * step * 60) + 'm' : i * step + 'h'}</span>`).join('')}</div><div class="plot">${Array.from({ length: Math.round(mx / step) + 1 }, (_, i) => `<hr style="bottom:calc(24px + (100% - 24px)*${i * step / mx})">`).join('')}${(per === 'sem' || per === 'mes') && gl <= mx ? `<hr class="gl" title="Objetivo diário" style="bottom:calc(24px + (100% - 24px)*${gl / mx})">` : ''}${cols.map((c, i) => `<div class="col ${c.now ? 'now' : ''}" title="${esc(c.t)}: ${hm(cs[i])}${Object.entries(c.v).map(([s, v]) => `&#10;${esc(sName(s))}: ${hm(v)}`).join('')}"><div>${Object.entries(c.v).map(([s, v]) => `<i style="--c:${sCol(s)};height:${v / H / mx * 100}%"></i>`).join('')}</div><small>${c.l}</small></div>`).join('')}</div></div>${per === 'sem' || per === 'mes' ? '<p class="soft">A linha tracejada é o teu objetivo diário.</p>' : ''}
    <section><h2>Por disciplina</h2>${bs.length ? `<ul class="bars">${bs.map(([s, v]) => `<li><b>${esc(sName(s))}</b><div class="goal"><i style="--c:${sCol(s)};width:${v / bs[0][1] * 100}%"></i></div><span>${hm(v)} <small class="soft" style="display:inline">${Math.round(v / tot * 100)}%</small></span></li>`).join('')}</ul>` : '<p class="soft">Sem estudo registado neste período.</p>'}</section>
    <section><div class="head"><h2>Sessões</h2>${btn('sess', I.plus + 'Juntar à mão')}</div><ul>${list.slice(0, 60).map(s => `<li><i class="dot" style="--c:${sCol(s.s)}"></i><div>${esc(sName(s.s))}<small>${dfmt(key(s.start), { weekday: 'short', day: 'numeric', month: 'short' })} às ${new Date(s.start).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}${s.task && st.tasks.find(t => t.id === s.task) ? ', ' + esc(st.tasks.find(t => t.id === s.task).text) : ''}</small></div><b>${hm(s.ms)}</b><button class="ic" data-a="sess" data-id="${s.id}" aria-label="Editar sessão">${I.edit}</button></li>`).join('')}</ul>${list.length > 60 ? `<p class="soft">e mais ${list.length - 60}. Escolhe um período mais curto para as veres.</p>` : ''}</section></div>`;
  },
  premios() {
    const k = today(), f = L.facts(st, k), q = L.streak(st.sessions, st.goals, k), bal = f.h - st.redeemed.reduce((a, r) => a + r.cost, 0);
    return `<div class="pg"><h1>Prémios</h1><div class="kpis"><div><b>${q.n}</b>${q.n === 1 ? 'dia seguido' : 'dias seguidos'}</div><div><b>${q.best}</b>melhor sequência</div><div title="Ganhas um a cada 7 dias cumpridos"><b>${q.saves}</b>${q.saves === 1 ? 'dia de reserva' : 'dias de reserva'}</div><div><b>${Object.keys(st.badges).length}/${L.BADGES.length}</b>medalhas</div></div>
    <p class="soft" style="margin-top:-16px">A cada 7 dias cumpridos ganhas um dia de reserva, até dois. É usado sozinho se falhares um dia.</p>
    <section><div class="head"><h2>Recompensas</h2>${btn('reward', I.plus + 'Nova')}</div><p class="soft">Cada hora de estudo vale uma hora de saldo. Tens ${hm(Math.max(0, bal) * H)}.</p>${st.rewards.length ? `<ul>${st.rewards.map(r => `<li><div>${esc(r.name)}<small>${r.cost} h${bal < r.cost ? `, faltam ${hm(Math.ceil((r.cost - bal) * 60) * MIN)}` : ''}</small></div><button class="btn" data-a="redeem" data-id="${r.id}" ${bal < r.cost ? 'disabled' : ''}>Receber</button><button class="ic" data-a="reward" data-id="${r.id}" aria-label="Editar recompensa">${I.edit}</button></li>`).join('')}</ul>` : '<p class="soft">Define o que ganhas e quantas horas custa. Por exemplo, cinema por 10 horas.</p>'}${st.redeemed.length ? `<p class="soft">Já recebeste: ${st.redeemed.slice(-6).reverse().map(r => esc(r.name)).join(', ')}.</p>` : ''}</section>
    <section><h2>Medalhas</h2><ul class="bars">${L.BADGES.map(b => { const g = st.badges[b.id], [a, z] = b.prog(f); return `<li><b>${b.name}</b><div>${g ? `<span class="soft">${b.how}</span>` : `<small style="margin-bottom:5px">${b.how}</small><div class="goal"><i style="width:${Math.min(100, a / z * 100)}%"></i></div>`}</div><span class="${g ? '' : 'soft'}">${g ? dfmt(g) : `${Math.floor(Math.min(a, z))} de ${z}`}</span></li>`; }).join('')}</ul></section></div>`;
  },
  definicoes() {
    const s = st.set, g = goal(), num = (n, l, mn, mx) => `<label>${l}<input type="number" id="s-${n}" data-s="${n}" min="${mn}" max="${mx}" value="${s[n]}"></label>`, chk = (n, l) => `<label class="chk"><input type="checkbox" id="s-${n}" data-s="${n}" ${s[n] ? 'checked' : ''}>${l}</label>`;
    return `<div class="pg"><div class="head"><h1>Definições</h1></div><div class="set">
    <section><h2>Tempos</h2><div class="nums">${num('study', 'Estudo (min)', 1, 240)}${num('brk', 'Pausa (min)', 1, 60)}${num('long', 'Pausa longa (min)', 1, 120)}${num('every', 'Pausa longa a cada', 2, 12)}</div>${chk('autoBreak', 'Começar a pausa sozinha')}${chk('autoStudy', 'Voltar ao estudo sozinho')}${chk('sound', 'Som no fim de cada contagem')}</section>
    <section><h2>Objetivo diário</h2><label>Horas por dia<input type="number" id="s-goal" data-s="goal" min="0.25" max="16" step="0.25" value="${g.min / 60}"></label><div><b>Dias de descanso</b><p class="soft">Não quebram a sequência.</p></div><div class="dow">${WK.map(w => `<button data-a="rest" data-id="${w}" aria-pressed="${g.rest.includes(w)}">${DN[w]}</button>`).join('')}</div></section>
    <section><h2>Lembretes</h2>${chk('remind', 'Lembrar-me de estudar')}<label>A partir das<input type="time" id="s-at" data-s="at" value="${s.at}"></label>${chk('nag', 'Insistir mais tarde se ainda faltar')}<p class="soft">Nunca durante as aulas nem enquanto estás a estudar.</p></section>
    <section><h2>Programa</h2><label>Aspeto<select id="s-theme" data-s="theme">${[['auto', 'Igual ao Windows'], ['light', 'Bege (claro)'], ['dark', 'Castanho (escuro)']].map(([a, b]) => `<option value="${a}" ${s.theme === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>${TA ? `<label class="chk"><input type="checkbox" id="s-boot" data-s="boot" ${boot ? 'checked' : ''}>Abrir com o Windows, na bandeja</label>` : ''}<div class="row">${btn('backup', 'Guardar cópia')}${btn('csv', 'Exportar para Excel')}${btn('restore', 'Repor cópia')}</div><p class="soft">Os teus dados ficam só neste computador.</p><div>${btn('reset', 'Apagar tudo e começar de novo', 'bad')}</div><input type="file" id="rfile" accept=".json" hidden></section></div></div>`;
  },
};
let boot = false;
const NAV = [['hoje', 'Hoje', 'hoje'], ['plano', 'Plano', 'plan'], ['disciplinas', 'Disciplinas', 'sub'], ['calendario', 'Calendário', 'cal'], ['estatisticas', 'Estatísticas', 'stats'], ['premios', 'Prémios', 'prize']];
function render() {
  const f = document.activeElement?.id, y = $('view').scrollTop, keep = {}; for (const i of document.querySelectorAll('#view [data-f] input')) keep[i.id] = i.value;
  const nb = ([v, l, i]) => `<button data-a="go" data-id="${v}" ${view === v ? 'aria-current="page"' : ''} title="${l}">${I[i]}<span>${l}</span></button>`;
  $('nav').innerHTML = `<b><img src="icon.svg" alt="" width="24" height="24"><span>Timer</span></b>${NAV.map(nb).join('')}<i class="sp"></i>${nb(['definicoes', 'Definições', 'set'])}`;
  $('view').innerHTML = V[view](); $('view').scrollTop = y; for (const i in keep) if ($(i)) $(i).value = keep[i];
  if (f && $(f) && !$('dlg').open) $(f).focus();
  const th = st.set.theme; th === 'auto' ? delete document.documentElement.dataset.theme : document.documentElement.dataset.theme = th; tick();
}
function go(v) { view = v; render(); $('view').scrollTop = 0; }

/* ---------- diálogos e avisos ---------- */
function toast(t, act, fn) { const d = document.createElement('div'); d.className = 'toast'; d.append(t); if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { d.remove(); fn(); }; d.append(b); } $('toasts').append(d); setTimeout(() => d.remove(), act ? 8000 : 5000); }
let onOk, onDel, dcol, pdays, pcur;
function dlg(title, body, ok, del, okTxt = 'Guardar') { onOk = ok; onDel = del; $('dlg').innerHTML = `<form class="form" method="dialog" data-f="dlg"><h2>${title}</h2>${body}<div class="foot">${del ? btn('ddel', 'Apagar', 'bad txt').replace('<button', '<button type="button"') : ''}${btn('dclose', 'Cancelar', 'txt').replace('<button', '<button type="button"')}<button class="btn go">${okTxt}</button></div></form>`; if (!$('dlg').open) $('dlg').showModal(); }
const fld = (n, l, type, v = '', x = '') => `<label>${l}<input id="d-${n}" name="${n}" type="${type}" value="${esc(v)}" ${x}></label>`;
const subSel = (v, l = 'Disciplina') => `<label>${l}<select id="d-s" name="s"><option value="">Sem disciplina</option>${st.subjects.map(s => `<option value="${s.id}" ${s.id === v ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`;
const planEnd = s => { const e = L.exams(st, today()).find(e => e.s === s && e.in > 0); return e ? add(e.date, -1) : add(today(), 13); }; // véspera da próxima avaliação, ou duas semanas
function planHint() {
  const h = $('plhint'); if (!h) return; const k = today(), n = L.lines($('d-topics').value).length + (pcur ? st.tasks.filter(t => t.plan === pcur.id && !t.rev && !t.done).length : 0), a = $('d-from').value, b = $('d-to').value, d = a && b ? L.studyDays(a > k ? a : k, b, pdays).length : 0;
  const lo = Math.floor(n / d), hi = Math.ceil(n / d); h.textContent = !d ? 'Não há dias de estudo entre essas datas.' : !n ? `${d} ${d === 1 ? 'dia' : 'dias'} de estudo.` : `${n} ${n === 1 ? 'tópico' : 'tópicos'} em ${d} ${d === 1 ? 'dia' : 'dias'}: ${n <= d ? 'no máximo 1' : lo === hi ? lo : `${lo} a ${hi}`} por dia.`;
}
const undo = (msg, snap) => { for (const x of document.querySelectorAll('.toast button')) if (x.textContent === 'Anular') x.parentNode.remove(); toast(msg, 'Anular', () => { Object.assign(st, snap); commit(); }); }; // só o último se pode anular
const drop = (list, id, msg) => { const old = st[list]; st[list] = old.filter(x => x.id !== id); undo(msg, { [list]: old }); commit(); };
const put = (list, id, o) => { const x = st[list].find(x => x.id === id); x ? Object.assign(x, o) : st[list].push({ id: uid(), ...o }); commit(); };

async function loadCal(c, text) {
  const now = Date.now(), ev = L.parseIcs(text, now - 60 * 864e5, now + 300 * 864e5); if (!ev.length) throw 'Não encontrei eventos próximos nesse calendário.';
  st.events = st.events.filter(e => e.cal !== c.id).concat(ev.map(e => ({ ...e, cal: c.id }))); c.at = now; if (!st.cals.includes(c)) st.cals.push(c); return ev;
}
async function calSync(c, quiet) { try { await loadCal(c, await inv('fetch_ics', { url: c.url })); if (!quiet) toast('Calendário atualizado.'); commit(); } catch (e) { if (!quiet) toast(String(e)); } }

const A = {
  go: id => go(id), toggle, stop, skip() { st.timer = newTimer({ n: st.timer.n, s: st.timer.s, task: st.timer.task }); inv('disarm'); sync(); commit(); },
  plus5() { st.timer.plan += 5 * MIN; arm(); sync(); commit(); },
  mini: () => inv('toggle_mini', {}).then(sync), subj: setSubject,
  begin(id) { if (st.timer.phase !== 'study') A.skip(); if (st.timer.s !== id) setSubject(id); view = 'hoje'; st.timer.on ? render() : start(); $('view').scrollTop = 0; },
  untask() { st.timer.task = null; commit(); },
  preset(id) { const [a, b] = id.split(',').map(Number); Object.assign(st.set, { study: a, brk: b }); st.timer = newTimer({ s: st.timer.s, task: st.timer.task, n: st.timer.n }); sync(); commit(); },
  free() { st.timer = newTimer({ free: !st.timer.free, s: st.timer.s, task: st.timer.task, n: st.timer.n }); if (st.timer.free) st.timer.plan = 0; sync(); commit(); },
  times() { const s = st.set, n = 'required min="1" max="240"'; dlg('Tempos de estudo e pausa', `<div class="pair">${fld('study', 'Estudo (min)', 'number', s.study, n)}${fld('brk', 'Pausa (min)', 'number', s.brk, n)}${fld('long', 'Pausa longa (min)', 'number', s.long, n)}${fld('every', 'Pausa longa a cada (sessões)', 'number', s.every, 'required min="2" max="12"')}</div>`, f => { for (const k in f) s[k] = +f[k]; A.preset(`${s.study},${s.brk}`); }); },
  newsub: () => A.editsub(null),
  editsub(id) { const s = S(id) || {}; dcol = s.color || COL.find(c => !st.subjects.some(x => x.color === c)) || COL[st.subjects.length % 8]; dlg(id ? 'Editar disciplina' : 'Nova disciplina', `${fld('name', 'Nome', 'text', s.name, 'required maxlength="60" placeholder="Análise Matemática I" autocomplete="off"')}<div><b>Cor</b><div class="sw" style="margin-top:8px">${COL.map((c, i) => `<button type="button" data-a="col" data-id="${c}" style="--c:${c}" aria-pressed="${c === dcol}" aria-label="Cor ${i + 1}"></button>`).join('')}</div></div>${fld('week', 'Objetivo por semana, em horas (opcional)', 'number', s.week || '', 'min="0.5" max="80" step="0.5"')}`,
    f => { const nid = id || uid(), o = { name: f.name.trim(), color: dcol, week: +f.week || 0 }; if (!o.name) return; if (id) Object.assign(s, o); else { st.subjects.push({ id: nid, ...o }); if (!live() && !st.timer.s) st.timer.s = nid; } sync(); commit(); },
    id && (() => { const old = st.subjects, was = st.timer.s; st.subjects = old.filter(x => x.id !== id); if (was === id) st.timer.s = null; undo(`${s.name} apagada. As horas ficam em «Sem disciplina».`, { subjects: old }); sync(); commit(); })); },
  col(id, b) { dcol = id; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); },
  tdone(id) {
    const t = st.tasks.find(t => t.id === id), k = today(), p = st.plans.find(p => p.id === t.plan); t.done = t.done ? null : k; if (t.done && st.timer.task === id) st.timer.task = null;
    if (p?.rev && !t.rev) {
      if (!t.done) st.tasks = st.tasks.filter(x => x.of !== id || x.done);
      else if (!st.tasks.some(x => x.of === id)) L.reviews(k, p).forEach((due, i) => st.tasks.push({ id: uid() + i, s: t.s, text: 'Rever: ' + t.text, due, plan: p.id, rev: i + 1, of: id }));
    }
    if (t.done && p) {
      const g = L.progress(st, p, k), day = st.tasks.filter(x => x.plan && x.due === k);
      if (!t.rev && g.done === g.n) toast(`Plano completo: ${p.name || sName(p.s)}. Bom trabalho.`);
      else if (t.due === k && day.every(x => x.done)) toast('Plano de hoje feito.');
    }
    badges(); commit();
  },
  pwk(n) { plRef = +n ? add(plRef, +n) : today(); render(); },
  dtask: d => A.task(null, null, d),
  pday(w, b) { w = +w; pdays = pdays.includes(w) ? pdays.filter(x => x !== w) : [...pdays, w]; b.setAttribute('aria-pressed', pdays.includes(w)); planHint(); },
  plan(id) {
    const p = pcur = st.plans.find(p => p.id === id), k = today(), rest = goal().rest; pdays = p ? [...p.days] : WK.filter(w => !rest.includes(w)); if (!pdays.length) pdays = [...WK];
    const s0 = st.timer.s || L.exams(st, k).find(e => e.in > 0 && e.s)?.s || st.subjects[0]?.id;
    dlg(p ? 'Editar plano' : 'Novo plano', `${subSel(p ? p.s : s0)}${fld('name', 'Nome (opcional)', 'text', p?.name, 'maxlength="60" placeholder="Preparar o 1.º teste" autocomplete="off"')}<label>${p ? 'Juntar mais tópicos, um por linha (opcional)' : 'O que tens para estudar, um por linha'}<textarea id="d-topics" name="topics" rows="${p ? 3 : 6}" ${p ? '' : 'required'} placeholder="Capítulo 1: Coração\nCapítulo 2: Vasos\nFicha 3"></textarea></label>
      <div class="pair">${fld('from', 'Começar', 'date', p ? p.from : k, 'required')}${fld('to', 'Acabar', 'date', p ? p.to : planEnd(s0), 'required')}</div><div><b>Dias de estudo</b><div class="dow" style="margin-top:8px">${WK.map(w => `<button type="button" data-a="pday" data-id="${w}" aria-pressed="${pdays.includes(w)}">${DN[w]}</button>`).join('')}</div></div>
      <label class="chk"><input type="checkbox" name="rev" id="d-rev" ${!p || p.rev ? 'checked' : ''}>Marcar revisões 1, 7 e 30 dias depois de cada tópico</label><p class="soft" id="plhint" aria-live="polite"></p>`,
      f => {
        const o = { id: p?.id || uid(), s: f.s || null, name: f.name.trim(), from: f.from, to: f.to, days: pdays, rev: !!f.rev }, add = L.lines(f.topics).map((text, i) => ({ id: uid() + i, s: o.s, text, due: '', plan: o.id }));
        if (!p && !add.length) { toast('Escreve pelo menos um tópico.'); return false; }
        const old = st.tasks.map(t => t.plan === o.id ? { ...t, s: o.s } : t), same = p && !add.length && p.from === o.from && p.to === o.to && [...p.days].sort().join() === [...o.days].sort().join();
        const ts = same ? old : L.respread([...old, ...add], o, today()); if (!ts) { toast('Não há dias de estudo entre essas datas.'); return false; }
        st.tasks = ts; st.plans = p ? st.plans.map(x => x.id === o.id ? o : x) : [...st.plans, o]; if (!p) plRef = o.from > today() ? o.from : today(); commit();
      }, p && (() => { const snap = { plans: st.plans, tasks: st.tasks }; st.plans = st.plans.filter(x => x.id !== id); st.tasks = st.tasks.filter(t => t.plan !== id); undo('Plano apagado.', snap); commit(); }), p ? 'Guardar' : 'Criar plano'); planHint();
  },
  respread() {
    const snap = { tasks: st.tasks }, k = today(), ended = [];
    for (const p of st.plans) if (L.progress(st, p, k).late) { const ts = L.respread(st.tasks, p, k); ts ? st.tasks = ts : ended.push(p); }
    if (st.tasks !== snap.tasks) undo('Plano reorganizado.', snap); commit();
    if (ended.length) { A.plan(ended[0].id); toast('Este plano já acabou. Escolhe uma nova data para o que falta.'); }
  },
  task(id, _, day) { const t = st.tasks.find(t => t.id === id); dlg(t ? 'Editar tarefa' : 'Nova tarefa', `${fld('text', 'O que tens para fazer?', 'text', t?.text, 'required maxlength="200" autocomplete="off"')}<div class="pair">${subSel(t ? t.s : st.timer.s)}${fld('due', 'Até (opcional)', 'date', t ? t.due : day)}</div>${t && !t.done ? '<label class="chk"><input type="checkbox" name="now" id="d-now">Trabalhar nisto agora</label>' : ''}`, f => { put('tasks', id, { text: f.text.trim(), s: f.s || null, due: f.due }); if (f.now) { if (st.timer.s !== t.s) setSubject(t.s); st.timer.task = id; go('hoje'); save(); } }, t && (() => drop('tasks', id, 'Tarefa apagada.'))); },
  exam(id) { const e = L.exams(st, today()).find(e => e.id === id);
    if (e?.imported) return A.evt(id);
    dlg(e ? 'Editar avaliação' : 'Nova avaliação', `${fld('title', 'Nome', 'text', e?.title, 'required maxlength="100" placeholder="1.º teste" autocomplete="off"')}${subSel(e ? e.s : st.timer.s)}<div class="pair">${fld('date', 'Dia', 'date', e?.date, 'required')}${fld('time', 'Hora (opcional)', 'time', e?.time)}</div>`, f => put('exams', id, { title: f.title.trim(), s: f.s || null, date: f.date, time: f.time }), e && (() => drop('exams', id, 'Avaliação apagada.'))); },
  evt(id) { const e = st.events.find(e => e.id === id); if (!e) return; const u = id.split('|')[0]; dlg(esc(e.title), `<p class="soft">Vem de um calendário ligado: ${dfmt(key(e.start), { weekday: 'long', day: 'numeric', month: 'long' })}. As datas mudam lá.</p>${subSel(L.subjOf(st, e))}`, f => { st.links[u] = f.s || null; commit(); }, e.exam && (() => { const h = st.hidden; st.hidden = [...h, id]; undo('Avaliação escondida.', { hidden: h }); commit(); })); },
  class(id) { const c = st.classes.find(c => c.id === id); dlg(c ? 'Editar aula' : 'Nova aula', `${subSel(c ? c.s : st.timer.s)}<label>Dia da semana<select id="d-day" name="day">${WK.map(w => `<option value="${w}" ${(c ? c.day : 1) === w ? 'selected' : ''}>${DL[w]}</option>`).join('')}</select></label><div class="pair">${fld('from', 'Das', 'time', c?.from || '09:00', 'required')}${fld('to', 'Às', 'time', c?.to || '11:00', 'required')}</div>${fld('room', 'Sala (opcional)', 'text', c?.room, 'maxlength="60" autocomplete="off"')}`, f => { if (f.to <= f.from) { toast('A aula tem de acabar depois de começar.'); return false; } put('classes', id, { s: f.s || null, day: +f.day, from: f.from, to: f.to, room: f.room.trim() }); }, c && (() => drop('classes', id, 'Aula apagada.'))); },
  sess(id) { const s = st.sessions.find(s => s.id === id), d = new Date(s?.start || Date.now() - H); dlg(s ? 'Editar sessão' : 'Juntar estudo à mão', `${subSel(s ? s.s : st.timer.s)}<div class="pair">${fld('date', 'Dia', 'date', key(d), `required max="${today()}"`)}${fld('time', 'Começou às', 'time', pad(d.getHours()) + ':' + pad(d.getMinutes()), 'required')}</div>${fld('min', 'Minutos estudados', 'number', s ? Math.round(s.ms / MIN) : 60, 'required min="1" max="960"')}`,
    f => { const a = L.day(f.date); a.setHours(...f.time.split(':')); const ms = f.min * MIN, was = L.sum(st.sessions, today(), today()); if (+a + ms > Date.now() + MIN) { toast('Essa sessão ainda não acabou: vê a hora e os minutos.'); return false; } st.sessions = st.sessions.filter(x => x.id !== id); for (const p of L.split([[+a, +a + ms]])) st.sessions.push({ id: uid(), s: f.s || null, task: s?.task, ...p }); st.sessions.sort((x, y) => x.start - y.start); earned(was); commit(); }, s && (() => drop('sessions', id, 'Sessão apagada.'))); },
  import() { dlg('Ligar calendário', `<p>Funciona com qualquer calendário iCal: portal da universidade, Moodle, Google ou Outlook. Os títulos com «teste», «exame» ou «entrega» entram como avaliações.</p>${TA ? fld('url', 'Ligação iCal (atualiza sozinha)', 'text', '', 'placeholder="https://…/calendario.ics" autocomplete="off"') : ''}<p class="soft">No Google Calendar está em Definições do calendário, «Endereço secreto no formato iCal».</p><label>Ou um ficheiro .ics<input type="file" id="d-file" name="file" accept=".ics,text/calendar"></label>`, f => { (async () => { try { const file = f.file?.size ? f.file : null, url = (f.url || '').trim(); if (!file && !url) return toast('Cola uma ligação ou escolhe um ficheiro.'); toast('A ler o calendário…'); const c = { id: uid(), url: file ? '' : url, name: file ? file.name : (url.match(/\/\/([^/]+)/)?.[1] || 'Calendário') }, ev = await loadCal(c, file ? await file.text() : await inv('fetch_ics', { url })), n = ev.filter(e => e.exam).length; commit(); toast(`${ev.length} eventos lidos, ${n} ${n === 1 ? 'avaliação' : 'avaliações'}.`); } catch (e) { toast(String(e)); } })(); }, null, 'Ligar'); },
  calsync: id => calSync(st.cals.find(c => c.id === id)), caldel(id) { const o = { cals: st.cals, events: st.events }; st.cals = st.cals.filter(c => c.id !== id); st.events = st.events.filter(e => e.cal !== id); undo('Calendário removido.', o); commit(); },
  wk(n) { wkRef = +n ? add(wkRef, +n) : today(); render(); }, per(p) { per = p; ref = today(); render(); },
  mv(n) { n = +n; const d = L.day(ref); ref = !n ? today() : per === 'dia' ? add(ref, n) : per === 'sem' ? add(ref, 7 * n) : key(new Date(d.getFullYear(), d.getMonth() + n, 1)); if (ref > today()) ref = today(); render(); },
  reward(id) { const r = st.rewards.find(r => r.id === id); dlg(r ? 'Editar recompensa' : 'Nova recompensa', `${fld('name', 'O que ganhas?', 'text', r?.name, 'required maxlength="60" placeholder="Ir ao cinema" autocomplete="off"')}${fld('cost', 'Quantas horas custa?', 'number', r?.cost || 10, 'required min="1" max="500" step="0.5"')}`, f => put('rewards', id, { name: f.name.trim(), cost: +f.cost }), r && (() => drop('rewards', id, 'Recompensa apagada.'))); },
  redeem(id) { const r = st.rewards.find(r => r.id === id), old = st.redeemed; st.redeemed = [...old, { id: uid(), name: r.name, cost: r.cost, at: today() }]; undo(`Recebido: ${r.name}`, { redeemed: old }); commit(); },
  rest(w) { w = +w; const r = goal().rest; setGoal({ rest: r.includes(w) ? r.filter(x => x !== w) : [...r, w] }); commit(); },
  backup: () => out(`timer-copia-${today()}.json`, JSON.stringify(st)),
  csv: () => out(`timer-sessoes-${today()}.csv`, '\ufeffDia;Início;Disciplina;Minutos\r\n' + st.sessions.map(s => [key(s.start), new Date(s.start).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }), '"' + sName(s.s).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&") + '"', Math.round(s.ms / MIN)].join(';')).join('\r\n')),
  restore: () => $('rfile').click(),
  reset() { dlg('Apagar tudo?', '<p>Apaga as disciplinas, as horas, os planos, as tarefas, o calendário e os prémios deste computador. Não dá para anular.</p><p class="soft">Se quiseres guardar alguma coisa, usa antes «Guardar cópia».</p>', () => { inv('disarm'); st = fresh(); st.timer = newTimer(); view = 'hoje'; ref = wkRef = plRef = today(); sync(); commit(); setTimeout(welcome); }, null, 'Apagar tudo'); }, dclose: () => $('dlg').close(), ddel() { $('dlg').close(); onDel(); },
};
const out = async (n, c) => { try { toast(TA ? 'Guardado em ' + await inv('export_file', { name: n, contents: c }) : 'Só no programa.'); } catch (e) { toast('Não consegui guardar: ' + e); } };
function setGoal(o) { const g = { ...goal(), ...o, from: today() }; st.goals = st.goals.filter(x => x.from !== g.from).concat(g); }
function adopt(d) { if (!d || d.v !== 1 || !Array.isArray(d.sessions) || !Array.isArray(d.subjects) || !Array.isArray(d.goals) || !d.goals.length) throw 'Este ficheiro não é uma cópia do Timer.'; const f = fresh(); st = { ...f, ...d, set: { ...f.set, ...d.set } }; for (const x of st.subjects) { const i = OLD.indexOf(x.color); if (i >= 0) x.color = COL[i % 8]; } const t = st.timer ||= newTimer(); if (t.on) { const e = Math.max(t.on, t.seen || t.on); if (e > t.on) t.segs.push([t.on, e]); t.on = null; } }

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.id, b); });
document.addEventListener('submit', e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), t = e.target.dataset; if (t.f === 'dlg') { if (onOk(f) !== false) $('dlg').close(); } else if (t.f === 'qtask' && f.text.trim()) { e.target.reset(); put('tasks', null, { text: f.text.trim(), s: t.id, due: '' }); } });
document.addEventListener('input', planHint);
document.addEventListener('change', async e => {
  const i = e.target, n = i.dataset?.s;
  if (i.id === 'd-s' && $('plhint') && !pcur) { $('d-to').value = planEnd(i.value); return planHint(); }
  if (i.id === 'subj') { if (i.value === '+') { render(); return A.newsub(); } if ((i.value || null) !== st.timer.s) setSubject(i.value || null); return; }
  if (i.id === 'rfile' && i.files[0]) { try { const d = JSON.parse(await i.files[0].text()), old = st; adopt(d); inv('disarm'); toast('Cópia reposta.', 'Anular', () => { st = old; commit(); }); commit(); } catch (x) { toast(typeof x === 'string' ? x : 'Este ficheiro não é uma cópia do Timer.'); } i.value = ''; return; }
  if (!n) return;
  if (n === 'boot') { try { boot = await inv('autostart', { on: i.checked }); } catch (x) { toast('O Windows não deixou: ' + x); } return render(); }
  if (i.type === 'number' && (!i.value || !i.checkValidity())) { i.reportValidity(); return; }
  if (n === 'goal') setGoal({ min: Math.round(i.value * 60) }); else st.set[n] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value || st.set[n];
  if (n === 'study' && !live() && st.timer.phase === 'study' && !st.timer.free) st.timer.plan = st.set.study * MIN; sync(); commit();
});
document.addEventListener('keydown', e => { if (e.code === 'Space' && view === 'hoje' && !$('dlg').open && !/INPUT|SELECT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); } });
if (TA) document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });

function welcome() {
  dlg('Bem-vindo ao Timer', `<p class="soft">Podes mudar tudo mais tarde.</p>${fld('subs', 'As tuas disciplinas, separadas por vírgulas', 'text', '', 'placeholder="Física, Álgebra, Programação" autocomplete="off"')}${fld('h', 'Quantas horas queres estudar por dia?', 'number', 2, 'required min="0.25" max="16" step="0.25"')}`, f => {
    f.subs.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).slice(0, 20).forEach((name, i) => st.subjects.push({ id: uid() + i, name: name.slice(0, 60), color: COL[i % 8], week: 0 })); setGoal({ min: Math.round(f.h * 60) }); st.goals = [{ ...goal(), from: '2000-01-01' }]; st.ready = true; commit();
  }, null, 'Começar');
}
(async () => {
  try { const d = TA ? await inv('load_state') : JSON.parse(localStorage.timer || 'null'); if (d) adopt(d); } catch (e) { toast(`${e} Comecei de novo; o ficheiro antigo ficou guardado.`); }
  st.timer ||= newTimer(); badges(true); render(); if (!st.ready) welcome();
  setInterval(tick, 250); setInterval(remind, 30000); setTimeout(remind, 4000);
  if (TA) {
    const { listen } = TA.event;
    listen('fire', e => finish(e.payload));
    listen('slept', ({ payload: p }) => { if (!st.timer.on) return; if (st.timer.phase === 'study') { pause(Math.max(st.timer.on, p.from)); toast('O PC esteve suspenso: pausei a contagem nessa altura.'); } else A.skip(); });
    listen('cmd', async ({ payload: c }) => {
      if (c === 'toggle') toggle(); else if (c === 'mini-hello') sync();
      else if (c === 'hidden' && !st.sent.tray) { st.sent.tray = 1; save(); inv('notify', { title: 'O Timer continua aberto', body: 'Está junto ao relógio do Windows. Para sair de vez, clica lá com o botão direito.' }); }
      else if (c === 'quit') { if (st.timer.on) pause(); await save(); while (saving) await saving; inv('quit'); }
    });
    inv('autostart', {}).then(v => boot = v).catch(() => {}); sync();
    const all = () => st.cals.filter(c => c.url && Date.now() - c.at > 6 * H).forEach(c => calSync(c, true)); all(); setInterval(all, H);
  }
})();
}
