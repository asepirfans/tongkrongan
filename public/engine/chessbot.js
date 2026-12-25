// Otak bot catur: alpha-beta + quiescence. Bisa di-import langsung atau jalan sebagai worker (Node & browser).
import { Chess } from '../vendor/chess.js';
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }, MATE = 1e6;
export const LV = { gampang: { depth: 1, ms: 200, noise: 140 }, sedang: { depth: 2, ms: 500, noise: 45 }, jago: { depth: 6, ms: 900, noise: 0 } };
const place = (t, f, r, end) => { // r: 0 = baris sendiri, 7 = baris lawan
  const c = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
  switch (t) { case 'p': return r * r * 1.6 + (f > 1 && f < 6 ? c * 7 : 0); case 'n': return c * 13 - 18; case 'b': return c * 7 - (r === 0 ? 10 : 0); case 'r': return (r === 6 ? 18 : 0) + (f > 2 && f < 5 ? 6 : 0); case 'q': return c * 3; default: return end ? c * 12 : (r === 0 ? 14 : -26 * r) + (f > 5 || f < 3 ? 16 : 0); }
};
const PST = {}; for (const end of [0, 1]) for (const t of 'pnbrqk') PST[t + end] = Array.from({ length: 64 }, (_, i) => VAL[t] + place(t, i % 8, i >> 3, end));
function score(g) {
  const b = g._board; let s = 0, heavy = 0; for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue; } const p = b[i]; if (p && p.type !== 'p' && p.type !== 'k') heavy += VAL[p.type]; }
  const end = heavy < 2700 ? 1 : 0;
  for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue; } const p = b[i]; if (!p) continue; const w = p.color === 'w', v = PST[p.type + end][(w ? 7 - (i >> 4) : i >> 4) * 8 + (i & 7)]; s += w ? v : -v; }
  return g._turn === 'w' ? s : -s;
}
const gain = m => (m.captured ? VAL[m.captured] * 10 - VAL[m.piece] : 0) + (m.promotion ? VAL[m.promotion] : 0);
const gen = (g, cap) => { let l = g._moves({ legal: false }); if (cap) l = l.filter(m => m.captured || m.promotion === 'q'); return l.map(m => [gain(m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]); };
export function bestMove(fen, lv = 'sedang', rand = Math.random) {
  const L = LV[lv] || LV.sedang, g = new Chess(fen), stop = performance.now() + L.ms; let n = 0;
  const late = () => { if ((++n & 255) === 0 && performance.now() > stop) throw late; };
  const quiet = (a, b, d) => { late(); const s = score(g); if (s >= b || !d) return s; if (s > a) a = s; for (const m of gen(g, true)) { const us = g._turn; g._makeMove(m); if (g._isKingAttacked(us)) { g._undoMove(); continue; } const v = -quiet(-b, -a, d - 1); g._undoMove(); if (v >= b) return v; if (v > a) a = v; } return a; };
  const search = (d, a, b, ply) => {
    if (d <= 0) return quiet(a, b, 6); late(); let any = false;
    for (const m of gen(g)) { const us = g._turn; g._makeMove(m); if (g._isKingAttacked(us)) { g._undoMove(); continue; } any = true; const v = -search(d - 1, -b, -a, ply + 1); g._undoMove(); if (v >= b) return v; if (v > a) a = v; }
    return any ? a : g._isKingAttacked(g._turn) ? ply - MATE : 0;
  };
  let root = g._moves().map(m => ({ m, v: 0, j: rand() * L.noise })).sort((a, b) => gain(b.m) - gain(a.m)); if (!root.length) return null; let done = root;
  try {
    for (let d = 1; d <= L.depth; d++) {
      let a = -Infinity; const res = [];
      for (const r of root) { g._makeMove(r.m); const v = -search(d - 1, -Infinity, L.noise ? Infinity : -a, 1); g._undoMove(); res.push({ ...r, v }); if (v > a) a = v; }
      root = res.sort((x, y) => y.v + y.j - x.v - x.j); done = root; if (Math.abs(a) > MATE - 50) break;
    }
  } catch (e) { if (e !== late) throw e; }
  const sq = i => 'abcdefgh'[i & 7] + (8 - (i >> 4)), m = done[0].m; return { from: sq(m.from), to: sq(m.to), promo: m.promotion };
}
