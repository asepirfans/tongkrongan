"""Pahat bentuk organik pakai signed distance field -> marching cubes. Sumbu: muka menghadap -Y, Z atas."""
import numpy as np
from skimage import measure
V = lambda *a: np.array(a, np.float32)
ln = lambda p: np.sqrt((p*p).sum(-1))
def ell(c, r, rot=None):
    c, r = V(*c), V(*r); M = rotm(rot) if rot else None
    def f(p):
        q = p-c
        if M is not None: q = q@M
        k = ln(q/r); return (k-1)*r.min()*np.clip(.5+.5*k, .6, 1.4)
    return f
def rotm(d):
    a, b, c = np.radians(d); cx, sx, cy, sy, cz, sz = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])@np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])@np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)
def cap(a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; d = b-a; L = float(d@d) or 1e-6
    def f(p):
        t = np.clip(((p-a)@d)/L, 0, 1); return ln(p-a-t[..., None]*d)-(ra+(rb-ra)*t)
    return f
def rbox(c, h, r, rot=None):
    c, h = V(*c), V(*h)-r; M = rotm(rot) if rot else None
    def f(p):
        q = p-c
        if M is not None: q = q@M
        q = np.abs(q)-h; return ln(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-r
    return f
def plane(n, d):  # negatif di sisi n.p < d
    n = V(*n); n = n/np.linalg.norm(n); return lambda p: p@n-d
def su(k, *fs):
    def f(p):
        a = fs[0](p)
        for g in fs[1:]:
            b = g(p); h = np.maximum(k-np.abs(a-b), 0)/k; a = np.minimum(a, b)-h*h*k*.25
        return a
    return f
def ss(k, a, *bs):
    def f(p):
        x = a(p)
        for g in bs: b = -g(p); h = np.maximum(k-np.abs(x-b), 0)/k; x = np.maximum(x, b)+h*h*k*.25
        return x
    return f
def inter(*fs): return lambda p: np.maximum.reduce([f(p) for f in fs])
def off(f, d): return lambda p: f(p)-d
def shell(f, d): return lambda p: np.abs(f(p))-d
def warp(f, amp, fr, seed=0):
    def g(p): return f(p)+amp*(np.sin(p[..., 0]*fr+seed)*np.sin(p[..., 1]*fr*1.3+seed*2)*np.sin(p[..., 2]*fr*.9+seed*3))
    return g
def sym(f):
    def g(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return f(q)
    return g
def march(f, lo, hi, res):
    n = [int(np.ceil((h-l)/res))+1 for l, h in zip(lo, hi)]
    out = np.empty(n, np.float32); ys = np.arange(n[1], dtype=np.float32)*res+lo[1]; zs = np.arange(n[2], dtype=np.float32)*res+lo[2]
    Y, Z = np.meshgrid(ys, zs, indexing='ij')
    for i0 in range(0, n[0], 24):
        xs = np.arange(i0, min(i0+24, n[0]), dtype=np.float32)*res+lo[0]
        P = np.empty((len(xs), n[1], n[2], 3), np.float32); P[..., 0] = xs[:, None, None]; P[..., 1] = Y; P[..., 2] = Z; out[i0:i0+len(xs)] = f(P)
    out[0] = out[-1] = 1; out[:, 0] = out[:, -1] = 1; out[:, :, 0] = out[:, :, -1] = 1
    if out.min() >= 0: return None
    v, t, _, _ = measure.marching_cubes(out, 0, spacing=(res,)*3); return v+np.array(lo), t
