// Čisté výpočty bez DOM. Body, série i levely se vždy počítají z položek, nikde se neukládají,
// takže se po sloučení dat ze dvou zařízení nemohou rozejít.
const P = {
  iso: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  add: (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10),
  diff: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5),
  monday: s => P.add(s, -((new Date(s).getUTCDay() + 6) % 7)),

  // Novější změna položky vyhrává. Smazané položky zůstávají jako {del:1}, jinak by je druhé zařízení vrátilo.
  merge(into, from) {
    let changed = false;
    for (const [id, it] of Object.entries(from || {})) {
      if (!into[id] || it.u > into[id].u) { into[id] = it; changed = true; }
    }
    return changed;
  },

  list: (items, t) => Object.entries(items).filter(([, i]) => i.t === t && !i.del).map(([id, i]) => ({ id, ...i })),

  weekCount(items, habit, day) {
    const mon = P.monday(day);
    let n = 0;
    for (let i = 0; i < 7; i++) if (items[`l:${habit}:${P.add(mon, i)}`]?.v) n++;
    return n;
  },
  logCount: (items, habit) => Object.entries(items).filter(([id, i]) => i.t === 'log' && i.v && id.startsWith(`l:${habit}:`)).length,

  active: (h, day) => (!h.from || h.from <= day) && (!h.to || day <= h.to),
  overdue: (task, today) => !task.done && task.date < today,

  ledger(items, today) {
    const out = [], start = items.set?.start || '0000';
    for (const [id, i] of Object.entries(items)) {
      if (i.del) continue;
      if (i.t === 'task') {
        if (i.done) out.push({ d: i.done, n: i.pts, why: i.title, k: 'earn' });
        if (i.imp) {
          const missed = [...(i.miss || [])];
          if ((i.done || today) > i.date) missed.push(i.date);
          for (const d of missed) if (d >= start) out.push({ d: P.add(d, 1), n: -Math.round(i.pts / 2), why: `Propadlo: ${i.title}`, k: 'loss' });
        }
      } else if (i.t === 'log' && i.v) {
        const [, h, d] = id.split(':');
        out.push({ d, n: i.p, why: items[h]?.title || 'Návyk', k: 'earn' });
      } else if (i.t === 'buy') out.push({ d: i.date, n: -i.cost, why: i.title, k: 'buy' });
    }
    const order = { earn: 0, loss: 1, buy: 2 };
    return out.sort((a, b) => a.d.localeCompare(b.d) || order[a.k] - order[b.k]);
  },

  score(items, today) {
    let xp = 0, bal = 0;
    for (const e of P.ledger(items, today)) {
      if (e.k === 'earn') xp += e.n;
      bal = Math.max(0, bal + e.n); // ztráta nikdy nestáhne body pod nulu
    }
    const level = Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
    const base = 50 * level * (level - 1);
    return { xp, bal, level, into: xp - base, need: 100 * level };
  },

  perDay(items) {
    const c = {};
    for (const [id, i] of Object.entries(items)) {
      if (i.del) continue;
      const d = i.t === 'task' ? i.done : i.t === 'log' && i.v ? id.split(':')[2] : null;
      if (d) c[d] = (c[d] || 0) + 1;
    }
    return c;
  },

  GOAL: 2, FREE: 2, // splněné věci na den, volné dny na měsíc
  streak(items, today) {
    const c = P.perDay(items), days = Object.keys(c).sort();
    const pauses = P.list(items, 'pause'), used = {};
    let n = 0, best = 0;
    if (days.length) for (let d = days[0]; d <= today; d = P.add(d, 1)) {
      if ((c[d] || 0) >= P.GOAL) best = Math.max(best, ++n);
      else if (d === today || pauses.some(p => p.date <= d && d <= p.end)) continue;
      else if (n) {
        const m = d.slice(0, 7);
        if ((used[m] || 0) < P.FREE) used[m] = (used[m] || 0) + 1;
        else n = 0;
      }
    }
    return { n, best, free: P.FREE - (used[today.slice(0, 7)] || 0) };
  },

  // Pravidlo cíle nebo odznaku -> [hotovo, celkem]
  progress(items, r, today) {
    switch (r.k) {
      case 'area': { const t = P.list(items, 'task').filter(x => x.area === r.a); return [t.filter(x => x.done).length, t.length]; }
      case 'task': return [r.ids.filter(id => items[id]?.done).length, r.ids.length];
      case 'log': return [P.logCount(items, r.h), r.n];
      case 'value': return [r.v || 0, r.n || 0];
      case 'streak': return [P.streak(items, today).best, r.n];
      case 'level': return [P.score(items, today).level, r.n];
      case 'tasks': return [P.list(items, 'task').filter(x => x.done).length, r.n];
    }
    return [0, 0];
  },
};
if (typeof module !== 'undefined') module.exports = P;
