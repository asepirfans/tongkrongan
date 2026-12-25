// node test/e2e.mjs <folder-screenshot> <game,...|1hp|home> : butuh Playwright
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, what] = process.argv.slice(2), port = 4000 + Math.floor(Math.random() * 2000), srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: port }, stdio: 'inherit' });
await new Promise(r => setTimeout(r, 700)); const URL_ = `http://localhost:${port}/`, b = await chromium.launch(); let bad = 0;
const open = async (w = 390, h = 844, u = URL_) => { const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log('ERR', e.stack); }); p.on('console', m => { if (m.type() === 'error') { bad++; console.log('CONSOLE', m.text()); } }); await p.goto(u); if (!u.includes('?r=')) await p.click('[data-a=masuk]'); return p; };
const shot = (p, n, o) => p.screenshot({ path: `${dir}/${n}.png`, ...o });
const wide = async (p, n) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) { bad++; console.log('MELUBER', n, o); } };
const step = p => p.evaluate(() => { // klik satu aksi acak yang tersedia
  const f = document.querySelector('.stage form.form:not([data-f=write])'); if (f) { f.querySelector('input').value = 'petunjuk'; f.requestSubmit(); return 'form'; }
  const sq = [...document.querySelectorAll('.cb button')]; if (sq.length) { const d = document.querySelector('.cb .to'); if (d) { d.click(); document.querySelector('[data-a=promo]')?.click(); return 'jalan'; } const im = sq.filter(x => x.querySelector('img')); im[Math.floor(Math.random() * im.length)].click(); return 'pilih'; }
  const tk = document.querySelector('.md [data-a=tukarke], .md [data-a=racuni]'); if (tk) { tk.click(); return 'pilih orang'; }
  const kt = document.querySelector('[data-a=kirimtbk]'); if (kt) { if (/\(0/.test(kt.textContent)) { document.querySelector('[data-a=tbk]').click(); return 'tebak'; } kt.click(); return 'kunci'; }
  const wr = document.querySelector('[data-a=warna]'); if (wr) { wr.click(); return 'warna'; }
  const un = document.querySelector('.stage [data-act=uno]'); if (un) { un.click(); return 'uno'; }
  const ok = [...document.querySelectorAll('.tangan .ok:not(:disabled)')]; if (ok.length) { ok[Math.floor(Math.random() * ok.length)].click(); return 'kartu'; }
  if (document.querySelector('.md [data-a=x]')) { document.querySelector('.md [data-a=x]').click(); return 'tutup'; }
  if (Math.random() < .5) document.querySelectorAll('[data-a=ch]')[Math.random() < .5 ? 0 : 1]?.click();
  const a = [...document.querySelectorAll('.stage [data-a=g]:not(:disabled), .stage [data-a=cell]:not(:disabled), .stage [data-a=liar]:not(:disabled), .stage [data-a=ramuan], [data-a=uncover]')].filter(x => !['swap', 'giveup'].includes(x.dataset.act)); if (!a.length) return null; const x = a[Math.floor(Math.random() * a.length)]; x.click(); return x.dataset.act || x.dataset.a; });
const phase = p => p.evaluate(() => document.querySelector('.stage')?.dataset.key || 'lobi');
try {
  if (what === 'home') {
    for (const [n, w, h] of [['desk', 1280, 800], ['hp', 390, 844], ['kecil', 340, 640]]) { const p = await open(w, h); await p.waitForTimeout(900); await shot(p, 'home_' + n); await shot(p, 'home_' + n + '_full', { fullPage: true }); await wide(p, n); for (let i = 0; i < 7; i++) { await p.click('.panah.kn'); await p.waitForTimeout(420); await shot(p, `menu_${n}_${i}`); const o = await p.evaluate(() => [...document.querySelectorAll('.menu > :not(.latar), .mode button, .infog h2')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1 || r.height < 5; }).map(e => e.className || e.tagName)); if (o.length) { bad++; console.log('KEPOTONG', n, i, o.join()); } } await p.click('[data-m=rules]'); await p.waitForTimeout(400); await shot(p, 'rules_' + n); await p.click('.md .x'); await p.click('[data-m=create]'); await p.waitForTimeout(400); await shot(p, 'create_' + n); }
    const p = await open(); await p.waitForTimeout(400); await p.click('[data-m=kode]'); await p.fill('#code', 'ZZZZ'); await p.click('.md .btn'); await p.fill('#name', 'A'); await p.click('.md .big'); await p.waitForTimeout(500); console.log('kode salah:', await p.textContent('#toast'), '| modal tetap:', await p.isVisible('.md'));
  } else if (what === '1hp') {
    for (const g of (process.argv[4] || 'tod,werewolf,undercover,paling,sos,uno').split(',')) {
      const p = await open(); await p.waitForTimeout(300); await p.click('[data-m=local]'); for (const [i, n] of ['Asep', 'Budi', 'Cici', 'Dodi'].entries()) await p.fill('#n' + i, n); if (g === 'tod') await shot(p, '1hp_setup'); await p.click('.md .red'); await p.click(`.pickg[data-game=${g}]`); if (g === 'tod') await shot(p, '1hp_lobi', { fullPage: true }); await p.click('.lobby .big.red');
      const seen = new Set(); let k = 0; for (; k < 400; k++) { const ph = await phase(p); if (!seen.has(ph)) { seen.add(ph); if (g !== 'tod' && g !== 'sos' && seen.size < 4) { await p.waitForTimeout(450); await shot(p, `1hp_${g}_${seen.size}`); } } if (ph.includes('end') || (g === 'tod' && k > 14)) break; await step(p); await p.waitForTimeout(g === 'tod' ? 500 : 15); } console.log('1hp', g, k, await phase(p)); await p.context().close();
    }
  } else if (what.startsWith('bot:')) {
    for (const g of what.slice(4).split(',')) for (const online of g === 'catur' ? [0, 1] : [0]) {
      const p = await open(g === 'sos' ? 1280 : 390, 844); await p.waitForTimeout(400);
      if (online) { await p.click('[data-m=create]'); await p.fill('#name', 'Asep'); await p.click('.md .big'); await p.click('[data-a=bot]'); await p.click(`.pickg[data-game=${g}]`); } else { await p.click('.mode [data-m=bot]'); if (g === 'catur') { await p.waitForTimeout(300); await shot(p, 'bot_modal'); } await p.fill('#bname', 'Asep'); await p.click('.md .big'); await p.click(`.pickg[data-game=${g}]`); }
      if (g === 'catur') await p.click('.seg [data-v=jago]'); await p.waitForTimeout(200); await shot(p, `bot_${g}_lobi${online}`, { fullPage: true }); await p.click('.lobby .big.red'); await p.waitForSelector('.stage'); await wide(p, g);
      const seen = new Set(), t0 = Date.now(); let said = 0; while (Date.now() - t0 < (g === 'catur' ? 20000 : 85000)) { const ph = await phase(p); if (!seen.has(ph)) { seen.add(ph); await p.waitForTimeout(400); await shot(p, `bot_${g}_${seen.size}`); } if (ph.includes('end') || (g === 'tod' && seen.size >= 5)) break; if (ph.includes('day') && (said = await p.locator('.clues li').count()) < 3) { await p.waitForTimeout(500); continue; } if (said) { await shot(p, 'bot_debat'); said = 0; } await step(p); await p.waitForTimeout(120); }
      console.log('bot', g, online ? 'online' : 'lokal', [...seen].join(' > '), g === 'catur' ? await p.textContent('.hist') : ''); if (g === 'catur') await shot(p, 'bot_catur_mid' + online); await p.context().close();
    }
  } else for (const g of what.split(',')) {
    const host = await open(1280, 860); await host.waitForTimeout(300); await host.click('[data-m=create]'); await host.fill('#name', 'Asep'); await host.click('.md .big'); await host.waitForSelector('.lobby'); const code = await host.textContent('.invite strong'), ps = [host];
    for (const [i, n] of ['Budi', '<b>Cici', 'Dodi', 'Eka'].entries()) { const p = await open(390, 844, URL_ + '?r=' + code); await p.waitForSelector('#name'); await p.fill('#name', n); await p.click(`.avs button:nth-child(${i + 2})`); await p.click('.md .big'); await p.waitForSelector('.lobby'); ps.push(p); }
    await host.click(`.pickg[data-game=${g}]`); if (process.argv[4]) for (const [k, i] of process.argv[4].split(',').map(x => x.split(':'))) await host.click(`.seg [data-k=${k}]:nth-child(${i})`).catch(() => {}); if (g === 'catur') { await host.click('.seg [data-a=seat]:nth-child(2)'); } await host.waitForTimeout(300); await shot(host, g + '_lobi'); if (g === 'tod') { await shot(ps[1], 'lobi_hp', { fullPage: true }); await ps[1].click('.dock [data-a=chat]'); await ps[1].fill('#chatin', 'halo <img src=x onerror=alert(1)>'); await ps[1].keyboard.press('Enter'); await ps[1].waitForTimeout(300); await shot(ps[1], 'chat_hp'); await ps[1].click('.chat .ib'); await host.click('.reacts button'); }
    await host.click('.lobby .big.red'); await host.waitForSelector('.stage'); const seen = new Set(); let k = 0, end = false; const t0 = Date.now();
    for (; k < 900 && Date.now() - t0 < 42000; k++) {
      const ph = await phase(host); if (!seen.has(ph)) { seen.add(ph); await host.waitForTimeout(g === 'tod' ? 3500 : 450); await shot(host, `${g}_${seen.size}_${ph}_desk`); for (const p of [ps[1], ps[2]]) await wide(p, g + ph); await shot(ps[1], `${g}_${seen.size}_${ph}_hp`); }
      if (g === 'sos' && k === 60) { await host.waitForTimeout(300); await shot(ps[1], 'sos_mid_hp'); await shot(host, 'sos_mid_desk'); } if (g === 'catur' && k === 90) { await host.waitForTimeout(300); await shot(ps[1], 'catur_mid_hp'); await shot(host, 'catur_mid_desk'); await shot(ps[2], 'catur_nonton_hp'); }
      if (ph.includes('end')) { end = true; break; } if (g === 'tod' && seen.size >= 5) break;
      if (k === 5 && g !== 'tod') { await ps[1].reload(); await ps[1].waitForSelector('.stage', { timeout: 5000 }); } // sambung ulang
      const day = ph.includes('day') || ph.includes('dawn') || ph.includes('verdict') || ph.includes('reveal'); for (const p of day ? [host] : ps) await step(p); await host.waitForTimeout(g === 'tod' ? 400 : 20);
    } console.log(g, 'langkah', k, 'fase', [...seen].join(' > '), end ? 'SELESAI' : ''); for (const p of ps) await p.context().close();
  }
} catch (e) { bad++; console.log(e); } finally { await b.close(); srv.kill(); console.log(what, 'masalah:', bad); process.exitCode = bad ? 1 : 0; }
