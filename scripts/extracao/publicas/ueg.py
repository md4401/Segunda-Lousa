import re,subprocess,json,collections,urllib.parse
D='/tmp/w/ueg/pdf'
def T(p,lay=False): return subprocess.run(['pdftotext']+(['-layout'] if lay else [])+[p,'-'],capture_output=True,text=True).stdout
def gab(p):
    lines=T(p,True).split('\n'); g={}; sec=None; dup=collections.Counter()
    i=0
    while i<len(lines):
        l=lines[i].strip()
        if re.fullmatch(r'(?i)espanhol',l): sec='espanhol'
        elif re.fullmatch(r'(?i)ingl[êe]s',l): sec='ingles'
        elif re.fullmatch(r'(\d{1,3}\*{0,2})(\s+\d{1,3}\*{0,2})*',l):
            nums=[x.rstrip('*') for x in l.split()]
            j=i+1
            while j<len(lines) and not lines[j].strip(): j+=1
            if j<len(lines):
                lt=lines[j].split()
                if len(lt)==len(nums) and all(re.fullmatch(r'[A-EX]',x) for x in lt):
                    for n,a in zip(nums,lt):
                        n=int(n); key=(n,sec) if n<=4 and sec else (n,None)
                        if key not in g: g[key]=None if a=='X' else a
                    i=j
        i+=1
    return g
def parse(c,ano,sem,ug,up):
    t=T(f'{D}/{c}_c.pdf')
    t=re.sub(r'(?m)^(Processo Seletivo UEG[^\n]*|Caderno de Provas[^\n]*|Espaço para rascunho|\d{1,2})\s*$','',t)
    ms=list(re.finditer(r'(?m)^Quest[ãa]o\s+(\d{1,2})\s*$',t))
    cnt=collections.Counter(int(m.group(1)) for m in ms); seen=collections.Counter(); res=[]
    g=gab(f'{D}/{c}_g.pdf')
    for i,m in enumerate(ms):
        n=int(m.group(1)); seen[n]+=1
        idi=('espanhol' if seen[n]==1 else 'ingles') if cnt[n]>=2 else None
        body=t[m.end():(ms[i+1].start() if i+1<len(ms) else len(t))]
        am=list(re.finditer(r'(?m)^([a-e])\)\s',body))
        pos={}; hi=len(body)
        for L in 'edcba':
            cs=[a for a in am if a.group(1)==L and a.start()<hi]
            if not cs: pos=None;break
            pos[L]=cs[-1]; hi=cs[-1].start()
        if not pos: continue
        stem=re.sub(r'\s+',' ',body[:pos['a'].start()]).strip()
        alts=[]
        for k,L in enumerate('abcde'):
            s=pos[L].end(); e=pos['abcde'[k+1]].start() if k<4 else len(body)
            tx=re.sub(r'\s+',' ',body[s:e]).strip()
            if k==4: tx=re.split(r'(?:Disponível em|Fonte:|Observe|Leia)',tx)[0].strip() if len(tx)>300 else tx
            alts.append({'key':L.upper(),'text':tx})
        ans=g.get((n,idi)) if idi else g.get((n,None))
        if ans is None and idi is None and (n,None) not in g: ans=None
        fig=bool(re.search(r'(?i)\b(figura|gráfico|tabela|imagem|mapa|charge|tirinha|esquema|fotografia|ilustra|observe|quadrinho|historieta|viñeta|image)',stem)) or len(stem)<25
        q='ok' if ans and not fig and all(0<len(a['text'])<500 for a in alts) else 'revisar'
        notas=[]
        if not ans: notas.append('Sem gabarito (anulada ou não casada).')
        if fig: notas.append('Pode depender de imagem/texto de apoio: conferir.')
        disc=idi or 'interdisciplinar'
        res.append(dict(edicao_id=f'ueg-{ano}-{sem}',instituicao='UEG',exam=f'UEG {ano}/{sem}',ano=ano,fase='Objetiva'+(' · Espanhol' if idi=='espanhol' else ''),numero=n,disciplina=disc,
            titulo=stem[:70] or f'Questão {n}',enunciado=stem,alternativas=alts,gabarito=ans,url_prova=up,url_gabarito=ug,pagina=None,versao=None,tem_figura=fig,qualidade=q,notas=' '.join(notas)))
    return res,len(g)
if __name__=='__main__':
    sel=json.load(open('/tmp/w/ueg/sel.json')); out=open('/tmp/w/out/ueg.jsonl','w'); tot=0
    for c,nm,cad,gb in sel:
        m=re.search(r'(\d{4})/(\d)',nm); ano,sem=int(m.group(1)),m.group(2)
        up='https://ns.ueg.br/'+urllib.parse.quote(cad[0]); ug='https://ns.ueg.br/'+urllib.parse.quote(gb[0])
        r,ng=parse(c,ano,sem,ug,up)
        for x in r: out.write(json.dumps(x,ensure_ascii=False)+'\n')
        tot+=len(r); print(ano,sem,len(r),dict(collections.Counter(x['qualidade'] for x in r)),'gab',ng,'sem gab',sum(1 for x in r if not x['gabarito']))
    print(tot)
