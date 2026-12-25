"""python render.py [filter,...] [--draft]"""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True); DR = '--draft' in sys.argv
pats = next((a for a in sys.argv[1:] if a[0] != '-'), '').split(','); JOBS = {}
if DR: RES[0] = 1.8
def job(n, w, h, smp=64): return lambda f: JOBS.__setitem__(n, (f, w, h, smp))
def bust(k, extra=None):
    def f(): orang(k, tangan_=False, res=.05); extra and extra(); inkall(.018); malam((0, 0, -.3)); camera((-1.7, -9.2, .5), (0, 0, -.36), 90)
    return f
for k in ('gondrong', 'peci', 'topi', 'hudi', 'helm', 'gempal', 'klimis', 'mohawk'): JOBS['av_'+k] = (bust(k), 420, 420, 64)
def bola():
    for s, c in ((0, '#38ff9c'),): ball(.42, (1.15, -1.0, -1.35), mat(c, .1, emit=2.2)); ball(.5, (1.15, -1.0, -1.35), mat('#d9ffe9', .02, 0, 0, .92)); light('POINT', 'Orb', (.7, -1.7, -.9), 45, .3, '#38ff9c')
def senter(): 
    g = group((-1.05, -1.35, -1.35), 0, 1, None, (0, 24)); ink(cyl(.17, 1.0, (0, 0, -.5), cel('#b8bcc0', .15, metal=1), g)); ink(cyl(.17, .3, (0, 0, .1), cel('#b8bcc0', .15, metal=1), g, r2=.28)); cyl(.24, .05, (0, 0, .26), mat('#fff1c4', .2, emit=9), g); light('POINT', 'Senter', (-.7, -1.7, -.75), 40, .2, '#ffe7a8')
def ketapel():
    g = group((1.0, -1.25, -1.25), 0, 1.15, None, (0, -10)); m = cel('#6b4122', .5); tube([(0, 0, -1), (0, 0, 0)], .13, m, g); [tube([(0, 0, -.05), (sd*.3, 0, .25), (sd*.36, 0, .8)], .1, m, g) for sd in (-1, 1)]; tube([(-.36, -.02, .75), (-.1, -.35, .55), (.1, -.35, .55), (.36, -.02, .75)], .045, cel('#a81f16'), g); ink(box((.26, .1, .2), (0, -.36, .55), cel('#23130a'), g, .03))
def ramuan():
    for x, c in ((-1.12, '#38ff9c'), (1.1, '#ff3a3a')):
        g = group((x, -1.25, -1.75), 0, .95); lathe([(.02, 0), (.3, .02), (.42, .25), (.38, .5), (.17, .72), (.15, .95), (.2, .97), (.2, 1.04), (.02, 1.04)], mat(c, .1, emit=1.6), g); ink(lathe([(.02, 1.0), (.14, 1.0), (.16, 1.22), (.02, 1.24)], cel('#8a5a30'), g)); light('POINT', 'R%s' % x, (x*.7, -1.9, -1.2), 26, .3, c)
for n, k, e in (('r_pemburu', 'pemburu', ketapel), ('r_penyihir', 'penyihir', ramuan), ('r_serigala', 'serigala', None), ('r_peramal', 'dukun', bola), ('r_dokter', 'mantri', None), ('r_warga', 'ronda', senter), ('r_kosong', 'kosong', None), ('r_bot', 'bot', None)): JOBS[n] = (bust(k, e), 480, 480, 64)
def pc(k, w):
    def f():
        piece(k, w, rot=0 if k != 'n' else -12); inkall(.02); world('#40486a', .7); light('AREA', 'Key', (-3, -4, 4), 330, .8, '#fff0dc', (0, 0, .8)); light('AREA', 'Rim', (3, 2, 2.4), 260, .8, '#ff3018' if w else '#5fe6d6', (0, 0, .8)); camera((0, -7, 3.1), (0, 0, .86), 50, 2.16)
    return f
for k in 'prnbqk':
    for w in (1, 0): JOBS[f'pc_{"wb"[1-w]}{k}'] = (pc(k, w), 200, 200, 48)
@job('bottle', 220, 760)
def _(): bottle(None); inkall(.02); world('#40486a', .7); light('AREA', 'Key', (-3, -4, 3), 380, 1, '#fff0dc', (0, 0, 1)); light('AREA', 'Rim', (3, 1, 2), 300, 1, '#ff3018', (0, 0, 1)); camera((0, -9, 1.08), (0, 0, 1.08), 50, 2.4)
@job('g_tod', 760, 760)
def _():
    q = cyl(1.9, .3, (0, 0, .15), cel('#4b2f1d', .6, grime=.6), bev=.06); torus(1.88, .07, (0, 0, .2), cel('#8d9296', .2, metal=1)); [box((.03, 3.5, .02), (x, 0, .305), cel('#1b0f08'), None, 0) for x in (-1, -.4, .25, .85)]
    bottle(None, (.8, -.95, .66), (-90, 0, 42), 1.0)
    for t, x, y, r, c, i in (('T', -1.0, .75, 14, '#ded4c0', '#15110f'), ('D', .95, 1.0, -14, '#b3211a', '#efe5d2')): g = group((x, y, 1.35), r, 1, None, (-12, 0)); box((1.35, .12, 1.95), (0, 0, 0), cel(c, .5, grime=.4), g, .1); text(t, 1.7, (0, -.09, 0), cel(i, .5), g, depth=.03, bev=.003, font='tebal.ttf')
    inkall(.022); malam((0, 0, .8), .9); camera((-.6, -8.6, 5), (0, 0, .75), 74)
@job('g_uno', 900, 760)
def _():
    W = dict(m='#d3281b', k='#eaa91c', h='#2c8a4b', b='#1f6cb0', x='#17161a')
    def kt(p, loc, rot, c, t, s=1):
        g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]; box((1.5, .07, 2.2), (0, 0, 0), cel('#efe6d3', .4, grime=.2), g, .034); box((1.32, .02, 2.02), (0, -.04, 0), cel(W[c], .35, grime=.25), g, .008)
        if c == 'x':
            for i, k in enumerate('mbhk'): box((.42, .02, .42), (-.21+.42*(i in (1, 2)), -.06, .21-.42*(i > 1)), cel(W[k], .3), g, .01, (0, 0, 0))
        text(t, 1.45 if len(t) < 2 else 1.15, (0, -.085, 0), cel('#f4ecdc', .3), g, depth=.02, bev=0, font='tebal.ttf'); [text(t, .34, (sd*-.48, -.07, sd*.76), cel('#f4ecdc', .3), g, rot=(90, 0 if sd > 0 else 180, 0), depth=.008, bev=0, font='tebal.ttf') for sd in (1, -1)]
    for i, (c, t) in enumerate((('b', '7'), ('m', '+2'), ('x', '+4'), ('k', '0'), ('h', '3'))): a = (i-2)*17; kt(None, (2.7*sin(rad(a)), -.09*i, .1+2.7*cos(rad(a))-1.1), (-7, a, 0), c, t, 1.12)
    inkall(.02); malam((0, 0, 1.4)); camera((-1.2, -9.5, 2.0), (0, 0, 1.3), 50)
@job('g_werewolf', 760, 760)
def _(): ball((2.15, .05, 2.15), (.1, 2.2, .35), mat('#c22316', .9, emit=.45)); [ball((r, .04, r), (x, 2.1, z), mat('#8d140c', .9, emit=.3)) for x, z, r in ((-1.2, 1.0, .28), (1.35, .1, .3), (.9, 1.7, .22))]; orang('serigala', tangan_=False, res=.05); malam((0, 0, -.2)); camera((-1.9, -10.5, -.4), (0, 0, -.25), 82)
@job('g_sos', 760, 760)
def _():
    for t, x, y, z, r, tl, c, i in (('S', -1.15, .1, .62, 12, -4, '#8b8780', '#c4231a'), ('O', .05, -.3, .62, -5, 3, '#8b8780', '#14110f'), ('S', 1.2, .12, .62, -14, -3, '#8b8780', '#c4231a'), ('O', .12, .1, 1.82, 9, 6, '#b3211a', '#efe5d2')):
        g = group((x, y, z), r, 1.12, None, (0, tl)); sculpt(ss(.02, warp(rbox((0, 0, 0), (.54, .4, .54), .05), .012, 22, x), *[ell((a, -.42, b), (.09, .07, .07)) for a, b in ((-.5, .5), (.53, -.2), (.2, .55), (-.55, -.45))]), (-.8, -.7, -.8), (.8, .7, .8), cel(c, .9, grime=.5), g, .018); text(t, 1.05, (0, -.405, 0), cel(i, .6), g, depth=.012, bev=.002, font='tebal.ttf')
    malam((0, 0, 1.1)); camera((-1, -9, 2.6), (.03, 0, 1.12), 84)
@job('g_catur', 760, 760)
def _():
    box((3.1, 3.1, .3), (0, 0, .15), cel('#1c120c', .5), None, .06); [box((.68, .68, .06), (-1.02+i*.68, -1.02+j*.68, .31), cel('#7a1a14' if (i+j) % 2 else '#d9cdb5', .5, grime=.4), None, .01) for i in range(4) for j in range(4)]
    piece('k', False, None, (-.35, -.3, .34), 1.3); piece('n', True, None, (.75, -.5, .34), 1.25, 16); piece('q', True, None, (.45, .75, .34), 1.15); piece('p', False, None, (-1.0, .45, .34), 1.05); g = piece('p', True, None, (.1, -1.25, .6), .95); g.rotation_euler = (rad(8), rad(86), rad(25))
    inkall(.022); malam((0, 0, 1), 1.1); camera((-3.2, -8.2, 4.2), (0, 0, 1), 72)
@job('g_undercover', 760, 760)
def _(): orang('agen', tangan_=False, res=.05); inkall(.018); malam((0, 0, -.2)); camera((-1.7, -10.5, .3), (0, 0, -.2), 84)
@job('g_paling', 760, 760)
def _():
    g = orang('gempal', tangan_=False, res=.05); a = crown(g, (0, .12, .95), 1.45); a.rotation_euler = (rad(-5), rad(6), 0); tunjuk(None, (-2.15, -1.2, .2), (0, 6, 12), .95, 'c', '#1f5c36'); tunjuk(None, (2.1, -1.2, -.35), (0, -8, 168), .95, 'e', '#17181c')
    inkall(.02); malam((0, 0, 0)); camera((-.4, -10.5, .6), (0, 0, -.1), 72)
def tembok():
    """Bata plester ngelupas: bata asli di balik plester, bukan cuma noda."""
    m = bpy.data.materials.new('MAT_Tembok_NOINK'); m.use_nodes = True; t = m.node_tree; N = t.nodes.new; L = t.links.new; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (rad(90), 0, 0); L(tc.outputs['Object'], mp.inputs[0])
    br = N('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = .62; br.inputs['Color1'].default_value = lin('#7c3a28'); br.inputs['Color2'].default_value = lin('#5e2a1e'); br.inputs['Mortar'].default_value = lin('#3b3632'); br.inputs['Mortar Size'].default_value = .018; L(mp.outputs[0], br.inputs['Vector'])
    no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .17; no.inputs['Detail'].default_value = 9; no.inputs['Roughness'].default_value = .62; L(tc.outputs['Object'], no.inputs['Vector']); rp = N('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .555; rp.color_ramp.elements[1].position = .565; L(no.outputs[0], rp.inputs[0])
    n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .5; n2.inputs['Detail'].default_value = 8; L(tc.outputs['Object'], n2.inputs['Vector']); pl = N('ShaderNodeMixRGB'); pl.inputs[1].default_value = lin('#3d4f50'); pl.inputs[2].default_value = lin('#5d706e'); L(n2.outputs[0], pl.inputs[0])
    mx = N('ShaderNodeMixRGB'); L(rp.outputs[0], mx.inputs[0]); L(pl.outputs[0], mx.inputs[1]); L(br.outputs[0], mx.inputs[2]); L(mx.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .7; bp.inputs['Distance'].default_value = .25; iv = N('ShaderNodeInvert'); L(rp.outputs[0], iv.inputs[1]); L(iv.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal']); o = box((64, .6, 24), (0, 13, 12), cel('#17181c'), None, 0); o.data.materials[0] = m
def poster():
    def kertas(x, z, w, h, c, baris, r=0, ink_='#141213'):
        g = group((x, 12.62, z), 0, 1); g.rotation_euler = (0, rad(r), 0); box((w, .05, h), (0, 0, 0), cel(c, .8, grime=.35), g, .01)
        for t, sz, dz, *cc in baris: text(t, sz, (0, -.04, dz), cel(cc[0] if cc else ink_, .7), g, depth=.004, bev=0, font='tebal.ttf')
    kertas(-13.2, 9.6, 3.6, 2.5, '#d9b53a', [('SEDOT WC', .95, .55), ('24 JAM', .8, -.3), ('LANGSUNG DATANG', .36, -.95)], -4)
    kertas(-9.4, 8.4, 2.6, 3.4, '#d8d1c0', [('TERIMA KOS', .58, 1.0, '#a81f16'), ('PUTRA', 1.1, .2), ('BEBAS JAM MALAM', .33, -.7), ('ASAL SOPAN', .33, -1.15)], 3)
    kertas(-16.6, 7.6, 2.4, 3.2, '#a81f16', [('PARKIR', .72, .9, '#efe6d3'), ('MOTOR', .72, .1, '#efe6d3'), ('2000', 1.0, -.9, '#efe6d3')], -2)
    kertas(-6.0, 11.6, 3.0, 1.5, '#d8d1c0', [('DILARANG', .52, .32, '#a81f16'), ('KENCING DI SINI', .42, -.28)], 2)
    q = text('XII IPS 3', 1.9, (-14.6, 12.66, 4.2), cel('#c9c2b1', .9, grime=.5), None, depth=.004, bev=0); q.rotation_euler = (rad(90), rad(-6), 0)
@job('hero', 1760, 1100, 48)
def _():
    import random; random.seed(3); INK[0] = .03; H = 7.3
    # aspal basah
    a = box((90, 60, .2), (0, 10, -.1), cel('#17181c'), None, 0); m = bpy.data.materials.new('MAT_Aspal_NOINK'); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .16; no.inputs['Detail'].default_value = 5; rp = t.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .44; rp.color_ramp.elements[0].color = (.04,)*3+(1,); rp.color_ramp.elements[1].position = .56; rp.color_ramp.elements[1].color = (.5,)*3+(1,); tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], no.inputs['Vector']); t.links.new(no.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], b.inputs['Roughness']); b.inputs['Base Color'].default_value = lin('#1b1c21'); a.data.materials[0] = m
    # tembok + rolling door + mural
    tembok(); poster()
    for i in range(34): box((15, .26, .42), (4.5, 12.55, .3+i*.4), cel('#5d666b', .5, grime=.5), None, .12)
    for x in (-3.4, 12.4): box((.7, .8, 14), (x, 12.5, 7), cel('#2b2726'), None, .05)
    # papan neon
    box((9.2, .5, 2.9), (5, 11.9, 15.3), cel('#121214'), None, .1); text('WARKOP 24 JAM', 1.75, (5, 11.55, 15.25), mat('#ff2a12', .3, emit=11), None, depth=.05, bev=0); light('AREA', 'Neon', (5, 10.6, 14.4), 1500, 4, '#ff2a12', (3, 4, 3))
    # terpal
    n = 12
    for i in range(n): x = -4+i*17.6/(n-1); box((1.62, 7.5, .09), (x, 9, 13.1), cel('#1f4f7a' if i % 2 else '#c9622a', .8, grime=.6), None, .02, (10, 0, 0))
    for x in (-4.4, 13.4): cyl(.13, 12.6, (x, 5.4, 6.2), cel('#6b7074', .3, metal=1))
    for x in (0, 8.4): cyl(.11, 3.2, (x, 6.2, 11.6), mat('#eafff6', .3, emit=14), None, (0, 90, 0)); light('AREA', 'TL_%d' % x, (x, 5.8, 11.2), 1250, 2.4, '#dcfff0', (x*.7, 0, 3))
    # gerobak
    g = group((11.2, 8.6, 0)); box((5, 2.6, 3.4), (0, 0, 2.6), cel('#1b5d54', .5, grime=.6), g, .06); box((5.4, 3, .2), (0, 0, 4.4), cel('#5a3a22', .5, grime=.6), g, .04); text('KOPI  INDOMIE', .85, (0, -1.33, 2.8), cel('#e2d6bd', .6), g, depth=.01, bev=0)
    for i in range(5): cyl(.34, .95, (-2+i*.75, -.4, 5), cel(('#b3211a', '#c9962a', '#2c6b3f', '#c9622a', '#d9cdb5')[i], .3), g, bev=.05)
    ABU = '#6f747b'  # celana seragam
    st = lambda x, y, c, r=0: stool(None, (x, y, 0), c, 2.65)
    def duduk(k, x, y, r, pose=None, look=(0, 0), mood=None, **kw):
        w = kw.pop('st', '#b3211a'); w and st(x, y, w); j = {**DEF, **(pose or {})}; g = orang(k, None, (x, y, H), r, 1, pose, look, res=.06, mood=mood); kaki(g, j, res=.06, **kw); return g
    # gitaris: pusat adegan
    g = duduk('gondrong', 1.5, .2, -6, dict(neck=(0, -.25, -1.5), chest=(0, -.05, -2.6), el=(-2.0, -.5, -3.3), er=(2.25, -.35, -3.2), wl=(-.45, -1.75, -3.35), wr=(2.25, -1.75, -2.35)), (7, 3), 'nyanyi', celana=ABU, sepatu='#17181c'); gitar(g, (-.1, -1.3, -3.55), (0, 69, 0), .98)
    duduk('topi', -3.6, 1.0, 40, dict(neck=(0, -.45, -1.6), chest=(0, -.2, -2.7), el=(-1.7, -1.1, -3.4), er=(1.7, -1.1, -3.4), wl=(-.25, -2.3, -2.7), wr=(.25, -2.35, -2.75)), (4, 2), 'nyanyi', celana='#26364f', sepatu='#ddd5c4', st='#1f4f7a')
    ps = dict(neck=(0, -.6, -1.7), chest=(0, -.3, -2.75), sl=(-1.24, -.3, -2.25), sr=(1.24, -.3, -2.25), el=(-1.75, -1.2, -3.5), er=(1.75, -1.0, -3.1), wl=(-.75, -2.7, -3.6), wr=(.85, -2.6, -2.95), kl=(-1.55, -2.7, -4.35), kr=(1.55, -2.7, -4.35), al=(-1.6, -2.5, -7.0), ar=(1.6, -2.5, -7.0))
    g = duduk('gempal', 6.4, .9, -34, ps, (-4, 4), 'senyum', celana=ABU, sepatu='#ddd5c4'); galon(g, (0, -2.75, -7.3), 1.18)
    duduk('hudi', -1.0, 5.2, 10, dict(el=(-1.8, -.7, -3.4), er=(1.8, -.7, -3.4), wl=(-.9, -2.4, -3.75), wr=(.9, -2.4, -3.75)), (0, 2), 'senyum', celana='#1b1c20', sepatu='#ddd5c4', st='#1f4f7a')
    duduk('klimis', 4.95, 5.4, -8, dict(el=(-1.8, -.7, -3.4), er=(1.75, -.6, -3.3), wl=(-.9, -2.3, -3.75), wr=(.75, -1.7, -2.5)), (0, 3), 'nyanyi', celana='#22304a', sepatu='#ddd5c4')
    # peti kayu + jajanan
    q = group((-1.1, -2.6, 0), 6); [box((3.0, .12, .52), (0, y, .35+i*.62), cel('#6a4526', .6, grime=.6), q, .03) for y in (-1.0, 1.0) for i in range(3)]; [box((.12, 2.0, .52), (x, 0, .35+i*.62), cel('#5a3a20', .6, grime=.6), q, .03) for x in (-1.45, 1.45) for i in range(3)]; [box((3.1, .5, .1), (0, -.78+i*.52, 1.92), cel('#7a5230', .6, grime=.6), q, .02) for i in range(4)]
    esteh(q, (-1.0, -.35, 1.97), 1.15); esteh(q, (-.35, .35, 1.97), 1.15, '#3b1d10'); bottle(q, (.35, .5, 1.97), (0, 0, 0), .72); bottle(q, (.8, .15, 1.97), (0, 0, 0), .72)
    cyl(.62, .06, (.62, -.5, 2.0), cel('#e9e5da', .3), q, bev=.02); [ball((.21, .16, .12), (.62+.27*cos(i*1.05), -.5+.27*sin(i*1.05), 2.12+.13*(i > 5)), cel('#c9812a', .6, grime=.4), q, (0, 0, i*50)) for i in range(7)]
    motor(None, (10.6, 2.6, 0), 28, '#1d2a4a', 1.1)
    ps = dict(neck=(0, .1, -1.4), kl=(-1.0, -2.2, -5.1), kr=(1.0, -2.2, -5.1), al=(-1.3, -1.8, -8.0), ar=(1.3, -1.8, -8.0), el=(-1.9, -.4, -3.4), er=(1.9, -.4, -3.4), wl=(-1.0, -1.9, -4.0), wr=(1.0, -1.9, -4.0)); g = orang('helm', None, (10.9, 2.9, 8.95), -46, 1, ps, (8, 3), res=.06, mood='senyum'); kaki(g, {**DEF, **ps}, res=.06, celana='#1b1c20', sepatu='#ddd5c4')
    motor(None, (-11.5, 6.4, 0), 158, '#a81f16', 1.1)
    dasar = dict(kl=(-.5, -.2, -7.6), kr=(.65, -.6, -7.5), al=(-.55, .2, -10.4), ar=(.85, -.8, -10.4))
    for k, x, y, r, c, lk, sr, ps in (('peci', -6.6, 6.6, 22, None, (-4, 0), 1, dict(el=(-1.75, -.4, -3.3), er=(1.9, -.2, -3.4), wl=(-.5, -1.6, -2.6), wr=(1.5, -1.0, -4.6))), ('mohawk', 7.4, 8.2, -14, '#22304a', (4, 0), 0, dict(el=(-1.75, -.5, -3.3), er=(1.75, -.5, -3.3), wl=(.35, -1.3, -3.2), wr=(-.35, -1.35, -2.9)))):
        ps = {**dasar, **ps}; g = orang(k, None, (x, y, 10.75), r, 1, ps, lk, res=.06, mood='senyum'); j = {**DEF, **ps}; lo = np.array([-2.6, -2.6, -11.4]); hi = np.array([2.6, 2, -3.4])
        if sr: sculpt(warp(strands(su(.4, cap((0, .1, -4.5), (0, -.05, -9.6), 1.02, 1.12)), .05, 9), .03, 5), lo, hi, kotak('#1d5c46', '#d8c27a', 1.3, .22), g, .05); esteh(g, (-.5, -1.95, -2.9), 1.0)
        else: sculpt(warp(su(.25, *[f for sd, kn, an in ((-1, 'kl', 'al'), (1, 'kr', 'ar')) for f in (cap(np.array(j['pel'])+(sd*.42, 0, 0), j[kn], .56, .44), cap(j[kn], j[an], .43, .36))], ell(j['pel'], (.92, .75, .7))), .03, 5), lo, hi, c, g, .05)
        for an in ('al', 'ar'): f = np.array(j[an])+(0, -.4, -.1); sculpt(ell(f, (.32, .72, .27)), f-1, f+1, '#ddd5c4' if not sr else '#17181c', g, .04)
    # --- set dressing: satu cerita, "abis pulang sekolah belum pada balik" ---
    for i in range(26): box((2.0, 1.5, .5), (-26+i*2.02, 10.6, .25), cel('#d8d3c6' if i % 2 else '#1a1a1c', .7, grime=.5), None, .06)  # trotoar
    def tas(p, x, y, r, c): g = group((x, y, 0), r, 1, p, (-12, 0)); sculpt(warp(su(.25, rbox((0, 0, 1.15), (.85, .5, 1.1), .42), rbox((0, -.42, .75), (.62, .3, .55), .25)), .03, 6), (-1.2, -1.1, -.1), (1.2, .8, 2.6), c, g, .04); tube([(-.25, .1, 2.2), (0, .1, 2.6), (.25, .1, 2.2)], .07, cel('#111113'), g); box((1.0, .04, .05), (0, -.735, 1.02), cel('#c9ccd0', .2, metal=1), g, .01)
    tas(None, -5.6, -1.2, 25, '#23406b'); tas(None, 11.6, -1.4, -30, '#7d1a12')
    def sandal(x, y, r, c):
        for sd in (-1, 1): g = group((x+sd*.42*cos(rad(r)), y+sd*.42*sin(rad(r)), .06), r+sd*9); q = ball((.3, .68, .07), (0, 0, 0), cel(c), g); tube([(-.2, .12, .05), (0, -.32, .2), (.2, .12, .05)], .045, cel('#e9e5da'), g)
    sandal(3.6, -4.3, 24, '#1f5f8f'); sandal(-7.6, -2.4, -35, '#2f7d4a')
    g = group((8.9, -3.3, 0), -26, .82); sculpt(rbox((0, 0, .85), (1.15, .48, .85), .22), (-1.4, -.8, -.1), (1.4, .8, 1.9), '#1b1c20', g, .035)  # speaker bluetooth
    for x in (-.5, .5): cyl(.4, .1, (x, -.48, .85), cel('#0b0b0c', .8), g, (90, 0, 0)); torus(.4, .045, (x, -.52, .85), mat('#ff3a20' if x < 0 else '#35d6c4', .3, emit=4), g, (90, 0, 0)); cyl(.17, .16, (x, -.5, .85), cel('#8d9296', .2, metal=1), g, (90, 0, 0))
    q = box((1.5, 2.1, .05), (-2.9, -4.7, .03), cel('#e9e5da', .8), None, .01); q.rotation_euler = (0, 0, rad(28)); q = box((1.45, 1.9, .06), (-2.5, -4.3, .08), cel('#c4b48f', .8), None, .02); q.rotation_euler = (0, 0, rad(12))  # kertas ulangan
    # lampu bohlam bergelantungan: practical light
    for a, b, dr in (((-15, 7, 13.6), (-4.4, 5.4, 12.3), 1.5), ((13.4, 5.4, 12.3), (21, 1, 14.5), 1.2), ((-4.4, 5.2, 12.4), (13.4, 5.2, 12.4), .9)):
        pt = [tuple(a[k]+(b[k]-a[k])*t/10-(4*dr*(t/10)*(1-t/10) if k == 2 else 0) for k in range(3)) for t in range(11)]; tube(pt, .03, cel('#050506'))
        for t in range(1, 10): x, y, z = pt[t]; cyl(.07, .18, (x, y, z-.1), cel('#0c0c0d'), bev=0); ball(.17, (x, y, z-.33), mat('#ffb45a', .3, emit=14))
    light('AREA', 'Bohlam', (3, 1.5, 11.4), 700, 6, '#ffb970', (2, 0, 4))
    # kabel & bulan
    for i in range(5): tube([(-32, 9+i*.4, 18.5+i*.55), (-8, 10+i*.3, 15.6+i*.6), (30, 11, 20+i*.5)], .045, cel('#050506'))
    inkall(.03); world('#1a2238', .45)
    light('AREA', 'Key_Jalan', (-9, -13, 15), 6800, 1.6, '#ffdfb0', (0, 1, 4)); light('AREA', 'Rim_Tosca', (-15, 8, 9), 2600, 2, '#3fd6c6', (-3, 2, 4)); light('AREA', 'Rim_Merah', (17, 5, 8), 2300, 2, '#ff3018', (5, 1, 4))
    camera((-3.2, -21.5, 5.6), (-1.2, 3, 6.3), 33); cd = bpy.context.scene.camera.data; cd.dof.use_dof = True; cd.dof.focus_distance = 21.4; cd.dof.aperture_fstop = .32; bpy.context.scene.view_settings.exposure = .55
for n, (f, w, h, smp) in JOBS.items():
    if not any(p in n for p in pats): continue
    t = time.time(); reset(); INK[0] = .018; f(); t1 = time.time()-t
    if n == 'hero' and not DR: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, n+'.blend'), compress=True)
    k = 2 if DR else 1
    if n == 'hero':
        render(os.path.join(OUT, 'hero.png'), w//k, h//k, 20 if DR else smp); print('DONE hero', round(time.time()-t), flush=True)
        for m in bpy.data.materials:
            if m.name.startswith('MAT_#ff2a12'): next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = .12
        bpy.data.lights['LGT_Neon'].energy = 40; n = 'hero_off'
    render(os.path.join(OUT, n+'.png'), w//k, h//k, 20 if DR else smp); print('DONE', n, round(t1), round(time.time()-t), flush=True)
