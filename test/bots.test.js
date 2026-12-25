import test from 'node:test'; import assert from 'node:assert/strict';
import { Room, GAMES } from '../public/engine/room.js'; import { bestMove } from '../public/engine/chessbot.js'; import { KATA, PETUNJUK } from '../public/engine/content.js'; import { think } from '../public/engine/bots.js';
const mk = (humans, bots, game, solo, brain = f => bestMove(f, 'gampang')) => { let now = 1e6; const r = new Room('T', { solo, local: true, brain, now: () => now }); r.adv = ms => { now += ms; }; for (let i = 0; i < humans; i++) r.join({ id: 'p' + i, name: 'N' + i }); r.act('p0', { t: 'pick', game }); for (let i = 0; i < bots; i++) r.act('p0', { t: 'bot' }); return r; };
async function play(r, max = 6000) { // manusianya dimainin pakai otak bot juga, jadi yang diuji alur & timer
  for (let k = 0; k < max && r.game && r.s.phase !== 'end'; k++) {
    r.adv(700); r.tick(); if (r.game === 'catur') await null; if (!r.game || r.s.phase === 'end') break;
    const h = GAMES[r.game].needs(r.s, r.c).find(i => !r.get(i).bot);
    if (h) { const m = r.game === 'catur' ? { a: 'move', ...bestMove(r.s.game.fen(), 'gampang') } : think(r, h); r.act(h, { t: 'game', ...m }); }
    else if (['dawn', 'verdict', 'reveal', 'result', 'ronde'].includes(r.s.phase) || (r.s.phase === 'day' && !r.queue?.length)) r.act('p0', { t: 'game', a: 'next' });
  }
}
for (const [g, n] of Object.entries({ uno: 3, werewolf: 5, sos: 1, undercover: 4, paling: 3 })) for (const humans of [1, 2]) test(`bot ${g}, ${humans} orang`, async () => { for (let k = 0; k < 15; k++) { const r = mk(humans, n, g, humans > 1); r.lv = ['gampang', 'sedang', 'jago'][k % 3]; for (const [o, v] of Object.entries(GAMES[g].opts)) r.act('p0', { t: 'opt', k: o, v: v[(k + (o === 'skor' ? 0 : 1)) % (o === 'skor' ? 3 : v.length)] }); r.act('p0', { t: 'start' }); await play(r, 12000); assert.equal(r.s?.phase, 'end', r.s?.phase); } });
test('bot TOD muter terus', async () => { const r = mk(1, 2, 'tod', false); r.act('p0', { t: 'start' }); await play(r, 400); assert.ok(r.s.turn > 15); });
test('bot catur gampang vs gampang jalan terus & sah', async () => { const r = mk(1, 1, 'catur', false); r.act('p0', { t: 'opt', k: 'waktu', v: 'tanpa batas' }); r.act('p0', { t: 'start' }); await play(r, 160); assert.ok(r.s.phase === 'end' || r.s.hist.length > 40, 'macet di ' + r.s.hist.length); });
test('bot catur: ambil mat, nggak buang menteri', () => {
  for (const lv of ['sedang', 'jago']) { const m = bestMove('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', lv); assert.equal(m.from + m.to, 'd1d8'); }
  const m = bestMove('rnb1kbnr/pppp1ppp/8/4p1q1/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 3', 'jago'); assert.equal(m.from + m.to, 'c1g5');
});
test('petunjuk lengkap dan nggak nyebut katanya', () => { for (const w of KATA.flat()) { assert.ok(PETUNJUK[w]?.length >= 6, w); for (const p of PETUNJUK[w]) assert.ok(!p.toLowerCase().includes(w.toLowerCase()), w + ':' + p); } });
test('bot diem kalau nggak ada manusia, host nggak pindah ke bot', () => { const r = mk(1, 5, 'werewolf', false); r.act('p0', { t: 'start' }); r.online('p0', false); for (let i = 0; i < 20; i++) { r.adv(3000); r.botTick(r.now()); } assert.equal(r.s.done.length, 0); r.tick(); assert.equal(r.host, 'p0'); r.leave('p0'); assert.equal(r.host, null); });
