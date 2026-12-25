import test from 'node:test'; import assert from 'node:assert/strict';
import { Room, GAMES, Oops } from '../public/engine/room.js'; import { think } from '../public/engine/bots.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mk = (n, seed, solo = false) => { let now = 1e6; const r = new Room('TEST', { solo, rand: rng(seed), now: () => now }); r.adv = ms => { now += ms; }; for (let i = 0; i < n; i++) r.join({ id: 'p' + i, name: 'N' + i, av: 'oren' }); return r; };
const act = (r, id, m) => r.act(id, { t: 'game', ...m });
function bot(r, id, R) { // satu langkah acak yang sah
  const v = r.view(id), g = v.g, pick = a => a[Math.floor(R() * a.length)];
  switch (v.game + ':' + g.phase) {
    case 'uno:play': { if (g.vuln && g.vuln !== id && R() < .3) return act(r, id, { a: 'catch' }); if (!g.can.length) return act(r, id, { a: g.drawn !== null ? 'pass' : 'draw' }); if (g.tuduh && R() < .4) return act(r, id, { a: 'tuduh' }); return act(r, id, { a: 'play', i: pick(g.can), color: pick([...'mkhb']), to: pick(g.order.filter(i => i !== id)) }); }
    case 'tod:spin': return act(r, id, { a: 'spin' }); case 'tod:choose': return act(r, id, { a: 'choose', kind: pick(['truth', 'dare']) });
    case 'tod:do': return act(r, id, { a: pick(['done', 'giveup', 'done']) }); case 'tod:judge': return act(r, id, { a: 'vote', v: pick(['ok', 'no']) });
    case 'werewolf:role': case 'undercover:word': return act(r, id, { a: 'ready' });
    case 'werewolf:night': return act(r, id, { a: 'pick', id: pick(g.alive.filter(i => i !== id && g.known[i] !== 'serigala' && i !== g.lastSave)) });
    case 'werewolf:vote': return act(r, id, { a: 'pick', id: pick([...g.alive.filter(i => i !== id), 'skip']) });
    case 'sos:play': return act(r, id, { a: 'put', i: pick(g.cells.map((c, i) => c ? -1 : i).filter(i => i >= 0)), ch: pick(['S', 'O']) });
    case 'catur:play': { const f = pick(Object.keys(g.moves)), to = pick(Object.keys(g.moves[f])); return act(r, id, { a: 'move', from: f, to, promo: pick(['q', 'n']) }); }
    case 'undercover:clue': return act(r, id, { a: 'clue', text: 'petunjuk' }); case 'undercover:guess': return act(r, id, { a: 'guess', text: 'ngasal' });
    case 'undercover:vote': case 'paling:vote': return act(r, id, { a: 'vote', id: pick((g.ulang || g.alive || g.ids).filter(i => i !== id)) });
    default: { const m = think(r, id); if (!m) throw Error('bot bingung ' + v.game + g.phase); return act(r, id, m); }
  }
}
for (const [name, G] of Object.entries(GAMES)) test(`${name}: main acak sampai kelar`, () => {
  for (let seed = 1; seed <= (name === 'catur' ? 6 : 60); seed++) {
    const n = G.min + seed % (Math.min(G.max, 12) - G.min + 1), r = mk(n, seed, seed % 3 === 0), R = rng(seed * 77);
    r.act('p0', { t: 'pick', game: name }); for (const [k, v] of Object.entries(G.opts)) r.act('p0', { t: 'opt', k, v: v[seed % v.length] });
    r.act('p0', { t: 'start' }); let k = 0;
    while (r.game && r.s.phase !== 'end' && k++ < (name === 'uno' ? 9000 : 1500)) {
      for (const p of r.players) JSON.stringify(r.view(p.id)); const need = G.needs(r.s, r.c);
      if (need.length) bot(r, need[Math.floor(R() * need.length)], R); else act(r, 'p0', { a: 'next' });
      if (name === 'tod' && k > 120) break;
    }
    if (name !== 'tod') { assert.equal(r.s.phase, 'end', `${name} seed ${seed} nyangkut di ${r.s.phase}`); assert.ok(r.players.some(p => p.pts > 0)); }
  }
});
for (const [name, G] of Object.entries(GAMES)) test(`${name}: pemain cabut & timer nggak bikin macet`, () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = mk(Math.min(G.max, 7), seed), R = rng(seed); r.act('p0', { t: 'pick', game: name }); r.act('p0', { t: 'start' });
    for (let k = 0; k < 400 && r.game && r.s.phase !== 'end'; k++) {
      const need = G.needs(r.s, r.c), x = R();
      if (x < .04 && r.players.length > 2) r.leave(r.players[Math.floor(R() * r.players.length)].id);
      else if (x < .1) { const p = r.players[Math.floor(R() * r.players.length)]; r.online(p.id, !p.on); }
      else if (x < .3 || !need.length) { r.adv(200000); r.tick(); if (r.game && !G.needs(r.s, r.c).length && ['dawn', 'verdict', 'reveal', 'day', 'result', 'ronde'].includes(r.s.phase) && r.s.ids.includes(r.host)) act(r, r.host, { a: 'next' }); }
      else bot(r, need[0], R);
      for (const p of r.players) JSON.stringify(r.view(p.id)); if (r.players.length) assert.ok(r.get(r.host), 'host hilang');
    }
  }
});
test('rahasia nggak bocor', () => {
  for (let seed = 1; seed < 40; seed++) {
    let r = mk(8, seed); r.act('p0', { t: 'pick', game: 'werewolf' }); r.act('p0', { t: 'start' });
    const w = r.s.ids.filter(i => r.s.role[i] === 'serigala');
    for (const p of r.players) { const g = r.view(p.id).g; assert.deepEqual(Object.keys(g.known).sort(), (w.includes(p.id) ? w : [p.id]).slice().sort()); }
    assert.deepEqual(r.view(null).g.known, {});
    r = mk(8, seed); r.act('p0', { t: 'pick', game: 'undercover' }); r.act('p0', { t: 'start' });
    for (const p of r.players) { const s = JSON.stringify(r.view(p.id).g), own = r.s.role[p.id], o = r.s.word[own === 'warga' ? 'undercover' : 'warga']; assert.ok(!s.includes(`"${o}"`) && !s.includes('undercover"')); }
    r = mk(4, seed); r.act('p0', { t: 'pick', game: 'paling' }); r.act('p0', { t: 'start' }); act(r, 'p1', { a: 'vote', id: 'p2' }); assert.equal(r.view('p0').g.tally, null); assert.equal(r.view('p0').g.mine, undefined);
  }
});
test('Uno: jumlah kartu tetap 108, tangan orang nggak bocor', () => {
  for (let seed = 1; seed < 40; seed++) { const r = mk(2 + seed % 7, seed), R = rng(seed); r.act('p0', { t: 'pick', game: 'uno' }); if (seed % 2) r.act('p0', { t: 'opt', k: 'tumpuk', v: 'nggak boleh (resmi)' }); r.act('p0', { t: 'start' });
    for (let k = 0; k < 300 && r.s.phase !== 'end'; k++) { bot(r, r.s.order[r.s.at], R); const all = [...r.s.deck, ...r.s.pile, ...Object.values(r.s.hand).flat()]; assert.equal(new Set(all.map(x => x.i)).size, 108); assert.equal(all.length, 108); for (const p of r.players) { const g = r.view(p.id).g; assert.ok(g.hand.every(x => r.s.hand[p.id].includes(x) || r.s.hand[p.id].some(q => q.i === x.i))); assert.ok(!('hands' in g) && typeof g.deck === 'number'); } } }
});
test('Uno: tumpuk, skip, balik 2 orang, lupa UNO', () => {
  const r = mk(2, 3); r.act('p0', { t: 'pick', game: 'uno' }); r.act('p0', { t: 'start' }); const s = r.s, [a, b] = s.order, K = (i, c, k) => ({ i: 900 + i, c, k });
  s.pile = [K(0, 'm', '5')]; s.color = 'm'; s.hand[a] = [K(1, 'm', '+2'), K(2, 'm', '+2'), K(3, 'b', '1')]; s.hand[b] = [K(4, 'h', '+2'), K(5, 'h', '9'), K(6, 'k', '3')];
  act(r, a, { a: 'play', i: 901 }); assert.equal(s.stack, 2); assert.throws(() => act(r, b, { a: 'play', i: 905 }), Oops); act(r, b, { a: 'play', i: 904 }); act(r, a, { a: 'play', i: 902 }); assert.equal(s.stack, 6); assert.equal(s.vuln, a);
  act(r, b, { a: 'catch' }); assert.equal(s.hand[a].length, 3); act(r, b, { a: 'draw' }); assert.equal(s.hand[b].length, 8); assert.equal(s.order[s.at], a);
  s.hand[a] = [K(7, 'm', 'balik'), K(8, 'm', 'skip'), K(9, '*', '+4')]; act(r, a, { a: 'play', i: 907 }); assert.equal(s.order[s.at], a); act(r, a, { a: 'uno' }); act(r, a, { a: 'play', i: 908 }); assert.equal(s.vuln, null); assert.throws(() => act(r, a, { a: 'play', i: 909 }), Oops); act(r, a, { a: 'play', i: 909, color: 'b' }); assert.equal(s.winner, a);
});
test('SOS: skor, giliran bonus, dua arah', () => {
  const r = mk(2, 1); r.act('p0', { t: 'pick', game: 'sos' }); r.act('p0', { t: 'start' }); const [a, b] = r.s.order;
  act(r, a, { a: 'put', i: 0, ch: 'S' }); act(r, b, { a: 'put', i: 1, ch: 'O' }); act(r, a, { a: 'put', i: 2, ch: 'S' });
  assert.equal(r.s.score[a], 1); assert.equal(r.s.order[r.s.at], a); assert.throws(() => act(r, b, { a: 'put', i: 5, ch: 'S' }), Oops); assert.throws(() => act(r, a, { a: 'put', i: 0, ch: 'S' }), Oops);
});
test('Catur: skakmat, langkah ilegal, giliran', () => {
  const r = mk(3, 1); r.act('p0', { t: 'pick', game: 'catur' }); r.act('p0', { t: 'start' }); const { w, b } = r.s.side, mv = (p, x) => act(r, p, { a: 'move', from: x.slice(0, 2), to: x.slice(2) });
  assert.throws(() => mv(w, 'e2e5'), Oops); assert.throws(() => mv(b, 'e7e5'), Oops); assert.throws(() => mv('p2', 'e2e4'), Oops);
  mv(w, 'f2f3'); mv(b, 'e7e5'); mv(w, 'g2g4'); mv(b, 'd8h4'); assert.equal(r.s.win, 'b'); assert.equal(r.s.why, 'Skakmat');
});
test('Catur: waktu abis', () => { const r = mk(2, 1); r.act('p0', { t: 'pick', game: 'catur' }); r.act('p0', { t: 'start' }); const { w, b } = r.s.side; act(r, w, { a: 'move', from: 'e2', to: 'e4' }); act(r, b, { a: 'move', from: 'e7', to: 'e5' }); r.adv(600001); assert.ok(r.tick()); assert.equal(r.s.win, 'b'); });
test('cuma host yang ngatur, nama kembar dibedain', () => { const r = mk(2, 1); assert.throws(() => r.act('p1', { t: 'start' }), Oops); assert.throws(() => r.act('p0', { t: 'pick', game: '__proto__' }), Oops); r.join({ id: 'x', name: 'n0', av: '?' }); assert.equal(r.get('x').name, 'n0 2'); });

const mulai = (n, game, o = {}, seed = 3, solo = false) => { const r = mk(n, seed, solo); r.act('p0', { t: 'pick', game }); for (const k in o) r.act('p0', { t: 'opt', k, v: o[k] }); r.act('p0', { t: 'start' }); return r; };
const K = (i, c, k) => ({ i: 900 + i, c, k });
test('Uno: tuduh +4 bohong / jujur, 7-0, nyerobot, skor', () => {
  for (const bohong of [true, false]) { const r = mulai(3, 'uno', { tumpuk: 'nggak boleh (resmi)' }), s = r.s, [a, b, d] = s.order; s.pile = [K(0, 'm', '5')]; s.color = 'm'; s.hand[a] = [K(1, '*', '+4'), K(2, bohong ? 'm' : 'b', '3'), K(3, 'h', '1')];
    act(r, a, { a: 'play', i: 901, color: 'k' }); assert.equal(s.stack, 4); assert.equal(r.view(b).g.tuduh, true); assert.ok(!JSON.stringify(r.view(b)).includes('guilty')); assert.deepEqual(r.view(b).g.can, []); act(r, b, { a: 'tuduh' });
    if (bohong) { assert.equal(s.hand[a].length, 6); assert.equal(s.hand[b].length, 7); assert.equal(s.order[s.at], b); } else { assert.equal(s.hand[b].length, 13); assert.equal(s.order[s.at], d); } }
  let r = mulai(3, 'uno', { tujuh: '7 tukar tangan, 0 muter semua' }), s = r.s, [a, b, d] = s.order; s.pile = [K(0, 'm', '5')]; s.color = 'm'; s.hand[a] = [K(1, 'm', '7'), K(2, 'b', '3')]; s.hand[b] = [K(3, 'm', '0'), K(4, 'h', '1'), K(5, 'h', '2')]; s.hand[d] = [K(6, 'k', '9')];
  assert.throws(() => act(r, a, { a: 'play', i: 901 }), Oops); act(r, a, { a: 'play', i: 901, to: d }); assert.equal(s.hand[a][0].i, 906); assert.equal(s.hand[d][0].i, 902); act(r, b, { a: 'play', i: 903 }); assert.equal(s.hand[d].length, 2); assert.equal(s.hand[a][0].i, 902); assert.equal(s.hand[b][0].i, 906);
  r = mulai(3, 'uno', { skor: 'sampai 200 poin' }); s = r.s; [a, b, d] = s.order; s.pile = [K(0, 'm', '5')]; s.color = 'm'; s.hand[a] = [K(1, 'm', '3'), K(2, 'm', '4')]; s.hand[b] = [K(7, '*', 'warna'), K(8, 'h', 'skip')]; s.hand[d] = [K(3, 'm', '3'), K(4, 'm', '9')];
  act(r, a, { a: 'play', i: 901 }); assert.deepEqual(r.view(d).g.serobot, [903]); assert.deepEqual(r.view(b).g.serobot, []); act(r, d, { a: 'jump', i: 903 }); assert.equal(s.order[s.at], a); act(r, a, { a: 'play', i: 902 }); assert.equal(s.phase, 'ronde'); assert.equal(s.skor[a], 79); act(r, 'p0', { a: 'next' }); assert.equal(s.phase, 'play'); assert.equal(s.hand[a].length, 7);
});
test('Werewolf: penyihir nolong & ngeracun, pemburu nembak', () => {
  const r = mulai(8, 'werewolf'), s = r.s, of = x => s.ids.filter(i => s.role[i] === x); assert.equal(of('serigala').length, 2); const [P] = of('penyihir'), [H] = of('pemburu'), [D] = of('dokter'), W = of('serigala');
  s.ids.forEach(i => act(r, i, { a: 'ready' })); const malam = (mangsa, jaga) => { for (const i of [...s.alive]) act(r, i, { a: 'pick', id: s.role[i] === 'serigala' ? mangsa : i === D ? jaga : s.alive.find(x => x !== i) }); };
  malam(D, W[0]); assert.equal(s.phase, 'sihir'); assert.equal(r.view(P).g.korban, D); assert.equal(r.view(D).g.korban, null); assert.throws(() => act(r, D, { a: 'ramu', kind: 'tolong' }), Oops); act(r, P, { a: 'ramu', kind: 'tolong' }); assert.equal(s.phase, 'dawn'); assert.ok(s.alive.includes(D));
  act(r, 'p0', { a: 'next' }); act(r, 'p0', { a: 'next' }); for (const i of [...s.alive]) act(r, i, { a: 'pick', id: i === H ? 'skip' : H }); assert.equal(s.phase, 'tembak'); assert.equal(Object.keys(r.view(H).g.known).length, 1); act(r, H, { a: 'pick', id: W[0] }); assert.equal(s.phase, 'verdict'); assert.ok(!s.alive.includes(W[0]));
  act(r, 'p0', { a: 'next' }); malam(D, D === s.lastSave ? P : D); if (s.phase === 'sihir') { assert.throws(() => act(r, P, { a: 'ramu', kind: 'tolong' }), Oops); act(r, P, { a: 'ramu', kind: 'racun', id: W[1] }); } assert.equal(s.winner, 'warga');
});
test('Undercover: seri vote ulang, duel, pendendam', () => {
  const r = mulai(5, 'undercover', { bumbu: 'Duel rahasia' }), s = r.s, [x, y] = s.duel; assert.equal(r.view(x).g.rival, y); s.ids.forEach(i => act(r, i, { a: 'ready' })); const cl = () => { while (s.phase === 'clue') act(r, s.turns[s.at], { a: 'clue', text: 'eh' }); }; cl();
  const o = s.ids.filter(i => i !== x && i !== y); act(r, x, { a: 'vote', id: y }); act(r, y, { a: 'vote', id: x }); act(r, o[0], { a: 'vote', id: x }); act(r, o[1], { a: 'vote', id: y }); act(r, o[2], { a: 'vote', id: o[0] }); assert.equal(s.phase, 'clue'); assert.deepEqual([...s.turns].sort(), [x, y].sort()); cl(); assert.throws(() => act(r, x, { a: 'vote', id: o[0] }), Oops);
  act(r, y, { a: 'vote', id: x }); act(r, x, { a: 'vote', id: y }); o.forEach(i => act(r, i, { a: 'vote', id: x })); assert.equal(s.duelHasil.kalah, x);
  const q = mulai(6, 'undercover', { bumbu: 'Pendendam' }), z = q.s; z.ids.forEach(i => act(q, i, { a: 'ready' })); while (z.phase === 'clue') act(q, z.turns[z.at], { a: 'clue', text: 'eh' }); const v = z.dendam; z.ids.forEach(i => act(q, i, { a: 'vote', id: i === v ? z.ids.find(k => k !== v) : v })); assert.equal(z.phase, 'balas'); act(q, v, { a: 'balas', id: z.alive[0] }); assert.equal(z.alive.length, 4);
});
test('Catur: King of the Hill, Three-check, increment, penonton nebak', () => {
  const main = (r, L) => L.split(' ').forEach((x, i) => act(r, r.s.side[i % 2 ? 'b' : 'w'], { a: 'move', from: x.slice(0, 2), to: x.slice(2) }));
  let r = mulai(3, 'catur', { aturan: 'King of the Hill' }); const pen = r.players.find(p => !r.s.ids.includes(p.id)).id; r.act(pen, { t: 'nebak', side: 'w' }); assert.throws(() => r.act(r.s.ids[0], { t: 'nebak', side: 'w' }), Oops); main(r, 'e2e3 a7a6 e1e2 a6a5 e2d3 a5a4 d3d4'); assert.equal(r.s.win, 'w'); assert.equal(r.get(pen).pts, 1);
  r = mulai(2, 'catur', { aturan: 'Three-check' }); main(r, 'e2e4 e7e5 d1h5 b8c6 h5f7'); r = mulai(2, 'catur', { aturan: 'Three-check' }); main(r, 'e2e4 f7f6 d1h5 g7g6 h5g6 h7g6'); assert.equal(r.s.skak.w, 2); 
  r = mulai(2, 'catur', { waktu: '3 menit + 2 detik' }); main(r, 'e2e4 e7e5'); r.adv(5000); act(r, r.s.side.w, { a: 'move', from: 'g1', to: 'f3' }); assert.equal(r.s.clock.w, 177000);
});
test('SOS kilat & Siapa Paling tebak pemilih', () => {
  let r = mulai(2, 'sos', { menang: 'kilat: SOS pertama menang' }); const [a, b] = r.s.order; act(r, a, { a: 'put', i: 0, ch: 'S' }); act(r, b, { a: 'put', i: 1, ch: 'O' }); act(r, a, { a: 'put', i: 2, ch: 'S' }); assert.deepEqual(r.s.winners, [a]); assert.equal(r.s.phase, 'end');
  r = mulai(4, 'paling'); act(r, 'p0', { a: 'vote', id: 'p1' }); act(r, 'p1', { a: 'vote', id: 'p2' }); act(r, 'p2', { a: 'vote', id: 'p1' }); act(r, 'p3', { a: 'vote', id: 'p1' }); assert.equal(r.s.phase, 'tebak'); assert.equal(r.view('p1').g.jatah, 3); assert.equal(r.view('p1').g.tally, null); assert.throws(() => act(r, 'p2', { a: 'tebak', ids: ['p0', 'p1'] }), Oops); act(r, 'p2', { a: 'tebak', ids: ['p1'] }); act(r, 'p1', { a: 'tebak', ids: ['p0', 'p2'] }); assert.equal(r.s.phase, 'reveal'); assert.deepEqual(r.s.skor, { p0: 1, p1: 2, p2: 2, p3: 1 });
});

test('Uno: lanjut sampai sisa satu yang kalah', () => {
  const r = mulai(4, 'uno'), s = r.s, [a, b, d, e] = s.order; s.pile = [K(0, 'm', '5')]; s.color = 'm'; s.hand[a] = [K(1, 'm', '+2')]; s.hand[b] = [K(2, 'k', '1'), K(3, 'k', '2')]; s.hand[d] = [K(4, 'm', 'skip')]; s.hand[e] = [K(5, 'm', '9'), K(6, 'b', '9')];
  act(r, a, { a: 'play', i: 901 }); assert.equal(s.phase, 'play'); assert.deepEqual(s.juara, [a]); assert.equal(s.order[s.at], b); assert.equal(s.stack, 2); assert.throws(() => act(r, a, { a: 'draw' }), Oops); act(r, b, { a: 'draw' }); assert.equal(s.hand[b].length, 4);
  act(r, d, { a: 'play', i: 904 }); assert.deepEqual(s.juara, [a, d]); assert.equal(s.order[s.at], b); assert.equal(r.view(b).g.duel, true); act(r, b, { a: 'draw' }); if (s.drawn !== null) act(r, b, { a: 'pass' });
  act(r, e, { a: 'play', i: 905 }); if (s.order[s.at] === b) { act(r, b, { a: 'draw' }); if (s.drawn !== null) act(r, b, { a: 'pass' }); } act(r, e, { a: 'play', i: 906 }); assert.equal(s.phase, 'end'); assert.equal(s.kalah, b); assert.deepEqual([a, d, e, b].map(i => r.get(i).pts), [3, 2, 1, 0]);
  const q = mulai(3, 'uno'); q.leave(q.s.order[0]); assert.equal(q.s.phase, 'play'); const x = q.s.order[0]; q.leave(x); assert.equal(q.s.phase, 'end'); assert.equal(q.s.kalah, x);
});
