"""Kit modeling Tongkrongan: material master, primitif, karakter, properti.
Konvensi nama ikut blender-skills: MAT_, LGT_, CAM_, SM_."""
import bpy, math, random
from mathutils import Vector
from math import sin, cos, pi, radians as rad

C = dict(red='#e5321f', yellow='#ffc21f', tosca='#12a594', green='#2fae4a', cream='#fff1d6', white='#ffffff',
         ink='#17120f', wood='#a8602c', dark='#5d3016', blue='#2f7fe0', pink='#ff86a8', orange='#ff8420',
         grey='#7f8ea3', skin='#d99a66', moon='#ffe08a', night='#22305c')

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def lin(h):
    h = h.lstrip('#'); v = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in v] + [1]

def mat(col, rough=.42, metal=0, emit=0, trans=0, coat=.25):
    col = C.get(col, col); n = f'MAT_{col}_{rough}_{metal}_{emit}_{trans}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = emit
    return m

def fin(o, m, parent=None, name=None, smooth=True, angle=40):
    if m: o.data.materials.append(m if not isinstance(m, str) else mat(m))
    if o.type == 'MESH' and smooth:
        o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=rad(angle))
    if parent: o.parent = parent
    o.name = 'SM_' + (name or o.name); return o

def group(loc=(0,0,0), rot=0, s=1, parent=None, tilt=(0,0)):
    e = bpy.data.objects.new('GRP', None); bpy.context.scene.collection.objects.link(e)
    e.location = loc; e.rotation_euler = (rad(tilt[0]), rad(tilt[1]), rad(rot)); e.scale = (s,)*3
    if parent: e.parent = parent
    return e

def box(size, loc, m, p=None, bev=.04, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[rad(a) for a in rot]); o = bpy.context.object
    for v in o.data.vertices: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(bev, min(size)*.49); b.segments = 4; b.harden_normals = True
    return fin(o, m, p, 'box')

def cyl(r, h, loc, m, p=None, rot=(0,0,0), bev=.02, r2=None, seg=48):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=[rad(a) for a in rot])
    o = bpy.context.object
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.limit_method = 'ANGLE'
    return fin(o, m, p, 'cyl')

def ball(s, loc, m, p=None, rot=(0,0,0)):
    if not hasattr(s, '__len__'): s = (s,)*3
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1, location=loc, rotation=[rad(a) for a in rot])
    o = bpy.context.object; o.scale = s; return fin(o, m, p, 'ball', angle=180)

def torus(R, r, loc, m, p=None, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=56, minor_segments=16, location=loc, rotation=[rad(a) for a in rot])
    return fin(bpy.context.object, m, p, 'torus', angle=180)

def lathe(prof, m, p=None, loc=(0,0,0), rot=(0,0,0), seg=56, angle=35):
    vs, fs = [], []
    for r, z in prof:
        for i in range(seg):
            a = 2*pi*i/seg; vs.append((r*cos(a), r*sin(a), z))
    for j in range(len(prof)-1):
        for i in range(seg):
            k = (i+1) % seg; fs.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    fs.append(tuple(reversed(range(seg)))); fs.append(tuple(range((len(prof)-1)*seg, len(prof)*seg)))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new('lathe', me); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return fin(o, m, p, 'lathe', angle=angle)

def prism(pts, depth, m, p=None, loc=(0,0,0), rot=(90,0,0), bev=.04):
    n = len(pts); d = depth/2
    vs = [(x, y, -d) for x, y in pts] + [(x, y, d) for x, y in pts]
    fs = [tuple(reversed(range(n))), tuple(range(n, 2*n))] + [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]
    me = bpy.data.meshes.new('prism'); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new('prism', me); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; b.limit_method = 'ANGLE'
    return fin(o, m, p, 'prism')

def tube(pts, r, m, p=None, taper=None):
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True
    s = cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = min(4, len(pts))
    for i, q in enumerate(pts):
        s.points[i].co = (*q, 1); s.points[i].radius = taper[i] if taper else 1
    o = bpy.data.objects.new('tube', cu); bpy.context.scene.collection.objects.link(o)
    return fin(o, m, p, 'tube')

FONT = None
def text(t, size, loc, m, p=None, rot=(90,0,0), depth=.05, bev=.012, font='display.ttf'):
    global FONT
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = t; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.extrude = depth; pass; cu.bevel_depth = bev; cu.bevel_resolution = 3
    import os
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), font)
    cu.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('txt', cu); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return fin(o, m, p, 'txt')

# ---------- karakter ----------
def R(z):
    h = 1.32 if z > .8 else .98
    return .92*max(0, 1-abs((z-.8)/h)**2.6)**.5
def at(a, z, out=0):
    r = R(z)+out; return (r*sin(rad(a)), -r*cos(rad(a)), z)

KINDS = dict(serigala='#7688a8', oren='#ff8a24', kodok='#56b947', ayam='#fff4e2', pocong='#f6f1e6', robot='#58b7c9',
             pakde='#d99a66', kerbau='#8a5a44', warga='#e0a672', agen='#d99a66')

def critter(kind, loc=(0,0,0), rot=0, s=1, p=None, arms=True):
    g = group(loc, rot, s, p); base = mat(KINDS[kind], .5)
    zs = [0]+[.02+i*(2.1/40) for i in range(41)]
    lathe([(max(R(z), .002), z) for z in zs], base, g, angle=60)
    ey = 1.32; ex = 20; big = (.115, .07, .15)
    ink, wh = mat('ink', .12), mat('white', .3)
    def eyes(ey=ey, ex=ex, s=big):
        for sd in (-1, 1):
            x, y, z = at(sd*ex, ey, -.01); ball(s, (x, y, z), ink, g, (0, 0, sd*ex))
            ball(.036, (x-.03, y-s[1]*.95, z+.065), mat('white', .3, emit=.6), g)
    def cheeks(col='pink', z=1.12):
        for sd in (-1, 1): x, y, zz = at(sd*36, z, -.02); ball((.1, .045, .065), (x, y, zz), col, g, (0, 0, sd*36))
    def smile(z=1.1, w=.13, open_=False):
        y = -R(z)-.015
        if open_: ball((w, .05, .1), (0, y+.02, z), mat('#7c1420', .5), g); ball((w*.6, .04, .045), (0, y-.005, z-.045), 'pink', g)
        else: tube([(-w, y+.02, z+.05), (-w*.6, y, z-.03), (0, y-.01, z-.05), (w*.6, y, z-.03), (w, y+.02, z+.05)], .022, ink, g)
    def ears(col, inner, r=.27, h=.55, x=.48, tilt=20, z=1.93):
        for sd in (-1, 1):
            e = group((sd*x, 0, z), 0, 1, g, (0, sd*tilt))
            lathe([(r*(1-(t/12)**1.5)+.012, h*t/12) for t in range(13)], col, e).scale = (1, .55, 1)
            q = lathe([(r*.62*(1-(t/12)**1.5)+.008, h*.72*t/12) for t in range(13)], inner, e, (0, -.09, .03)); q.scale = (1, .45, 1)
    ac = base
    if kind == 'serigala':
        eyes(1.4, 24); ears(base, 'pink'); ball((.34, .3, .24), (0, -.86, 1.1), mat('#dfe6f0', .5), g); ball((.1, .07, .075), (0, -1.15, 1.22), ink, g)
        tube([(-.2, -1.06, 1.06), (-.08, -1.13, .99), (0, -1.15, 1.05), (.08, -1.13, .99), (.2, -1.06, 1.06)], .02, ink, g)
        for sd in (-1, 1):
            cyl(.045, .13, (sd*.14, -1.08, .96), wh, g, (180, 0, 0), 0, 0)
            x, y, z = at(sd*22, 1.64, .02); box((.24, .06, .07), (x, y, z), mat('#46546e', .6), g, .03, (0, sd*-20, sd*18))
        ball((.5, .2, .5), (0, -.73, .55), mat('#dfe6f0', .6), g)
    elif kind == 'oren':
        eyes(); ears(base, 'pink'); cheeks(); ball((.06, .05, .045), (0, -R(1.2)-.02, 1.2), 'pink', g); smile(1.1)
        d = mat('#d95f0c', .5)
        for x in (-.2, 0, .2): tube([(x, -R(1.98)-.0, 1.98-abs(x)*.2), (x*.9, -R(1.8)-.005, 1.8)], .042, d, g)
        for sd in (-1, 1):
            for dz in (0, .1): x, y, z = at(sd*44, 1.12+dz, 0); tube([(x, y, z), (x+sd*.38, y-.08, z+.06*(dz*10-.3))], .011, wh, g)
        ball((.48, .2, .48), (0, -.75, .55), mat('#fff0da', .6), g)
    elif kind == 'kodok':
        for sd in (-1, 1):
            ball(.27, (sd*.42, -.25, 1.98), base, g); ball((.2, .1, .2), (sd*.43, -.44, 2.02), wh, g); ball((.11, .06, .13), (sd*.41, -.53, 2.02), ink, g); ball(.035, (sd*.41-.03, -.585, 2.08), wh, g)
        cheeks(z=1.28); smile(1.33, .33); ball((.56, .22, .52), (0, -.73, .6), mat('#d8efa0', .6), g)
    elif kind == 'ayam':
        eyes(1.42, 23); ball((.13, .22, .09), (0, -.9, 1.24), 'yellow', g); ball((.1, .15, .06), (0, -.88, 1.15), 'orange', g)
        for y, z, r in ((-.25, 2.12, .15), (0, 2.23, .19), (.25, 2.14, .16)): ball((.09, r, r*1.15), (0, y, z), 'red', g)
        for sd in (-1, 1): ball((.075, .06, .13), (sd*.07, -.9, .99), 'red', g)
        cheeks(z=1.2)
    elif kind == 'pocong':
        ink2 = mat('#3a2c26', .5)
        ball((.56, .16, .5), (0, -.72, 1.36), mat('#c9b79d', .7), g)
        for sd in (-1, 1):
            ball((.14, .05, .17), (sd*.21, -.86, 1.42), ink2, g); ball(.055, (sd*.21, -.905, 1.44), mat('yellow', .3, emit=2), g)
        smile(1.12, .1)
        lathe([(.17, 0), (.1, .08), (.12, .14), (.24, .34), (.3, .42), (.05, .38)], base, g, (0, 0, 2.02)); torus(.12, .04, (0, 0, 2.13), 'red', g)
        for z in (.86, .42): torus(R(z)+.0, .045, (0, 0, z), 'red', g)
        arms = False
    elif kind == 'robot':
        box((1.12, .3, .62), (0, -.68, 1.36), mat('#173b46', .15), g, .13)
        for sd in (-1, 1):
            ball((.12, .05, .14), (sd*.27, -.83, 1.42), mat('#8dfff0', .3, emit=3), g); cyl(.14, .14, (sd*.88, 0, 1.4), 'yellow', g, (0, 90, 0))
        tube([(-.13, -.84, 1.2), (0, -.85, 1.14), (.13, -.84, 1.2)], .02, mat('#8dfff0', .3, emit=3), g)
        cyl(.03, .4, (0, 0, 2.25), 'grey', g); ball(.11, (0, 0, 2.48), mat('red', .3, emit=1), g)
        for i, c in enumerate(('red', 'yellow', 'green')): ball((.07, .05, .07), (-.2+.2*i, -.89, .72), c, g)
    elif kind in ('pakde', 'warga', 'agen'):
        shirt = {'pakde': 'tosca', 'warga': 'yellow', 'agen': '#3b3f4d'}[kind]; ac = mat(shirt, .7)
        lathe([(R(z)+.035, z) for z in [i*.05 for i in range(1, 19)]]+[(R(.9)-.05, .92)], ac, g, angle=60)
        for sd in (-1, 1): ball((.09, .1, .14), (sd*.9, 0, 1.3), base, g)
        ball((.09, .09, .08), (0, -.94, 1.25), mat('#c9824f', .5), g)
        if kind == 'pakde':
            eyes(1.38); cyl(.66, .46, (0, 0, 2.0), mat('#1d1a22', .85), g, r2=.6, bev=.05)
            for sd in (-1, 1): ball((.19, .06, .07), (sd*.14, -.93, 1.13), mat('#2a1c14', .7), g, (0, sd*14, sd*8))
            for i in range(9):
                a = -70+i*17.5; x, y, z = at(a, .38, .035); box((.13, .02, .13), (x, y, z), 'cream', g, .01, (0, 45, a))
        elif kind == 'warga':
            eyes(); cheeks('#ef8a6a'); smile(1.08, .13, True)
            lathe([(1.18, 0), (1.2, .03), (.62, .34), (.06, .72), (.02, .73)], mat('#e2b464', .8), g, (0, 0, 1.68))
            for r, z in ((.95, .175), (.7, .31), (.43, .48)): torus(r, .016, (0, 0, 1.68+z), mat('#a87429', .8), g)
        else:
            for sd in (-1, 1): ball((.23, .07, .16), (sd*.24, -.83, 1.42), mat('ink', .05), g, (0, 0, sd*14))
            box((.2, .05, .05), (0, -.9, 1.46), ink, g, .02); tube([(-.1, -.92, 1.06), (.03, -.92, 1.04), (.15, -.89, 1.1)], .022, ink, g)
            hat = mat('#4a3026', .8); lathe([(1.05, .03), (1.08, .06), (.7, .04), (.66, .1), (.6, .5), (.45, .56), (.3, .5), (.01, .5)], hat, g, (0, 0, 1.74), (5, 0, 0)); torus(.665, .05, (0, 0, 1.87), 'red', g, (5, 0, 0))
            for sd in (-1, 1): prism([(0, 0), (.32, .1), (.3, .42), (.1, .3)] if sd > 0 else [(0, 0), (-.1, .3), (-.3, .42), (-.32, .1)], .05, mat('#565b6e', .7), g, (0, -.95, .62), bev=.015)
    elif kind == 'kerbau':
        eyes(1.45, 25); ball((.42, .28, .26), (0, -.8, 1.1), mat('#d9ab92', .5), g)
        for sd in (-1, 1):
            ball((.055, .04, .07), (sd*.14, -1.065, 1.15), mat('#5d2f22', .5), g); ball((.25, .09, .13), (sd*.92, 0, 1.55), base, g, (0, sd*20, 0))
            tube([(sd*.35, 0, 1.92), (sd*.75, 0, 2.0), (sd*.98, -.02, 2.25), (sd*.8, -.05, 2.55)], .12, mat('#fff0cf', .35), g, [1.1, 1, .7, .12])
        ball((.3, .2, .16), (0, -.25, 2.03), mat('#4d2d20', .8), g); torus(.09, .022, (0, -1.08, 1.02), mat('yellow', .2, 1), g, (75, 0, 0))
    if arms:
        for sd in (-1, 1): ball((.17, .2, .32), (sd*.88, -.18, .68), ac, g, (-24, sd*-18, 0))
    return g

# ---------- properti ----------
def bottle(p=None, loc=(0,0,0), rot=(0,0,0), s=1):
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]
    gl = mat('#1d9a4c', .08, 0, 0, .35)
    lathe([(.02, 0), (.3, 0), (.34, .05), (.34, 1.05), (.3, 1.25), (.17, 1.5), (.13, 1.65), (.12, 1.95), (.15, 1.97), (.15, 2.05), (.12, 2.06)], gl, g)
    lathe([(.35, .3), (.355, .31), (.355, .92), (.35, .93)], mat('cream', .6), g); lathe([(.36, .5), (.362, .5), (.362, .74), (.36, .74)], 'red', g)
    cyl(.17, .13, (0, 0, 2.1), 'yellow', g); return g

def piece(k, white=True, p=None, loc=(0,0,0), s=1, rot=0):
    g = group(loc, rot, s, p); m = mat('#ffeccb', .28) if white else mat('#3a2622', .28); ac = mat('red' if white else 'yellow', .35)
    H = dict(p=.62, r=.72, n=.42, b=.95, q=1.15, k=1.2)[k]
    lathe([(.02, 0), (.42, 0), (.45, .04), (.45, .13), (.4, .18), (.33, .22), (.31, .28), (.22, .36), (.17, H*.7+.05), (.17, H-.05), (.27, H), (.27, H+.06), (.16, H+.1), (.02, H+.1)], m, g)
    torus(.36, .032, (0, 0, .2), ac, g); z = H+.1
    if k == 'p': ball(.25, (0, 0, z+.15), m, g)
    if k == 'r':
        lathe([(.2, 0), (.32, .08), (.32, .36), (.22, .36), (.2, .24), (.01, .24)], m, g, (0, 0, z-.06))
        for i in range(5): a = 2*pi*i/5; box((.14, .13, .14), (.265*cos(a), .265*sin(a), z+.34), m, g, .025, (0, 0, i*72))
    if k == 'b':
        lathe([(.12, 0), (.25, .12), (.27, .22), (.2, .42), (.07, .56), (.01, .58)], m, g, (0, 0, z-.04), angle=80); ball(.075, (0, 0, z+.58), ac, g); box((.04, .4, .26), (.13, -.1, z+.34), ac, g, .01, (0, 32, 0))
    if k == 'q':
        lathe([(.14, 0), (.22, .1), (.34, .4), (.26, .37), (.01, .3)], m, g, (0, 0, z-.04))
        for i in range(8): a = 2*pi*i/8; ball(.06, (.32*cos(a), .32*sin(a), z+.39), ac, g)
        ball(.11, (0, 0, z+.4), m, g)
    if k == 'k':
        lathe([(.14, 0), (.22, .1), (.31, .34), (.27, .4), (.12, .46), (.01, .47)], m, g, (0, 0, z-.04)); box((.09, .09, .34), (0, 0, z+.56), ac, g, .02); box((.27, .1, .1), (0, 0, z+.6), ac, g, .02)
    if k == 'n':
        pts = [(-.27, 0), (.27, 0), (.3, .3), (.24, .62), (.1, .86), (.05, 1.04), (-.04, .9), (-.22, .78), (-.46, .5), (-.42, .36), (-.3, .34), (-.12, .45), (-.1, .36), (-.25, .18)]
        prism(pts, .3, m, g, (0, 0, H+.04), bev=.06)
        for sd in (-1, 1): ball((.045, .03, .05), (-.13, sd*.15, H+.72), mat('ink', .1) if white else ac, g)
        for i, (x, zz) in enumerate(((.17, .82), (.27, .62), (.32, .4))): ball((.09, .1, .1), (x, 0, H+zz), ac, g)
    return g

def tile(ch, col, p=None, loc=(0,0,0), rot=(0,0,0), s=1, ink='cream'):
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]
    box((1, .34, 1), (0, 0, 0), mat(col, .3), g, .12); text(ch, .92, (0, -.19, .0), mat(ink, .35), g, depth=.05); return g

def finger(col, p=None, loc=(0,0,0), rot=(0,0,0), s=1):
    g = group(loc, 0, s, p); g.rotation_euler = [rad(a) for a in rot]; m = mat(col, .55)
    box((.62, .3, .62), (0, 0, 0), m, g, .14); box((.95, .28, .23), (.62, 0, .17), m, g, .11)
    for i in range(3): box((.26, .34, .17), (.27, -.02, -.02-.17*i), m, g, .08)
    box((.36, .25, .2), (.05, -.04, .42), m, g, .1, (0, -35, 0)); box((.26, .4, .72), (-.4, 0, 0), 'white', g, .08); return g

def crown(p, loc, s=1):
    g = group(loc, 0, s, p); m = mat('yellow', .18, .7)
    lathe([(.4, 0), (.44, 0), (.44, .2), (.4, .2)], m, g)
    for i in range(6):
        a = i*60+30; x, y = .41*cos(rad(a)), .41*sin(rad(a)); q = lathe([(.18, 0), (.02, .36)], m, g, (x, y, .16)); q.scale = (1, .35, 1); q.rotation_euler = (0, 0, rad(a+90)); ball(.055, (x, y, .54), 'red', g)
    return g

def glass(p, loc, s=1):
    g = group(loc, 0, s, p); lathe([(.02, 0), (.2, 0), (.25, .5), (.23, .5), (.19, .05), (.02, .05)], mat('#dff5f2', .05, 0, 0, .9), g)
    lathe([(.02, .06), (.185, .06), (.215, .36), (.02, .36)], mat('#3b1a0c', .2), g); torus(.13, .025, (.3, 0, .27), mat('#dff5f2', .05, 0, 0, .9), g, (90, 0, 0)); return g

def stool(p, loc, col, s=1):
    g = group(loc, 0, s, p); m = mat(col, .35); box((.8, .8, .1), (0, 0, .8), m, g, .05)
    for x in (-1, 1):
        for y in (-1, 1): box((.13, .13, .8), (x*.32, y*.32, .4), m, g, .03, (y*5, -x*5, 0))
    box((.72, .72, .06), (0, 0, .42), m, g, .03); return g

# ---------- studio ----------
def light(kind, name, loc, power, size, col, target=(0,0,0)):
    d = bpy.data.lights.new('LGT_'+name, kind); d.energy = power; d.color = lin(col)[:3]
    if kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new('LGT_'+name, d); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def camera(loc, target, lens=70, ortho=None):
    d = bpy.data.cameras.new('CAM_Hero'); d.lens = lens
    if ortho: d.type = 'ORTHO'; d.ortho_scale = ortho
    o = bpy.data.objects.new('CAM_Hero', d); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o

def world(col='#cfe6ff', st=.55):
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w; w.use_nodes = True
    b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = lin(col); b.inputs[1].default_value = st

def studio(t=(0,0,1)):
    x, y, z = t; world()
    light('AREA', 'Key_Main', (x-3.5, y-4, z+4.5), 420, 2.2, '#fff0d8', t); light('AREA', 'Fill_Soft', (x+4.5, y-3.5, z+1), 130, 4, '#ffd3b8', t)
    light('AREA', 'Rim_Back', (x+2.5, y+4, z+3.5), 480, 2, '#c9ecff', t)

def render(path, w, h, samples=64):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 8; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.film_transparent = True; s.cycles.transparent_max_bounces = 24; s.render.resolution_x = w; s.render.resolution_y = h; s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = path
    bpy.ops.render.render(write_still=True)
