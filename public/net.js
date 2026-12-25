import { Room, GAMES } from './engine/room.js';
const mem = { get(k) { try { return JSON.parse(localStorage.getItem('tk_' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('tk_' + k) : localStorage.setItem('tk_' + k, JSON.stringify(v)); } catch {} } };
export { mem };
export const hasServer = async () => { try { const r = await fetch('api/health', { signal: AbortSignal.timeout(8000) }); return r.ok && (await r.json()).tongkrongan === true; } catch { return false; } };

// Online: server yang megang semua state, sini cuma kirim aksi & terima view.
export class Online {
  constructor(first, on) { this.on = on; this.first = first; this.tries = 0; this.open(); }
  open() {
    const ws = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { this.tries = 0; this.on.net(true); ws.send(JSON.stringify(this.id ? { t: 'join', code: this.code, token: this.token, resume: true } : this.first)); };
    ws.onmessage = e => {
      if (this.dead) return; const m = JSON.parse(e.data);
      if (m.t === 'in') { Object.assign(this, { code: m.code, id: m.id, token: m.token }); mem.set('room', { code: m.code, token: m.token }); }
      else if (m.t === 'view') this.on.view(m.v); else if (m.t === 'err') { this.on.err(m.msg); if (!this.id) this.close(); }
      else if (m.t === 'react') this.on.react(m.id, m.k); else if (m.t === 'bye') { this.close(); this.on.bye(m.msg); } else if (m.t === 'gone') { if (!this.id && !this.first.resume) return; mem.set('room', null); this.close(); this.on.bye(this.id || this.first.resume ? 'Room-nya udah bubar' : ''); }
    };
    ws.onclose = () => { if (this.dead) return; this.on.net(false); setTimeout(() => this.dead || this.open(), Math.min(8000, 500 * 2 ** this.tries++)); };
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); else this.on.err('Lagi nyambung ulang…'); }
  close() { this.dead = true; this.ws.close(); }
  leave() { if (this.ws.readyState === 1) this.ws.send('{"t":"leave"}'); mem.set('room', null); this.close(); }
}

// Mode 1 HP: Room yang sama, jalan di browser. Fase rahasia pakai layar "oper HP".
let bw, bn = 0; const bq = new Map();
const brain = (fen, lv) => new Promise((ok, no) => {
  const here = async () => { const { bestMove } = await import('./engine/chessbot.js'); return bestMove(fen, lv); };
  try { bw ||= Object.assign(new Worker(new URL('./engine/chessworker.js', import.meta.url), { type: 'module' }), { onmessage: e => { const q = bq.get(e.data.n); bq.delete(e.data.n); e.data.move ? q?.ok(e.data.move) : q?.no(); }, onerror: () => { bw = { postMessage: m => { bq.get(m.n).here(); } }; for (const q of bq.values()) q.here(); } }); } catch { return here().then(ok, no); }
  const n = ++bn; bq.set(n, { ok, no, here: () => { bq.delete(n); here().then(ok, no); } }); bw.postMessage({ n, fen, lv });
});
const HIDDEN = { uno: ['play'], werewolf: ['role', 'night', 'sihir', 'vote'], undercover: ['word', 'vote'], paling: ['vote', 'tebak'] };
export class Local {
  constructor(list, on, pick) { this.on = on; this.one = list.length === 1; this.room = new Room('1HP', { solo: !this.one, local: true, brain }); list.forEach((p, i) => this.room.join({ id: 'p' + i, ...p })); if (pick) this.room.pick = pick; if (this.one) this.room.fill(); this.iv = setInterval(() => { if (this.room.tick()) this.sync(); }, 300); this.sync(); }
  sync() {
    const r = this.room; if (this.one) return this.on.view(r.view('p0'));
    const all = r.game ? GAMES[r.game].needs(r.s, r.c) : [], need = all.filter(i => !r.get(i)?.bot), hid = r.game && HIDDEN[r.game]?.includes(r.s.phase);
    if (hid) { if (!need.includes(this.seat)) { this.seat = need[0] || null; this.cover = this.seat; } } else { this.seat = null; this.cover = null; }
    this.turn = need[0] || r.host;
    const v = r.view(hid ? this.seat : null); v.you = hid ? this.seat : this.turn; v.cover = this.cover; v.botTurn = all.length > 0 && !need.length; v.idle = hid && !this.seat; if (v.botTurn) { v.you = null; if (v.g.moves) v.g.moves = {}; } this.on.view(v);
  }
  uncover() { this.cover = null; this.sync(); }
  send(m) {
    if (this.one) { try { if (m.t === 'react') return this.on.react('p0', m.k); this.room.act('p0', m); if (m.t === 'pick') this.room.fill(); } catch (e) { return this.on.err(e.message); } return this.sync(); }
    const r = this.room, who = m.t === 'game' ? (this.seat || (m.a === 'vote' && r.game === 'tod' ? this.turn : this.turn)) : r.host, id = r.game && r.s.ids.includes(who) ? who : r.host, was = this.seat;
    try { r.act(id, m); if (was && m.a === 'pick') { const g = r.view(was).g; if (g.role === 'peramal' && m.id in g.intel) this.on.intel(m.id, g.intel[m.id]); } if (m.a !== undefined && r.game !== 'uno') this.seat = null; } catch (e) { this.on.err(e.message); return; }
    this.sync();
  }
  close() { clearInterval(this.iv); } leave() { this.close(); }
}
