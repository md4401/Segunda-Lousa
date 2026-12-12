import sys,json; sys.path.insert(0,'/tmp/w/ufscar/scripts')
from gab_img import *
import numpy as np
YMIN=450
D='/tmp/w/ufscar/pdf/'
# (kind, xsplits, [(qa,qb)], pitch_x, ymin)
CFG={2005:("black",[620],[(1,25),(26,45)],None,[(1,10),(11,20),(21,25)]),}
def go(y,kind,xs,cols,pitch):
    bl=[b for b in columns(D+f'gab_{y}.pdf',kind,None) if b[1]>YMIN]
    cl=[[] for _ in cols]
    for x,yy,w,h in bl: cl[sum(x>s for s in xs)].append((x,yy))
    ans={}
    for c,(qa,qb) in enumerate(cols):
        b=sorted(cl[c],key=lambda t:(round(t[1]/8),t[0]))
        mn=min(t[0] for t in b)
        ys=sorted(set(round(t[1]) for t in b))
        # group rows
        rows=[]
        for t in sorted(b,key=lambda t:t[1]):
            if rows and abs(t[1]-rows[-1][0][1])<12: rows[-1].append(t)
            else: rows.append([t])
        print(y,'col',c,'q',qa,qb,'rows',len(rows),'expected',qb-qa+1,'minx',round(mn))
        ans[c]=[(round(np.mean([t[1] for t in r])),[ 'abcde'[int(round((t[0]-mn)/pitch))] if 0<=round((t[0]-mn)/pitch)<5 else '?' for t in r]) for r in rows]
        print('  ',[(a,''.join(l)) for a,l in ans[c]])
    return ans
if __name__=='__main__':
    y=int(sys.argv[1])
    if y==2005: YMIN=250
    P={2005:("black",[620],[(1,25),(26,45)],60),2006:('red',[480,800],[(1,15),(16,30),(31,46)],49),
       2007:('black',[475,820],[(1,20),(21,40),(41,50)],53),2008:('cyan',[470,800],[(1,18),(19,36),(37,50)],56),
       2013:('black',[470,780],[(1,15),(16,30),(31,40)],36)}[y]
    go(y,P[0],P[1],P[2],P[3])
