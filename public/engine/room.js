// Satu room: pemain, host, lobi, chat, dan game yang lagi jalan. Dipakai server (online) dan browser (mode 1 HP).
import { GAMES, Oops } from './games.js';
import { BOTNAMES, IDEAL, delay, think, talk } from './bots.js';
export { GAMES, Oops };
export const AVATARS = ['gondrong', 'topi', 'hudi', 'gempal', 'klimis', 'peci', 'helm', 'mohawk'];
const OFF_GRACE = 25000, FORFEIT = 90000;
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);

export class Room {
  constructor(code, { solo = false, local = false, brain = null, now = Date.now, rand = Math.random } = {}) {
    Object.assign(this, { code, solo, local, brain, lv: 'sedang', due: {}, says: [], mark: 0, now, rand, players: [], host: null, pick: 'tod', opts: {}, seats: [], game: null, s: null, chat: [], seq: 0, touched: now() });
  }
  get c() {
    return this._c ||= {
      solo: this.solo, now: () => this.now(), rand: () => this.rand(), pick: a => a[Math.floor(this.rand() * a.length)],
      shuffle: a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      timer: sec => this.solo ? null : this.now() + sec * 1000, online: id => this.solo || !!this.get(id)?.on, isHost: id => id === this.host, isBot: id => !!this.get(id)?.bot,
      award: (id, n) => { const p = this.get(id); if (p) p.pts += n; }, end: () => { this.game = this.s = null; }
    };
  }
  get(id) { return this.players.find(p => p.id === id); }
  join({ id, name, av }) {
    if (this.players.length >= 16 && !this.game) { const b = this.players.findLast(p => p.bot); if (b) this.leave(b.id); }
    if (this.players.length >= 16) throw new Oops('Room udah penuh (16 orang)');
    name = clean(name, 14); if (!name) throw new Oops('Isi nama dulu');
    let n = name, k = 2; while (this.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = `${name.slice(0, 11)} ${k++}`;
    this.players.push({ id, name: n, av: AVATARS.includes(av) ? av : AVATARS[0], on: true, pts: 0 }); this.host ||= id;
    if (this.game && GAMES[this.game].dropIn && this.s.phase !== 'end' && !this.s.ids.includes(id)) this.s.ids = [...this.s.ids, id];
  }
  addBot() {
    if (this.players.length >= 16) throw new Oops('Room udah penuh (16 orang)');
    const names = BOTNAMES.filter(n => !this.players.some(p => p.name === n)), k = this.botN = (this.botN || 0) + 1, used = this.players.map(p => p.av), free = AVATARS.filter(a => !used.includes(a));
    this.players.push({ id: 'bot' + k, name: this.c.pick(names), av: this.c.pick(free.length ? free : AVATARS), on: true, pts: 0, bot: true });
  }
  fill() { // mode sendirian: jumlah bot nyesuaiin game
    while (this.players.length < IDEAL[this.pick]) this.addBot();
    while (this.players.length > IDEAL[this.pick]) { const b = this.players.findLast(p => p.bot); if (!b) break; this.leave(b.id); }
  }
  online(id, on) { const p = this.get(id); if (p) { p.on = on; p.offAt = on ? null : this.now(); } }
  leave(id) {
    if (!this.get(id)) return;
    this.players = this.players.filter(p => p.id !== id); this.seats = this.seats.filter(x => x !== id);
    if (this.host === id) this.host = (this.players.find(p => p.on && !p.bot) || this.players.find(p => !p.bot))?.id || null;
    if (this.game && this.s.ids.includes(id)) GAMES[this.game].left(this.c, this.s, id);
  }
  options(g = this.pick) { const o = {}; for (const [k, v] of Object.entries(GAMES[g].opts)) o[k] = v.includes(this.opts[g]?.[k]) ? this.opts[g][k] : v[0]; return o; }
  seated() { const on = this.players.filter(p => this.solo || p.on).map(p => p.id), s = this.seats.filter(i => on.includes(i)); for (const i of on) if (s.length < 2 && !s.includes(i)) s.push(i); return s.slice(0, 2); }
  act(pid, m) {
    const me = this.get(pid); if (!me) throw new Oops('Lo nggak ada di room ini');
    const host = () => { if (!this.solo && pid !== this.host) throw new Oops('Cuma host yang bisa'); };
    this.touched = this.now();
    switch (m.t) {
      case 'pick': host(); if (!Object.hasOwn(GAMES, m.game)) throw new Oops('Game nggak ada'); if (this.game) throw new Oops('Game lagi jalan'); this.pick = m.game; break;
      case 'opt': host(); if (!Object.hasOwn(GAMES[this.pick].opts, m.k) || !GAMES[this.pick].opts[m.k].includes(m.v)) throw new Oops('Pilihan nggak ada'); (this.opts[this.pick] ||= {})[m.k] = m.v; break;
      case 'seat': { host(); if (!this.get(m.id)) break; const s = this.seated(); if (!s.includes(m.id)) this.seats = [s[1], m.id].filter(Boolean); break; }
      case 'start': {
        host(); if (this.game && this.s.phase !== 'end') throw new Oops('Game lagi jalan');
        const G = GAMES[this.pick]; let ids = G.seats ? this.seated() : this.players.filter(p => this.solo || p.on).map(p => p.id);
        if (ids.length < G.min) throw new Oops(`Butuh minimal ${G.min} orang`); if (ids.length > G.max) throw new Oops(`Maksimal ${G.max} orang`);
        this.s = G.start(this.c, ids, this.options()); this.game = this.pick; this.seq++; break;
      }
      case 'bot': host(); if (this.game) throw new Oops('Tambah bot pas di lobi ya'); this.addBot(); break;
      case 'lv': host(); if (!['gampang', 'sedang', 'jago'].includes(m.v)) throw new Oops('Pilihan nggak ada'); this.lv = m.v; break;
      case 'lobby': host(); this.game = this.s = null; break;
      case 'kick': host(); if (m.id === pid && !this.solo) break; this.leave(m.id); break;
      case 'chat': {
        const text = clean(m.text, 200); if (!text) break;
        if (this.game === 'werewolf' && this.s.phase !== 'end' && this.s.ids.includes(pid)) { if (!this.s.alive.includes(pid)) throw new Oops('Arwah nggak bisa ngomong'); if (this.s.phase === 'night') throw new Oops('Malam-malam jangan berisik'); }
        this.chat.push({ n: (this.chat.at(-1)?.n || 0) + 1, id: pid, name: me.name, text }); if (this.chat.length > 60) this.chat.shift(); break;
      }
      case 'nebak': { // penonton catur nebak pemenang, dikunci setelah 10 langkah
        const s = this.s; if (this.game !== 'catur' || s.phase !== 'play') throw new Oops('Lagi nggak ada yang bisa ditebak'); if (s.ids.includes(pid)) throw new Oops('Lo yang main, bukan nebak'); if (s.hist.length > 10) throw new Oops('Tebakan udah ditutup');
        if (m.side === 'w' || m.side === 'b') s.tebak[pid] = m.side; break;
      }
      case 'game': if (!this.game) throw new Oops('Game belum mulai'); if (!this.s.ids.includes(pid)) throw new Oops('Lo nonton dulu ya, ikut game berikutnya'); GAMES[this.game].act(this.c, this.s, pid, m); break;
      default: throw new Oops('Pesan nggak dikenal');
    }
  }
  tick() { // true kalau ada yang berubah
    const t = this.now(); let ch = false;
    if (this.game && this.s.until && t >= this.s.until) { GAMES[this.game].tick(this.c, this.s); ch = true; }
    if (this.botTick(t)) ch = true;
    if (this.solo) return ch;
    const h = this.get(this.host); if (h && !h.on && t - h.offAt > OFF_GRACE) { const n = this.players.find(p => p.on && !p.bot); if (n) { this.host = n.id; ch = true; } }
    // Giliran nyangkut di orang yang putus koneksi: lewati, atau anggap keluar
    if (this.game) for (const id of GAMES[this.game].needs(this.s, this.c)) {
      const p = this.get(id); if (!this.game || !p || p.on || this.s.until || t - p.offAt < (GAMES[this.game].skip ? OFF_GRACE : FORFEIT)) continue;
      const G = GAMES[this.game]; if (G.skip) { if (this.s.order.some(i => this.get(i)?.on)) { G.skip(this.c, this.s); ch = true; } } else if (this.players.some(q => q.on)) { G.left(this.c, this.s, id); ch = true; }
    }
    return ch;
  }
  botTick(t) {
    if (!this.game || !this.players.some(p => p.on && !p.bot)) return false;
    const G = GAMES[this.game], s = this.s, act = (id, m) => { try { G.act(this.c, s, id, m); return true; } catch (e) { if (!(e instanceof Oops)) throw e; return false; } };
    if (this.game === 'werewolf') { // debat siang
      if (s.phase === 'night' && this.says.length) this.says = [];
      const k = this.seq + ':' + s.day;
      if (s.phase === 'day' && this.dayKey !== k) { this.dayKey = k; this.says = []; this.mark = this.chat.at(-1)?.n || 0; this.queue = this.c.shuffle(s.alive.filter(i => this.get(i)?.bot)).slice(0, 5).map((id, i) => ({ id, at: t + 1500 + i * 2600 + this.rand() * 1200 })); }
      if (s.phase === 'day' && this.queue?.length && t >= this.queue[0].at) { const { id } = this.queue.shift(); if (s.alive.includes(id)) { this.says.push(talk(this, id)); return true; } }
    }
    if (this.game === 'uno' && s.vuln) { // bot kadang nyiduk yang lupa bilang UNO
      if (this.ciduk?.n !== s.n) this.ciduk = { n: s.n, at: this.rand() < .55 ? t + 1300 + this.rand() * 1200 : Infinity };
      const b = this.players.filter(p => p.bot && p.id !== s.vuln && s.order.includes(p.id)); if (t >= this.ciduk.at && b.length) { this.ciduk.at = Infinity; if (act(this.c.pick(b).id, { a: 'catch' })) return true; }
    }
    if (this.game === 'catur' && s.offer && s.phase === 'play') { // tawaran seri: terima kalau lagi kalah atau udah kelamaan
      const o = s.offer === 'w' ? 'b' : 'w', id = s.side[o];
      if (this.get(id)?.bot) { let d = 0; for (const p of s.game.board().flat()) if (p) d += ({ p: 1, n: 3, b: 3, r: 5, q: 9 }[p.type] || 0) * (p.color === o ? 1 : -1); if (d <= -3 || s.hist.length > 120) act(id, { a: 'draw' }); else { s.offer = null; s.nope = s.hist.length; } return true; }
    }
    if (this.game === 'uno' && s.serobot && this.srb !== s.n) { // bot kadang nyerobot
      this.srb = s.n; this.srbAt = null; for (const p of this.players) if (p.bot && this.rand() < .35) { const x = G.bisaSerobot(s, p.id)[0]; if (x) { this.srbAt = { t: t + 700 + this.rand() * 700, id: p.id, i: x.i, n: s.n }; break; } }
    }
    if (this.srbAt && this.game === 'uno' && this.srbAt.n === s.n && t >= this.srbAt.t) { const q = this.srbAt; this.srbAt = null; const m = think(this, q.id, true); if (act(q.id, { ...m, a: 'jump', i: q.i })) return true; }
    if (this.game === 'catur' && s.phase === 'play') for (const p of this.players) if (p.bot && !s.ids.includes(p.id) && !s.tebak[p.id] && s.hist.length < 8) { s.tebak[p.id] = this.c.pick(['w', 'b']); return true; }
    const need = G.needs(s, this.c).filter(i => this.get(i)?.bot);
    for (const id in this.due) if (!need.includes(id)) delete this.due[id];
    for (const id of need) {
      this.due[id] ||= t + delay(this, this.game + ':' + s.phase); if (t < this.due[id]) continue;
      let m; if (this.game === 'catur') { m = this.chessMove(); if (!m) continue; } else m = think(this, id);
      delete this.due[id]; if (act(id, m)) return true;
    }
    return false;
  }
  chessMove() { // otaknya jalan di worker; sini cuma nanya & nunggu
    const s = this.s, me = s.game.turn(); if (s.aturan !== 'biasa') { const w = s.game.moves({ verbose: true }).find(m => GAMES.catur.menangVarian(s, me, m, /[+#]/.test(m.san))); if (w) return { a: 'move', from: w.from, to: w.to, promo: w.promotion }; }
    const fen = this.s.game.fen(), k = this.seq + fen; if (this.ask?.k !== k) { const a = this.ask = { k, m: null }; Promise.resolve(this.brain(fen, this.lv)).then(m => { a.m = m; }, () => { this.ask = null; }); }
    if (!this.ask.m) return null; const m = this.ask.m; this.ask = null; return { a: 'move', ...m };
  }
  view(pid) {
    const G = this.game && GAMES[this.game];
    return { code: this.code, solo: this.solo, local: this.local, lv: this.lv, says: this.game === 'werewolf' ? this.says.map(({ id, text }) => ({ id, text })) : [], you: pid, host: this.host, now: this.now(), players: this.players.map(({ id, name, av, on, pts, bot }) => ({ id, name, av, on, pts, bot: !!bot })), pick: this.pick, options: this.options(), seats: this.seated(), seq: this.seq, chat: this.chat,
      game: this.game, needs: G ? G.needs(this.s, this.c) : [], g: G ? structuredClone(G.view(this.c, this.s, pid)) : null };
  }
}
