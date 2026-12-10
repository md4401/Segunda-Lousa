import re,subprocess,json,sys,collections,os
D='/tmp/w/uni'
def raw(p,layout=False):
    return subprocess.run(['pdftotext']+(['-layout'] if layout else [])+[p,'-'],capture_output=True,text=True).stdout
def gabarito(path):
    t=raw(path,True).split('\n')
    secs=[]; i=0
    while i<len(t):
        ln=t[i]
        nums=re.findall(r'\b\d{1,2}\b',ln)
        if nums and re.fullmatch(r'[\s\d]+',ln) and len(nums)>=3:
            # linha de números; próxima não-vazia = letras
            j=i+1
            while j<len(t) and not t[j].strip(): j+=1
            letters=re.findall(r'[A-E]\*?|—|-|X',t[j]) if j<len(t) else []
            if len(letters)==len(nums):
                # nome: linha de título acima
                k=i-1
                while k>=0 and not t[k].strip(): k-=1
                name=t[k].strip()
                # reinício de numeração => dois blocos (inglês/espanhol)
                blocks=[[]]
                prev=0
                for n,l in zip(nums,letters):
                    n=int(n)
                    if n<=prev and blocks[-1]: blocks.append([])
                    blocks[-1].append((n,l)); prev=n
                names=[x for x in re.split(r'\s{3,}',name) if x]
                for bi,b in enumerate(blocks):
                    nm=names[bi] if len(names)==len(blocks) else name
                    secs.append((nm,dict(b)))
                i=j
        i+=1
    return secs
ALT=re.compile(r'^\(?([a-eA-E])[\)\.]\s+(.*)')
def prova(path,gab,ano,fase_label,url_p,url_g,strict=True):
    t=raw(path).replace('\x0c','').split('\n')
    t=[l.rstrip() for l in t if not re.fullmatch(r'\s*\d+\s*/\s*\d+\s*',l) and l.strip()!='\x0c']
    secs=[]; cur=None; exp=1; started=False
    buf=collections.defaultdict(list)
    for ln in t:
        m=re.match(r'^(\d{1,2})\s+(\S.*)',ln)
        n=int(m.group(1)) if m else 0
        nsec=len(secs)
        last=secs[-1][-1][0] if nsec and secs[-1] else 0
        mx=max([len(x[1]) for x in gab]+[0])
        ok=False
        if m and not ALT.match(ln):
            if strict:
                full=(nsec==0) or (nsec<=len(gab) and len(secs[-1])>=len(gab[nsec-1][1]))
                if (n==1 and full and nsec<len(gab)): ok=True; secs.append([])
                elif nsec and n==exp and len(secs[-1])<len(gab[nsec-1][1]): ok=True
                if ok: exp=n+1
            else:
                if len(ln)>12 and n<=mx:
                    if n==1 and (nsec==0 or last>=2): ok=True; secs.append([])
                    elif nsec and n>last and n<=last+3: ok=True
        if ok:
            secs[-1].append([n,[m.group(2)]]); continue
        if secs and secs[-1]: secs[-1][-1][1].append(ln)
    return secs
if __name__=='__main__':
    y=sys.argv[1]
    g=gabarito(f'{D}/gabaritos_gabarito_{y}.pdf')
    print([(n,len(d)) for n,d in g])
    for st in (True,False):
        s=prova(f'{D}/provas_provas_{y}.pdf',g,y,'','','',st)
        print(st,[len(x) for x in s], [len(d) for n,d in g]==[len(x) for x in s])
