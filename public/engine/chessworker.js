import { bestMove } from './chessbot.js';
const port = typeof self !== 'undefined' && typeof document === 'undefined' && self.postMessage ? self : (await import('node:worker_threads')).parentPort;
const run = ({ n, fen, lv }) => { let move = null; try { move = bestMove(fen, lv); } catch (e) { console.error(e); } port.postMessage({ n, move }); };
if (port.on) port.on('message', run); else port.onmessage = e => run(e.data);
