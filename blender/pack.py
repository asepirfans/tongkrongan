"""PNG hasil render -> WebP di public/img (trim, kecuali bidak catur biar sejajar)."""
import glob, os
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); O=os.path.join(H,'../public/img'); os.makedirs(O,exist_ok=True)
def grade(im):
    """Compositing 'neon night': bloom terkontrol, bayangan tosca, highlight hangat, vinyet, grain tipis."""
    import numpy as np
    from PIL import ImageFilter
    a=np.asarray(im.convert('RGB')).astype('f4')/255; lum=a.max(-1,keepdims=True); hot=a*np.clip((lum-.88)/.12,0,1); B=Image.fromarray((np.clip(hot,0,1)*255).astype('u1')); glow=sum(np.asarray(B.filter(ImageFilter.GaussianBlur(r*im.width/1760))).astype('f4')/255*w for r,w in ((5,.22),(20,.24),(64,.3)))
    a=1-(1-a)*(1-np.clip(glow,0,1)); L=a.mean(-1,keepdims=True); sh=np.clip(1-L*2.6,0,1); hi=np.clip(L*2-.7,0,1); a=a+sh*np.array([-.008,.012,.02],'f4')+hi*np.array([.03,.008,-.03],'f4'); a=np.clip(a,0,1); a=a*.62+a*a*(3-2*a)*.38
    y,x=np.mgrid[-1:1:a.shape[0]*1j,-1:1:a.shape[1]*1j]; a*=(1-.3*np.clip(x*x*.6+y*y*.7-.35,0,1))[...,None]; a+=np.random.default_rng(1).normal(0,.011,a.shape[:2])[...,None]; return Image.fromarray((np.clip(a,0,1)*255).astype('u1'))
for f in sorted(glob.glob(H+'/out/*.png')):
    n=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA')
    if n.startswith(('av_','r_')): im=im.resize((320,320) if n[0]=='a' else (440,440),Image.LANCZOS)
    elif n.startswith('hero'): im=grade(im)
    elif not n.startswith('pc_'):
        b=im.getchannel('A').point(lambda v:255*(v>6)).getbbox(); im=im.crop(b)


    im.save(f'{O}/{n}.webp',quality=88,method=6)
