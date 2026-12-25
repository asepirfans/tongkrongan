"""Soundtrack orisinal: kentrung (ukulele senar nilon) + bass betot + gendang paralon + tepuk tangan. Semua disintesis di sini."""
import numpy as np, lameenc, sys
SR = 44100; rng = np.random.default_rng(27); BPM = 104; B = 60/BPM; BARS = 32; T = int((BARS*4*B)*SR); mix = np.zeros((T+SR*3, 2))
def put(x, t, g=1, pan=0):
    i = int(t*SR); n = min(len(x), len(mix)-i); mix[i:i+n, 0] += x[:n]*g*np.cos((pan+1)*np.pi/4)*1.41; mix[i:i+n, 1] += x[:n]*g*np.sin((pan+1)*np.pi/4)*1.41
def pluck(f, d, br=.5, mute=False):  # Karplus-Strong, tuning pecahan
    N = SR/f; n = int(N); fr = N-n; L = int(d*SR); b = rng.uniform(-1, 1, n+2); 
    for _ in range(int(7-br*4)): b = .5*(b+np.roll(b, 1))
    p = max(2, int(n*.18)); b = b-.55*np.roll(b, p); out = np.empty(L); dec = .968 if mute else .9945-.0012*(f/400)
    k = 0; buf = b.copy(); m = n+1; prev = 0.
    out_l = []
    blk = np.zeros(L+m+2); blk[:m] = buf[:m]
    for i in range(m, L, n-1):  # proses per blok, vektor
        e = min(i+n-1, L); idx = np.arange(i, e); blk[idx] = dec*((1-fr)*(.62*blk[idx-n]+.38*blk[idx-n-1])+fr*(.62*blk[idx-n-1]+.38*blk[np.maximum(idx-n-2, 0)]))
    x = blk[:L]; x = x*np.minimum(1, np.arange(L)/60)*np.exp(-np.arange(L)/SR*(9 if mute else 1.5)); return x/np.abs(x).max()
cache = {}
def P(f, d, br=.5, mute=False):
    k = (round(f, 1), d, br, mute); cache.setdefault(k, [pluck(f, d, br, mute) for _ in range(3)]); return cache[k][rng.integers(3)]
hz = lambda m: 440*2**((m-69)/12)
CH = {'Em': (67, 64, 67, 71), 'D': (69, 62, 66, 69), 'C': (67, 60, 64, 72), 'B7': (66, 63, 66, 69), 'G': (67, 62, 67, 71), 'Am': (69, 60, 64, 69)}; ROOT = {'Em': 40, 'D': 38, 'C': 36, 'B7': 35, 'G': 43, 'Am': 45}
A = ['Em', 'Em', 'Am', 'B7', 'Em', 'G', 'Am', 'B7']; BB = ['C', 'D', 'Em', 'Em', 'C', 'D', 'B7', 'B7']; prog = A+A+BB+A
def strum(t, ch, down=True, g=1., mute=False, d=.9):
    ns = CH[ch] if down else CH[ch][::-1]
    for i, m in enumerate(ns): put(P(hz(m), d, .75 if down else .95, mute), t+i*(.0085 if down else .006)+rng.uniform(0, .003), g*.17*(1-.08*i)*rng.uniform(.85, 1.1), -.32)
def drum(kind):
    n = int(.32*SR); t = np.arange(n)/SR
    if kind == 'dum': return np.sin(2*np.pi*(62*t+26*(1-np.exp(-t*34))/34*3))*np.exp(-t*13)+rng.normal(0, .2, n)*np.exp(-t*220)
    if kind == 'tak': x = rng.normal(0, 1, n); x = x-np.roll(x, 1)*.6; return (x*np.exp(-t*62)*.5+np.sin(2*np.pi*415*t)*np.exp(-t*42)*.7)
    if kind == 'tuk': return np.sin(2*np.pi*(190*t+5*(1-np.exp(-t*40))/4))*np.exp(-t*30)
    if kind == 'krek': x = rng.normal(0, 1, n); x = x-2*np.roll(x, 1)+np.roll(x, 2); return x*np.exp(-t*85)*.2
def clap():
    n = int(.25*SR); t = np.arange(n)/SR; x = np.zeros(n)
    for _ in range(6): o = int(rng.uniform(0, .022)*SR); s = rng.normal(0, 1, n-o)*np.exp(-np.arange(n-o)/SR*rng.uniform(55, 90)); s = np.convolve(s, np.ones(5)/5, 'same')-np.convolve(s, np.ones(28)/28, 'same'); x[o:] += s
    return x/np.abs(x).max()
def hey():  # sorakan rame "hoo" dari formant noise+gergaji, bukan rekaman orang
    n = int(.42*SR); t = np.arange(n)/SR; x = np.zeros(n)
    for _ in range(9):
        f = rng.uniform(115, 190); v = f*(1+.10*np.exp(-t*12)-.10*t/.42)*(1+.012*np.sin(2*np.pi*5*t+rng.uniform(0, 6))); ph = 2*np.pi*np.cumsum(v)/SR+rng.uniform(0, 6)
        for h in range(1, 16): fh = f*h; amp = np.exp(-((fh-470)/150)**2)+.6*np.exp(-((fh-820)/170)**2)+.12*np.exp(-((fh-2500)/300)**2)+.05; x += amp*np.sin(ph*h)
    return x/np.abs(x).max()*np.minimum(1, t/.03)*np.minimum(1, (t[-1]-t)/.16)
MEL = {16: [(0, 76), (.75, 79), (1.5, 78), (2, 76), (3, 74)], 17: [(0, 74), (.75, 78), (1.5, 76), (2, 74), (3, 69)], 18: [(0, 71), (1, 74), (1.5, 76), (2.5, 71)], 19: [(0, 67), (.5, 69), (1, 71), (2, 64)], 20: [(0, 72), (.75, 76), (1.5, 79), (2, 76), (3, 72)], 21: [(0, 74), (.75, 78), (1.5, 81), (2, 78), (3, 74)], 22: [(0, 75), (1, 78), (2, 81), (3, 83)], 23: [(0, 83), (.5, 81), (1, 78), (1.5, 75), (2, 71)]}
RIFF = [(0, 64), (.5, 67), (1, 71), (1.5, 69), (2, 67), (2.5, 66), (3, 64), (3.5, 59)]
sw = .035
for b, ch in enumerate(prog):
    t0 = b*4*B; full = b >= 4; brk = b in (15, 23, 31)
    for beat, dn, g, mu in ((0, 1, 1, 0), (.75, 0, .5, 1), (1, 1, .85, 1), (1.5, 0, .75, 0), (2, 1, .6, 1), (2.5, 0, .85, 0), (3, 1, .95, 0), (3.25, 0, .5, 0), (3.5, 1, .55, 1), (3.75, 0, .6, 0)):
        if brk and beat >= 2: continue
        strum(t0+(beat+(sw if beat % .5 else 0))*B, ch, bool(dn), g, bool(mu), .4 if mu else .9)
    if full:
        r = ROOT[ch]
        for beat, m, g in ((0, r, 1), (1.5, r, .7), (2, r+7 if r < 42 else r-5, .85), (3, r, .8), (3.5, r+12 if r < 40 else r, .55)):
            if brk and beat >= 2: continue
            x = P(hz(m), .6, .12); x = np.tanh(np.convolve(x, np.ones(14)/14, 'same')*2.4); put(x, t0+beat*B, g*.42)
        for beat, k, g in ((0, 'dum', 1), (.75, 'tuk', .35), (1, 'tak', .7), (1.75, 'tuk', .4), (2, 'dum', .7), (2.5, 'dum', .85), (3, 'tak', .8), (3.5, 'tuk', .45), (3.75, 'tuk', .3)):
            if not (brk and beat >= 2): put(drum(k), t0+beat*B, g*.34, .1)
        for i in range(8): put(drum('krek'), t0+(i*.5)*B, .16 if i % 2 else .09, .45)
    if b >= 8 or b in (3, 7):
        for beat in (1, 3): 
            if not (brk and beat == 3): put(clap(), t0+beat*B, .24, .3)
    if brk:
        for beat in (2, 2.5, 3): put(clap(), t0+beat*B, .36, 0); put(drum('dum'), t0+beat*B, .34); strum(t0+beat*B, ch, True, 1.1, True, .4)
        put(hey(), t0+3*B, .2)
    if b in (11, 27): put(hey(), t0+3*B, .15)
    for beat, m in MEL.get(b, []): put(P(hz(m), 1.1, .9), t0+beat*B, .3, .35)
    if b in (6, 7, 14, 24, 25, 28, 29): 
        for beat, m in RIFF: put(P(hz(m), .7, .9), t0+beat*B, .24, .35)
# ruangan kecil pinggir jalan
ir = rng.normal(0, 1, (int(.32*SR), 2))*np.exp(-np.arange(int(.32*SR))/SR*15)[:, None]; N = 1 << int(np.ceil(np.log2(len(mix)+len(ir)))); wet = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N)*np.fft.rfft(ir[:, c], N), N)[:len(mix)] for c in (0, 1)], 1); wet *= np.abs(mix).max()/np.abs(wet).max()
x = mix+wet*.13; x[:len(x)-T] += x[T:]; x = x[:T]  # ekor nyambung ke awal: loop mulus
X = np.fft.rfft(x, axis=0); fq = np.fft.rfftfreq(len(x), 1/SR); X *= (fq**2/(fq**2+38**2))[:, None]; x = np.fft.irfft(X, len(x), axis=0); x = np.tanh(x/np.percentile(np.abs(x), 99.7)*.95)*.82; pcm = (x*32767).astype(np.int16)
e = lameenc.Encoder(); e.set_bit_rate(112); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); open(sys.argv[1], 'wb').write(e.encode(pcm.tobytes())+e.flush()); print('durasi', T/SR, 'rms', np.sqrt((x**2).mean()).round(3), 'puncak', np.abs(x).max().round(3))
