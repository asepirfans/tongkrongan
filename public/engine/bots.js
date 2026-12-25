// Bot: cuma "liat" view() miliknya sendiri, sama kayak pemain manusia. Nggak bisa ngintip peran orang.
import { sos } from './games.js';
import { KATA, PETUNJUK } from './content.js';
export const BOTNAMES = ['Ucup', 'Togar', 'Bejo', 'Ujang', 'Gatot', 'Acong', 'Wawan', 'Jajang', 'Sarimin', 'Bonar', 'Komeng', 'Dadang', 'Tigor', 'Slamet', 'Joko'];
export const IDEAL = { uno: 4, tod: 3, werewolf: 8, sos: 2, catur: 2, undercover: 5, paling: 5 };
const JAWAB = ['Pernah. Dua kali. Jangan tanya lagi.', 'Orangnya ada di sini, tapi gw nggak mau sebut nama.', 'Sumpah itu bukan salah gw, motornya yang mogok.', 'Iya. Dan gw nggak nyesel.', 'Ceritanya panjang, tambahin kopi dulu.', 'Udah lah, itu masa lalu.', 'Bener. Puas lo semua?'];
const AKSI = ['*dikerjain, mukanya datar aja*', '*totalitas, bapak-bapak sebelah sampai nengok*', '*selesai, tapi harga dirinya ketinggalan*', '*setengah hati, tapi tetep dihitung lah*', '*berdiri, gas, duduk lagi kayak nggak ada apa-apa*'];
const TUDUH = ['Gw curiga sama %s, dari tadi diem aja.', '%s senyumnya nggak wajar.', 'Feeling gw sih %s.', 'Semalem gw denger suara dari rumah %s.', '%s kok kayak buru-buru banget nuduh orang?'];
const NGELES = ['Gw warga baik-baik, sumpah.', 'Gw nggak tau apa-apa, tidur nyenyak.', 'Jangan asal usir, pikirin dulu.'];
const low = s => String(s).toLowerCase();
const partner = w => { const p = KATA.find(k => k.includes(w)); return p && p.find(x => x !== w); };

function pickSos(c, g, lv) {
  const s = { n: g.n, cells: [...g.cells] }, empty = s.cells.flatMap((x, i) => x ? [] : [i]);
  const gain = (i, ch) => { s.cells[i] = ch; const n = sos.lines(s, i).length; s.cells[i] = ''; return n; };
  const all = empty.flatMap(i => ['S', 'O'].map(ch => ({ i, ch, n: gain(i, ch) }))), top = Math.max(...all.map(m => m.n));
  if (lv === 'gampang' && c.rand() < .5) return c.pick(all);
  if (top > 0) return c.pick(all.filter(m => m.n === top));
  if (lv === 'gampang') return c.pick(all);
  // jangan ngasih umpan: cek poin terbesar yang bisa diambil lawan setelah langkah ini
  const cand = lv === 'jago' ? all : c.shuffle(all).slice(0, 10); let best = Infinity, out = [];
  for (const m of cand) { s.cells[m.i] = m.ch; let bad = 0; for (const j of empty) if (j !== m.i) bad = Math.max(bad, gain(j, 'S'), gain(j, 'O')); s.cells[m.i] = ''; if (bad < best) { best = bad; out = [m]; } else if (bad === best) out.push(m); }
  return c.pick(out);
}
function suspect(room, id, g) { // pilih yang diusir, dari info sendiri + omongan orang
  const c = room.c, others = g.alive.filter(i => i !== id), foe = others.filter(i => g.known[i] !== 'serigala'), sure = others.find(i => g.intel[i]); if (sure) return sure;
  const pool = foe.filter(i => g.intel[i] !== false), w = Object.fromEntries((pool.length ? pool : foe).map(i => [i, 1 + c.rand()]));
  for (const s of room.says) if (s.id !== id && s.about in w) w[s.about] += s.sure ? 5 : 1.5;
  for (const m of room.chat) if (m.n > room.mark && m.id !== id) for (const i in w) if (m.id !== i && low(m.text).includes(low(room.get(i)?.name))) w[i] += 1.5;
  const top = Math.max(...Object.values(w)); return c.pick(Object.keys(w).filter(i => w[i] > top - .8));
}
function wordVote(room, id, g) {
  const c = room.c, w = {}, mine = g.word && PETUNJUK[g.word], other = g.word && PETUNJUK[partner(g.word)];
  for (const i of g.ulang || g.alive) if (i !== id) w[i] = c.rand() * 1.6;
  if (mine) for (const x of g.clues) if (x.id in w && x.text) { const t = low(x.text); if (mine.some(k => low(k) === t)) w[x.id] -= 1; else if (other.some(k => low(k) === t) || t.includes(low(partner(g.word)))) w[x.id] += 1.6; else if (PETUNJUK._umum.some(k => low(k) === t)) w[x.id] += .9; }
  if (g.rival && g.rival in w) w[g.rival] += .8;
  return Object.keys(w).sort((a, b) => w[b] - w[a])[0];
}
const DELAY = { 'uno:play': 1500, 'tod:choose': 4600, 'tod:do': 4200, 'undercover:clue': 1800 };
export const delay = (room, key) => (DELAY[key] || 900) + room.rand() * 1500;

/** Balikin aksi buat bot, atau undefined kalau masih mikir. */
export function think(room, id, serobot) {
  const c = room.c, v = room.view(id), g = v.g, lv = room.lv;
  switch (v.game + ':' + g.phase) {
    case 'uno:play': {
      const lawan = g.order.filter(i => i !== id).sort((a, b) => g.count[a] - g.count[b])[0]; if (serobot) return { to: lawan }; if (g.tuduh && c.rand() < .3) return { a: 'tuduh' };
      const can = g.hand.filter(x => g.can.includes(x.i)); if (!can.length) return g.drawn !== null ? { a: 'pass' } : { a: 'draw' };
      if (g.hand.length === 2 && !g.said.includes(id) && c.rand() < .8) return { a: 'uno' };
      const n = {}; for (const x of g.hand) if (x.c !== '*') n[x.c] = (n[x.c] || 0) + 1; const L = g.order.length, nx = g.order[(g.at + g.dir + L) % L], gawat = g.count[nx] <= 2;
      const nilai = x => (x.c === '*' ? (gawat ? 9 : x.k === '+4' ? -3 : -2) : (n[x.c] || 0) + (/^\d$/.test(x.k) ? 0 : gawat ? 8 : 1)) + c.rand(), x = can.sort((a, b) => nilai(b) - nilai(a))[0];
      return { a: 'play', i: x.i, to: lawan, color: x.c === '*' ? Object.keys(n).sort((a, b) => n[b] - n[a])[0] || c.pick([...'mkhb']) : undefined };
    }
    case 'tod:spin': return { a: 'spin' };
    case 'tod:choose': return { a: 'choose', kind: c.pick(['truth', 'dare']) };
    case 'tod:do': return c.rand() < .15 ? { a: 'giveup' } : { a: 'done', say: c.pick(g.kind === 'truth' ? JAWAB : AKSI) };
    case 'tod:judge': return { a: 'vote', v: c.rand() < .75 ? 'ok' : 'no' };
    case 'werewolf:role': case 'undercover:word': return { a: 'ready' };
    case 'werewolf:night': {
      const o = g.alive.filter(i => i !== id);
      if (g.role === 'serigala') return { a: 'pick', id: Object.values(g.pack)[0] || c.pick(o.filter(i => g.known[i] !== 'serigala')) };
      if (g.role === 'peramal') { const u = o.filter(i => !(i in g.intel)); return { a: 'pick', id: c.pick(u.length ? u : o) }; }
      if (g.role === 'dokter') return { a: 'pick', id: c.pick(g.alive.filter(i => i !== g.lastSave)) };
      return { a: 'pick', id: c.pick(o) };
    }
    case 'werewolf:sihir': {
      const o = g.alive.filter(i => i !== id); if (g.korban && g.ramuan.tolong && (g.korban === id || c.rand() < .55)) return { a: 'ramu', kind: 'tolong' };
      return g.ramuan.racun && c.rand() < .2 ? { a: 'ramu', kind: 'racun', id: c.pick(o) } : { a: 'ramu', kind: 'skip' };
    }
    case 'werewolf:tembak': return { a: 'pick', id: c.rand() < .8 ? c.pick(g.alive) : 'skip' };
    case 'werewolf:vote': return { a: 'pick', id: suspect(room, id, g) };
    case 'sos:play': { const m = pickSos(c, g, lv); return { a: 'put', i: m.i, ch: m.ch }; }
    case 'undercover:clue': {
      const used = g.clues.map(x => low(x.text)), fresh = l => l.filter(k => !used.includes(low(k)));
      const own = g.word ? fresh(PETUNJUK[g.word]) : [], gen = fresh(PETUNJUK._umum); return { a: 'clue', text: c.pick(own.length ? own : gen.length ? gen : ['sama kayak tadi']) };
    }
    case 'undercover:vote': return { a: 'vote', id: wordVote(room, id, g) };
    case 'undercover:balas': return { a: 'balas', id: c.pick(g.alive) };
    case 'undercover:guess': { // Si Kosong nebak dari petunjuk yang udah keluar
      const pt = {}; for (const x of g.clues) for (const w in PETUNJUK) if (w[0] !== '_' && PETUNJUK[w].some(k => low(k) === low(x.text))) pt[w] = (pt[w] || 0) + 1;
      const t = Math.max(0, ...Object.values(pt)); return { a: 'guess', text: c.pick(t ? Object.keys(pt).filter(w => pt[w] === t) : KATA.flat()) };
    }
    case 'paling:tebak': return { a: 'tebak', ids: c.shuffle(g.ids.filter(i => i !== id)).slice(0, g.jatah) };
    case 'paling:vote': return { a: 'vote', id: c.pick(g.ids.filter(i => i !== id)) };
  }
}
/** Omongan bot waktu debat siang. */
export function talk(room, id) {
  const c = room.c, g = room.view(id).g, others = g.alive.filter(i => i !== id), bad = others.find(i => g.intel[i]), nm = i => room.get(i)?.name || 'dia';
  if (bad) return { id, about: bad, sure: true, text: `Gw peramal! ${nm(bad)} itu serigala, gw liat sendiri.` };
  if (c.rand() < .3) return { id, text: c.pick(NGELES) };
  const pool = others.filter(i => g.known[i] !== 'serigala' && g.intel[i] !== false), t = c.pick(pool.length ? pool : others); return { id, about: t, text: c.pick(TUDUH).replace('%s', nm(t)) };
}
