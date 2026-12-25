"""Kit v2 'anak tongkrongan': manusia hasil pahat SDF, tinta inverted-hull, lampu keras. Arah: comic-book-style + noir-style."""
import bpy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_base import *
import kit_base as K
from sdf import *
INK = [.018]
def ink_mat():
    if 'MAT_Ink' in bpy.data.materials: return bpy.data.materials['MAT_Ink']
    m = bpy.data.materials.new('MAT_Ink'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new
    o, tr, em, mx, ge, lp, mt = N('ShaderNodeOutputMaterial'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeEmission'), N('ShaderNodeMixShader'), N('ShaderNodeNewGeometry'), N('ShaderNodeLightPath'), N('ShaderNodeMath')
    em.inputs[0].default_value = (.004, .003, .004, 1); mt.operation = 'GREATER_THAN'
    s = N('ShaderNodeMath'); s.operation = 'SUBTRACT'; t.links.new(lp.outputs['Is Camera Ray'], s.inputs[0]); t.links.new(ge.outputs['Backfacing'], s.inputs[1]); t.links.new(s.outputs[0], mt.inputs[0]); mt.inputs[1].default_value = .5
    t.links.new(mt.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); return m
def ink(o, w=None):
    if o.type != 'MESH' or not o.data.materials: return o
    n = len(o.data.materials); o.data.materials.append(ink_mat()); s = o.modifiers.new('ink', 'SOLIDIFY'); s.thickness = w or INK[0]; s.offset = 1; s.use_flip_normals = True; s.material_offset = n; s.use_rim = False; return o
def cel(col, rough=.55, emit=0, grime=.25, metal=0):
    """Toon keras + sedikit gloss + noda, biar nggak plastik."""
    col = C.get(col, col); n = f'MAT_cel_{col}_{rough}_{emit}_{grime}_{metal}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
    o, toon, gl, mx, rgb, no, rp, co, em, ad = N('ShaderNodeOutputMaterial'), N('ShaderNodeBsdfToon'), N('ShaderNodeBsdfAnisotropic'), N('ShaderNodeMixShader'), N('ShaderNodeMixRGB'), N('ShaderNodeTexNoise'), N('ShaderNodeValToRGB'), N('ShaderNodeTexCoord'), N('ShaderNodeEmission'), N('ShaderNodeAddShader')
    toon.inputs['Size'].default_value = .82; toon.inputs['Smooth'].default_value = .12; gl.inputs['Roughness'].default_value = rough
    no.inputs['Scale'].default_value = 3.2; no.inputs['Detail'].default_value = 7; rp.color_ramp.elements[0].position = .42; rp.color_ramp.elements[1].position = .6; rp.color_ramp.interpolation = 'EASE'
    c = lin(col); rgb.inputs[1].default_value = [x*(1-grime) for x in c[:3]]+[1]; rgb.inputs[2].default_value = c
    L(co.outputs['Object'], no.inputs['Vector']); L(no.outputs[0], rp.inputs[0]); L(rp.outputs[0], rgb.inputs[0]); L(rgb.outputs[0], toon.inputs[0]); mx.inputs[0].default_value = .75 if metal else .09
    if metal: gl.inputs[0].default_value = c
    L(toon.outputs[0], mx.inputs[1]); L(gl.outputs[0], mx.inputs[2]); L(rgb.outputs[0], em.inputs[0]); em.inputs[1].default_value = emit or .035
    L(mx.outputs[0], ad.inputs[0]); L(em.outputs[0], ad.inputs[1]); L(ad.outputs[0], o.inputs[0]); return m
RES = [1.0]
def sculpt(f, lo, hi, m, p=None, res=.028, line=True, w=None):
    r = march(f, lo, hi, res*RES[0])
    if r is None: return None
    v, t = r; me = bpy.data.meshes.new('sdf'); me.from_pydata(v.tolist(), [], t.tolist()); me.update(); me.shade_smooth()
    o = bpy.data.objects.new('SM_sdf', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m if not isinstance(m, str) else cel(m))
    if p: o.parent = p
    if line: ink(o, w)
    return o
SK = dict(a='#c78f63', b='#b07a52', c='#d9a57a', d='#976848', e='#b57c52')

def muda(p, skin='a', mood='datar', fat=0, eye='#24120a', brow='#120c0a'):
    """Kepala remaja: rahang ramping, pipi halus, alis tipis, mata lebih lebar. mood: datar | senyum | nyanyi | songong | tengil"""
    sk = cel(SK.get(skin, skin), .5, grime=.1); w = .93+.2*fat
    f = su(.26, ell((0, .12, .3), (.73, .87, .74)), ell((0, -.24, -.16), (.6*w, .56, .66)), sym(ell((.33*w, -.24, -.4), (.26, .34, .3))), ell((0, -.42, -.66), (.27*w+.06*fat, .3, .22)))
    f = su(.16, f, sym(ell((.36*w, -.55, -.2), (.17+.05*fat, .17, .16))), ell((0, -.66, -.79), (.13, .12, .09)), sym(cap((.14, -.72, .27), (.44, -.58, .25), .06)))
    f = ss(.1, f, sym(ell((.27, -.92, .05), (.19, .18, .125)))); f = su(.08, f, cap((0, -.76, .12), (0, -.93, -.15), .045, .075), sym(ell((.075, -.86, -.18), (.06, .08, .05))))
    lid = dict(datar=.1, senyum=.085, nyanyi=.05, songong=.055, tengil=.075)[mood]
    f = su(.02, f, sym(inter(ell((.27, -.64, .05), (.184, .184, .178)), plane((0, 0, -1), -(.05+lid)))), sym(inter(ell((.27, -.64, .05), (.18, .18, .168)), plane((0, 0, 1), -.035-(.05 if mood == 'senyum' else 0)))))
    mz = -.47; sm = dict(datar=.005, senyum=.055, nyanyi=0, songong=.02, tengil=.045)[mood]
    if mood == 'nyanyi': f = su(.06, f, ell((0, -.74, mz-.06), (.19, .1, .17))); f = ss(.03, f, ell((0, -.9, mz-.06), (.125, .3, .115)))
    else:
        lips = su(.04, sym(cap((0, -.835, mz+.03), (.17, -.76, mz+.014+sm), .04, .018)), sym(cap((0, -.828, mz-.048), (.13, -.765, mz-.025+sm), .048, .018))); f = su(.05, f, lips); f = ss(.02, f, sym(cap((0, -.88, mz-.006), (.2, -.785, mz-.002+sm), .014)))
    f = su(.05, f, sym(ss(.04, ell((.755, .1, 0), (.07, .16, .22), (0, 0, 20)), ell((.83, .04, .02), (.05, .09, .14))))); f = su(.16, f, cap((0, .14, -.6), (0, .22, -1.7), .3+.08*fat, .36+.08*fat)); sculpt(f, (-1.05, -1.15, -1.7), (1.05, 1.1, 1.12), sk, p, .024)
    if mood != 'nyanyi': sculpt(sym(su(.02, cap((0, -.872, mz-.006), (.11, -.85, mz-.006+sm*.3), .013), cap((.11, -.85, mz-.006+sm*.3), (.21, -.775, mz+.002+sm*1.25), .013, .009))), (-.4, -1, -.7), (.4, -.5, -.2), cel('#4a1d17', .8, grime=0), p, .01, line=False)
    if mood == 'nyanyi': ball((.13, .1, .12), (0, -.7, mz-.06), cel('#2a0907', .6, grime=0), p); box((.17, .05, .045), (0, -.775, mz+.02), cel('#efe8da', .3, grime=0), p, .015); ball((.08, .06, .035), (0, -.77, mz-.13), cel('#a8443c', .5, grime=0), p)
    gx = dict(songong=-.03, tengil=.03).get(mood, 0)
    for sd in (-1, 1):
        ball(.165, (sd*.27, -.64, .05), cel('#ece4d6', .2, grime=.04), p); x = sd*.262+gx
        ball((.074, .025, .082), (x, -.799, .048), cel(eye, .1, grime=0), p); ball((.04, .012, .046), (x, -.822, .048), cel('#050303', .1, grime=0), p); ball(.016, (x-.03, -.83, .08), mat('white', .3, emit=2), p)
        u = .05 if mood == 'songong' and sd > 0 else .03 if mood == 'nyanyi' else 0; t = .03 if mood in ('songong', 'tengil') else -.01
        sculpt(su(.03, cap((sd*.13, -.8, .27-t+u), (sd*.33, -.74, .315+u), .03, .034), cap((sd*.33, -.74, .315+u), (sd*.49, -.58, .265+u), .033, .012)), (-.7, -1, 0), (.7, -.4, .5), cel(brow, .8), p, .013, w=.005)
def poni(p, helai, col='#14100f', res=.02):
    """helai: daftar (titik..., r0, r1): gumpalan rambut meruncing."""
    fs = []
    for pts, r0, r1 in helai:
        n = len(pts)-1
        for i in range(n): fs.append(cap(pts[i], pts[i+1], r0+(r1-r0)*i/n, r0+(r1-r0)*(i+1)/n))
    a = np.array([q for h in helai for q in h[0]]); f = su(.07, *fs); g = lambda q: f(q)+.011*np.sin(np.arctan2(q[..., 0], q[..., 2]+1.2)*70+q[..., 1]*5); sculpt(g, a.min(0)-.35, a.max(0)+.35, cel(col, .4, grime=.1), p, res, w=.012)
def gitar(p, loc, rot, s=1, kayu='#c07a35'):
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]; f = su(.32, ell((0, 0, -.75), (1.12, .6, .95)), ell((0, 0, .55), (.82, .6, .72))); f = inter(f, lambda q: np.abs(q[..., 1])-.3); sculpt(off(f, .02), (-1.5, -.6, -2), (1.5, .6, 1.6), cel(kayu, .2, grime=.25), g, .03)
    q = cyl(.33, .03, (0, -.335, .2), cel('#120a06'), g, (90, 0, 0), 0); torus(.37, .035, (0, -.335, .2), cel('#efe2c4'), g, (90, 0, 0)); box((.62, .08, .16), (0, -.36, -.95), cel('#23130a'), g, .03); box((.26, .16, 3.3), (0, -.3, 2.3), cel('#2d180d'), g, .04); box((.4, .15, .72), (0, -.24, 4.25), cel('#23130a'), g, .05)
    for i in range(13): box((.27, .02, .025), (0, -.39, .8+i*.24), cel('#c9ccd0', .2, metal=1), g, 0)
    for x in (-.09, -.054, -.018, .018, .054, .09): tube([(x*1.4, -.42, -.95), (x, -.41, 3.95)], .007, cel('#efe9da'), g)
    for z in (4.05, 4.28, 4.5):
        for sd in (-1, 1): cyl(.05, .16, (sd*.26, -.22, z), cel('#c9ccd0', .2, metal=1), g, (0, 90, 0))
    # stiker
    box((.42, .02, .26), (.55, -.335, -.95), cel('#c4231a'), g, .01, (0, 24, 0)); box((.3, .02, .3), (-.55, -.335, -.55), cel('#e6dcc7'), g, .01, (0, -14, 0)); return g
def face(p, skin='a', mood='datar', fat=0, eye='#2a1409', eyes=True, brow='#120c0a', shade=False):
    """Kepala + leher. mood: datar | galak | nyengir | songong."""
    sk = cel(SK.get(skin, skin), .5); w = 1+.2*fat
    cr = ell((0, .12, .3), (.73, .87, .74)); ev = -.6*(.8 if fat else 1)
    f = su(.22, cr, ell((0, -.26, -.2), (.6*w, .56, .7)), sym(ell((.42*w, -.18, -.5), (.24, .34, .3))), rbox((0, -.4, -.76), (.34*w, .27, .17), .13))
    f = su(.14, f, sym(cap((.32, -.6, -.13), (.52*w, -.3, -.02), .13)), ell((0, -.7, -.9), (.2, .15, .13)))
    f = su(.1, f, sym(cap((.12, -.79, .25), (.45, -.62, .24), .085)))
    f = ss(.1, f, sym(ell((.27, -.93, .06), (.19, .19, .115))), sym(ell((.62*w, -.62, -.42), (.12, .2, .22))) if not fat else sym(ell((.9, -.9, -.4), (.1, .1, .1))))
    f = su(.07, f, cap((0, -.77, .2), (0, -.98, -.16), .06, .1), sym(ell((.105, -.89, -.2), (.075, .1, .06))))
    lid = dict(datar=.075, galak=.05, nyengir=.06, songong=.03)[mood]; tilt = dict(datar=0, galak=.45, nyengir=.1, songong=-.1)[mood]
    if eyes: f = su(.02, f, sym(inter(ell((.27, -.655, .06), (.178, .178, .168)), plane((-tilt, 0, -1), -(.06+lid)-tilt*.27))), sym(inter(ell((.27, -.655, .06), (.174, .174, .16)), plane((0, 0, 1), -.015))))
    # mulut
    mz = -.5; sm = dict(datar=0, galak=-.05, nyengir=.09, songong=.03)[mood]; side = .05 if mood == 'songong' else 0
    lips = su(.04, sym(cap((.0, -.83, mz+.035), (.17, -.75, mz+.015+sm), .042, .02)), sym(cap((0, -.82, mz-.05), (.13, -.75, mz-.03+sm), .05, .02)))
    f = su(.05, f, lips); f = ss(.02, f, sym(cap((0, -.885, mz-.005), (.2, -.79, mz-.005+sm), .014)))
    ear = ss(.04, ell((.76, .1, 0), (.075, .17, .24), (0, 0, 20)), ell((.84, .04, .02), (.05, .1, .15))); f = su(.05, f, sym(ear)); f = su(.16, f, cap((0, .12, -.65), (0, .22, -1.7), .38+.1*fat, .46+.1*fat))
    sculpt(f, (-1.05, -1.15, -1.7), (1.05, 1.1, 1.12), sk, p, .024)
    if eyes:
        for s in (-1, 1):
            ball(.158, (s*.27, -.655, .06), cel('#e6dccb', .2, grime=.1), p); a = -.012 if mood == 'songong' else 0
            ball((.066, .025, .072), (s*.27-s*.012+a*4, -.807, .055), cel(eye, .1, grime=0), p); ball((.032, .012, .036), (s*.27-s*.012+a*4, -.829, .055), cel('#050303', .1, grime=0), p); ball(.014, (s*.27-.04, -.836, .085), mat('white', .3, emit=2), p)
        t = dict(datar=-.02, galak=.11, nyengir=-.03, songong=.0)[mood]
        for s in (-1, 1):
            up = .07 if mood == 'songong' and s > 0 else 0
            sculpt(su(.03, cap((s*.1, -.865, .235-t+up*.3), (s*.33, -.79, .285+up), .045, .05), cap((s*.33, -.79, .285+up), (s*.52, -.6, .23+up*.5), .048, .018)), (-.7, -1, 0), (.7, -.4, .5), cel(brow, .8), p, .014, w=.006)
    if mood == 'nyengir': box((.2, .03, .045), (0, -.845, mz+.012), cel('#efe6d6', .3), p, .01)
    return cr

def stub(p, w=1, col='#1a100c', full=False):  # jenggot
    j = su(.2, ell((0, -.26, -.2), (.6*w, .56, .7)), sym(ell((.42*w, -.18, -.5), (.24, .34, .3))), rbox((0, -.4, -.76), (.34*w, .27, .17), .13), ell((0, -.7, -.9), (.2, .15, .13)))
    b = inter(warp(off(j, .075 if full else .035), .02, 21), plane((0, -.55, 1), (-.06 if full else -.2)/1.141), plane((0, 1, 0), .12 if full else -.35))
    b = ss(.05, b, ell((0, -.95, -.47), (.26, .4, .13)), ell((0, -1, -.05), (.44, .5, .27)))
    sculpt(b, (-1, -1.1, -1.25), (1, .2, 0), cel(col, .85), p, .02, w=.01)
def kumis(p, col='#140c09', tebal=1):
    sculpt(su(.05, *[cap((s*.02, -.955, -.37), (s*.27, -.77, -.46), .062*tebal, .022) for s in (-1, 1)]), (-.4, -1.1, -.6), (.4, -.6, -.25), cel(col, .85), p, .014, w=.008)
def cambang(p, col='#17100d'):
    for s in (-1, 1): sculpt(inter(ell((0, .12, .1), (.765, .8, .8)), rbox((s*.7, -.22, -.05), (.12, .16, .3), .04)), (-1, -.6, -.5), (1, .2, .4), cel(col, .85), p, .02, w=.008)

def kotak(a, b, sc=3.2, w=.32):
    """Kain kotak-kotak / garis (flanel, sarung)."""
    m = cel(a).copy(); m.name = f'MAT_kotak_{a}_{b}'; t = m.node_tree; N = t.nodes.new; L = t.links.new
    toon = next(n for n in t.nodes if n.type == 'BSDF_TOON'); src = toon.inputs[0].links[0].from_socket; tc = N('ShaderNodeTexCoord'); se = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], se.inputs[0]); fac = None
    for ax in ('X', 'Z'):
        mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = sc; L(se.outputs[ax], mu.inputs[0]); fr = N('ShaderNodeMath'); fr.operation = 'FRACT'; L(mu.outputs[0], fr.inputs[0]); gt = N('ShaderNodeMath'); gt.operation = 'LESS_THAN'; gt.inputs[1].default_value = w; L(fr.outputs[0], gt.inputs[0])
        h = N('ShaderNodeMath'); h.operation = 'MULTIPLY'; h.inputs[1].default_value = .5; L(gt.outputs[0], h.inputs[0])
        if fac: ad = N('ShaderNodeMath'); L(fac, ad.inputs[0]); L(h.outputs[0], ad.inputs[1]); fac = ad.outputs[0]
        else: fac = h.outputs[0]
    mx = N('ShaderNodeMixRGB'); L(fac, mx.inputs[0]); L(src, mx.inputs[1]); mx.inputs[2].default_value = lin(C.get(b, b)); L(mx.outputs[0], toon.inputs[0]); return m

# ---------- rambut & kepala ----------
CR = ell((0, .12, .3), (.73, .87, .74))
def strands(f, amp=.028, fr=26, up=False):
    def g(p):
        a = np.arctan2(p[..., 0], -(p[..., 1]-.2) if not up else p[..., 2]); return f(p)+amp*np.sin(a*fr+np.sin(p[..., 2]*5)*1.2)*np.clip(ln(p[..., :2])*1.6, .1, 1)
    return g
HLINE = lambda p: np.maximum.reduce([-(p[..., 2]-.02-.0*p[..., 1]), -(p[..., 1]+.12)*1.0-np.maximum(p[..., 2]-.52-.16*np.abs(p[..., 0]), -1)*3])
def garis_rambut(top=.55): # wajah bebas rambut: depan di bawah garis dahi
    return lambda p: np.minimum.reduce([(p[..., 1]+.18+.35*np.clip(p[..., 2]-.1, 0, 1)), np.full(p.shape[:-1], 9, np.float32), (p[..., 2]-top-.12*np.cos(p[..., 0]*4))*1.0*np.where(p[..., 1] < -.1, -1, -1)]) if False else np.maximum(p[..., 1]+.2, p[..., 2]-top-.1*np.cos(p[..., 0]*4.2))
def rambut(p, col='#16100d', tebal=.06, bawah=-.25, top=.6, amp=.02, extra=None):
    face_zone = garis_rambut(top); f = off(CR, tebal)
    if extra: f = su(.12, f, *extra)
    f = strands(f, amp); g = lambda q: np.maximum.reduce([f(q), np.minimum(-face_zone(q), 9)*-1*0-9, bawah-q[..., 2]])
    h = ss(.03, g, lambda q: np.maximum(q[..., 1]+.22, q[..., 2]-top-.1*np.cos(q[..., 0]*4.2)))
    h = ss(.03, h, sym(ell((.8, .06, 0), (.16, .17, .25)))); sculpt(h, (-1.15, -1.35, -1.6), (1.15, 1.45, 1.75), cel(col, .45), p, .022)

def topi(p, a, b, back=True):
    d = 1 if back else -1; g = group((0, 0, .04), 0, 1, p, (-6*d, 0)); dome = inter(off(CR, .1), plane((0, 0, -1), -.36))
    if back: dome = ss(.02, dome, rbox((0, -.95, .36), (.34, .3, .17), .15))
    sculpt(dome, (-1, -1.1, .2), (1, 1.2, 1.3), a, g, .024); br = inter(ell((0, d*1.02+.05, .36), (.62, .72, .3)), lambda q: np.abs(q[..., 2]-.36+.22*q[..., 0]**2)-.03); sculpt(br, (-.8, -2, 0), (.8, 2, .6), b, g, .022); ball(.055, (0, .12, 1.14), cel(b), g)
    if back: box((.62, .05, .09), (0, -.86, .43), cel(b), g, .02)
def peci(p, a='#100e12', b=None):
    g = group((0, .1, .36), 0, 1, p, (4, 0)); q = cyl(.8, .62, (0, 0, .33), cel(a, .9), g, r2=.72, bev=.05); q.scale = (1, 1.14, 1); ink(q)
    if b: t = torus(.79, .03, (0, 0, .1), cel(b), g); t.scale = (1, 1.14, 1)
def kupluk(p, a, b):
    f = strands(su(.1, inter(off(CR, .11), plane((0, 0, -1), -.35)), ell((0, .3, .95), (.5, .55, .4))), .018, 40); sculpt(f, (-1.1, -1.1, .2), (1.1, 1.3, 1.5), a, p, .022)
    sculpt(strands(inter(off(CR, .17), lambda q: np.abs(q[..., 2]-.42)-.13), .02, 44), (-1.1, -1.2, .1), (1.1, 1.3, .8), b, p, .022)
def helm(p, col, full=False, led=None):
    sh = ell((0, .1, .22), (1.0, 1.12, 1.0)); f = inter(shell(sh, .07), plane((0, 0, -1), .62 if not full else 1.0))
    f = ss(.05, f, rbox((0, -1.0, -.12 if not full else .08), (.66, .75, .52 if not full else .3), .22)) if full else ss(.05, f, rbox((0, -1.0, -.4), (.72, .8, .85), .3))
    if full: f = su(.08, f, inter(shell(ell((0, -.2, -.35), (.86, 1.05, .72)), .07), lambda q: np.abs(q[..., 2]+.62)-.34, plane((0, 1, 0), .1)))
    sculpt(f, (-1.2, -1.6, -1.2), (1.2, 1.4, 1.4), cel(col, .15, grime=.35), p, .026)
    if full:
        sculpt(inter(ell((0, .06, .12), (.9, 1.08, .85)), plane((0, 1, 0), -.2)), (-1, -1.3, -.6), (1, 0, .8), cel('#0a0d12', .06, grime=0), p, .03, line=False)
        if led:
            for s in (-1, 1): box((.3, .04, .09), (s*.34, -.985, .12), mat(led, .3, emit=9), p, .02, (0, s*-14, s*18))
    else:
        v = inter(shell(ell((0, .02, .3), (.98, 1.2, .9)), .025), plane((0, 0, -1), -.48), plane((0, 1, 0), -.25), plane((0, 0, 1), 1.0)); sculpt(v, (-1.2, -1.4, .3), (1.2, 0, 1.2), cel('#1c2026', .06, grime=0), p, .024)
    st = inter(off(sh, .085), lambda q: np.abs(q[..., 0])-.13, plane((0, 0, -1), -.6)); sculpt(st, (-.3, -1.4, .5), (.3, 1.4, 1.4), cel('#e9e2d2', .3), p, .024, line=False)
def kacamata(p, tint='#07080a'):
    for s in (-1, 1): sculpt(inter(ell((s*.3, -.62, .05), (.27, .33, .19)), plane((0, 1, .1), -.7)), (-.7, -1.1, -.3), (.7, -.4, .4), cel(tint, .04, grime=0), p, .016)
    tube([(-.1, -.95, .1), (.1, -.95, .1)], .03, cel(tint, .2), p)
    for s in (-1, 1): tube([(s*.54, -.78, .1), (s*.74, -.4, .09), (s*.8, .1, .08)], .026, cel(tint, .2), p)

# ---------- badan ----------
DEF = dict(neck=(0, .22, -1.35), chest=(0, .22, -2.5), pel=(0, .25, -4.6), sl=(-1.24, .22, -1.98), sr=(1.24, .22, -1.98), el=(-1.85, .3, -3.6), er=(1.85, .3, -3.6), wl=(-1.75, -.3, -4.9), wr=(1.75, -.3, -4.9))
def badan(j, w=1, fat=0):
    n, c, pe = j['neck'], j['chest'], j['pel']; 
    return su(.45, cap(c, pe, .82*w, .74*w+fat*.3), cap(tuple(np.add(c, (-.55*w, 0, .1))), tuple(np.add(c, (.55*w, 0, .1))), .72+fat*.12), cap(j['sl'], j['sr'], .4*w), cap(tuple(np.add(n, (0, .05, .05))), j['sl'], .36, .42*w), cap(tuple(np.add(n, (0, .05, .05))), j['sr'], .36, .42*w), *([ell(tuple(np.add(pe, (0, -.45, .8))), (1.1, .95, 1.05))] if fat else []))
def lengan(j, w=1, o=0, to=1.0):
    fs = []
    for s, e, h in (('sl', 'el', 'wl'), ('sr', 'er', 'wr')):
        S, E, H = map(np.array, (j[s], j[e], j[h])); 
        if to <= 1: fs.append(cap(S, S+(E-S)*to, .42*w+o, .37*w+o))
        else: fs += [cap(S, E, .42*w+o, .35*w+o), cap(E, E+(H-E)*(to-1), .34*w+o, .25*w+o)]
    return su(.12, *fs)
def tangan(p, j, sk, grip=(None, None)):
    for k, (h, e) in enumerate((('wl', 'el'), ('wr', 'er'))):
        H, E = np.array(j[h], float), np.array(j[e], float); d = (H-E)/np.linalg.norm(H-E); s = -1 if k == 0 else 1; side = np.cross(d, (0, 0, 1)); side = side/(np.linalg.norm(side)+1e-6); up = np.cross(side, d); c = H+d*.28
        fs = [ell(c, (.27, .27, .25)), cap(H, c, .22, .22)]
        for i in range(4): a = c+d*.2+side*(-.2+.135*i); b = a+d*.17-up*.16; fs.append(cap(a, b, .085, .075)); fs.append(cap(b, b-d*.17-up*.1, .075, .07))
        fs.append(cap(c-side*s*.2+up*.08, c-side*s*.2+d*.3-up*.12, .09, .075)); lo = c-.75; hi = c+.75
        sculpt(su(.05, *fs), lo, hi, sk, p, .026)
def bounds(j, m=1.1):
    a = np.array([v for v in j.values()]); return a.min(0)-m, a.max(0)+m
def baju(p, j, jenis, a, b='#15151a', skin='a', w=1, fat=0, res=.045, tangan_=True):
    """jenis: kaos | singlet | hoodie | hoodie_up | jaket | kemeja"""
    sk = cel(SK.get(skin, skin), .5); lo, hi = bounds(j); T = badan(j, w, fat); neck = np.array(j['neck']); A = a if not isinstance(a, str) else cel(a, .8); B = b if not isinstance(b, str) else cel(b, .8)
    hole = lambda r, d=.0: ell(neck+(0, -.16-d, .12), (r, r*1.05, .55)); up = {'kaos': .95, 'singlet': 0, 'kemeja': 1.45}.get(jenis, 1.92); kr = lambda f, am=.022: warp(warp(f, am, 5.5, 1), am*.6, 11, 3)
    if up < 1.9: sculpt(su(.1, lengan(j, w, 0, 2), inter(off(T, -.03), plane((0, 0, -1), 3.4))), lo, hi, sk, p, res)
    if jenis == 'singlet':
        f = ss(.05, off(T, .03), sym(ell((1.5*w, .2, -2.05), (.72, 1.2, .95))), hole(.62, .2)); sculpt(kr(f), lo, hi, A, p, res)
    elif jenis in ('kaos',): sculpt(kr(ss(.03, su(.12, off(T, .06), lengan(j, w, .09, up)), hole(.5))), lo, hi, A, p, res)
    elif jenis in ('hoodie', 'hoodie_up'):
        sculpt(kr(ss(.03, su(.18, off(T, .13), lengan(j, w, .13, up)), hole(.5)), .035), lo, hi, A, p, res)
        for s in (-1, 1): tube([(s*.22, neck[1]-.72, neck[2]-.22), (s*.27, neck[1]-1.0, neck[2]-.7), (s*.25, neck[1]-1.03, neck[2]-1.25)], .035, cel('#e4dccb'), p)
        if jenis == 'hoodie': sculpt(kr(su(.2, *[cap(neck+(np.sin(t)*.62, -.02-np.cos(t)*.62+.12, .02+.12*(1-np.cos(t))), neck+(np.sin(t+.5)*.62, -.02-np.cos(t+.5)*.62+.12, .02+.12*(1-np.cos(t+.5))), .2+.06*(1-np.cos(t))) for t in np.arange(0, 6.28, .5)]), .03), neck-1.4, neck+1.6, A, p, res)
    elif jenis in ('jaket', 'kemeja'):
        sculpt(kr(ss(.03, off(T, .04), hole(.5))), lo, hi, B, p, res); o = .15 if jenis == 'jaket' else .1
        slit = lambda q: np.maximum(np.abs(q[..., 0]-neck[0])-(.2+.13*np.clip(neck[2]+1.0-q[..., 2]-1.2, 0, 2.2)), q[..., 1]-neck[1]+.1)
        sculpt(kr(ss(.03, su(.14, off(T, o), lengan(j, w, o-.03, up)), hole(.56, .1), slit), .03), lo, hi, A, p, res)
        col = inter(shell(ell(neck+(0, .02, -.12), (.74, .74, .62)), .055), lambda q: np.abs(q[..., 2]-neck[2]-.0)-.26); col = ss(.03, col, lambda q: np.maximum(np.abs(q[..., 0]-neck[0])-.3, q[..., 1]-neck[1]+.2)); sculpt(col, neck-1.1, neck+1.1, A, p, .03)
    if tangan_: tangan(p, j, sk)
def tudung(p, a):  # hoodie dipakai
    o = su(.2, ell((0, .16, .22), (1.0, 1.1, 1.08)), ell((0, .3, -.75), (.95, .85, .8))); f = ss(.04, o, su(.2, ell((0, .1, .2), (.84, .98, .93)), ell((0, .2, -.8), (.75, .7, .75))), rbox((0, -1.0, -.02), (.62, .75, .74), .5)); sculpt(warp(f, .025, 7), (-1.3, -1.3, -1.7), (1.3, 1.6, 1.5), cel(a, .8), p, .03)
def rantai(p, j, col='#d8a429'):
    n = np.array(j['neck'])
    for i in range(23): t = -2.0+i*4.0/22; ink(ball((.062, .045, .062), n+(np.sin(t)*.56, -.1-np.cos(t)*.66, -.3-.42*np.cos(t)**2*(np.cos(t) > 0)-.02), cel(col, .15, metal=1), p), .01)

CAST = {
 'gondrong': dict(skin='c', mood='nyanyi', top=('kemeja', '#e9e5da', '#17171b'), seragam=1), 'topi': dict(skin='a', mood='senyum', top=('kaos', '#b81f17'), nomor='27'), 'hudi': dict(skin='c', mood='songong', top=('hoodie_up', '#33373d')), 'gempal': dict(skin='a', mood='senyum', top=('kemeja', '#e9e5da', '#e9e5da'), fat=.55, w=1.0, seragam=1),
 'klimis': dict(skin='c', mood='datar', top=('kemeja', 'FLANEL', '#e6e0d2')), 'peci': dict(skin='b', mood='senyum', top=('kaos', '#1d1e22')), 'helm': dict(skin='a', mood='tengil', top=('jaket', '#1f5c36', '#d9d4c6')), 'mohawk': dict(skin='e', mood='tengil', top=('jaket', '#2b456b', '#e6e0d2')),
 'pemburu': dict(skin='b', mood='tengil', top=('jaket', '#4a5230', '#cfc6b0')), 'penyihir': dict(skin='c', mood='songong', top=('hoodie_up', '#3b2358')), 'ronda': dict(skin='a', mood='datar', top=('jaket', '#4d4a35', '#c9bda2')), 'dukun': dict(skin='d', mood='songong', top=('jaket', '#19161a', '#19161a')), 'mantri': dict(skin='c', mood='datar', top=('kaos', '#2d7f78')), 'agen': dict(skin='c', mood='songong', top=('jaket', '#1b1a1d', '#e2dccd')), 'bot': dict(skin='a', top=('hoodie', '#23272d')), 'kosong': dict(skin='a', top=('hoodie_up', '#17181b')), 'serigala': dict(skin='#4a4a50', top=('hoodie', '#8e1712'))}
def kepala(k, p, mood=None):
    c = CAST[k]; fat = c.get('fat', 0); H = '#14100f'
    if k == 'serigala': return serigala(p)
    if k == 'bot': helm(p, '#1a1d22', True, '#ff3a20'); return
    if k == 'kosong': ball((.8, .7, .95), (0, .15, .05), cel('#020203', 1, emit=.001, grime=0), p); tudung(p, '#17181b'); [ball((.1, .04, .035), (sd*.26, -.66, .1), mat('#e9f4ff', .3, emit=6), p, (0, sd*12, 0)) for sd in (-1, 1)]; return
    if k == 'dukun':
        face(p, c['skin'], c['mood']); rambut(p, '#cfc7ba', .06, -1.0, .6, .03, [sym(cap((.7, .3, .1), (.72, .3, -1.0), .2, .16))]); sculpt(warp(su(.15, cap((0, -.8, -.85), (0, -.95, -1.9), .3, .05), cap((-.25, -.6, -.75), (.25, -.6, -.75), .22)), .03, 15), (-.8, -1.5, -2.1), (.8, -.2, -.4), '#d3cbbd', p, .022); kumis(p, '#d3cbbd', 1.2)
        sculpt(warp(inter(off(CR, .12), plane((0, -.2, -1), -.42)), .015, 9), (-1.1, -1.1, .1), (1.1, 1.3, 1.4), kotak('#3a1d12', '#b98a3c', 4, .18), p, .024); ink(ball((.2, .22, .16), (0, .95, .42), cel('#3a1d12'), p)); return
    muda(p, c['skin'], mood or c['mood'], fat); import random as rn; rn.seed(7)
    if k == 'gondrong':  # belah tengah, agak panjang
        rambut(p, H, .1, -.75, .78, .02, [sym(cap((.7, .15, .1), (.74, .2, -.6), .2, .1)), cap((0, .8, .2), (0, .68, -.8), .36, .22)])
        poni(p, [([(sd*.03, -.42-.04*i, 1.02-.03*i), (sd*(.3+.07*i), -.8+.05*i, .82-.06*i), (sd*(.56+.05*i), -.74+.12*i, .42-.12*i), (sd*(.68+.03*i), -.5+.1*i, .02-.12*i)], .15, .025) for sd in (-1, 1) for i in range(3)], H)
    elif k == 'topi': rambut(p, H, .05, -.2); topi(p, '#17181c', '#c9271a'); poni(p, [([(x, -.83, .42), (x+.05, -.88, .33)], .05, .015) for x in (-.2, -.08, .05, .17)], H)
    elif k == 'hudi': rambut(p, H, .06); poni(p, [([(x*.6, -.5, .66), (x*.8, -.72, .58), (x+.06, -.82+.25*abs(x), .34+rn.uniform(-.05, .06))], .13, .02) for x in (-.5, -.33, -.16, .02, .2, .38, .52)], H); tudung(p, '#33373d')
    elif k == 'gempal': rambut(p, H, .035, -.08, .62, .006)
    elif k == 'klimis':  # two-block + kacamata bening
        rambut(p, H, .025, .0, .7, .006); poni(p, [([(x*.6, .5, .92), (x*.75, -.1, 1.03), (x*.9, -.6, .84), (x+.07, -.84+.3*abs(x), .42+rn.uniform(-.06, .06))], .17, .02) for x in (-.6, -.42, -.24, -.06, .12, .3, .48, .62)], H)
        for sd in (-1, 1): t = torus(.215, .02, (sd*.27, -.89, .05), cel('#17181b', .2), p, (90, 0, sd*8)); t.scale = (1, .95, 1); tube([(sd*.48, -.86, .09), (sd*.72, -.4, .08), (sd*.8, .1, .07)], .018, cel('#17181b', .2), p)
        tube([(-.07, -.91, .08), (.07, -.91, .08)], .018, cel('#17181b', .2), p)
    elif k == 'peci': rambut(p, H, .04, -.12); peci(p); poni(p, [([(x, -.82, .42), (x+.07, -.87, .3)], .055, .015) for x in (-.3, -.2, -.1, .0)], H)
    elif k == 'helm': rambut(p, H, .04, -.2); poni(p, [([(x, -.72, .72), (x+.07, -.86+.2*abs(x), .4)], .09, .018) for x in (-.36, -.22, -.08, .08, .24)], H); helm(p, '#b3261b')
    elif k == 'mohawk':  # keriting
        rambut(p, H, .02, -.05, .66, .004); pts = []
        for i in range(120):
            z = rn.uniform(.38, 1.0); a = rn.uniform(0, 6.283); rr = (1-((z-.3)/.86)**2)**.5 if z < 1.16 else 0; q = np.array((.76*rr*np.sin(a), .12-.9*rr*np.cos(a), .3+.82*(z-.3)/.7))
            if q[1] < -.45 and q[2] < .62: continue
            pts.append(ell(q, (.13, .13, .13)))
        sculpt(warp(su(.035, *pts), .014, 24), (-1.1, -1.2, .1), (1.1, 1.3, 1.5), cel(H, .5, grime=.1), p, .024)
        ink(ball((.03, .03, .03), (.79, -.02, -.19), cel('#d5d8dc', .1, metal=1), p), .006)
    elif k == 'pemburu': rambut(p, H, .05, -.2); topi(p, '#4a5230', '#33391f', back=False); ink(ball((.12, .1, .12), (.78, .05, .35), cel('#c9271a'), p))
    elif k == 'penyihir': rambut(p, H, .06, -.6, .7, .02); poni(p, [([(x*.6, -.5, .66), (x*.9, -.76, .5), (x+.1, -.84+.2*abs(x), .16+rn.uniform(-.08, .1))], .13, .02) for x in (-.5, -.34, .34, .5)], H); tudung(p, '#3b2358')
    elif k == 'ronda': rambut(p, H, .04, -.15); kupluk(p, '#5b2320', '#c7b68f'); poni(p, [([(x, -.86, .36), (x+.05, -.9, .27)], .05, .015) for x in (-.22, -.1, .03)], H)
    elif k == 'mantri':
        rambut(p, H, .05, -.1); sculpt(off(inter(su(.2, ell((0, -.27, -.36), (.6, .62, .56)), ell((0, -.64, -.32), (.28, .28, .28))), lambda q: np.abs(q[..., 2]+.45)-.33, plane((0, 1, 0), -.2)), .03), (-1, -1.3, -1.1), (1, .1, 0), '#a9d6d0', p, .022)
        sculpt(inter(off(CR, .1), plane((0, 0, -1), -.5)), (-1.1, -1.1, .3), (1.1, 1.3, 1.4), '#2d7f78', p, .024); g = group((0, -.88, .72), 0, 1, p); ink(cyl(.17, .14, (0, 0, 0), cel('#888d92', .2, metal=1), g, (90, 0, 0))); cyl(.12, .05, (0, -.08, 0), mat('#fff3cf', .3, emit=8), g, (90, 0, 0))
    elif k == 'agen': rambut(p, H, .05, -.2); kacamata(p); q = lathe([(1.32, .02), (1.36, .07), (.9, .06), (.86, .12), (.8, .62), (.62, .72), (.4, .62), (.01, .62)], cel('#2a2624', .9), p, (0, .1, .46), (6, 0, 0)); ink(q); torus(.86, .055, (0, .1, .64), cel('#a81f16'), p, (6, 0, 0))
def serigala(p):
    fur = cel('#55555c', .8, grime=.5); f = su(.2, ell((0, .12, .25), (.78, .85, .74)), ell((0, -.2, -.25), (.62, .6, .58)), cap((0, -.55, -.12), (0, -1.45, -.3), .4, .24)); f = su(.1, f, sym(cap((.12, -.8, .28), (.5, -.55, .42), .12)), sym(cap((.5, 0, -.3), (.85, .2, -.75), .4, .08)), sym(cap((.45, .1, .6), (.68, .15, 1.45), .3, .03)), cap((0, .2, -.6), (0, .3, -1.8), .55, .7))
    f = ss(.08, f, sym(ell((.58, -.12, 1.0), (.1, .14, .3), (0, 15, 0))), sym(ell((.33, -.82, .14), (.2, .16, .1)))); jaw = su(.06, cap((0, -.4, -.62), (0, -1.22, -.68), .3, .17)); f = ss(.03, su(.12, f, jaw), rbox((0, -1.2, -.49), (.32, .55, .075), .05))
    sculpt(warp(warp(f, .028, 13, 2), .014, 27), (-1.3, -1.9, -1.8), (1.3, 1.3, 1.7), fur, p, .024); sculpt(rbox((0, -1.05, -.5), (.2, .42, .07), .05), (-.5, -1.8, -.8), (.5, -.4, -.2), '#5c0f0c', p, .022, line=False)
    ink(ball((.15, .12, .11), (0, -1.67, -.17), cel('#0a0909', .15), p))
    for s in (-1, 1):
        ball((.12, .06, .06), (s*.33, -.77, .13), mat('#ffb21a', .2, emit=5), p, (0, s*-22, 0)); ball((.022, .04, .05), (s*.32, -.83, .13), cel('#000000'), p)
        for i, y in enumerate((-1.52, -1.34, -1.18, -1.02)): ink(cyl(.05 if i else .06, .17 if i else .3, (s*(.13+i*.035), y, -.5 if i else -.53), cel('#efe5cc', .3), p, (180, 0, 0), 0, .004), .007); ink(cyl(.045, .15, (s*(.1+i*.03), y+.06, -.5), cel('#efe5cc', .3), p, (0, 0, 0), 0, .004), .007) if i < 3 else None
def orang(k, p=None, loc=(0, 0, 0), rot=0, s=1, pose=None, look=(0, 0), tangan_=True, res=.045, mood=None):
    c = CAST[k]; g = group(loc, rot, s, p); j = {**DEF, **(pose or {})}; n = np.array(j['neck'])-np.array(DEF['neck']); h = group(tuple(n), look[0], 1, g, (look[1], 0)); kepala(k, h, mood)
    t, a, *b = c['top']; a = kotak('#8f1f18', '#1a1414', 1.5, .4) if a == 'FLANEL' else a; baju(g, j, t, a, *(b or ['#15151a']), skin=c['skin'], w=c.get('w', .86 if k not in ('dukun', 'serigala', 'bot', 'kosong') else 1), fat=c.get('fat', 0), res=res, tangan_=tangan_)
    if c.get('seragam'):  # saku + badge osis
        ch = np.array(j['chest']); fb = -.95-.32*c.get('fat', 0); q = box((.55, .05, .6), ch+(.68, fb+.02, -.05), cel('#dcd7ca', .8), g, .03, (8, 0, 14)); ink(q, .012); q = box((.3, .05, .34), ch+(.68, fb-.03, .0), cel('#7a4a22', .6), g, .05, (8, 0, 14)); box((.12, .05, .14), ch+(.68, fb-.06, .0), cel('#e0b02e', .5), g, .03, (8, 0, 14))
    if c.get('nomor'): ch = np.array(j['chest']); text(c['nomor'], 1.15, ch+(0, -.93, -.35), cel('#e9e5da', .7), g, rot=(94, 0, 0), depth=.06, bev=0, font='tebal.ttf')
    if k == 'peci':
        n0 = np.array(j['neck']); sculpt(warp(su(.15, *[cap(n0+(np.sin(t)*.86, -np.cos(t)*.84+.02, .0-.34*np.cos(t)), n0+(np.sin(t+.45)*.86, -np.cos(t+.45)*.84+.02, .0-.34*np.cos(t+.45)), .25) for t in np.arange(0, 6.3, .45)], cap(n0+(.35, -.86, -.4), n0+(.5, -1.12, -2.4), .28, .32)), .03, 8), n0-(1.6, 1.8, 3), n0+(1.6, 1.5, 1), kotak('#1d5c46', '#d8c27a', 2.4, .25), g, .035)
    return g
def malam(t=(0, 0, 0), k=1.35, warm='#fff0dc', r='#ff3018', l='#46d6c6'):
    x, y, z = t; world('#2b3550', .55); light('AREA', 'Key_Lampu', (x-3, y-5, z+3.4), 640*k, .7, warm, t); light('AREA', 'Rim_Merah', (x+3.6, y+1.6, z+1), 480*k, .9, r, t); light('AREA', 'Rim_Tosca', (x-3.6, y+2.4, z+1.2), 330*k, .9, l, t)

def bottle(p=None, loc=(0, 0, 0), rot=(0, 0, 0), s=1):  # teh botolan
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]; lathe([(.02, 0), (.3, 0), (.33, .05), (.33, .5), (.29, .62), (.29, .95), (.33, 1.08), (.31, 1.3), (.19, 1.58), (.145, 1.75), (.14, 1.93), (.17, 1.95), (.17, 2.03), (.13, 2.04)], cel('#8a3d12', .08, grime=.15), g); lathe([(.298, .64), (.303, .64), (.303, .94), (.298, .94)], cel('#efe6d3', .6), g); lathe([(.305, .72), (.309, .72), (.309, .86), (.305, .86)], cel('#b3211a', .6), g); cyl(.19, .12, (0, 0, 2.08), cel('#c4231a', .3), g); return g
def esteh(p, loc, s=1, isi='#a4541c'):
    g = group(loc, 0, s, p); lathe([(.02, 0), (.26, 0), (.36, .85), (.02, .85)], cel(isi, .15, grime=.1), g); lathe([(.37, .84), (.4, .86), (.4, .93), (.02, .95)], cel('#e9e5da', .3), g); tube([(.05, 0, .9), (.1, .02, 1.25), (.24, .02, 1.5)], .035, cel('#c4231a'), g); return g
def galon(p, loc, s=1):
    g = group(loc, 0, s, p); m = cel('#3f8fc4', .12, grime=.12); lathe([(.02, 0), (.8, 0), (.88, .1), (.88, .62), (.8, .7), (.88, .78), (.88, 1.3), (.8, 1.38), (.88, 1.46), (.88, 1.9), (.7, 2.2), (.32, 2.42), (.3, 2.75), (.02, 2.75)], m, g); return g
# properti lama dipakai ulang dengan material keras
_om = K.mat
def _mat(col, rough=.42, metal=0, emit=0, trans=0, coat=.25): return _om(col, rough, metal, emit, trans, coat) if emit or trans else cel(col, rough, metal=1 if metal else 0)
K.mat = _mat
def inkall(w=.02, skip=()):
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o not in skip and 'ink' not in o.modifiers and o.data.materials and not any(k in o.data.materials[0].name for k in ('Ink', 'NOINK')) and not o.data.materials[0].name.endswith(('0.35', '0.9', '0.92')): ink(o, w)
def kaki(p, j, celana='#1f2a3d', sepatu='#e6dfd0', sarung=None, res=.05, skin='a', pendek=False):
    lo = np.array([-2.6, -5, -8.4]); hi = np.array([2.6, 2, -3.4]); pe = np.array(j['pel']); A = cel(celana, .85) if isinstance(celana, str) else celana; D = dict(kl=(-1.0, -2.9, -4.35), kr=(1.0, -2.9, -4.35), al=(-1.05, -2.6, -7.0), ar=(1.05, -2.6, -7.0)); D.update({k: v for k, v in j.items() if k in D}); fs = []; sk = []
    for s, k, a in ((-1, 'kl', 'al'), (1, 'kr', 'ar')):
        h = pe+(s*.42, 0, 0); kn = np.array(D[k]); an = np.array(D[a]); fs += [cap(h, kn, .62, .5)]+([] if pendek else [cap(kn, an+(0, 0, .25), .47, .4)]); sk.append(cap(kn, an, .42, .24)); f = an+(0, 0, -.12)
        sh = su(.12, ell(f+(0, -.45, -.02), (.33, .72, .22)), ell(f+(0, .12, .1), (.3, .34, .32))); sculpt(inter(sh, plane((0, 0, -1), -(f[2]-.13))), f-1.4, f+1.2, sepatu, p, .03); sculpt(inter(off(sh, .03), lambda q, z=f[2]: np.abs(q[..., 2]-z+.16)-.055), f-1.4, f+1.2, '#ddd5c4' if sepatu != '#ddd5c4' else '#a81f16', p, .03)
    fs.append(ell(pe, (1.0, .8, .72)))
    if pendek: sculpt(su(.1, *sk), lo, hi, SK[skin], p, res)
    sculpt(warp(warp(su(.25, *fs), .03, 5, 2), .018, 10), lo, hi, sarung or A, p, res)
def motor(p, loc, rot, col='#a81f16', s=1):
    g = group(loc, rot, s, p); blk = cel('#141416', .4); chr = cel('#aeb3b8', .12, metal=1); wh = [(-3.1, 1.45), (3.1, 1.45)]
    for x, z in wh:
        torus(1.2, .27, (x, 0, z), cel('#0f0f11', .8), g, (90, 0, 0)); torus(.93, .06, (x, 0, z), chr, g, (90, 0, 0)); cyl(.24, .5, (x, 0, z), chr, g, (90, 0, 0))
        for i in range(12): a = i*pi/6; tube([(x, .12*(-1)**i, z), (x+.92*cos(a), 0, z+.92*sin(a))], .022, chr, g)
    sculpt(su(.25, ell((-.75, 0, 3.55), (1.35, .55, .55)), ell((-1.4, 0, 3.75), (.6, .5, .42))), (-2.6, -1, 2.6), (1.2, 1, 4.6), cel(col, .15, grime=.35), g, .05); sculpt(su(.3, cap((.7, 0, 3.55), (2.7, 0, 3.75), .38, .3), ell((2.7, 0, 3.95), (.45, .36, .3))), (0, -.8, 2.8), (3.6, .8, 4.6), '#17130f', g, .05)
    for y in (-.24, .24): tube([(-3.1, y, 1.45), (-2.35, y, 3.3), (-1.95, y, 4.4)], .09, chr, g); tube([(3.1, y*1.5, 1.45), (2.0, y*1.5, 3.4)], .1, chr, g); tube([(3.1, y*1.4, 1.45), (.6, y*1.4, 1.5)], .11, blk, g)
    for a, b in (((-2.1, 0, 3.6), (-.9, 0, 1.2)), ((-.9, 0, 1.2), (1.2, 0, 1.3)), ((1.2, 0, 1.3), (1.6, 0, 3.4)), ((-2.1, 0, 3.7), (2.6, 0, 3.5))): tube([a, b], .12, blk, g)
    ink(box((1.5, .85, 1.0), (.1, 0, 1.75), cel('#3b3e42', .3, metal=1), g, .15)); [box((1.0, 1.0, .06), (-.55, 0, 2.35+i*.14), blk, g, .02) for i in range(5)]; ink(cyl(.5, 1.05, (.4, 0, 1.7), chr, g, (90, 0, 0)))
    tube([(-.7, -.45, 2.4), (-1.3, -.6, 1.6), (-.6, -.65, 1.05), (1.4, -.65, 1.1)], .13, chr, g); cyl(.2, 2.1, (2.4, -.65, 1.2), chr, g, (0, 86, 0), r2=.25)
    tube([(-1.9, -1.35, 4.75), (-2.0, -.6, 4.55), (-1.95, 0, 4.45), (-2.0, .6, 4.55), (-1.9, 1.35, 4.75)], .06, chr, g)
    for y in (-1, 1): cyl(.1, .5, (-1.86, y*1.45, 4.78), blk, g, (90, 0, 0)); tube([(-1.95, y*.9, 4.65), (-2.0, y*1.15, 5.4)], .03, chr, g); ink(ball((.06, .24, .16), (-2.0, y*1.2, 5.45), chr, g))
    cyl(.46, .4, (-2.55, 0, 3.95), blk, g, (0, 90, 0), r2=.36); cyl(.4, .06, (-2.78, 0, 3.95), mat('#ffe6b0', .2, emit=7), g, (0, 90, 0)); box((.1, .4, .18), (3.1, 0, 3.75), mat('#ff1c0c', .3, emit=5), g, .03)
    for x, z, a, b in ((-3.1, 1.45, 40, 150), (3.1, 1.45, 20, 130)): tube([(x+1.55*cos(rad(t)), 0, z+1.55*sin(rad(t))) for t in range(a, b, 14)], .17, cel(col, .15), g)
    tube([(.2, -.5, 1.2), (.7, -1.2, .05)], .07, blk, g); return g
def tunjuk(p, loc, rot, s=1, sk='b', lengan_='#17181c'):
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]; f = [rbox((0, 0, 0), (.42, .24, .4), .18), cap((.3, -.02, .24), (.78, -.02, .27), .125, .115), cap((.78, -.02, .27), (1.22, -.02, .25), .115, .09), cap((-.05, -.22, .3), (.42, -.27, .12), .125, .1)]
    for i in range(3): z = .02-.2*i; f += [cap((.34, 0, z), (.55, -.08, z), .13, .125), cap((.55, -.08, z), (.38, -.28, z), .125, .1)]
    f.append(cap((-.3, 0, 0), (-1.1, 0, -.02), .3, .32)); sculpt(su(.05, *f), (-1.3, -.8, -.8), (1.5, .8, .8), SK[sk], g, .022); sculpt(warp(shell(cap((-.95, 0, 0), (-2.2, 0, -.04), .42, .52), .05), .03, 9), (-2.6, -.8, -.8), (-.7, .8, .8), lengan_, g, .035); return g
