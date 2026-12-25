# Tongkrongan

Tujuh party game buat nongkrong: Uno, Truth or Dare, Werewolf, SOS, Catur, Undercover, Siapa Paling.
Bisa main bareng lewat room (kode 4 huruf / QR), giliran di satu HP, atau lawan bot. Bot juga bisa ditambahin ke room buat ngisi kursi kosong.

## Jalanin

```bash
npm install
npm start
```

Buka http://localhost:3000. Temen satu WiFi bisa masuk lewat `http://IP-LAPTOP:3000`.

## Pasang online

Butuh hosting yang bisa jalanin Node dan WebSocket (GitHub Pages nggak bisa, itu cuma file statis).

- **Render**: push repo ini ke GitHub, lalu New > Blueprint. `render.yaml` udah ada.
- **Lainnya** (Railway, Fly, VPS): pakai `Dockerfile`.

Jalankan **satu instance** saja: room disimpan di memori, jadi hilang kalau server restart.

## Isi folder

| Path | Isi |
|---|---|
| `server.js` | File statis + WebSocket, reconnect, kick |
| `public/engine/` | Aturan game, dipakai server dan mode 1 HP |
| `public/engine/content.js` | **Semua pertanyaan, dare, hukuman, dan kata**. Tambah baris di sini. Kata baru di `KATA` juga butuh petunjuk bot di `pasang` |
| `public/engine/bots.js`, `chessbot.js` | Otak bot. Bot cuma liat info yang boleh diliat pemain biasa |
| `public/app.js`, `net.js`, `style.css` | Tampilan |
| `blender/` | Script Python semua asset 3D |
| `test/` | `npm test` (aturan), `test/e2e.mjs` (browser, butuh Playwright) |

## Aturan hasil riset

Bagian "(resmi)" di opsi lobi ngikutin buku aturan aslinya, sisanya aturan rumah yang umum.

- Uno: bawaannya lanjut sampai sisa 1 orang yang kalah; tuduh +4 bohong (resmi Mattel), skor sampai 500, tumpuk, 7-0, serobot
- Werewolf: 1 serigala di bawah 8 orang, 2 di 8-11, 3 di 12 ke atas; Pemburu dan Penyihir ala Miller's Hollow
- Undercover: seri = petunjuk ulang, Duel, Pendendam, poin beda per peran
- Catur: tambahan waktu (3+2 kayak FIDE Blitz), King of the Hill, Three-check
- SOS: SOS pertama menang. Siapa Paling: tebak siapa yang milih lo

## Render ulang asset

Arahan visual ikut [blender-skills](https://github.com/arjun988/blender-skills): character-artist (proporsi), comic-book-style (tinta inverted-hull), noir-style (lampu keras, aspal basah), genre-card-party-idle.

```bash
pip install bpy scikit-image pillow
python blender/render.py                  # semua; sebagian: render.py g_,av_topi  (--draft biar cepet)
python blender/pack.py                    # jadi WebP di public/img
```

`blender/sdf.py` itu alat pahatnya, `kit.py` isi karakter & properti (lihat `CAST`), `render.py` adegannya. `bpy` 5.3 butuh Python 3.13.

## Soundtrack

`public/audio/kentrung.mp3` instrumental orisinal, disintesis `audio/kentrung.py` (`pip install lameenc numpy`).
Pemain bisa masang MP3 sendiri dari Menu; filenya cuma disimpan di HP dia. Mau ganti lagu bawaan buat semua orang? Timpa `kentrung.mp3`, asal lo punya izin pakai lagunya.

## Lisensi pihak ketiga

chess.js (BSD-2), qrcode-generator (MIT), ws (MIT), font Protest Revolution, Barlow, Barlow Condensed (OFL).
