import sys,json,io,contextlib; sys.path.insert(0,'/tmp/w/ufscar/scripts')
import gab_final as G
import numpy as np
P={2005:('black',[620],[(1,25),(26,45)],60,250),2006:('red',[480,800],[(1,15),(16,30),(31,46)],49,450),
   2007:('black',[475,820],[(1,20),(21,40),(41,50)],53,450),2008:('cyan',[470,800],[(1,18),(19,36),(37,50)],56,450),
   2013:('black',[470,780],[(1,15),(16,30),(31,40)],36,450)}
res={}
for y,(k,xs,cols,p,ymin) in P.items():
    G.YMIN=ymin
    with contextlib.redirect_stdout(io.StringIO()): a=G.go(y,k,xs,cols,p)
    y0=min(rows[0][0] for rows in a.values())
    # pitch
    pit=np.median(np.concatenate([np.diff([r[0] for r in rows]) for rows in a.values()]))
    g={}
    for c,(qa,qb) in enumerate(cols):
        for yy,l in a[c]:
            idx=int(round((yy-y0)/ (pit if y!=2005 else pit)))
            q=qa+idx
            g[q]=l[0] if len(l)==1 else None
    # 2005 pitch nonuniform: use sequence
    if y==2005:
        g={}
        for c,(qa,qb) in enumerate(cols):
            for i,(yy,l) in enumerate(a[c]): g[qa+i]=l[0] if len(l)==1 else None
    missing=[q for c,(qa,qb) in enumerate(cols) for q in range(qa,qb+1) if q not in g]
    res[y]={str(q):g.get(q) for c,(qa,qb) in enumerate(cols) for q in range(qa,qb+1)}
    print(y,'pit',pit,'n',len(g),'null',[q for q,v in res[y].items() if v is None])
json.dump(res,open('/tmp/w/ufscar/gabaritos.json','w'))
