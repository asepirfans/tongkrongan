// Aturan keenam game. Murni logika: tanpa DOM, tanpa jaringan.
// Tiap game: start(c,ids,opts) -> state, act(c,s,pid,m), needs(s) -> siapa yang ditunggu, view(c,s,pid) -> data yang BOLEH dilihat pid.
import { Chess } from '../vendor/chess.js';
import { TOD, HUKUMAN, PALING, KATA } from './content.js';

export class Oops extends Error {}
const must = (ok, msg) => { if (!ok) throw new Oops(msg); };
const count = votes => { const t = {}; for (const v of Object.values(votes)) if (v) t[v] = (t[v] || 0) + 1; return t; };
const leaders = t => { const m = Math.max(0, ...Object.values(t)); return m ? Object.keys(t).filter(k => t[k] === m) : []; };
const drawFrom = (c, s, key, list) => { // tanpa pengulangan sampai habis
  s.used[key] ||= []; if (s.used[key].length >= list.length) s.used[key] = [];
  const left = list.filter(x => !s.used[key].includes(x)), x = c.pick(left); s.used[key].push(x); return x;
};

const tod = {
  min: 2, max: 16, dropIn: true, opts: { level: ['makin lama makin nekat', 'campur', 'santai', 'receh', 'nekat'] },
  start: (c, ids, o) => ({ ids, level: o.level, phase: 'spin', spinner: ids[0], victim: null, turn: 0, votes: {}, used: {} }),
  prompt(c, s) { const L = ['santai', 'receh', 'nekat'], lv = s.level === 'campur' ? c.pick(L) : s.level.startsWith('makin') ? L[Math.min(2, Math.floor((s.turn - 1) / Math.max(3, s.ids.length)))] : s.level; s.pedas = L.indexOf(lv) + 1; s.text = drawFrom(c, s, lv + s.kind, TOD[lv][s.kind]); },
  judge(c, s) {
    const v = Object.values(s.votes), ok = v.filter(x => x === 'ok').length; s.pass = !v.length || ok * 2 >= v.length;
    s.phase = 'result'; s.until = null;
    if (s.pass) { s.pts = s.kind === 'dare' ? 2 : 1; c.award(s.victim, s.pts); } else s.penalty = drawFrom(c, s, 'h', HUKUMAN);
  },
  act(c, s, pid, m) {
    if (m.a === 'spin') {
      must(s.phase === 'spin' && pid === s.spinner, 'Bukan giliran lo muter botol');
      const pool = s.ids.filter(i => i !== s.victim && c.online(i)); s.victim = c.pick(pool.length ? pool : s.ids);
      s.turn++; s.turns = 4 + Math.floor(c.rand() * 3); s.spunAt = c.now(); s.phase = 'choose'; s.votes = {}; s.say = s.kind = s.text = s.penalty = null; s.swaps = 2;
    } else if (m.a === 'choose') {
      must(s.phase === 'choose' && pid === s.victim, 'Yang kena botol yang milih'); must(['truth', 'dare'].includes(m.kind), 'Pilih truth atau dare');
      s.kind = m.kind; s.phase = 'do'; tod.prompt(c, s);
    } else if (m.a === 'swap') { must(s.phase === 'do' && pid === s.victim && s.swaps > 0, 'Jatah ganti udah abis'); s.swaps--; tod.prompt(c, s);
    } else if (m.a === 'write') { const t = String(m.text || '').trim().slice(0, 160); must(s.phase === 'do' && pid !== s.victim && t, 'Belum bisa nulis tantangan'); s.text = t; s.by = pid; s.swaps = 0;
    } else if (m.a === 'done') { must(s.phase === 'do' && pid === s.victim, 'Tunggu yang kena botol'); s.phase = 'judge'; s.until = c.timer(30); s.say = c.isBot(pid) ? m.say : null;
    } else if (m.a === 'giveup') { must(s.phase === 'do' && pid === s.victim, 'Tunggu yang kena botol'); s.votes = { [pid]: 'no' }; tod.judge(c, s);
    } else if (m.a === 'vote') {
      must(s.phase === 'judge' && pid !== s.victim, 'Yang lain yang nilai'); s.votes[pid] = m.v === 'ok' ? 'ok' : 'no';
      if (c.solo || !tod.needs(s, c).length) tod.judge(c, s);
    } else if (m.a === 'next') { must(s.phase === 'result', 'Belum selesai'); s.phase = 'spin'; s.spinner = s.victim; s.by = null; }
    else must(false, 'Aksi nggak dikenal');
  },
  tick(c, s) { if (s.phase === 'judge') tod.judge(c, s); },
  needs: (s, c) => s.phase === 'spin' ? [s.spinner] : s.phase === 'choose' || s.phase === 'do' ? [s.victim] : s.phase === 'judge' ? s.ids.filter(i => i !== s.victim && !s.votes[i] && c.online(i) && !(c.solo && c.isBot(i))) : [],
  left(c, s, pid) {
    s.ids = s.ids.filter(i => i !== pid); if (s.ids.length < 2) return c.end();
    if (s.spinner === pid) s.spinner = c.pick(s.ids);
    if (s.victim === pid) { s.victim = null; s.phase = 'spin'; s.until = null; }
  },
  view: (c, s, pid) => { const { used, ...v } = s; return { ...v, votes: Object.keys(s.votes), tally: s.phase === 'result' ? count(s.votes) : null, mine: s.votes[pid] }; }
};

// ---- Werewolf ----
const wolves = s => s.ids.filter(i => s.role[i] === 'serigala' && s.alive.includes(i));
const werewolf = {
  min: 4, max: 16, secret: true, opts: { diskusi: ['2 menit', '1 menit', '3 menit', '5 menit'], serigala: ['otomatis', '1', '2', '3'], peran: ['lengkap', 'klasik'] },
  start(c, ids, o) {
    const n = ids.length, auto = n >= 12 ? 3 : n >= 8 ? 2 : 1, full = o.peran === 'lengkap';
    const w = Math.min(+o.serigala || auto, Math.floor((n - 1) / 2)), roles = [...Array(w).fill('serigala'), 'peramal', ...(n >= 5 ? ['dokter'] : []), ...(full && n >= 6 ? ['pemburu'] : []), ...(full && n >= 8 ? ['penyihir'] : [])];
    while (roles.length < n) roles.push('warga');
    const sh = c.shuffle(roles), role = {}; ids.forEach((i, k) => role[i] = sh[k]);
    return { ids, role, alive: [...ids], phase: 'role', day: 0, done: [], intel: {}, picks: {}, talk: parseInt(o.diskusi) * 60, until: c.timer(60), log: [], deads: [], ramuan: { tolong: 1, racun: 1 } };
  },
  win(c, s) {
    const w = wolves(s).length, h = s.alive.length - w, team = !w ? 'warga' : w >= h ? 'serigala' : null;
    if (!team) return false;
    s.phase = 'end'; s.until = null; s.winner = team;
    for (const i of s.ids) if ((s.role[i] === 'serigala') === (team === 'serigala')) c.award(i, 3); return true;
  },
  night(c, s) { s.phase = 'night'; s.day++; s.picks = {}; s.done = []; s.until = c.timer(60); },
  witch: s => s.alive.find(i => s.role[i] === 'penyihir'),
  dawn(c, s) {
    const t = {}; for (const w of wolves(s)) if (s.picks[w]) t[s.picks[w]] = (t[s.picks[w]] || 0) + 1;
    const top = leaders(t), target = top.length ? c.pick(top) : null, doc = s.alive.find(i => s.role[i] === 'dokter'), jaga = doc && s.picks[doc];
    s.lastSave = jaga || null; s.saved = !!target && target === jaga; s.korban = target && !s.saved ? target : null; s.racun = null; s.shot = null;
    if (werewolf.witch(s) && (s.ramuan.racun || (s.ramuan.tolong && s.korban))) { s.phase = 'sihir'; s.until = c.timer(40); } else werewolf.fajar(c, s);
  },
  gugur(s, id, how) { s.alive = s.alive.filter(i => i !== id); s.log.push({ day: s.day, how, id }); s.deads.push(id); },
  fajar(c, s) { s.deads = []; for (const id of new Set([s.korban, s.racun])) if (id && s.alive.includes(id)) werewolf.gugur(s, id, 'malam'); s.korban = null; werewolf.usai(c, s, 'dawn'); },
  usai(c, s, back) { // pemburu yang baru gugur boleh nembak dulu
    const h = s.deads.find(i => s.role[i] === 'pemburu'); if (h && !s.shot) { s.phase = 'tembak'; s.shooter = h; s.back = back; s.until = c.timer(30); return; }
    if (!werewolf.win(c, s)) { s.phase = back; s.until = c.timer(20); }
  },
  tally(c, s) {
    const t = count(s.picks), top = leaders(t), out = top.length === 1 && top[0] !== 'skip' ? top[0] : null;
    s.deads = []; s.shot = null; s.dead = out; s.tally = { ...s.picks }; if (out) werewolf.gugur(s, out, 'vote'); werewolf.usai(c, s, 'verdict');
  },
  step(c, s) { // lanjut ke fase berikut
    if (s.phase === 'role') werewolf.night(c, s); else if (s.phase === 'night') werewolf.dawn(c, s);
    else if (s.phase === 'dawn') { s.phase = 'day'; s.until = c.now() + s.talk * 1000; }
    else if (s.phase === 'day') { s.phase = 'vote'; s.picks = {}; s.until = c.timer(60); }
    else if (s.phase === 'vote') werewolf.tally(c, s); else if (s.phase === 'sihir') werewolf.fajar(c, s); else if (s.phase === 'tembak') { s.shot = 'skip'; werewolf.usai(c, s, s.back); } else if (s.phase === 'verdict') werewolf.night(c, s);
  },
  act(c, s, pid, m) {
    if (m.a === 'next') { must(['dawn', 'day', 'verdict'].includes(s.phase) && (c.solo || c.isHost(pid)), 'Cuma host yang bisa lanjut'); return werewolf.step(c, s); }
    if (s.phase === 'tembak') { must(m.a === 'pick' && pid === s.shooter, 'Cuma pemburu yang bisa nembak'); must(m.id === 'skip' || s.alive.includes(m.id), 'Pilih yang masih hidup'); s.shot = m.id; if (m.id !== 'skip') werewolf.gugur(s, m.id, 'tembak'); return werewolf.usai(c, s, s.back); }
    must(s.alive.includes(pid), 'Lo udah gugur, nonton aja dulu');
    if (m.a === 'ramu') {
      must(s.phase === 'sihir' && s.role[pid] === 'penyihir', 'Bukan urusan lo');
      if (m.kind === 'tolong') { must(s.ramuan.tolong && s.korban, 'Ramuan penolongnya nggak bisa dipakai'); s.ramuan.tolong = 0; s.korban = null; s.saved = true; }
      else if (m.kind === 'racun') { must(s.ramuan.racun && s.alive.includes(m.id) && m.id !== pid, 'Racunnya nggak bisa dipakai ke situ'); s.ramuan.racun = 0; s.racun = m.id; } else must(m.kind === 'skip', 'Ramuan apa tuh');
      return werewolf.fajar(c, s);
    }
    if (m.a === 'ready') { must(s.phase === 'role', 'Udah lewat'); if (!s.done.includes(pid)) s.done.push(pid); }
    else if (m.a === 'pick') {
      must(['night', 'vote'].includes(s.phase), 'Belum waktunya milih'); must(!s.picks[pid], 'Lo udah milih');
      const id = m.id, skip = s.phase === 'vote' && id === 'skip'; must(skip || s.alive.includes(id), 'Pilih yang masih hidup');
      if (s.phase === 'night') {
        const r = s.role[pid];
        if (r === 'serigala') must(s.role[id] !== 'serigala', 'Masa makan temen sendiri');
        if (r === 'dokter') must(id !== s.lastSave, 'Nggak boleh jaga orang yang sama dua malam berturut-turut');
        if (r === 'peramal') { must(id !== pid, 'Ramal orang lain dong'); (s.intel[pid] ||= {})[id] = s.role[id] === 'serigala'; }
      } else must(id !== pid, 'Jangan vote diri sendiri');
      s.picks[pid] = id;
    } else must(false, 'Aksi nggak dikenal');
    if (!werewolf.needs(s, c).length) werewolf.step(c, s);
  },
  tick(c, s) { werewolf.step(c, s); },
  needs: (s, c) => s.phase === 'sihir' ? [werewolf.witch(s)].filter(i => i && c.online(i)) : s.phase === 'tembak' ? [s.shooter].filter(c.online) : s.phase === 'role' ? s.ids.filter(i => !s.done.includes(i) && c.online(i)) : ['night', 'vote'].includes(s.phase) ? s.alive.filter(i => !s.picks[i] && c.online(i)) : [],
  left(c, s, pid) {
    if (s.phase === 'end' || !s.alive.includes(pid)) return;
    s.alive = s.alive.filter(i => i !== pid); s.log.push({ day: s.day, how: 'kabur', id: pid });
    for (const k in s.picks) if (s.picks[k] === pid) delete s.picks[k]; delete s.picks[pid];
    if (s.phase === 'sihir' && !werewolf.witch(s)) return werewolf.fajar(c, s); if (s.phase === 'tembak') return;
    if (!werewolf.win(c, s) && ['role', 'night', 'vote'].includes(s.phase) && !werewolf.needs(s, c).length) werewolf.step(c, s);
  },
  view(c, s, pid) {
    const me = s.role[pid], dead = !!me && !s.alive.includes(pid) && !(s.phase === 'tembak' && s.shooter === pid), all = s.phase === 'end' || dead, known = {};
    for (const i of s.ids) if (all || i === pid || s.log.some(l => l.id === i) || (me === 'serigala' && s.role[i] === 'serigala')) known[i] = s.role[i];
    const pack = {}; if (me === 'serigala' && s.phase === 'night') for (const w of wolves(s)) if (s.picks[w]) pack[w] = s.picks[w];
    const jumlah = {}; for (const r of Object.values(s.role)) jumlah[r] = (jumlah[r] || 0) + 1;
    return { ids: s.ids, alive: s.alive, phase: s.phase, day: s.day, until: s.until, log: s.log, winner: s.winner, role: me, known, pack, jumlah, intel: s.intel[pid] || {}, mine: s.picks[pid],
      saved: s.phase === 'dawn' && s.saved, dead: ['verdict', 'end'].includes(s.phase) ? s.dead : null, deads: ['dawn', 'verdict', 'tembak', 'end'].includes(s.phase) ? s.deads : [], shot: ['dawn', 'verdict', 'end'].includes(s.phase) ? s.shot : null, shooter: s.phase === 'tembak' ? s.shooter : null,
      ramuan: me === 'penyihir' ? s.ramuan : null, korban: me === 'penyihir' && s.phase === 'sihir' && s.alive.includes(pid) ? s.korban : null, lastSave: me === 'dokter' ? s.lastSave : null,
      done: s.phase === 'role' ? s.done : ['night', 'vote'].includes(s.phase) ? Object.keys(s.picks) : [], tally: s.phase === 'verdict' ? s.tally : null };
  }
};

// ---- SOS ----
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
export const sos = {
  min: 2, max: 6, opts: { menang: ['poin terbanyak', 'kilat: SOS pertama menang'], papan: ['6 x 6', '5 x 5', '8 x 8'], giliran: ['santai', '15 detik'] },
  start(c, ids, o) { const n = parseInt(o.papan); return { ids, order: c.shuffle(ids), at: 0, n, cells: Array(n * n).fill(''), by: Array(n * n).fill(null), lines: [], score: Object.fromEntries(ids.map(i => [i, 0])), phase: 'play', last: null, kilat: o.menang.startsWith('kilat'), detik: parseInt(o.giliran) || 0, until: o.giliran === '15 detik' ? c.timer(15) : null }; },
  lines(s, i) {
    const n = s.n, r = Math.floor(i / n), k = i % n, at = (y, x) => y < 0 || x < 0 || y >= n || x >= n ? null : s.cells[y * n + x], out = [];
    for (const [dy, dx] of [...DIRS, ...DIRS.map(([a, b]) => [-a, -b])]) if (s.cells[i] === 'S' && at(r + dy, k + dx) === 'O' && at(r + 2 * dy, k + 2 * dx) === 'S') out.push([i, (r + 2 * dy) * n + k + 2 * dx]);
    for (const [dy, dx] of DIRS) if (s.cells[i] === 'O' && at(r + dy, k + dx) === 'S' && at(r - dy, k - dx) === 'S') out.push([(r - dy) * n + k - dx, (r + dy) * n + k + dx]);
    return out;
  },
  act(c, s, pid, m) {
    must(m.a === 'put' && s.phase === 'play', 'Game udah selesai'); must(s.order[s.at] === pid, 'Sabar, bukan giliran lo');
    must(Number.isInteger(m.i) && s.cells[m.i] === '', 'Kotaknya udah keisi'); must(['S', 'O'].includes(m.ch), 'Cuma S atau O');
    s.cells[m.i] = m.ch; s.by[m.i] = pid; s.last = m.i; const got = sos.lines(s, m.i);
    s.lines.push(...got.map(([a, b]) => ({ a, b, by: pid }))); s.score[pid] += got.length; s.combo = got.length;
    if (got.length && s.kilat) { s.phase = 'end'; s.until = null; s.winners = [pid]; return c.award(pid, 3); }
    if (!got.length) s.at = (s.at + 1) % s.order.length; if (s.detik) s.until = c.timer(s.detik);
    if (!s.cells.includes('')) sos.finish(c, s);
  },
  finish(c, s) { s.phase = 'end'; s.until = null; if (s.kilat && s.order.length > 1) { s.winners = [...s.order]; return; } const top = leaders(Object.fromEntries(s.order.map(i => [i, s.score[i]]))); s.winners = top; top.forEach(i => c.award(i, 3)); },
  needs: s => s.phase === 'play' ? [s.order[s.at]] : [],
  tick(c, s) { s.combo = 0; s.at = (s.at + 1) % s.order.length; s.until = c.timer(s.detik); },
  skip(c, s) { s.at = (s.at + 1) % s.order.length; },
  left(c, s, pid) {
    const k = s.order.indexOf(pid); if (k < 0 || s.phase === 'end') return;
    s.order.splice(k, 1); if (k < s.at) s.at--; if (s.at >= s.order.length) s.at = 0; if (s.order.length < 2) sos.finish(c, s);
  },
  view: (c, s) => s
};

// ---- Catur ----
const other = x => x === 'w' ? 'b' : 'w';
const catur = {
  min: 2, max: 2, seats: 2, opts: { aturan: ['biasa', 'King of the Hill', 'Three-check'], waktu: ['10 menit', '3 menit + 2 detik', '5 menit + 3 detik', '15 menit + 10 detik', 'tanpa batas'] },
  start(c, ids, o) { const t = (parseInt(o.waktu) || 0) * 60000, inc = (+/\+ (\d+)/.exec(o.waktu)?.[1] || 0) * 1000, [w, b] = c.shuffle(ids); return { ids, side: { w, b }, game: new Chess(), hist: [], legal: null, clock: t ? { w: t, b: t } : null, since: c.now(), phase: 'play', until: null, offer: null, inc, aturan: o.aturan, skak: { w: 0, b: 0 }, tebak: {} }; },
  menangVarian(s, me, m, cek) { return s.aturan === 'King of the Hill' && m.piece === 'k' && ['d4', 'd5', 'e4', 'e5'].includes(m.to) ? 'Raja nyampe tengah papan' : s.aturan === 'Three-check' && cek && s.skak[me] >= 2 ? 'Skak ketiga' : null; },
  who: (s, pid) => s.side.w === pid ? 'w' : s.side.b === pid ? 'b' : null,
  finish(c, s, win, why) { s.phase = 'end'; s.until = null; s.win = win; s.why = why; s.jitu = win ? Object.keys(s.tebak).filter(i => s.tebak[i] === win) : []; s.jitu.forEach(i => c.award(i, 1)); if (win) c.award(s.side[win], 3); else s.ids.forEach(i => c.award(i, 1)); },
  act(c, s, pid, m) {
    must(s.phase === 'play', 'Game udah selesai'); const g = s.game, t = g.turn(), me = c.solo ? t : catur.who(s, pid); must(me, 'Lo lagi nonton');
    if (m.a === 'move') {
      must(me === t, 'Belum giliran lo'); let ok; try { ok = g.move({ from: String(m.from), to: String(m.to), promotion: ['q', 'r', 'b', 'n'].includes(m.promo) ? m.promo : 'q' }); } catch { ok = null; }
      must(ok, 'Langkahnya nggak sah'); s.hist.push(ok.san); s.legal = null;
      if (s.clock) { if (s.hist.length > 2) s.clock[t] = Math.max(0, s.clock[t] - (c.now() - s.since)) + s.inc; if (s.hist.length > 1) s.until = c.now() + s.clock[g.turn()]; }
      s.since = c.now(); s.offer = null; s.last = { from: ok.from, to: ok.to, cap: !!ok.captured };
      const cek = g.isCheck(), vr = g.isCheckmate() ? null : catur.menangVarian(s, t, ok, cek); if (cek) s.skak[t]++; if (vr) return catur.finish(c, s, t, vr);
      if (g.isCheckmate()) catur.finish(c, s, t, 'Skakmat'); else if (g.isStalemate()) catur.finish(c, s, null, 'Pat, nggak ada langkah'); else if (g.isInsufficientMaterial()) catur.finish(c, s, null, 'Bidak nggak cukup buat mat'); else if (g.isThreefoldRepetition()) catur.finish(c, s, null, 'Posisi keulang tiga kali'); else if (g.isDraw()) catur.finish(c, s, null, 'Aturan 50 langkah');
    } else if (m.a === 'resign') catur.finish(c, s, other(me), 'Lawan nyerah');
    else if (m.a === 'draw') { if (c.solo || s.offer === other(me)) catur.finish(c, s, null, 'Sepakat seri'); else s.offer = me; }
    else must(false, 'Aksi nggak dikenal');
  },
  tick(c, s) { const t = s.game.turn(); s.clock[t] = 0; catur.finish(c, s, other(t), 'Waktu abis'); },
  needs: s => s.phase === 'play' ? [s.side[s.game.turn()]] : [],
  left(c, s, pid) { const me = catur.who(s, pid); if (me && s.phase === 'play') catur.finish(c, s, other(me), 'Lawan cabut'); },
  view(c, s, pid) {
    const g = s.game, t = g.turn(); let moves = {};
    if (s.phase === 'play' && (c.solo || s.side[t] === pid)) moves = s.legal ||= g.moves({ verbose: true }).reduce((o, m) => ((o[m.from] ||= {})[m.to] = m.promotion ? 1 : 0, o), {});
    return { ids: s.ids, side: s.side, phase: s.phase, fen: g.fen().split(' ')[0], turn: t, check: g.isCheck(), moves, last: s.last, hist: s.hist, clock: s.clock, since: s.since, ticking: !!s.until, until: null, win: s.win, why: s.why, offer: s.offer, nope: s.nope ?? -1, aturan: s.aturan, skak: s.skak, inc: s.inc, tebakku: s.tebak[pid] || null, suara: count(s.tebak), jitu: s.phase === 'end' ? s.jitu : [], me: catur.who(s, pid) };
  }
};

// ---- Undercover ----
const undercover = {
  min: 3, max: 12, secret: true, opts: { kosong: ['tanpa Si Kosong', 'pakai Si Kosong'], bumbu: ['tanpa bumbu', 'Duel rahasia', 'Pendendam'] },
  start(c, ids, o) {
    const [a, b] = c.shuffle(c.pick(KATA)), n = ids.length, sh = c.shuffle(ids), role = {}, u = n >= 7 ? 2 : 1, k = o.kosong.startsWith('pakai') && n >= 5 ? 1 : 0;
    sh.forEach((i, x) => role[i] = x < u ? 'undercover' : x < u + k ? 'kosong' : 'warga');
    let order = c.shuffle(ids); if (role[order[0]] === 'kosong') order.push(order.shift());
    return { ids, role, word: { warga: a, undercover: b }, alive: [...ids], order, turns: [], ulang: null, duel: n >= 5 && o.bumbu.startsWith('Duel') ? c.shuffle(ids).slice(0, 2) : null, dendam: n >= 5 && o.bumbu === 'Pendendam' ? c.pick(ids.filter(i => role[i] !== 'kosong')) : null, phase: 'word', done: [], clues: [], round: 1, votes: {}, until: c.timer(60), log: [] };
  },
  end(c, s, team) { s.phase = 'end'; s.until = null; s.winner = team; for (const i of s.ids) { const x = s.role[i]; if (team === 'warga' ? x === 'warga' : team === 'kosong' ? x === 'kosong' : x !== 'warga') c.award(i, { warga: 2, kosong: 4, undercover: 5 }[x]); } },
  win(c, s) { const bad = s.alive.filter(i => s.role[i] !== 'warga').length; if (!bad) undercover.end(c, s, 'warga'); else if (s.alive.length - bad <= 1) undercover.end(c, s, 'penyusup'); return s.phase === 'end'; },
  clue(c, s) { s.phase = 'clue'; s.at = 0; s.order = s.order.filter(i => s.alive.includes(i)); s.turns = s.ulang ? [...s.ulang] : [...s.order]; s.until = c.timer(90); },
  gugur(c, s, id) { s.alive = s.alive.filter(i => i !== id); s.log.push(id); if (s.duel?.includes(id) && !s.duelHasil) { const w = s.duel.find(i => i !== id); s.duelHasil = { kalah: id, menang: w }; c.award(id, -2); c.award(w, 2); } },
  tally(c, s) {
    const top = leaders(count(s.votes)), out = top.length === 1 ? top[0] : null; s.dead = out; s.korban = null; s.tally = { ...s.votes }; s.until = null;
    if (top.length > 1 && !s.ulang) { s.ulang = top; s.seri = true; return undercover.clue(c, s); } // seri: yang seri kasih petunjuk lagi, terus vote ulang
    s.ulang = null;
    if (out) { undercover.gugur(c, s, out); if (s.role[out] === 'kosong') { s.phase = 'guess'; s.until = c.timer(45); return; } if (s.dendam === out && s.alive.length > 2) { s.phase = 'balas'; s.until = c.timer(30); return; } }
    if (!(out && undercover.win(c, s))) { s.phase = 'verdict'; s.until = c.timer(20); }
  },
  step(c, s) {
    if (s.phase === 'word') undercover.clue(c, s);
    else if (s.phase === 'clue') { s.at++; s.until = c.timer(90); if (s.at >= s.turns.length) { s.phase = 'vote'; s.votes = {}; s.until = c.timer(90); } }
    else if (s.phase === 'vote') undercover.tally(c, s);
    else if (s.phase === 'guess' || s.phase === 'balas') { if (!undercover.win(c, s)) { s.phase = 'verdict'; s.until = c.timer(20); } }
    else if (s.phase === 'verdict') { s.round++; s.ulang = null; undercover.clue(c, s); }
  },
  act(c, s, pid, m) {
    if (m.a === 'ready') { must(s.phase === 'word' && s.ids.includes(pid), 'Udah lewat'); if (!s.done.includes(pid)) s.done.push(pid); if (!undercover.needs(s, c).length) undercover.step(c, s); }
    else if (m.a === 'clue') { must(s.phase === 'clue' && s.turns[s.at] === pid, 'Bukan giliran lo'); const t = String(m.text || '').trim().slice(0, 40), w = s.word[s.role[pid]]; must(!w || !t.toLowerCase().includes(w.toLowerCase()), 'Jangan sebut katanya langsung!'); s.clues.push({ id: pid, text: t, round: s.round }); undercover.step(c, s); }
    else if (m.a === 'vote') { must(s.phase === 'vote' && s.alive.includes(pid), 'Belum waktunya vote'); must(s.alive.includes(m.id) && m.id !== pid, 'Pilih orang lain yang masih main'); must(!s.ulang || s.ulang.includes(m.id), 'Vote ulang cuma buat yang seri'); must(!s.votes[pid], 'Lo udah vote'); s.votes[pid] = m.id; if (!undercover.needs(s, c).length) undercover.tally(c, s); }
    else if (m.a === 'guess') { must(s.phase === 'guess' && s.dead === pid, 'Bukan lo yang nebak'); s.guess = String(m.text || '').trim().slice(0, 30); if (s.guess.toLowerCase() === s.word.warga.toLowerCase()) undercover.end(c, s, 'kosong'); else undercover.step(c, s); }
    else if (m.a === 'balas') { must(s.phase === 'balas' && s.dead === pid, 'Bukan lo yang dendam'); must(s.alive.includes(m.id), 'Pilih yang masih main'); s.korban = m.id; undercover.gugur(c, s, m.id); undercover.step(c, s); }
    else if (m.a === 'next') { must(s.phase === 'verdict' && (c.solo || c.isHost(pid)), 'Cuma host yang bisa lanjut'); undercover.step(c, s); }
    else must(false, 'Aksi nggak dikenal');
  },
  tick(c, s) { undercover.step(c, s); },
  needs: (s, c) => s.phase === 'word' ? s.ids.filter(i => !s.done.includes(i) && c.online(i)) : s.phase === 'clue' ? [s.turns[s.at]] : s.phase === 'vote' ? s.alive.filter(i => !s.votes[i] && c.online(i)) : s.phase === 'guess' || s.phase === 'balas' ? [s.dead] : [],
  left(c, s, pid) {
    if (s.phase === 'end' || !s.alive.includes(pid)) return; s.alive = s.alive.filter(i => i !== pid); s.log.push(pid);
    for (const k in s.votes) if (k === pid || s.votes[k] === pid) delete s.votes[k];
    s.order = s.order.filter(i => i !== pid); if (s.ulang) { s.ulang = s.ulang.filter(i => i !== pid); if (s.ulang.length < 2) s.ulang = null; } const k = s.turns.indexOf(pid); if (k >= 0) { s.turns.splice(k, 1); if (k < s.at) s.at--; }
    if (undercover.win(c, s)) return;
    if (s.phase === 'clue' && s.at >= s.turns.length) { s.at--; undercover.step(c, s); } else if (['word', 'vote'].includes(s.phase) && !undercover.needs(s, c).length) undercover.step(c, s);
  },
  view(c, s, pid) {
    const end = s.phase === 'end', known = {}; for (const i of s.ids) if (end || s.log.includes(i)) known[i] = s.role[i]; const r = s.role[pid];
    return { ids: s.ids, alive: s.alive, order: s.turns, at: s.at, phase: s.phase, round: s.round, ulang: s.ulang, rival: s.duel?.includes(pid) ? s.duel.find(i => i !== pid) : null, dendam: s.dendam === pid, korban: s.korban, duelHasil: s.duelHasil || null, clues: s.clues, until: s.until, known, word: r && r !== 'kosong' ? s.word[r] : null, blank: r === 'kosong', playing: !!r, words: end ? s.word : null, winner: s.winner, dead: s.dead, guess: s.guess,
      done: s.phase === 'word' ? s.done : Object.keys(s.votes), mine: s.votes[pid], tally: ['verdict', 'guess', 'balas'].includes(s.phase) || (s.phase === 'clue' && s.ulang) ? s.tally : null };
  }
};

// ---- Siapa Paling ----
const paling = {
  min: 3, max: 16, dropIn: true, secret: true, opts: { ronde: ['5', '10', '15'], tebak: ['tebak siapa yang milih lo', 'langsung buka'] },
  start(c, ids, o) { const s = { ids, total: +o.ronde, round: 0, used: {}, tebak: o.tebak.startsWith('tebak'), crowns: Object.fromEntries(ids.map(i => [i, 0])), skor: Object.fromEntries(ids.map(i => [i, 0])) }; paling.ask(c, s); return s; },
  ask(c, s) { s.round++; s.q = drawFrom(c, s, 'q', PALING); s.votes = {}; s.guess = {}; s.phase = 'vote'; s.until = c.timer(45); },
  pemilih: (s, id) => Object.keys(s.votes).filter(v => s.votes[v] === id && v !== id),
  tutup(c, s) { if (s.tebak && s.ids.some(i => paling.pemilih(s, i).length)) { s.phase = 'tebak'; s.until = c.timer(40); if (!paling.needs(s, c).length) paling.reveal(c, s); } else paling.reveal(c, s); },
  reveal(c, s) {
    s.phase = 'reveal'; s.until = null; s.top = leaders(count(s.votes)); s.dapet = {}; const plus = (i, n) => { if (n) { s.skor[i] = (s.skor[i] || 0) + n; s.dapet[i] = (s.dapet[i] || 0) + n; } };
    s.top.forEach(i => { s.crowns[i] = (s.crowns[i] || 0) + 1; }); for (const v in s.votes) if (s.top.includes(s.votes[v]) && count(s.votes)[s.votes[v]] > 1) plus(v, 1); // kompak sama suara terbanyak
    for (const i in s.guess) plus(i, s.guess[i].filter(x => s.votes[x] === i).length);
  },
  act(c, s, pid, m) {
    if (m.a === 'vote') { must(s.phase === 'vote' && s.ids.includes(pid), 'Belum waktunya vote'); must(!s.votes[pid], 'Lo udah milih'); must(s.ids.includes(m.id), 'Pilih yang ikut main'); s.votes[pid] = m.id; if (!paling.needs(s, c).length) paling.tutup(c, s); }
    else if (m.a === 'tebak') { const n = paling.pemilih(s, pid).length; must(s.phase === 'tebak' && n && !s.guess[pid], 'Belum waktunya nebak'); must(Array.isArray(m.ids) && m.ids.length <= n && new Set(m.ids).size === m.ids.length && m.ids.every(i => i !== pid && s.ids.includes(i)), `Tebak paling banyak ${n} orang`); s.guess[pid] = [...m.ids]; if (!paling.needs(s, c).length) paling.reveal(c, s); }
    else if (m.a === 'next') { must(s.phase === 'reveal' && (c.solo || c.isHost(pid)), 'Cuma host yang bisa lanjut'); if (s.round >= s.total) { s.phase = 'end'; s.winners = leaders(s.crowns); s.juara = leaders(s.skor); s.juara.forEach(i => c.award(i, 3)); } else paling.ask(c, s); }
    else must(false, 'Aksi nggak dikenal');
  },
  tick(c, s) { if (s.phase === 'vote') paling.tutup(c, s); else paling.reveal(c, s); },
  needs: (s, c) => s.phase === 'vote' ? s.ids.filter(i => !s.votes[i] && c.online(i)) : s.phase === 'tebak' ? s.ids.filter(i => !s.guess[i] && paling.pemilih(s, i).length && c.online(i)) : [],
  left(c, s, pid) { s.ids = s.ids.filter(i => i !== pid); delete s.crowns[pid]; delete s.skor[pid]; if (s.phase === 'end') return; for (const k in s.votes) if (k === pid || s.votes[k] === pid) delete s.votes[k]; delete s.guess[pid]; if (s.ids.length < 2) return c.end(); if (s.phase === 'vote' && !paling.needs(s, c).length) paling.tutup(c, s); else if (s.phase === 'tebak' && !paling.needs(s, c).length) paling.reveal(c, s); },
  view: (c, s, pid) => ({ ids: s.ids, round: s.round, total: s.total, q: s.q, phase: s.phase, until: s.until, crowns: s.crowns, skor: s.skor, top: s.top, dapet: s.phase === 'reveal' ? s.dapet : {}, guess: s.phase === 'reveal' ? s.guess : {}, winners: s.winners, juara: s.juara, mine: s.votes[pid], jatah: s.phase === 'tebak' && !s.guess[pid] ? paling.pemilih(s, pid).length : 0, done: s.phase === 'vote' ? Object.keys(s.votes) : [], tally: s.phase === 'reveal' ? s.votes : null })
};

// ---- Uno ----
const deckUno = () => { const d = []; for (const c of 'mkhb') for (const k of ['0', ...'123456789', ...'123456789', 'skip', 'skip', 'balik', 'balik', '+2', '+2']) d.push({ c, k }); for (let i = 0; i < 4; i++) d.push({ c: '*', k: 'warna' }, { c: '*', k: '+4' }); return d.map((x, i) => ({ i, ...x })); };
export const uno = {
  min: 2, max: 10, secret: true, opts: { tumpuk: ['boleh numpuk +2 / +4', 'nggak boleh (resmi)'], tujuh: ['biasa', '7 tukar tangan, 0 muter semua'], serobot: ['boleh nyerobot', 'nggak boleh (resmi)'], skor: ['lanjut sampai sisa 1 yang kalah', 'yang habis duluan menang', 'sampai 200 poin', 'sampai 500 poin (resmi)'], tarik: ['tarik satu', 'tarik sampai dapet'] },
  start(c, ids, o) {
    const s = { ids, order: c.shuffle(ids), numpuk: o.tumpuk.startsWith('boleh'), tukar: o.tujuh.startsWith('7'), serobot: o.serobot.startsWith('boleh') && !c.solo, target: +(/(\d+) poin/.exec(o.skor)?.[1] || 0), sisa: o.skor.startsWith('lanjut'), juara: [], kalah: null, skor: Object.fromEntries(ids.map(i => [i, 0])), sampai: o.tarik.endsWith('dapet'), n: 0, ronde: 0 };
    uno.bagi(c, s); return s;
  },
  bagi(c, s) {
    const deck = c.shuffle(deckUno()), hand = {}; for (const i of s.order) hand[i] = deck.splice(0, 7);
    const f = deck.findIndex(x => /^\d$/.test(x.k)), [top] = deck.splice(f, 1);
    Object.assign(s, { at: s.ronde % s.order.length, dir: 1, deck, pile: [top], hand, color: top.c, stack: 0, bluff: null, said: {}, vuln: null, drawn: null, phase: 'play', ev: null, winner: null, until: c.timer(40) }); s.ronde++; s.n++;
  },
  nilai: x => /^\d$/.test(x.k) ? +x.k : x.c === '*' ? 50 : 20,
  aman(c, s, id) { s.juara.push(id); s.winner = s.juara[0]; c.award(id, [3, 2, 1][s.juara.length - 1] || 0); }, // peringkat 1-3 dapet poin, yang terakhir nggak
  tamat(s, id) { s.kalah = id; s.phase = 'end'; s.until = null; s.vuln = null; s.bluff = null; s.stack = 0; },
  keluar(c, s, pid) { // kartunya habis: aman, efek kartu terakhirnya tetap kena ke yang berikutnya
    const e = s.ev, nx = s.order[s.at]; uno.aman(c, s, pid); s.order = s.order.filter(i => i !== pid); s.at = Math.max(0, s.order.indexOf(nx)); s.bluff = null; s.vuln = null;
    s.ev = { t: 'aman', id: pid, ke: s.juara.length, ...(e.t === 'kasih' || e.t === 'skip' ? { to: e.to, n: e.n } : {}) }; if (s.order.length === 1) uno.tamat(s, s.order[0]);
  },
  habis(c, s, pid) {
    s.winner = pid; s.until = null; s.vuln = null; s.stack = 0; s.bluff = null; s.dapet = s.order.reduce((a, i) => a + s.hand[i].reduce((b, x) => b + uno.nilai(x), 0), 0); s.skor[pid] += s.dapet; s.ev = { t: 'habis', id: pid };
    if (s.target && s.skor[pid] < s.target) s.phase = 'ronde'; else { s.phase = 'end'; c.award(pid, 3); }
  },
  bisaSerobot(s, pid) { const t = s.pile.at(-1); return s.serobot && s.phase === 'play' && !s.stack && s.drawn === null && t.c !== '*' && s.order[s.at] !== pid && s.order.includes(pid) ? s.hand[pid].filter(x => x.c === t.c && x.k === t.k) : []; },
  can(s, x) { const t = s.pile.at(-1); if (s.stack) return s.numpuk && (x.k === '+4' || (x.k === '+2' && t.k === '+2')); return x.c === '*' || x.c === s.color || x.k === t.k; },
  take(c, s, id, n) { let k = 0; for (; k < n; k++) { if (!s.deck.length) { if (s.pile.length < 2) break; const t = s.pile.pop(); s.deck = c.shuffle(s.pile); s.pile = [t]; } s.hand[id].push(s.deck.pop()); } if (s.hand[id].length > 1) delete s.said[id]; return k; },
  move(s, n = 1) { const L = s.order.length; s.at = (((s.at + n * s.dir) % L) + L) % L; },
  turn(c, s) { s.drawn = null; s.until = c.timer(40); },
  draw(c, s, pid) {
    if (s.stack) { const n = uno.take(c, s, pid, s.stack); s.stack = 0; s.bluff = null; s.ev = { t: 'telan', id: pid, n }; uno.move(s); return uno.turn(c, s); }
    let n = 0, x; do { if (!uno.take(c, s, pid, 1)) break; n++; x = s.hand[pid].at(-1); } while (s.sampai && !uno.can(s, x) && n < 30);
    s.ev = { t: 'tarik', id: pid, n }; if (x && uno.can(s, x)) { s.drawn = x.i; s.until = c.timer(25); } else { uno.move(s); uno.turn(c, s); }
  },
  act(c, s, pid, m) {
    if (m.a === 'next') { must(s.phase === 'ronde' && (c.solo || c.isHost(pid)), 'Cuma host yang bisa lanjut'); return uno.bagi(c, s); }
    must(s.phase === 'play', 'Game udah selesai'); let me = s.order[s.at] === pid; const h = s.hand[pid]; must(h && s.order.includes(pid), 'Kartu lo udah habis, tinggal nonton');
    if (m.a === 'uno') { must(h.length === 1 || (me && h.length === 2), 'Belum waktunya teriak UNO'); s.said[pid] = true; if (s.vuln === pid) s.vuln = null; s.ev = { t: 'uno', id: pid }; s.n++; return; }
    if (m.a === 'catch') { const v = s.vuln; must(v && v !== pid, 'Telat, udah lewat'); s.vuln = null; uno.take(c, s, v, 2); s.ev = { t: 'ciduk', id: pid, to: v, n: 2 }; s.n++; return; }
    if (m.a === 'jump') { const x = uno.bisaSerobot(s, pid).find(q => q.i === Number(m.i)); must(x, 'Telat nyerobot, atau kartunya nggak kembar'); s.at = s.order.indexOf(pid); me = true; m = { ...m, a: 'play', srb: true }; }
    must(me, 'Sabar, bukan giliran lo');
    if (m.a === 'tuduh') { // aturan resmi: +4 cuma sah kalau nggak punya warna yang lagi jalan
      must(s.bluff && s.stack, 'Nggak ada +4 yang bisa dituduh'); const b = s.bluff; s.bluff = null; s.vuln = null;
      if (b.guilty) { const n = uno.take(c, s, b.id, s.stack); s.stack = 0; s.ev = { t: 'bohong', id: pid, to: b.id, n }; uno.turn(c, s); } else { const n = uno.take(c, s, pid, s.stack + 2); s.stack = 0; s.ev = { t: 'fitnah', id: pid, to: b.id, n }; uno.move(s); uno.turn(c, s); }
    } else if (m.a === 'draw') { must(s.drawn === null, 'Udah narik. Mainin atau lewat'); s.vuln = null; uno.draw(c, s, pid); }
    else if (m.a === 'pass') { must(s.drawn !== null, 'Tarik kartu dulu'); s.vuln = null; s.ev = { t: 'lewat', id: pid }; uno.move(s); uno.turn(c, s); }
    else if (m.a === 'play') {
      const x = h.find(q => q.i === Number(m.i)); must(x, 'Kartunya nggak ada di tangan lo'); must(s.drawn === null || s.drawn === x.i, 'Cuma kartu yang barusan ditarik yang boleh dimainin'); must(uno.can(s, x), s.stack ? `Kena +${s.stack}. Tumpuk atau telan` : 'Nggak cocok warna atau angkanya');
      if (x.c === '*') must(typeof m.color === 'string' && 'mkhb'.includes(m.color) && m.color.length === 1, 'Pilih warnanya dulu'); const swap = s.tukar && x.k === '7' && h.length > 1; if (swap) must(m.to !== pid && s.order.includes(m.to), 'Pilih mau tukar kartu sama siapa');
      const guilty = x.k === '+4' && h.some(q => q.c === s.color); s.bluff = null;
      s.hand[pid] = h.filter(q => q !== x); s.pile.push(x); s.color = x.c === '*' ? m.color : x.c; s.vuln = null; const left = s.hand[pid].length;
      if (!left && !s.sisa) { s.n++; return uno.habis(c, s, pid); }
      if (left === 1 && !s.said[pid]) s.vuln = pid;
      const two = s.order.length === 2, nx = () => s.order[(((s.at + s.dir) % s.order.length) + s.order.length) % s.order.length]; s.ev = { t: m.srb ? 'serobot' : 'main', id: pid, k: x.k };
      if (x.k === 'balik') { s.dir *= -1; uno.move(s, two ? 2 : 1); } else if (x.k === 'skip') { s.ev = { t: 'skip', id: pid, to: nx() }; uno.move(s, 2); }
      else if (x.k[0] === '+') { const n = +x.k[1]; s.stack += n; s.ev = { t: 'kasih', id: pid, to: nx(), n: s.stack }; if (x.k === '+4') s.bluff = { id: pid, guilty }; if (s.numpuk || x.k === '+4') uno.move(s); else { uno.take(c, s, nx(), s.stack); s.stack = 0; uno.move(s, 2); } }
      else {
        if (swap) { [s.hand[pid], s.hand[m.to]] = [s.hand[m.to], s.hand[pid]]; s.said = {}; s.vuln = null; s.ev = { t: 'tukar', id: pid, to: m.to }; }
        else if (s.tukar && x.k === '0' && left) { const o = s.order, L = o.length, old = o.map(i => s.hand[i]); o.forEach((_, i) => { s.hand[o[((i + s.dir) % L + L) % L]] = old[i]; }); s.said = {}; s.vuln = null; s.ev = { t: 'muter', id: pid }; }
        uno.move(s);
      }
      if (!left) uno.keluar(c, s, pid); if (s.phase === 'play') uno.turn(c, s);
    } else must(false, 'Aksi nggak dikenal');
    s.n++;
  },
  tick(c, s) { const p = s.order[s.at]; s.n++; s.vuln = null; if (s.drawn === null) uno.draw(c, s, p); if (s.drawn !== null) { uno.move(s); uno.turn(c, s); } },
  needs: s => s.phase === 'play' ? [s.order[s.at]] : [],
  left(c, s, pid) {
    const k = s.order.indexOf(pid); if (k < 0 || s.phase === 'end') return; const now = s.order[s.at] === pid; s.deck = c.shuffle([...s.deck, ...s.hand[pid]]); s.hand[pid] = []; if (s.vuln === pid) s.vuln = null;
    s.order.splice(k, 1); if (k < s.at || (now && s.dir < 0)) s.at--; s.at = (s.at + s.order.length) % s.order.length; if (now) uno.turn(c, s);
    if (s.order.length < 2) { if (s.sisa) { uno.aman(c, s, s.order[0]); uno.tamat(s, pid); } else { s.phase = 'end'; s.until = null; s.winner = s.order[0]; c.award(s.winner, 3); } }
    s.bluff = null; delete s.skor[pid];
  },
  view(c, s, pid) {
    const h = s.hand[pid] || [], me = s.phase === 'play' && s.order[s.at] === pid, cnt = {}; for (const i of s.order) cnt[i] = s.hand[i].length;
    return { ids: s.ids, order: s.order, at: s.at, dir: s.dir, phase: s.phase, until: s.until, top: s.pile.at(-1), color: s.color, stack: s.stack, deck: s.deck.length, count: cnt, said: s.order.filter(i => s.said[i]), vuln: s.vuln, ev: s.ev, n: s.n, winner: s.winner,
      tuduh: me && !!s.bluff && s.stack > 0, tukar: s.tukar, serobot: uno.bisaSerobot(s, pid).map(x => x.i), target: s.target, skor: s.skor, sisa: s.sisa, juara: s.juara, kalah: s.kalah, duel: s.sisa && s.phase === 'play' && s.order.length === 2 && s.ids.length > 2, dapet: ['ronde', 'end'].includes(s.phase) ? s.dapet : 0, ronde: s.ronde,
      hand: h, can: me ? h.filter(x => uno.can(s, x) && (s.drawn === null || s.drawn === x.i)).map(x => x.i) : [], drawn: me ? s.drawn : null };
  }
};

export const GAMES = { uno, tod, werewolf, sos, catur, undercover, paling };
