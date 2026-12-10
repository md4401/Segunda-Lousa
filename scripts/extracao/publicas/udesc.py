import re,subprocess,json,glob,os,collections
D='/tmp/w/udesc/pdf'
BASEU='https://www.udesc.br/vestibular/provasanteriores'
def txt(p,layout=True):
    return subprocess.run(['pdftotext']+(['-layout'] if layout else [])+[p,'-'],capture_output=True,text=True).stdout
SUBJ={'MATEMÁTICA':'matematica','BIOLOGIA':'biologia','FÍSICA':'fisica','QUÍMICA':'quimica','HISTÓRIA':'historia','GEOGRAFIA':'geografia','LÍNGUA PORTUGUESA':'lingua-portuguesa','PORTUGUÊS':'lingua-portuguesa','LÍNGUA ESTRANGEIRA':'lingua-estrangeira'}
def ranges(first):
    r=[];n=1
    for m in re.finditer(r'(?m)^\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ ]+?)(?: E LITERATURA BRASILEIRA)?\s*(?:\(Inglês ou Espanhol\)\s*)?\((\d+)\s*quest',first):
        nm=m.group(1).strip(); c=int(m.group(2))
        if nm in SUBJ: r.append((n,n+c-1,SUBJ[nm])); n+=c
    return r
def gab(p):
    t=txt(p); out={}
    # divide por turno
    idx=[(m.start(),'mat') for m in re.finditer(r'(?i)matutin|manh[ãa]',t)]+[(m.start(),'vesp') for m in re.finditer(r'(?i)vespertin|tarde',t)]
    idx.sort()
    segs=[]
    for k,(s,tag) in enumerate(idx):
        e=idx[k+1][0] if k+1<len(idx) else len(t)
        segs.append((tag,t[s:e]))
    for tag,seg in segs:
        for n,l in re.findall(r'(\d{1,2})\s*(?:ª\s*Quest[ãa]o\s*\(|\.\s*)\s*([A-E]|Anulada)\)?',seg):
            n=int(n)
            if (tag,n) not in out: out[(tag,n)]=None if l=='Anulada' else l
    return out
def parse(pdf,tag,ano,sem,g,url,urlg):
    t=txt(pdf)
    if len(t.strip())<2000: return None
    rg=ranges(t[:6000])
    t=re.sub(r'(?m)^\s*Vestibular[^\n]*\n','',t)
    t=re.sub(r'(?m)^\s{20,}\d{1,2}\s*$','',t)
    ms=list(re.finditer(r'(?m)^\s*Quest[ãa]o\s+(\d{1,2})\s*$',t))
    res=[]
    for i,m in enumerate(ms):
        n=int(m.group(1)); body=t[m.end():(ms[i+1].start() if i+1<len(ms) else len(t))]
        am=list(re.finditer(r'(?<![A-Za-z0-9])([A-E])\.\s*\(\s*\)',body))
        # seleciona a sequência A..E final
        pos={}
        for L in 'EDCBA':
            c=[a for a in am if a.group(1)==L and (L=='E' or a.start()<pos['EDCBA'[ 'EDCBA'.index(L)-1]])]
            if not c: pos=None;break
            pos[L]=c[-1].start()
        if not pos: continue
        stem=re.sub(r'\s+',' ',body[:pos['A']]).strip()
        alts=[]
        for k,L in enumerate('ABCDE'):
            a=body.find(L+'.',pos[L]); s=am[[x.start() for x in am].index(pos[L])].end(); e=pos['ABCDE'[k+1]] if k<4 else len(body)
            alts.append({'key':L,'text':re.sub(r'\s+',' ',body[s:e]).strip()})
        sub=next((s for a,b,s in rg if a<=n<=b),'interdisciplinar')
        if sub=='lingua-estrangeira': sub='ingles'
        ans=g.get((tag,n))
        fig=bool(re.search(r'(?i)\b(figura|gráfico|tabela|imagem|mapa|charge|tirinha|esquema|fotografia|ilustra|observe)',stem)) or len(stem)<30 or any(len(a['text'])<1 for a in alts)
        q='ok' if ans and not fig and all(len(a['text'])<400 for a in alts) else 'revisar'
        notas=[]
        if not ans: notas.append('Sem gabarito (anulada ou não casada).')
        if fig: notas.append('Pode depender de figura/fórmula não extraída: conferir.')
        per='Manhã' if tag=='mat' else 'Tarde'
        res.append(dict(edicao_id=f'udesc-{ano}-{sem}-{tag}',instituicao='UDESC',exam=f'UDESC {ano}/{sem} · {per}',ano=ano,fase=per,numero=n,disciplina=sub,
            titulo=stem[:70] or f'Questão {n}',enunciado=stem,alternativas=alts,gabarito=ans,url_prova=url,url_gabarito=urlg,pagina=None,versao=None,tem_figura=fig,qualidade=q,notas=' '.join(notas)))
    return res
if __name__=='__main__':
    links=open('/tmp/w/udesc/links.txt').read().split()
    def url_of(stem): return next((u for u in links if os.path.basename(u).replace('_17802.pdf','').rsplit('_',1)[0]==stem),None)
    out=open('/tmp/w/out/udesc.jsonl','w'); tot=0
    for gp in sorted(glob.glob(D+'/*Gabarito*.pdf')):
        b=os.path.basename(gp); m=re.match(r'(\d{4})_(\d)',b)
        if not m: continue
        ano,sem=int(m.group(1)),m.group(2)
        g=gab(gp)
        ug=next((u for u in links if os.path.basename(u).startswith(f'{ano}_{sem}') and 'abarito' in u),None)
        for tag,pat in (('mat','Matutin'),('vesp','Vespertin')):
            cand=[p for p in glob.glob(D+f'/{ano}_{sem}_*') if re.search(pat,os.path.basename(p),re.I)]
            if not cand: continue
            pdf=cand[0]; up=next((u for u in links if os.path.basename(u).replace('_17802.pdf','').startswith(os.path.basename(pdf)[:-4][:12]) and re.search(pat,u,re.I)),None)
            r=parse(pdf,tag,ano,sem,g,up,ug)
            if r is None: print(ano,sem,tag,'sem texto (escaneado)'); continue
            for x in r: out.write(json.dumps(x,ensure_ascii=False)+'\n')
            tot+=len(r); print(ano,sem,tag,len(r),dict(collections.Counter(x['qualidade'] for x in r)),'gab',sum(1 for k in g if k[0]==tag))
    print(tot)
