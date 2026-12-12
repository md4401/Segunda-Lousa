import sys,subprocess,json
import numpy as np
from PIL import Image
def blobs(png,kind):
    im=np.array(Image.open(png).convert('RGB')).astype(int)
    r,g,b=im[...,0],im[...,1],im[...,2]
    if kind=='black': m=(r<110)&(g<110)&(b<110)
    elif kind=='red': m=(r>180)&(g<70)&(b<70)
    else: m=(b>180)&(g>180)&(r<80)
    H,W=m.shape; seen=np.zeros_like(m); out=[]
    ys,xs=np.nonzero(m)
    for y0,x0 in zip(ys,xs):
        if seen[y0,x0]: continue
        st=[(y0,x0)]; seen[y0,x0]=1; pts=[]
        while st:
            y,x=st.pop(); pts.append((y,x))
            for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                yy,xx=y+dy,x+dx
                if 0<=yy<H and 0<=xx<W and m[yy,xx] and not seen[yy,xx]: seen[yy,xx]=1; st.append((yy,xx))
        if len(pts)<30: continue
        a=np.array(pts); h=a[:,0].max()-a[:,0].min()+1; w=a[:,1].max()-a[:,1].min()+1
        if w>=18 and 5<=h<=24 and len(pts)/(w*h)>0.5: out.append((a[:,1].mean(),a[:,0].mean(),w,h))
    return out
if __name__=='__main__':
    pdf,kind=sys.argv[1],sys.argv[2]
    subprocess.run(['pdftoppm','-r','150','-png','-singlefile',pdf,'/tmp/w/ufscar/tmp_g'],check=True)
    bl=blobs('/tmp/w/ufscar/tmp_g.png',kind)
    for x,y,w,h in sorted(bl,key=lambda t:(round(t[0]/200),t[1])): print(round(x),round(y),w,h)

def columns(pdf,kind,ncols_x):
    subprocess.run(['pdftoppm','-r','150','-png','-singlefile',pdf,'/tmp/w/ufscar/tmp_g'],check=True)
    bl=blobs('/tmp/w/ufscar/tmp_g.png',kind)
    return bl
