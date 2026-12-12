import pdfplumber, re, json, sys, subprocess
def gab(pdf):
    t=subprocess.run(['pdftotext','-layout',pdf,'-'],capture_output=True,text=True).stdout
    g={}
    for n,k in re.findall(r'(\d{2})\*?\s+([A-D\*])\b',t): g[int(n)]=k
    return g
HDR=re.compile(r'^QUEST[ÃA]O\s+(\d+)\b\s*(.*)$')
JUNK=re.compile(r'^(VESTIBULAR IND[ÍI]GENA \d{4}|UFSCar\s*\|?\s*UNICAMP|\d{1,2})$')
def lines_of(page, col):
    x0,x1=(0,298) if col==0 else (298,page.width)
    c=page.crop((x0,0,x1,page.height)).filter(lambda o: o.get('object_type')!='char' or o.get('upright',True))
    res=[]
    for l in c.extract_text_lines(layout=False,strip=True):
        tx=l['text'].strip()
        if l['bottom']<62 or l['top']>814: continue
        if re.match(r'^(VESTIBULAR IND[ÍI]GENA \d{4}|UFSCar\s*\|?\s*UNICAMP)$',tx): continue
        res.append(l)
    return res
def parse(pdf):
    out=[]
    with pdfplumber.open(pdf) as P:
        for pi,page in enumerate(P.pages):
            for col in (0,1):
                for l in lines_of(page,col):
                    out.append((pi,col,l['top'],l['bottom'],l['text'].strip()))
    qs={}; cur=None
    for (pi,col,t,b,tx) in out:
        m=HDR.match(tx)
        if m:
            cur=int(m[1]); qs.setdefault(cur,{'lines':[],'spans':[]})
            qs[cur]['spans'].append([pi,col,t,b])
            if m[2].strip(): qs[cur]['lines'].append((m[2].strip(),pi,col,t,b))
            continue
        if cur is None: continue
        qs[cur]['lines'].append((tx,pi,col,t,b))
        sp=qs[cur]['spans'][-1]
        if sp[0]==pi and sp[1]==col: sp[3]=b
        else: qs[cur]['spans'].append([pi,col,t,b])
    return qs
MARK=re.compile(r'^(Leia (o|os) textos? .*?(para|e) responder|Textos? (comum|para)|Textos? comuns?).*?quest',re.I)
def split_shared(lines):
    for i,l in enumerate(lines):
        if MARK.match(l[0]):
            j=i; s=l[0]
            while not re.search(r'\d+\s*\.\s*$',s) and j+1<len(lines) and j-i<2:
                j+=1; s+=' '+lines[j][0]
            nums=[int(x) for x in re.findall(r'\d+',s[s.lower().index('quest'):])]
            if len(nums)==2 and ' a ' in s: nums=list(range(nums[0],nums[1]+1))
            return lines[:i],nums,lines[j+1:]
    return lines,[],[]
ALT=re.compile(r'^([a-d])\)\s*(.*)$')
def alts_of(lines):
    start=None
    for i,l in enumerate(lines):
        m=ALT.match(l[0])
        if m and m[1]=='a': start=i
    if start is None: return lines,{}
    stem=lines[:start]; body=lines[start:]
    if re.match(r'^a\)\s.*\sc\)\s',body[0][0]):
        alts={}
        for l in body:
            for m in re.finditer(r'(?:^|\s)([a-d])\)\s(.*?)(?=\s[a-d]\)\s|$)',l[0]): alts[m[1]]=m[2].strip()
        return stem,alts
    groups=[]; prev=None
    for l in body:
        tx,pi,col,t,b=l
        m=ALT.match(tx)
        exp='abcd'[len(groups)] if len(groups)<4 else None
        if m and m[1]==exp: groups.append(m[2]); 
        elif prev and prev[1]==pi and prev[2]==col and t-prev[4]>5 and len(groups)<4:
            groups.append(tx)
        elif groups: groups[-1]+=' '+tx
        prev=l
    return stem,{k:g for k,g in zip('abcd',groups)}
def clean(s):
    s=re.sub(r'(\w)- (\w)',lambda m:m[1]+m[2] if m[2].islower() else m[0],s)
    return re.sub(r'\s+',' ',s).strip()
