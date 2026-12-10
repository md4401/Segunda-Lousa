import re,subprocess,json,sys,collections,pdfplumber
def gab(path):
    t=subprocess.run(['pdftotext','-layout',path,'-'],capture_output=True,text=True).stdout.split('\n')
    g={}
    for i,ln in enumerate(t):
        nums=re.findall(r'\d{1,2}',ln)
        if len(nums)>=4 and re.fullmatch(r'[\s\d]+',ln):
            j=i+1
            while j<len(t) and not t[j].strip(): j+=1
            L=re.findall(r'[A-E]\*?|\*|[-—]',t[j]) if j<len(t) else []
            if len(L)==len(nums):
                for n,l in zip(nums,L): g[int(n)]=None if l in('*','-','—') or '*' in l else l
    return g
def lines_of(page):
    return page.extract_text_lines(layout=False,strip=True,return_chars=False)
def parse(path):
    pdf=pdfplumber.open(path)
    items=[]  # (pageidx, top, kind, text)
    for pi,p in enumerate(pdf.pages):
        for l in lines_of(p):
            items.append((pi,l['top'],'L',l['text'],l['x0']))
        for im in p.images:
            if 11<=im['width']<=20 and 11<=im['height']<=20 and im['x0']<62:
                items.append((pi,im['top']-5,'M','',im['x0']))
    items.sort(key=lambda x:(x[0],x[1],0 if x[2]=='M' else 1))
    # faixas de disciplina
    disc={}
    for k,it in enumerate(items):
        if it[2]=='L':
            m=re.match(r'^Quest[õo]es de (\d+) a (\d+)',it[3],re.I)
            if m:
                name=''
                for b in range(k-1,max(k-4,-1),-1):
                    if items[b][2]=='L' and re.fullmatch(r'[A-ZÀ-Ú ,/]{4,40}',items[b][3].strip()): name=items[b][3].strip(); break
                for n in range(int(m.group(1)),int(m.group(2))+1): disc[n]=(re.sub(r'(?<=\w) (?=\w( |$))','',name) if re.fullmatch(r'(\S )+\S(  .*)?',name or '') else name) or None
    qs=[]; cur=None
    for it in items:
        if it[2]=='L':
            m=re.match(r'^QUEST[ÃA]O\s+(\d+)\s*[–\-—.]?\s*(.*)',it[3])
            if m: cur=dict(n=int(m.group(1)),pg=it[0]+1,stem=[m.group(2)],marks=[],items=[]); qs.append(cur); continue
        if cur is not None: cur['items'].append(it)
    out=[]
    for q in qs:
        its=q['items']
        marks=[(i,it) for i,it in enumerate(its) if it[2]=='M']
        first=marks[0][0] if marks else len(its)
        stem=q['stem']+[it[3] for it in its[:first] if it[2]=='L']
        alts=[]; flags=[]
        if len(marks)>=5:
            mk=marks[:5]
            for k in range(5):
                a=mk[k][0]; b=mk[k+1][0] if k<4 else len(its)
                seg=[it for it in its[a:b] if it[2]=='L']
                if k==4:
                    # corta ruído: lacuna vertical grande, números de página, cabeçalho de disciplina
                    keep=[]; last=None
                    for it in seg:
                        if re.fullmatch(r'\d{1,3}',it[3].strip()) or re.match(r'^Quest[õo]es de',it[3]) or re.fullmatch(r'[A-ZÀ-Ú ,/]{4,40}',it[3].strip()): break
                        if last is not None and (it[0]!=last[0] or it[1]-last[1]>26): break
                        keep.append(it); last=it
                    seg=keep
                alts.append({'key':'ABCDE'[k],'text':re.sub(r'\s+',' ',' '.join(s[3] for s in seg)).strip()})
        out.append(dict(n=q['n'],pg=q['pg'],stem=re.sub(r'\s+',' ',' '.join(s for s in stem if s)).strip(),alts=alts,nmarks=len(marks)))
    return out,disc
if __name__=='__main__':
    q,d=parse(sys.argv[1]); g=gab(sys.argv[2])
    print(len(q),sorted(g.items())[:3],len(g)); 
    for x in q[:2]+q[8:10]: print(x['n'],x['pg'],x['nmarks'],d.get(x['n']),x['stem'][:100],[a['text'][:30] for a in x['alts']],g.get(x['n']))
    print([x['n'] for x in q],[x['nmarks'] for x in q if x['nmarks']!=5])

def parse2(path):
    t=subprocess.run(['pdftotext','-layout',path,'-'],capture_output=True,text=True).stdout
    pages=t.split('\x0c'); L=[]
    for pi,pg in enumerate(pages):
        for ln in pg.split('\n'): L.append((pi+1,ln))
    disc={}
    for i,(pg,ln) in enumerate(L):
        m=re.match(r'^\s*Quest[õo]es de (\d+) a (\d+)',ln,re.I)
        if m:
            name=''
            for b in range(i-1,max(i-6,-1),-1):
                s=L[b][1].strip()
                if re.fullmatch(r'[A-ZÀ-Ú ,/]{4,40}',s): name=s; break
            for n in range(int(m.group(1)),int(m.group(2))+1): disc[n]=name or None
    qs=[]; cur=None; exp=1
    for pg,ln in L:
        m=re.match(r'^\s{0,6}(\d{1,2})\.\s+(\S.*)',ln)
        if m and int(m.group(1))==exp:
            cur=dict(n=exp,pg=pg,lines=[m.group(2)]); qs.append(cur); exp+=1; continue
        if cur is not None and ln.strip() and not re.match(r'^\s*UFJF –',ln) and not re.fullmatch(r'\s*\d{1,3}\s*',ln): cur['lines'].append(ln.strip())
    out=[]
    for q in qs:
        ls=q['lines']; idx={}
        for i,l in enumerate(ls):
            m=re.match(r'^([a-e])\)\s*',l)
            if m and m.group(1)=='abcde'[len(idx)] if len(idx)<5 else False: idx[m.group(1)]=i
        alts=[]; stem=ls
        if len(idx)==5:
            stem=ls[:idx['a']]
            for k,key in enumerate('abcde'):
                a=idx[key]; b=idx['abcde'[k+1]] if k<4 else len(ls)
                seg=ls[a:b]
                if key=='e':
                    seg=seg[:1]+[s for s in seg[1:2] if not re.match(r'^(Quest|Texto|Leia|Releia|[A-ZÀ-Ú ]{6,})',s) and len(s)<80]
                alts.append({'key':key.upper(),'text':re.sub(r'^[a-e]\)\s*','',re.sub(r'\s+',' ',' '.join(seg))).strip()})
        out.append(dict(n=q['n'],pg=q['pg'],stem=re.sub(r'\s+',' ',' '.join(stem)).strip(),alts=alts,nmarks=5 if len(idx)==5 else 0))
    return out,disc
