import pdfplumber,re
def rows_of(page):
    ws=page.extract_words(keep_blank_chars=False,use_text_flow=False,x_tolerance=2.5,y_tolerance=2)
    ws.sort(key=lambda w:(round(w['top']),w['x0']))
    rows=[]
    for w in ws:
        for r in rows:
            if abs(r['top']-w['top'])<=3.2: r['ws'].append(w); break
        else: rows.append({'top':w['top'],'ws':[w]})
    rows.sort(key=lambda r:r['top'])
    return rows
def segments(ws,gap=14):
    ws=sorted(ws,key=lambda w:w['x0']); segs=[]
    for w in ws:
        if segs and w['x0']-segs[-1][-1]['x1']<=gap: segs[-1].append(w)
        else: segs.append([w])
    return segs
def seg_text(s): return ' '.join(w['text'] for w in s)
def page_lines(page):
    """lista de dicts em ordem de leitura: {kind: full|L|R, text, top, bottom, x0, x1}"""
    W=page.width; mid=W/2
    rows=rows_of(page); out=[]; Lb=[]; Rb=[]
    def midgap(ws):
        ws=sorted(ws,key=lambda w:w['x0'])
        for a,b in zip(ws,ws[1:]):
            if b['x0']-a['x1']>=7 and a['x1']<=mid+6 and b['x0']>=mid-6: return (a,b)
        return None
    two=sum(1 for r in rows if midgap(r['ws']))>=4
    def flush():
        nonlocal Lb,Rb
        out.extend(Lb); out.extend(Rb); Lb=[]; Rb=[]
    def isfull(ws):
        x0=min(w['x0'] for w in ws); x1=max(w['x1'] for w in ws)
        return x0<mid-30 and x1>mid+30 and not (two and midgap(ws))
    for ri,r in enumerate(rows):
        segs=segments(r['ws'])
        if two and len(segs)==1:
            g=midgap(r['ws'])
            if g:
                a,b=g; segs=[[w for w in r['ws'] if w['x1']<=a['x1']+0.1],[w for w in r['ws'] if w['x0']>=b['x0']-0.1]]
        for s_ in segs:
            x0=min(w['x0'] for w in s_); x1=max(w['x1'] for w in s_)
            d=dict(text=seg_text(s_),top=r['top'],bottom=max(w['bottom'] for w in s_),x0=x0,x1=x1)
            lone_marker = len(segs)==1 and re.fullmatch(r'0*\d{1,2}\.?',d['text']) and ri+1<len(rows) and isfull(rows[ri+1]['ws'])
            if (x0<mid-30 and x1>mid+30) or lone_marker: flush(); d['kind']='full'; out.append(d)
            elif x1<=mid+15 or (x0+x1)/2<mid: d['kind']='L'; Lb.append(d)
            else: d['kind']='R'; Rb.append(d)
    flush()
    return out
if __name__=='__main__':
    import sys
    pdf=sys.argv[1]; p0=int(sys.argv[2]); p1=int(sys.argv[3])
    with pdfplumber.open(pdf) as doc:
        for i in range(p0-1,p1):
            print('#### PAGE',i+1, doc.pages[i].width)
            for l in page_lines(doc.pages[i]): print(l['kind'].ljust(4),round(l['top']),l['text'][:110])
