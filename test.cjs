const P = require('./logic.js'), eq = require('assert').deepStrictEqual;
const log = (o, h, d) => o[`l:${h}:${d}`] = { t: 'log', v: 1, p: 10, u: 1 };
eq(P.add('2027-03-27', 2), '2027-03-29');            // přes změnu času
eq(P.monday('2027-01-03'), '2026-12-28');
eq(P.diff('2027-01-01', '2027-12-31'), 364);
// sloučení
let a = { x: { u: 5, title: 'nové' } };
eq(P.merge(a, { x: { u: 3, title: 'staré' }, y: { u: 1 } }), true); eq(a.x.title, 'nové');
eq(P.merge(a, { x: { u: 5, title: 'jiné' } }), false);
// body a postih
let i = { set: { t: 'set', start: '2027-01-04' }, t1: { t: 'task', title: 'A', date: '2027-01-05', pts: 50, imp: 1 } };
eq(P.score(i, '2027-01-05').bal, 0); eq(P.ledger(i, '2027-01-05').length, 0);
eq(P.ledger(i, '2027-01-06')[0].n, -25); eq(P.score(i, '2027-01-06').bal, 0);
i.t1.done = '2027-01-08'; eq(P.score(i, '2027-01-08').bal, 50); eq(P.score(i, '2027-01-08').xp, 50);
i.t1.done = '2027-01-05'; eq(P.ledger(i, '2027-02-01').length, 1);
i.t0 = { t: 'task', title: 'před startem', date: '2027-01-02', pts: 50, imp: 1 }; eq(P.ledger(i, '2027-02-01').length, 1);
i.t2 = { t: 'task', title: 'přesunuté', date: '2027-03-01', pts: 20, imp: 1, miss: ['2027-01-10'] };
eq(P.ledger(i, '2027-02-01').at(-1).n, -10);
// levely
eq(P.score({}, '2027-01-01').level, 1);
let l = { b: { t: 'task', done: '2027-01-01', date: '2027-01-01', pts: 100 } }; eq(P.score(l, '2027-01-02').level, 2);
// série: volné dny, pauza, dnešek nic nekazí
let s = {}; for (const d of ['04', '05', '08']) { log(s, 'a', `2027-01-${d}`); log(s, 'b', `2027-01-${d}`); }
eq(P.streak(s, '2027-01-09'), { n: 3, best: 3, free: 0 });
eq(P.streak(s, '2027-01-10').n, 0);
s.p = { t: 'pause', date: '2027-01-09', end: '2027-01-20' }; eq(P.streak(s, '2027-01-21').n, 3);
eq(P.weekCount(s, 'a', '2027-01-06'), 3);
eq(P.progress(s, { k: 'log', h: 'a', n: 10 }, '2027-01-09'), [3, 10]);
s['l:a:2027-01-04'].del = 1; s['l:a:2027-01-04'].v = 0; eq(P.logCount(s, 'a'), 2);
console.log('testy OK');
