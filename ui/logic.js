// Regras puras: datas, sequência, estatísticas, iCal, sugestões. Sem DOM.
const L = (() => {
  const MIN = 60000, H = 3600000;
  const pad = n => String(n).padStart(2, '0');
  const key = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const day = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const add = (k, n) => { const d = day(k); d.setDate(d.getDate() + n); return key(d); };
  const diff = (a, b) => Math.round((day(b) - day(a)) / 86400000);
  const dow = k => day(k).getDay();
  const monday = k => add(k, -((dow(k) + 6) % 7));
  const hm = ms => { const m = Math.floor(ms / MIN), h = Math.floor(m / 60); return h ? h + 'h' + (m % 60 ? ' ' + pad(m % 60) : '') : m + ' min'; };
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  // Parte intervalos de estudo à meia-noite: um registo por dia.
  function split(segs) {
    const out = {};
    for (let [a, b] of segs) while (a < b) {
      const k = key(a), end = Math.min(b, +day(add(k, 1)));
      const o = out[k] ||= { start: a, end, ms: 0 };
      o.ms += end - a; o.end = end; a = end;
    }
    return Object.values(out);
  }
  const perDay = ss => { const o = {}; for (const s of ss) { const k = key(s.start); o[k] = (o[k] || 0) + s.ms; } return o; };
  const sum = (ss, from, to, subj) => ss.reduce((t, s) => { const k = key(s.start); return k >= from && k <= to && (subj === undefined || s.s === subj) ? t + s.ms : t; }, 0);
  const bySubject = (ss, from, to) => { const o = {}; for (const s of ss) { const k = key(s.start); if (k >= from && k <= to) o[s.s || ''] = (o[s.s || ''] || 0) + s.ms; } return o; };

  const goalOn = (goals, k) => { let g = goals[0]; for (const x of goals) if (x.from <= k) g = x; return g; };
  // Sequência de dias com o objetivo cumprido. Descanso não conta nem quebra;
  // cada 7 dias cumpridos dão um dia de reserva (máx. 2), que salva um dia falhado.
  function streak(ss, goals, today) {
    const d = perDay(ss), first = Object.keys(d).sort()[0], days = {};
    let n = 0, best = 0, saves = 0, met = 0;
    if (first) for (let k = first; k <= today; k = add(k, 1)) {
      const g = goalOn(goals, k), ok = (d[k] || 0) >= g.min * MIN;
      if (ok) { n++; met++; days[k] = 'ok'; if (n % 7 === 0 && saves < 2) saves++; }
      else if (k === today) days[k] = 'hoje';
      else if (g.rest.includes(dow(k))) days[k] = 'descanso';
      else if (saves && n) { saves--; days[k] = 'salvo'; }
      else { n = 0; days[k] = 'falhou'; }
      best = Math.max(best, n);
    }
    return { n, best, saves, met, days, today: days[today] === 'ok' };
  }

  /* ---------- iCal ---------- */
  function icsDate(v, params) {
    const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(v); if (!m) return null;
    const [, y, mo, d, h, mi, , z] = m;
    if (h === undefined) return { t: +new Date(+y, mo - 1, +d), all: true };
    if (z) return { t: Date.UTC(+y, mo - 1, +d, +h, +mi) };
    const tz = /TZID="?([^;":]+)/i.exec(params || '')?.[1];
    return { t: tz ? zoned(+y, mo - 1, +d, +h, +mi, tz) : +new Date(+y, mo - 1, +d, +h, +mi) };
  }
  function zoned(y, mo, d, h, mi, tz) {
    try {
      const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      const want = Date.UTC(y, mo, d, h, mi); let t = want;
      for (let i = 0; i < 2; i++) { const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, +x.value])); t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); }
      return t;
    } catch { return +new Date(y, mo, d, h, mi); }
  }
  const EXAM = /\b(testes?|mini-?testes?|exames?|frequencias?|avaliac(ao|oes)|quiz|entregas?|deadline|exams?|midterm|apresentac(ao|oes)|due|is due|termina)\b/;
  function parseIcs(text, from, to) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), raw = []; let e = null, skip = 0;
    for (const l of lines) {
      if (l === 'BEGIN:VEVENT') { e = { ex: [] }; continue; }
      if (!e) continue;
      if (l === 'END:VEVENT') { if (e.start && !skip) raw.push(e); e = null; skip = 0; continue; }
      if (/^BEGIN:/.test(l)) { skip++; continue; } if (/^END:/.test(l)) { skip--; continue; }
      if (skip) continue;
      const m = /^([A-Z-]+)((?:;[^:"]*(?:"[^"]*")?[^:"]*)*):(.*)$/i.exec(l); if (!m) continue;
      const [, k, p, v] = m, txt = () => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
      if (k === 'SUMMARY') e.title = txt(); else if (k === 'LOCATION') e.loc = txt(); else if (k === 'UID') e.uid = v;
      else if (k === 'STATUS') e.status = v; else if (k === 'RRULE') e.rule = Object.fromEntries(v.split(';').map(x => x.split('=')));
      else if (k === 'DTSTART') { const d = icsDate(v, p); if (d) { e.start = d.t; e.all = !!d.all; } }
      else if (k === 'DTEND') e.end = icsDate(v, p)?.t;
      else if (k === 'EXDATE') for (const x of v.split(',')) { const d = icsDate(x, p); if (d) e.ex.push(d.t); }
      else if (k === 'RECURRENCE-ID') e.rid = icsDate(v, p)?.t;
    }
    const moved = new Set(raw.filter(x => x.rid).map(x => x.uid + '|' + x.rid)), out = [];
    const push = (e, t) => {
      if (e.status === 'CANCELLED' || e.ex.includes(t) || (!e.rid && moved.has(e.uid + '|' + t))) return;
      const len = (e.end || e.start) - e.start;
      if (t + len < from || t > to) return;
      out.push({ id: (e.uid || e.title) + '|' + t, title: e.title || 'Sem título', loc: e.loc || '', start: t, end: t + len, all: e.all, exam: EXAM.test(norm(e.title)) });
    };
    for (const e of raw) {
      if (!e.rule || e.rid) { push(e, e.start); continue; }
      const r = e.rule, step = Math.max(1, +r.INTERVAL || 1), until = r.UNTIL ? icsDate(r.UNTIL).t + (r.UNTIL.length === 8 ? 86399999 : 0) : Infinity;
      const names = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], s = new Date(e.start), k0 = key(s), wk0 = monday(k0);
      const by = (r.BYDAY || '').split(',').map(x => names.indexOf(x.slice(-2))).filter(x => x >= 0);
      let n = 0;
      for (let i = 0; i < 3700; i++) {
        const k = add(k0, i), d = day(k); d.setHours(s.getHours(), s.getMinutes()); const t = +d;
        if (t > until || t > to || (r.COUNT && n >= +r.COUNT)) break;
        const w = d.getDay(); let hit = false;
        if (r.FREQ === 'DAILY') hit = i % step === 0 && (!by.length || by.includes(w));
        else if (r.FREQ === 'WEEKLY') hit = (diff(wk0, monday(k)) / 7) % step === 0 && (by.length ? by.includes(w) : w === s.getDay());
        else if (r.FREQ === 'MONTHLY') hit = d.getDate() === s.getDate() && ((d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth()) % step === 0;
        else if (r.FREQ === 'YEARLY') hit = d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
        if (hit) { n++; push(e, t); }
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }
  // Nome da disciplina no título, ou a sigla dela (Análise Matemática II → AM2 / AMII).
  function matchSubject(title, subjects) {
    const t = ' ' + norm(title).replace(/[^a-z0-9]+/g, ' ') + ' '; let best = null, len = 0;
    for (const s of subjects) {
      const n = norm(s.name).replace(/[^a-z0-9]+/g, ' ').trim(); if (!n) continue;
      const w = n.split(' ').filter(x => !/^(de|da|do|das|dos|e|a|o|em|para)$/.test(x)), rom = { i: '1', ii: '2', iii: '3', iv: '4' };
      const last = w[w.length - 1], ini = w.map(x => rom[x] ? '' : x[0]).join('');
      const ab = w.length > 1 ? [ini + (rom[last] ? last : ''), ini + (rom[last] || '')].filter(x => x.length > 1) : [];
      for (const c of [n, ...ab]) if (t.includes(' ' + c + ' ') && c.length > len) { best = s.id; len = c.length; }
    }
    return best;
  }

  // Aulas e eventos do calendário de um dia, em minutos.
  function agenda(st, k) {
    const out = st.classes.filter(c => c.day === dow(k)).map(c => ({ ...c, a: mins(c.from), b: mins(c.to), title: '' }));
    const d0 = +day(k), d1 = +day(add(k, 1));
    for (const e of st.events) if (!e.all && !e.exam && e.start < d1 && e.end > d0)
      out.push({ s: subjOf(st, e), title: e.title, room: e.loc, a: Math.max(0, Math.round((e.start - d0) / MIN)), b: Math.min(1440, Math.round((e.end - d0) / MIN)), ev: e.id });
    return out.sort((x, y) => x.a - y.a);
  }
  const subjOf = (st, e) => { const u = e.id.split('|')[0]; return u in st.links ? st.links[u] : matchSubject(e.title, st.subjects); };
  function exams(st, today) {
    const own = st.exams.map(e => ({ ...e })), imp = st.events.filter(e => e.exam && !st.hidden.includes(e.id)).map(e => ({ id: e.id, s: subjOf(st, e), title: e.title, date: key(e.start), time: e.all ? '' : pad(new Date(e.start).getHours()) + ':' + pad(new Date(e.start).getMinutes()), imported: true }));
    return own.concat(imp).map(e => ({ ...e, in: diff(today, e.date) })).sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  }
  // Próxima janela livre com pelo menos 30 minutos, entre agora e as 22h.
  function free(ag, now) {
    let t = now;
    for (const c of ag) { if (c.b <= t) continue; if (c.a - t >= 30) return { a: t, b: c.a }; t = Math.max(t, c.b); }
    return 1320 - t >= 30 ? { a: t, b: 1320 } : null;
  }
  // O que estudar: avaliação próxima com pouco estudo primeiro; depois objetivos semanais em falta.
  function suggest(st, today) {
    let best = null; const wk = monday(today);
    for (const s of st.subjects) {
      const ex = exams(st, today).find(e => e.s === s.id && e.in >= 0 && e.in <= 21), done = sum(st.sessions, add(today, -13), today, s.id) / H;
      const week = sum(st.sessions, wk, today, s.id) / H, left = s.week ? Math.max(0, s.week - week) : 0;
      const score = (ex ? 40 / (ex.in + 1) + 12 / (done + 1) + (21 - ex.in) / 3 : 0) + left * 1.2;
      if (score > (best?.score || 0)) best = { s: s.id, score, ex, done, left };
    }
    return best;
  }

  /* ---------- plano de estudo ---------- */
  // Dias de estudo entre duas datas, só nos dias da semana escolhidos.
  function studyDays(from, to, days) { const o = []; for (let k = from, i = 0; k <= to && i < 1100; k = add(k, 1), i++) if (days.includes(dow(k))) o.push(k); return o; }
  // Divide n tópicos pelos dias, por ordem e o mais igual possível.
  const spread = (n, ds) => Array.from({ length: n }, (_, i) => ds[Math.floor(i * ds.length / n)]);
  // Revisões 1, 7 e 30 dias depois, no dia de estudo seguinte e nunca depois do fim do plano.
  function reviews(k, p) {
    const o = [];
    for (const n of [1, 7, 30]) { const d = studyDays(add(k, n), p.to, p.days)[0]; if (d && !o.includes(d)) o.push(d); }
    return o;
  }
  const lines = t => t.split(/\r?\n/).map(x => x.replace(/^\s*[-–•*·]+\s+/, '').trim().slice(0, 200)).filter(Boolean).slice(0, 500);
  // Volta a dividir o que falta fazer. Devolve null se já não houver dias.
  function respread(tasks, p, today) {
    const left = tasks.filter(t => t.plan === p.id && !t.rev && !t.done), ds = studyDays(p.from > today ? p.from : today, p.to, p.days);
    if (left.length && !ds.length) return null;
    const due = spread(left.length, ds), at = new Map(left.map((t, i) => [t.id, due[i]]));
    return tasks.map(t => at.has(t.id) ? { ...t, due: at.get(t.id) } : t.plan === p.id && t.rev && !t.done && t.due < today ? { ...t, due: today } : t);
  }
  function progress(st, p, today) {
    const all = st.tasks.filter(t => t.plan === p.id), main = all.filter(t => !t.rev);
    return { n: main.length, done: main.filter(t => t.done).length, late: all.filter(t => !t.done && t.due < today).length };
  }

  const BADGES = [
    ['p1', 'Primeira sessão', 'Acaba a primeira sessão', x => x.count >= 1, x => [x.count, 1]],
    ['h10', '10 horas', 'Estuda 10 horas no total', x => x.h >= 10, x => [x.h, 10]],
    ['h50', '50 horas', 'Estuda 50 horas no total', x => x.h >= 50, x => [x.h, 50]],
    ['h100', '100 horas', 'Estuda 100 horas no total', x => x.h >= 100, x => [x.h, 100]],
    ['h250', '250 horas', 'Estuda 250 horas no total', x => x.h >= 250, x => [x.h, 250]],
    ['s3', 'Três seguidos', '3 dias de objetivo seguidos', x => x.best >= 3, x => [x.best, 3]],
    ['s7', 'Semana inteira', '7 dias de objetivo seguidos', x => x.best >= 7, x => [x.best, 7]],
    ['s30', 'Mês inteiro', '30 dias de objetivo seguidos', x => x.best >= 30, x => [x.best, 30]],
    ['dbl', 'Dose dupla', 'Faz o dobro do objetivo num dia', x => x.ratio >= 2, x => [Math.min(x.ratio, 2), 2]],
    ['var', 'Três disciplinas', 'Estuda 3 disciplinas num só dia', x => x.variety >= 3, x => [x.variety, 3]],
    ['one', 'Especialista', '25 horas numa só disciplina', x => x.top >= 25, x => [x.top, 25]],
    ['tk', 'Lista limpa', 'Conclui 20 tarefas', x => x.tasks >= 20, x => [x.tasks, 20]],
    ['pl', 'Plano cumprido', 'Conclui todos os tópicos de um plano', x => x.plan >= 1, x => [x.plan, 1]],
  ].map(([id, name, how, ok, prog]) => ({ id, name, how, ok, prog }));
  function facts(st, today) {
    const d = perDay(st.sessions), v = {}, sj = {};
    for (const s of st.sessions) { if (s.s) { (v[key(s.start)] ||= new Set()).add(s.s); sj[s.s] = (sj[s.s] || 0) + s.ms; } }
    return {
      count: st.sessions.length, h: st.sessions.reduce((t, s) => t + s.ms, 0) / H, best: streak(st.sessions, st.goals, today).best,
      ratio: Math.max(0, ...Object.entries(d).map(([k, ms]) => ms / (goalOn(st.goals, k).min * MIN))), variety: Math.max(0, ...Object.values(v).map(x => x.size)),
      top: Math.max(0, ...Object.values(sj)) / H, tasks: st.tasks.filter(t => t.done).length,
      plan: Math.max(0, ...(st.plans || []).map(p => { const g = progress(st, p, today); return g.n ? g.done / g.n : 0; })),
    };
  }
  return { MIN, H, pad, key, day, add, diff, dow, monday, hm, mins, norm, split, perDay, sum, bySubject, goalOn, streak, parseIcs, matchSubject, agenda, subjOf, exams, free, suggest, studyDays, spread, reviews, lines, respread, progress, BADGES, facts };
})();
if (typeof module !== 'undefined') module.exports = L;
