'use strict';
const KEY = 'plan27', $ = s => document.querySelector(s);
const AREAS = { film: 'Film', skola: 'Maturita', vs: 'Přijímačky', skaut: 'Skaut', yt: 'YouTube', telo: 'Tělo', vztah: 'Vztah', penize: 'Peníze', osobni: 'Osobní' };
const MONTHS = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
const WD = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'], WDL = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
const ICON = {
  today: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', plan: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', rewards: '<rect x="4" y="9" width="16" height="12" rx="2"/><path d="M12 9v12M3 9h18M12 9C8 9 7 3.500 9.500 3.500S12 9 12 9s0-5.500 2.500-5.500S16 9 12 9"/>',
  set: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', prev: '<path d="m14 6-6 6 6 6"/>', next: '<path d="m10 6 6 6-6 6"/>',
};

let S = { items: {}, cal: [], dirty: [], conn: null, last: 0 };
let view = 'today', day = null, area = '', past = false, status = '', installEvt = null, syncing = false, timer;
const today = () => P.iso(new Date());

/* ---------- uložení ---------- */
function load() { try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* poškozená data: začne se prázdné, server je vrátí */ } }
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Telefon nemá místo, změna se neuložila'); }
}
function save(id, patch) {
  const old = S.items[id];
  S.items[id] = { ...old, ...patch, u: Math.max(Date.now(), (old?.u || 0) + 1) };
  if (!S.dirty.includes(id)) S.dirty.push(id);
  if (status === 'Synchronizováno') status = '';
  persist(); render();
  clearTimeout(timer); timer = setTimeout(sync, 2500);
}
const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- synchronizace ---------- */
async function sync() {
  if (!S.conn || syncing) return;
  if (!navigator.onLine) { setStatus('Offline'); return; }
  syncing = true; setStatus('Synchronizuji');
  const sent = Object.fromEntries(S.dirty.map(id => [id, S.items[id]]));
  try {
    // text/plain: Apps Script neumí odpovědět na předběžný dotaz CORS
    const res = await fetch(S.conn.url, { method: 'POST', body: JSON.stringify({ k: S.conn.key, items: sent }) });
    const out = await res.json();
    if (out.error) throw new Error(out.error);
    P.merge(S.items, out.items);
    S.dirty = S.dirty.filter(id => S.items[id].u !== sent[id]?.u && S.items[id].u !== out.items[id]?.u);
    if (Array.isArray(out.cal)) S.cal = out.cal;
    S.last = Date.now(); persist(); status = 'Synchronizováno'; render();
  } catch (e) { setStatus(e.message === 'key' ? 'Špatný klíč' : 'Synchronizace se nepovedla'); }
  syncing = false;
  if (S.dirty.length && status === 'Synchronizováno') { clearTimeout(timer); timer = setTimeout(sync, 2500); }
}
function setStatus(s) { status = s; const el = $('#sync'); if (el) el.textContent = syncText(); }
const syncText = () => !S.conn ? 'Jen v tomto zařízení' : S.dirty.length ? `${status || 'Čeká na odeslání'}: ${S.dirty.length}` : status || 'Připojeno';

function connect(url, key) {
  url = url.trim(); key = key.trim();
  if (!/^https:\/\/script\.google\.com\/[\w./-]+\/exec$/.test(url) || !key) return false;
  S.conn = { url, key }; persist(); sync(); return true;
}
function importData(txt) {
  const d = JSON.parse(txt);
  if (!d.items || !Object.values(d.items).every(i => i && i.t && Number.isFinite(i.u))) throw new Error('format');
  P.merge(S.items, d.items);
  if (Array.isArray(d.cal) && !S.cal.length) S.cal = d.cal;
  S.dirty = Object.keys(S.items); persist(); render(); sync();
}

/* ---------- stavba stránky (vždy přes textContent, nikdy innerHTML s daty) ---------- */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ''));
  return el;
}
const svg = (inner, attrs) => { const t = document.createElement('template'); t.innerHTML = `<svg ${attrs}>${inner}</svg>`; return t.content.firstChild; };
const icon = n => svg(ICON[n], 'class="i" viewBox="0 0 24 24" aria-hidden="true"');
const btn = (label, onclick, cls = '') => h('button', { class: `btn ${cls}`, type: 'button', onclick }, label);
const icoBtn = (n, label, onclick, disabled) => h('button', { class: 'ico', type: 'button', 'aria-label': label, title: label, onclick, disabled }, icon(n));
const num = n => n.toLocaleString('cs-CZ');
const pl = (n, a, b, c) => `${num(n)} ${n === 1 ? a : n > 1 && n < 5 ? b : c}`;
const dm = d => `${+d.slice(8)}. ${+d.slice(5, 7)}.`;
const wd = d => new Date(d).getUTCDay();
const when = d => { const n = P.diff(today(), d); return n === 0 ? 'dnes' : n === 1 ? 'zítra' : n === -1 ? 'včera' : `${WD[wd(d)]} ${dm(d)}`; };
const note = t => (t || '').split(/(https:\/\/[^\s"<>]*[^\s"<>.,;)])/).map((p, i) => {
  if (i % 2 === 0 || !URL.canParse(p)) return p; // poznámky z kalendáře můžou mít rozbitý odkaz
  return h('a', { href: p, target: '_blank', rel: 'noopener' }, p.includes('docs.google.com') ? 'otevřít dokument' : new URL(p).hostname.replace('www.', ''));
});
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }

const calArea = t => /MP Film|Květina/.test(t) ? 'film' : /JAMU|MUNI/.test(t) ? 'vs' : /Lynx|Schůzka|Skaut|SR\)|Ples Kompasu|Ryska/.test(t) ? 'skaut' : /Škola|Maturita|prázdnin|konzultace/i.test(t) ? 'skola' : 'osobni';
function events() {
  return [...S.cal.map(e => ({ title: e.title, date: e.d, end: e.e, time: e.time, note: e.note, area: calArea(e.title), cal: true })),
    ...P.list(S.items, 'event').map(e => ({ ...e, end: e.end || e.date }))].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

/* ---------- akce ---------- */
function toggleTask(t) {
  const before = P.score(S.items, today()).level;
  save(t.id, { done: t.done ? null : day });
  after(t.done ? null : t.pts, before);
}
function toggleHabit(hb) {
  const id = `l:${hb.id}:${day}`, on = !S.items[id]?.v, before = P.score(S.items, today()).level;
  save(id, { t: 'log', v: on ? 1 : 0, p: hb.p });
  after(on ? hb.p : null, before);
}
function after(pts, before) {
  if (!pts) return;
  const now = P.score(S.items, today()).level;
  toast(now > before ? `Level ${now}! +${pts} bodů` : `+${pts} bodů`);
  navigator.vibrate?.(now > before ? [20, 60, 20] : 15);
}

/* ---------- tvary: každá oblast má svůj, červený znamená důležité ---------- */
const SHAPE = {
  film: '<rect x="1" y="1" width="38" height="38" rx="9"/>', skola: '<path d="M2 32V20a18 18 0 0 1 36 0v12a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z"/>',
  vs: '<rect x="6" y="6" width="28" height="28" rx="6" transform="rotate(45 20 20)"/>', skaut: '<path d="M17 1.800a6 6 0 0 1 6 0l11 6.300a6 6 0 0 1 3 5.200v13.400a6 6 0 0 1-3 5.200l-11 6.300a6 6 0 0 1-6 0L6 31.900a6 6 0 0 1-3-5.200V13.300a6 6 0 0 1 3-5.200z"/>',
  yt: '<rect y="6" width="40" height="28" rx="14"/>', telo: '<circle cx="20" cy="20" r="19"/>',
  vztah: '<circle cx="12.500" cy="12.500" r="11.500"/><circle cx="27.500" cy="12.500" r="11.500"/><circle cx="12.500" cy="27.500" r="11.500"/><circle cx="27.500" cy="27.500" r="11.500"/>',
  penize: '<path d="M20 1a19 19 0 1 1 0 38H6a5 5 0 0 1-5-5V20A19 19 0 0 1 20 1z"/>', osobni: '<path d="M7 1h15a17 17 0 0 1 17 17v15a6 6 0 0 1-6 6H18A17 17 0 0 1 1 22V7a6 6 0 0 1 6-6z"/>',
};
const GLYPH = {
  film: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 11 6-3.500v9L15 13"/>', skola: '<path d="M12 8v12M3 5h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6v13h-6a3 3 0 0 0-3 2 3 3 0 0 0-3-2H3z"/>',
  vs: '<path d="M2 9.500 12 5l10 4.500L12 14zM6 11.500V16c3.500 2.700 8.500 2.700 12 0v-4.500"/>', skaut: '<path d="M12 4 3 20h18zM12 12l-4.500 8M12 12l4.500 8"/>', yt: '<path d="M9 7v10l8-5z"/>',
  telo: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>', vztah: '<path d="M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 8a4.200 4.200 0 0 1 8 1.500C20 15 12 20 12 20z"/>',
  penize: '<circle cx="9" cy="9" r="6"/><path d="M15.500 9.500a6 6 0 1 1-6 6"/>', osobni: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
};
const MOON = '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>';
const areaOf = a => SHAPE[a] ? a : 'osobni';
const shape = (a, cls = '') => svg(`<g class="bg">${SHAPE[areaOf(a)]}</g><g class="fg" transform="translate(9.500 9.500) scale(.875)">${GLYPH[areaOf(a)]}</g>`, `class="shape ${cls}" viewBox="0 0 40 40" aria-hidden="true"`);
// Prstenec z teček, kolik je hotovo
function ring(done, of, n = 24) {
  const on = of > 0 ? Math.min(n, Math.floor(n * done / of + 1e-9)) : 0; let c = '';
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n - Math.PI / 2; c += `<circle class="${i < on ? 'on' : ''}" cx="${(50 + 45 * Math.cos(a)).toFixed(2)}" cy="${(50 + 45 * Math.sin(a)).toFixed(2)}" r="${n > 12 ? 2.600 : 4}"/>`; }
  return svg(c, 'class="ring" viewBox="0 0 100 100" aria-hidden="true"');
}

/* ---------- části ---------- */
const lateBy = t => { const n = P.diff(t.date, today()); return n === 1 ? '1 den po termínu' : `${n} ${n < 5 ? 'dny' : 'dní'} po termínu`; };
const daysWord = n => n === 1 ? 'den' : n > 1 && n < 5 ? 'dny' : 'dní';
function taskRow(t, showDate = true) {
  const late = P.overdue(t, today());
  return h('div', { class: `tile row ${t.done ? 'done' : ''}` }, shape(t.area, t.imp && !t.done ? 'red' : ''),
    h('div', { class: 'body' }, h('button', { type: 'button', class: 'body', onclick: () => edit(t) }, h('b', {}, t.title, t.imp && !t.done ? h('span', { class: 'vh' }, ' (důležité)') : '')),
      t.note && !t.done && h('div', { class: 'sec' }, note(t.note)),
      h('div', { class: 'meta' }, late ? h('span', { class: 'tag' }, lateBy(t)) : showDate && h('span', {}, when(t.date)), h('span', {}, AREAS[t.area]), h('span', {}, `+${t.pts}`))),
    h('button', { class: 'tick', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': `Splněno: ${t.title}`, onclick: () => toggleTask(t) }, h('span', {}, icon('check'))));
}
function evRow(e) {
  const range = e.end > e.date ? `do ${dm(e.end)}` : '';
  return h(e.cal ? 'div' : 'button', { class: 'row ev', ...(e.cal ? {} : { type: 'button', onclick: () => edit(e) }) }, shape(e.area, 'line'),
    h('div', { class: 'body' }, h('b', {}, e.title), e.note && h('div', { class: 'sec' }, note(e.note)), (e.time || range) && h('div', { class: 'meta' }, h('span', {}, [e.time, range].filter(Boolean).join(', ')))));
}
const dots = (n, of) => h('span', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : null })));
const opened = new Set();
// Sekce s počtem. Dlouhý seznam se zkrátí a jde rozbalit.
function sect(title, rows, empty, limit = 99) {
  if (!rows.length && !empty) return null;
  const all = opened.has(title), cut = rows.length > limit;
  return h('section', {}, h('h2', {}, title, rows.length ? h('span', { class: 'count' }, rows.length) : ''),
    rows.length ? h('div', { class: 'list' }, cut && !all ? rows.slice(0, limit) : rows) : h('p', { class: 'empty' }, empty),
    cut && h('div', { class: 'btnrow' }, btn(all ? 'Zobrazit méně' : `Zobrazit dalších ${rows.length - limit}`, () => { all ? opened.delete(title) : opened.add(title); render(); })));
}

function yearGrid() {
  const c = P.perDay(S.items), now = today(), imp = new Set(P.list(S.items, 'task').filter(t => t.imp && !t.done).map(t => t.date));
  let s = '';
  for (let m = 0; m < 12; m++) {
    s += `<text x="0" y="${m * 14 + 10}">${m + 1}</text>`;
    for (let d = 1; d <= new Date(2027, m + 1, 0).getDate(); d++) {
      const id = P.iso(new Date(2027, m, d)), n = c[id] || 0, x = 18 + d * 10.5, y = m * 14 + 7;
      // splněný den je bílé kolečko, důležitý termín červený čtverec na špičku
      s += id !== now && id > now && imp.has(id) ? `<rect data-d="${id}" class="dl" x="${x - 3}" y="${y - 3}" width="6" height="6" transform="rotate(45 ${x} ${y})"/>`
        : `<circle data-d="${id}" class="${id === now ? 'now' : n >= P.GOAL ? 'd2' : n ? 'd1' : ''}" cx="${x}" cy="${y}" r="${id === now ? 5 : 4}"/>`;
    }
  }
  const done = Object.keys(c).filter(d => d.startsWith('2027') && c[d] >= P.GOAL).length;
  const el = svg(s, `class="year" viewBox="0 0 350 168" role="img" aria-label="Rok 2027 v tečkách. Splněných dní: ${done}"`);
  el.onclick = e => { const d = e.target.dataset?.d; if (d) openDay(d); };
  return h('section', {}, h('h2', {}, 'Rok 2027', h('span', { class: 'count' }, `splněno ${pl(done, 'den', 'dny', 'dní')}`)), h('div', { class: 'tile pad' }, el,
    h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'c' }), 'splněný den'), h('span', {}, h('i', { class: 'd' }), 'důležitý termín'))));
}
function openDay(d) {
  if (d <= today()) { day = d; go('today'); } else { area = ''; go('plan'); (document.getElementById('d' + d) || [...document.querySelectorAll('.day')].find(e => e.id > 'd' + d))?.scrollIntoView(); }
}
const head = (title, sub, ...btns) => h('header', { class: 'top' }, h('div', {}, h('h1', {}, title), sub), h('div', { class: 'btns' }, ...btns, icoBtn('set', 'Nastavení', settings)));

function hero(t) {
  const n = P.diff(today(), t.date);
  return h('section', { class: 'hero', 'aria-label': 'Teď nejdůležitější' },
    h('div', { class: 'left' }, h('div', { class: 'sub' }, `Teď nejdůležitější, ${AREAS[t.area]}`), h('b', {}, t.title), t.note && h('div', { class: 'sub' }, note(t.note)),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn pri', type: 'button', onclick: () => toggleTask(t) }, `Splněno, +${t.pts} bodů`), h('button', { class: 'btn ghost', type: 'button', onclick: () => edit(t) }, 'Upravit'))),
    h('div', { class: 'disc' }, h('span', { class: 'big' }, Math.abs(n)), h('span', {}, n < 0 ? `${daysWord(-n)} po termínu` : n === 0 ? 'dnes' : `${daysWord(n)} zbývá`)));
}

/* ---------- obrazovky ---------- */
const VIEWS = {
  today() {
    const now = today(), sc = P.score(S.items, now), st = P.streak(S.items, now), tasks = P.list(S.items, 'task').sort((a, b) => a.date.localeCompare(b.date));
    const imps = tasks.filter(t => t.imp && !t.done), focus = day === now ? imps[0] : null, rest = tasks.filter(t => t !== focus);
    const late = rest.filter(t => P.overdue(t, now) && t.date !== day).sort((a, b) => (b.imp || 0) - (a.imp || 0)), due = rest.filter(t => t.date === day || t.done === day);
    const soon = rest.filter(t => !t.done && t.date > day && t.date > now && t.date <= P.add(now, 7));
    const habits = P.list(S.items, 'habit').filter(x => P.active(x, day)), evs = events().filter(e => e.date <= day && day <= e.end);
    const next = imps.filter(t => t !== focus && t.date >= now).slice(0, 4), did = Math.min(P.GOAL, P.perDay(S.items)[day] || 0);
    return [
      head(dm(day), h('p', { class: 'sec' }, `${WDL[wd(day)]}${day === now ? '' : ', prohlížíš minulý den'}, `, h('span', { id: 'sync' }, syncText())),
        icoBtn('prev', 'Předchozí den', () => { day = P.add(day, -1); render(); }), icoBtn('next', 'Další den', () => { day = P.add(day, 1); render(); }, day >= now)),
      h('div', { class: 'cols' },
        h('div', {},
          focus && hero(focus),
          h('div', { class: 'stats' },
            h('div', { class: 'w round' }, ring(did, P.GOAL, 2), h('span', { class: 'big' }, num(st.n)), h('span', { class: 'sec' }, `${daysWord(st.n)} v řadě`)),
            h('div', { class: 'w' }, h('span', { class: 'big' }, num(sc.bal)), h('span', { class: 'sec' }, 'bodů')),
            h('div', { class: 'w round', role: 'progressbar', 'aria-label': 'Do dalšího levelu', 'aria-valuenow': sc.into, 'aria-valuemax': sc.need }, ring(sc.into, sc.need), h('span', { class: 'big' }, sc.level), h('span', { class: 'sec' }, 'level'))),
          h('p', { class: 'sec hint' }, did >= P.GOAL ? 'Dnešek se počítá do série.' : `Do série ${did ? 'chybí ještě jedna věc' : 'potřebuješ splnit dvě věci'}. Volné dny tento měsíc: ${st.free}.`),
          h('section', {}, h('h2', {}, 'Návyky', habits.length ? h('span', { class: 'count' }, `${habits.filter(x => S.items[`l:${x.id}:${day}`]?.v).length} z ${habits.length}`) : ''), habits.length ? h('div', { class: 'habits' }, habits.map(x => {
            const n = P.weekCount(S.items, x.id, day);
            return h('button', { class: 'habit', type: 'button', 'aria-pressed': String(!!S.items[`l:${x.id}:${day}`]?.v), onclick: () => toggleHabit(x) }, h('span', { class: 'orb' }, ring(n, x.per, x.per), svg(/posteli|spán/i.test(x.title) ? MOON : GLYPH[areaOf(x.area)], 'class="i" viewBox="0 0 24 24" aria-hidden="true"')), h('span', { class: 'name' }, x.title), h('span', { class: 'sec' }, `${n} z ${x.per} týdně`));
          })) : h('p', { class: 'empty' }, P.list(S.items, 'habit').some(x => x.from > day) ? `První návyk začíná ${dm(P.list(S.items, 'habit').map(x => x.from).filter(f => f > day).sort()[0])}` : 'Žádné návyky. Přidáš je v Cílech.')),
          sect('Propadlo', late.map(t => taskRow(t)), '', 3),
          sect(day === now ? 'Dnes' : 'Úkoly na den', due.map(t => taskRow(t, false)), soon.length ? 'Na dnešek nic dalšího není. Můžeš si vzít něco z příštích dnů.' : 'Na dnešek nic dalšího není.'),
          sect('Do sedmi dnů', soon.map(t => taskRow(t)), '', 5)),
        h('div', {},
          evs.length ? h('section', {}, h('h2', {}, 'Program'), h('div', { class: 'tile pad evs' }, evs.map(evRow))) : null,
          next.length ? h('section', {}, h('h2', {}, 'Důležité termíny'), h('div', { class: 'deads' }, next.map(t => { const n = P.diff(now, t.date); return h('button', { class: 'tile dead', type: 'button', onclick: () => edit(t) }, h('span', { class: 'topline' }, h('span', { class: 'big' }, n), shape(t.area, 'red')), h('span', {}, t.title), h('span', { class: 'sec' }, n ? `${daysWord(n)}, ${when(t.date)}` : 'dnes')); }))) : null,
          yearGrid())),
      fab('task'),
    ];
  },
  plan() {
    const now = today(), rows = {};
    const push = (d, el) => (rows[d] ||= []).push(el);
    const from = past ? '0000' : now, ok = x => !area || x.area === area;
    events().filter(e => ok(e) && e.end >= from && e.title !== 'Škola').forEach(e => push(e.date < from ? now : e.date, h('div', { class: 'tile evtile' }, evRow(e))));
    P.list(S.items, 'task').filter(t => ok(t) && (t.date >= from || !t.done)).forEach(t => push(!past && t.date < now ? now : t.date, taskRow(t, t.date < now)));
    let m = '';
    const list = Object.keys(rows).sort().map(d => {
      const mo = d.slice(0, 7), headEl = mo !== m && h('h2', { class: 'month' }, `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`); m = mo;
      return [headEl, h('div', { class: `day ${d === now ? 'today' : ''}`, id: 'd' + d }, h('div', { class: 'date' }, h('span', { class: 'big' }, +d.slice(8)), h('span', {}, WD[wd(d)])), h('div', { class: 'list' }, rows[d]))];
    });
    return [head('Plán'), h('div', { class: 'chips' }, [['', 'Všechno'], ...Object.entries(AREAS)].map(([k, v]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(area === k), onclick: () => { area = k; render(); } }, k && shape(k), v))),
      h('div', { class: 'btnrow' }, btn(past ? 'Skrýt minulé' : 'Zobrazit minulé', () => { past = !past; render(); }), btn('Přidat událost', () => edit({ t: 'event', date: now, area: area || 'osobni' }))),
      h('div', { class: 'agenda' }, list.length ? list : h('p', { class: 'empty' }, 'V téhle oblasti nic není.')), fab('task')];
  },
  goals() {
    const now = today(), goals = P.list(S.items, 'goal').sort((a, b) => a.date.localeCompare(b.date));
    return [head('Cíle'), h('div', { class: 'goals' }, goals.map(g => {
        const [a, b] = P.progress(S.items, g.r, now), val = g.r.k === 'value', pct = b > 0 ? Math.min(100, Math.floor(100 * a / b)) : null;
        return h('div', { class: 'tile goal' }, h('div', { class: 'gauge' }, ring(a, b, 20), h('span', { class: 'big' }, pct === null ? '?' : pct), pct === null ? '' : h('span', { class: 'sec' }, '%')),
          h('div', { class: 'body' }, h('button', { type: 'button', onclick: () => edit(g) }, h('b', {}, g.title)), h('div', { class: 'sec' }, val ? `${num(a)}${b ? ` z ${num(b)}` : ''} ${g.r.unit || ''}` : `${a} z ${b}, ${g.note.toLowerCase()}`),
            h('div', { class: 'meta' }, h('span', {}, `do ${dm(g.date)}${g.date.startsWith('2027') ? '' : ' ' + g.date.slice(0, 4)}`)),
            val && h('div', { class: 'btnrow' }, btn('Připsat částku', () => addValue(g)))), shape(g.area));
      })), h('div', { class: 'btnrow' }, btn('Přidat cíl', () => edit({ t: 'goal', date: '2027-12-31', area: 'osobni', note: 'Vlastní cíl', r: { k: 'value', v: 0, n: 10, unit: '' } }))),
      h('section', {}, h('h2', {}, 'Návyky'), h('div', { class: 'list two-col' }, P.list(S.items, 'habit').sort((a, b) => a.from.localeCompare(b.from)).map(x => h('button', { type: 'button', class: 'tile row', onclick: () => edit(x) }, shape(x.area),
        h('span', { class: 'body' }, h('b', {}, x.title), h('span', { class: 'meta' }, h('span', {}, `${x.per}× týdně`), h('span', {}, x.to && x.to < now ? 'skončilo' : x.from > now ? `od ${dm(x.from)}` : x.to ? `do ${dm(x.to)}` : 'pořád'))), h('span', { class: 'count' }, `${P.logCount(S.items, x.id)}×`)))),
        h('div', { class: 'btnrow' }, btn('Přidat návyk', () => edit({ t: 'habit', per: 3, p: 10, from: now, area: 'osobni' }))))];
  },
  rewards() {
    const now = today(), { bal, xp } = P.score(S.items, now), log = P.ledger(S.items, now).reverse().slice(0, 15);
    const shapes = Object.values(SHAPE);
    return [head('Odměny'), h('div', { class: 'cols' }, h('div', {},
      h('div', { class: 'hero bank' }, h('div', { class: 'left' }, h('span', { class: 'huge' }, num(bal)), h('div', { class: 'sub' }, `bodů k utracení. Celkem jsi vydělal ${num(xp)}.`))),
      h('section', {}, h('h2', {}, 'Co si můžeš dopřát'), h('div', { class: 'list' }, P.list(S.items, 'reward').sort((a, b) => a.cost - b.cost).map(r => h('div', { class: 'tile row mid' }, h('div', { class: 'gauge sm' }, ring(bal, r.cost, 12), h('span', {}, `${Math.min(100, Math.floor(100 * bal / r.cost))}%`)),
          h('button', { type: 'button', class: 'body', onclick: () => edit(r) }, h('b', {}, r.title), h('span', { class: 'meta' }, h('span', {}, r.cost > bal ? `${num(r.cost)} bodů, chybí ${num(r.cost - bal)}` : `${num(r.cost)} bodů`))),
          r.cost <= bal && h('button', { class: 'btn pri', type: 'button', onclick: () => ask(`Vzít si „${r.title}“ za ${num(r.cost)} bodů?`, 'Vzít si', () => { save(newId(), { t: 'buy', title: r.title, cost: r.cost, date: now }); toast('Užij si to'); }) }, 'Vzít si')))),
        h('div', { class: 'btnrow' }, btn('Přidat odměnu', () => edit({ t: 'reward', cost: 300 }))))),
      h('div', {}, h('section', {}, h('h2', {}, 'Odznaky'), h('div', { class: 'badges' }, P.list(S.items, 'badge').map((b, i) => { const [a, n] = P.progress(S.items, b.r, now), on = a >= n; return h('div', { class: `badge ${on ? 'on' : ''}` }, h('span', { class: 'medal' }, svg(`<g class="bg">${shapes[i % shapes.length]}</g>`, 'class="shape" viewBox="0 0 40 40" aria-hidden="true"'), h('span', { class: 'pct' }, on ? icon('check') : `${Math.floor(100 * a / n)}%`)), h('span', {}, b.title), h('span', { class: 'sec' }, on ? 'máš ho' : `${a} z ${n}`)); }))),
        h('section', {}, h('h2', {}, 'Poslední pohyby'), log.length ? h('div', { class: 'tile pad evs' }, log.map(e => h('div', { class: 'row' }, h('span', { class: 'body' }, e.why, h('span', { class: 'meta' }, h('span', {}, when(e.d)))), h('span', { class: e.k === 'loss' ? 'tag' : 'count' }, `${e.n > 0 ? '+' : '−'}${num(Math.abs(e.n))}`)))) : h('p', { class: 'empty' }, 'Zatím nic. První body dostaneš za první splněný úkol.'))))];
  },
};
const fab = t => h('button', { class: 'fab', type: 'button', 'aria-label': 'Přidat úkol', title: 'Přidat úkol', onclick: () => edit({ t, date: day >= today() ? day : today(), pts: 20, area: area || 'osobni' }) }, icon('plus'));

/* ---------- dialogy ---------- */
const dlg = $('#dlg');
function show(...kids) { dlg.replaceChildren(...kids.flat(9).filter(Boolean)); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
function ask(text, yes, fn) { show(h('h2', {}, text), h('div', { class: 'btnrow' }, btn(yes, () => { dlg.close(); fn(); }, 'pri'), btn('Zpět', () => dlg.close()))); }

const FIELDS = {
  task: ['Úkol', ['title', 'Co', 'text'], ['date', 'Do kdy', 'date'], ['area', 'Oblast', 'area'], ['pts', 'Body', 'number'], ['imp', 'Důležité, když propadne, ztratím půlku bodů', 'check'], ['note', 'Poznámka', 'area2']],
  event: ['Událost', ['title', 'Co', 'text'], ['date', 'Od', 'date'], ['end', 'Do (nepovinné)', 'date?'], ['time', 'Čas (nepovinné)', 'text?'], ['area', 'Oblast', 'area'], ['note', 'Poznámka', 'area2']],
  habit: ['Návyk', ['title', 'Co', 'text'], ['per', 'Kolikrát týdně (1–7)', 'number', 7], ['p', 'Body', 'number'], ['from', 'Od', 'date'], ['to', 'Do (nepovinné)', 'date?'], ['area', 'Oblast', 'area']],
  reward: ['Odměna', ['title', 'Co', 'text'], ['cost', 'Cena v bodech', 'number']],
  goal: ['Cíl', ['title', 'Co', 'text'], ['date', 'Do kdy', 'date'], ['note', 'Poznámka', 'text?']],
  pause: ['Pauza série', ['title', 'Proč', 'text'], ['date', 'Od', 'date'], ['end', 'Do', 'date']],
};
function edit(x) {
  const [name, ...fields] = FIELDS[x.t], isVal = x.t === 'goal' && x.r.k === 'value';
  if (isVal) fields.push(['n', 'Cílová hodnota', 'number'], ['unit', 'Jednotka (nepovinné)', 'text?']);
  const form = h('form', { method: 'dialog' }, h('h2', {}, x.id ? name : `Přidat: ${name.toLowerCase()}`), fields.map(([k, lab, ty, max]) => {
    const v = isVal && (k === 'n' || k === 'unit') ? x.r[k] : x[k], req = !ty.endsWith('?') && ty !== 'area2';
    if (ty === 'check') { const c = h('input', { type: 'checkbox', name: k }); c.checked = !!v; return h('label', { class: 'check' }, c, lab); }
    if (ty === 'area') return h('label', {}, lab, h('select', { name: k }, Object.entries(AREAS).map(([a, t]) => h('option', { value: a, selected: a === v }, t))));
    if (ty === 'area2') { const t = h('textarea', { name: k, maxlength: 1500 }); t.value = v || ''; return h('label', {}, lab, t); }
    return h('label', {}, lab, h('input', { name: k, type: ty.replace('?', ''), value: v ?? '', required: req, maxlength: ty.startsWith('text') ? 160 : null, min: ty === 'number' ? (isVal ? 0 : 1) : null, max: ty === 'number' ? max || 9999999 : null }));
  }), h('div', { class: 'btnrow' }, h('button', { class: 'btn pri', type: 'submit' }, 'Uložit'), btn('Zavřít', () => dlg.close()), x.id && btn('Smazat', () => ask(`Smazat „${x.title}“?`, 'Smazat', () => { save(x.id, { del: 1 }); toast('Smazáno'); }))));
  form.onsubmit = () => {
    const f = new FormData(form), out = {};
    for (const [k, , ty] of fields) out[k] = ty === 'number' ? Math.round(+f.get(k)) : ty === 'check' ? (f.has(k) ? 1 : 0) : String(f.get(k)).trim();
    if (out.end && out.end < out.date) out.end = out.date;
    if (isVal) { out.r = { ...x.r, n: out.n, unit: out.unit }; delete out.n; delete out.unit; }
    // Přesunutí propadlého důležitého úkolu postih nesmaže.
    if (x.id && x.t === 'task' && x.imp && P.overdue(x, today()) && out.date !== x.date) out.miss = [...(x.miss || []), x.date];
    const { id, cal, ...rest } = x;
    save(id || newId(), id ? out : { ...rest, ...out });
    toast('Uloženo');
  };
  show(form); if (!x.id) form.elements.title.focus();
}
function addValue(g) {
  const form = h('form', { method: 'dialog' }, h('h2', {}, g.title), h('label', {}, `Kolik připsat${g.r.unit ? ` (${g.r.unit})` : ''}`, h('input', { name: 'v', type: 'number', required: true, step: 'any' })), h('p', { class: 'sec', style: 'margin-top:8px' }, 'Zápornou částkou odečteš.'), h('div', { class: 'btnrow' }, h('button', { class: 'btn pri', type: 'submit' }, 'Připsat'), btn('Zavřít', () => dlg.close())));
  form.onsubmit = () => save(g.id, { r: { ...S.items[g.id].r, v: Math.max(0, (S.items[g.id].r.v || 0) + (+form.elements.v.value || 0)) } });
  show(form);
}
const connForm = () => {
  const f = h('form', {}, h('label', {}, 'Adresa skriptu', h('input', { name: 'url', type: 'url', required: true, autocomplete: 'off', placeholder: 'https://script.google.com/…/exec', value: S.conn?.url })), h('label', {}, 'Klíč', h('input', { name: 'key', required: true, autocomplete: 'off', value: S.conn?.key })), h('div', { class: 'btnrow' }, h('button', { class: 'btn pri', type: 'submit' }, 'Připojit')));
  f.onsubmit = e => { e.preventDefault(); if (connect(f.elements.url.value, f.elements.key.value)) { dlg.close(); toast('Připojuji'); render(); } else toast('Adresa musí začínat https://script.google.com a končit /exec'); };
  return f;
};
const fileBtn = label => { const inp = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { try { importData(await inp.files[0].text()); dlg.close(); toast('Načteno'); } catch { toast('Tenhle soubor nejde načíst'); } } }); return h('span', {}, inp, btn(label, () => inp.click())); };
function exportData() {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ items: S.items, cal: S.cal })], { type: 'application/json' })), download: `plan-2027-zaloha-${today()}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
function settings() {
  show(h('h2', {}, 'Nastavení'),
    installEvt && btn('Nainstalovat do telefonu', () => { installEvt.prompt(); installEvt = null; dlg.close(); }, 'pri'),
    h('h3', {}, 'Synchronizace'), h('p', { class: 'sec' }, syncText()), S.last ? h('p', { class: 'sec' }, `Naposledy ${new Date(S.last).toLocaleString('cs-CZ')}`) : '',
    S.conn ? h('div', { class: 'btnrow' }, btn('Synchronizovat', () => { dlg.close(); sync(); }, 'pri'), btn('Odkaz pro další zařízení', async () => {
      const link = `${location.href.split('#')[0]}#s=${btoa(S.conn.url + '|' + S.conn.key)}`;
      try { await navigator.clipboard.writeText(link); toast('Zkopírováno. Odkaz nikomu nedávej'); } catch { prompt('Zkopíruj odkaz a nikomu ho nedávej', link); }
    }), btn('Odpojit', () => ask('Odpojit synchronizaci? Data v zařízení zůstanou.', 'Odpojit', () => { S.conn = null; persist(); render(); }))) : connForm(),
    h('h3', {}, 'Jak se počítá'), h('p', { class: 'sec' }, 'Den se počítá do série, když splníš aspoň dvě věci. Každý měsíc máš dva volné dny, použijí se samy. Když propadne důležitý úkol, ztratíš půlku jeho bodů. Level neklesá.'),
    h('h3', {}, 'Pauzy, kdy se série nepřeruší'), P.list(S.items, 'pause').sort((a, b) => a.date.localeCompare(b.date)).map(p => h('button', { type: 'button', class: 'row', onclick: () => edit(p) }, h('span', { class: 'body' }, p.title), h('span', { class: 'sec' }, `${dm(p.date)} – ${dm(p.end)}`))), btn('Přidat pauzu', () => edit({ t: 'pause', date: today(), end: today() })),
    h('h3', {}, 'Data'), h('div', { class: 'btnrow', style: 'margin-top:8px' }, btn('Uložit zálohu', exportData), fileBtn('Načíst soubor')),
    h('div', { class: 'btnrow' }, btn('Zavřít', () => dlg.close())));
}
const startView = () => h('div', { class: 'start' }, h('h1', {}, 'Plán 2027'), h('p', { class: 'sec', style: 'margin-top:16px' }, 'Zatím tu nic není. Načti soubor s plánem, nebo připoj svůj Google skript.'), h('div', { class: 'btnrow' }, fileBtn('Načíst soubor s plánem'), btn('Začít s prázdným', () => save('set', { t: 'set', start: today() }))), h('h2', {}, 'Připojit skript'), connForm());

/* ---------- vykreslení ---------- */
function go(v) { view = v; render(); scrollTo(0, 0); }
function render() {
  if (!day) day = today();
  const blank = !Object.keys(S.items).length, act = document.activeElement?.getAttribute?.('aria-label');
  $('#nav').hidden = blank; $('#nav').style.display = blank ? 'none' : '';
  $('#nav').replaceChildren(...[['today', 'Dnes'], ['plan', 'Plán'], ['goals', 'Cíle'], ['rewards', 'Odměny']].map(([k, t]) => h('button', { type: 'button', 'aria-current': view === k && 'page', onclick: () => { if (k === 'today') day = today(); go(k); } }, icon(k), t)));
  $('#main').replaceChildren(...[blank ? startView() : VIEWS[view]()].flat(9).filter(x => x));
  if (act) [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === act)?.focus({ preventScroll: true });
}

load();
const m = location.hash.match(/^#s=([\w+/=]+)$/);
if (m) { try { connect(...atob(m[1]).split('|')); } catch { /* neplatný odkaz se ignoruje */ } history.replaceState(null, '', location.pathname); }
render(); sync();
navigator.storage?.persist?.();
addEventListener('online', sync);
addEventListener('offline', () => setStatus('Offline'));
addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });
let shown = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.dirty.length) sync(); return; } if (today() !== shown) { shown = today(); day = shown; } if (!dlg.open) render(); sync(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
