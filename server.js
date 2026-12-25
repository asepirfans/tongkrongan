// Server Tongkrongan: file statis + room realtime lewat WebSocket. Room disimpan di memori.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes, randomInt } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads'; import { WebSocketServer } from 'ws';
import { Room, Oops } from './public/engine/room.js';

const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'), PORT = process.env.PORT ?? 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.mp3': 'audio/mpeg' };
// Bot catur mikir di thread sendiri, jadi room lain nggak ikut nge-lag
let brainW, brainN = 0; const waiting = new Map();
const brain = (fen, lv) => new Promise((ok, no) => {
  if (!brainW) { const w = brainW = new Worker(new URL('./public/engine/chessworker.js', import.meta.url)); w.unref(); const die = e => { if (e) console.error(e); if (brainW === w) brainW = null; for (const q of waiting.values()) q.no(e); waiting.clear(); }; w.on('message', m => { const q = waiting.get(m.n); waiting.delete(m.n); m.move ? q?.ok(m.move) : q?.no(); }); w.on('error', die); w.on('exit', () => { if (brainW === w) die(); }); }
  const n = ++brainN; waiting.set(n, { ok, no }); brainW.postMessage({ n, fen, lv });
});
const rooms = new Map(), MAX_ROOMS = 2000;

const server = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  if (p === '/api/health') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{"tongkrongan":true}'); return; }
  const f = path.normalize(path.join(PUB, p === '/' ? 'index.html' : p));
  if (!f.startsWith(PUB + path.sep)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('Nggak ketemu'); const h = { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': /\.(webp|woff2|mp3)$/.test(f) ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' };
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || ''); // Safari/iPhone wajib Range buat muter audio
    if (m && (m[1] || m[2])) { const n = b.length, a = m[1] ? +m[1] : Math.max(0, n - m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > z) return r.writeHead(416, { 'content-range': `bytes */${n}` }).end(); return r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${n}` }).end(b.subarray(a, z + 1)); }
    r.writeHead(200, h).end(b); });
});

const ABC = 'BCDFGHJKLMNPRSTVWXZ';
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(c)); return c; };
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const sync = R => { for (const [id, ws] of R.socks) send(ws, { t: 'view', v: R.room.view(id) }); };
const err = (ws, e) => { if (!(e instanceof Oops)) console.error(e); send(ws, { t: 'err', msg: e instanceof Oops ? e.message : 'Ada yang error di server' }); };

function enter(ws, R, id, token) {
  const old = R.socks.get(id); if (old && old !== ws) { old.at = null; send(old, { t: 'bye', msg: 'Lo buka room ini di tab lain' }); old.close(); }
  R.socks.set(id, ws); ws.at = { R, id }; R.room.online(id, true); R.room.touched = Date.now(); send(ws, { t: 'in', code: R.room.code, id, token }); sync(R);
}
function out(ws) { const a = ws.at; if (!a) return; ws.at = null; a.R.socks.delete(a.id); a.R.room.leave(a.id); a.R.tokens.delete(a.id); sync(a.R); }

function handle(ws, m) {
  if (m.t === 'create' || m.t === 'join') {
    out(ws);
    let R;
    if (m.t === 'create') { if (rooms.size >= MAX_ROOMS) throw new Oops('Server lagi penuh, coba lagi nanti'); R = { room: new Room(newCode(), { brain }), socks: new Map(), tokens: new Map() }; }
    else {
      R = rooms.get(String(m.code || '').toUpperCase()); if (!R) { send(ws, { t: 'gone' }); throw new Oops('Room nggak ketemu, cek lagi kodenya'); }
      if (m.token) for (const [id, t] of R.tokens) if (t === m.token) return enter(ws, R, id, t);
      if (m.resume) { send(ws, { t: 'gone' }); return; }
    }
    const id = randomBytes(6).toString('hex'), token = randomBytes(18).toString('base64url');
    R.room.join({ id, name: m.name, av: m.av }); if (m.t === 'create') { rooms.set(R.room.code, R); if (m.game) try { R.room.act(id, { t: 'pick', game: m.game }); } catch {} }
    R.tokens.set(id, token); return enter(ws, R, id, token);
  }
  if (!ws.at) throw new Oops('Masuk room dulu');
  const { R, id } = ws.at;
  if (m.t === 'leave') { out(ws); return; }
  if (m.t === 'react') { const k = Number(m.k); if (Number.isInteger(k) && k >= 0 && k < 8) for (const w of R.socks.values()) send(w, { t: 'react', id, k }); return; }
  R.room.act(id, m);
  for (const [i, w] of R.socks) if (!R.room.get(i)) { R.socks.delete(i); R.tokens.delete(i); w.at = null; send(w, { t: 'bye', msg: 'Lo dikeluarin host dari room' }); }
  sync(R);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', ws => {
  ws.alive = true; ws.tokens = 30; ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', d => { if (ws.tokens <= 0) return; ws.tokens--; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; try { handle(ws, m); } catch (e) { err(ws, e); } });
  ws.on('close', () => { const a = ws.at; if (a && a.R.socks.get(a.id) === ws) { a.R.socks.delete(a.id); a.R.room.online(a.id, false); sync(a.R); } });
});
setInterval(() => { for (const ws of wss.clients) ws.tokens = Math.min(30, ws.tokens + 5); for (const [c, R] of rooms) { try { if (R.room.tick()) sync(R); } catch (e) { console.error(e); } if (!R.socks.size && Date.now() - R.room.touched > 30 * 60000) rooms.delete(c); } }, 500);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
server.listen(PORT, () => console.log(`Tongkrongan jalan di http://localhost:${server.address().port}`));
