import re,subprocess,json,collections
D='/tmp/w/ufam/pdf'
def T(p,lay=False): return subprocess.run(['pdftotext']+(['-layout'] if lay else [])+[p,'-'],capture_output=True,text=True).stdout
def _gut(page):
    W=page.width; ws=page.extract_words(); best=None
    for x in range(int(W*0.40),int(W*0.60)):
        if not any(w['x0']<x<w['x1'] for w in ws):
            if best is None or abs(x-W/2)<abs(best-W/2): best=x
    return best if best else W/2
def Tcol(p):
    import pdfplumber
    doc=pdfplumber.open(p); out=[]
    for i,pg in enumerate(doc.pages,1):
        g=_gut(pg); W=pg.width; H=pg.height
        for x0,wd in ((0,g),(g,W-g)):
            out.append(subprocess.run(['pdftotext','-f',str(i),'-l',str(i),'-x',str(int(x0)),'-y','0','-W',str(int(wd)+1),'-H',str(int(H)),p,'-'],capture_output=True,text=True).stdout)
    return '\n'.join(out)
def Tcol_old(p):
    o=subprocess.run(['pdfinfo',p],capture_output=True,text=True).stdout
    pages=int(re.search(r'Pages:\s+(\d+)',o).group(1)); w=float(re.search(r'Page size:\s+([\d.]+)',o).group(1)); h=float(re.search(r'Page size:\s+[\d.]+ x ([\d.]+)',o).group(1))
    out=[]
    for pg in range(1,pages+1):
        for x in (0,w/2):
            out.append(subprocess.run(['pdftotext','-f',str(pg),'-l',str(pg),'-x',str(int(x)),'-y','0','-W',str(int(w/2)),'-H',str(int(h)),p,'-'],capture_output=True,text=True).stdout)
    return '\n'.join(out)
def gab(p):
    t=T(p,True); g={}
    for n,a in re.findall(r'(?<!\d)(\d{1,2})\s*[\.\-:]?\s+(ANULADA|[A-E])\b',t): g.setdefault(int(n),None if a=='ANULADA' else a)
    return g
def parse(h,nm,ano,etapa,up,ug):
    t=Tcol(f'{D}/{h}_p.pdf'); g=gab(f'{D}/{h}_g.pdf'); N=max(g) if g else 0
    t=re.sub(r'(?m)^(PROCESSO SELETIVO CONT[ÍI]NUO[^\n]*|UNIVERSIDADE FEDERAL DO AMAZONAS|\d{1,2})\s*$','',t)
    starts=[];pos=0
    for n in range(1,N+1):
        m=re.compile(r'(?m)^%02d\.\s'%n).search(t,pos)
        if m: starts.append((n,m)); pos=m.end()
    res=[]
    for i,(n,m) in enumerate(starts):
        body=t[m.end():(starts[i+1][1].start() if i+1<len(starts) else len(t))]
        am=list(re.finditer(r'(?m)^([a-e])\)\s',body)); pos2={};hi=len(body)
        for L in 'edcba':
            cs=[a for a in am if a.group(1)==L and a.start()<hi]
            if not cs: pos2=None;break
            pos2[L]=cs[-1]; hi=cs[-1].start()
        if not pos2: continue
        stem=re.sub(r'\s+',' ',body[:pos2['a'].start()]).strip()
        alts=[]
        for k,L in enumerate('abcde'):
            s=pos2[L].end(); e=pos2['abcde'[k+1]].start() if k<4 else len(body)
            alts.append({'key':L.upper(),'text':re.sub(r'\s+',' ',body[s:e]).strip()})
        ans=g.get(n)
        fig=bool(re.search(r'(?i)\b(figura|gráfico|tabela|imagem|mapa|charge|tirinha|esquema|fotografia|ilustra|observe|quadrinho|tabela)',stem)) or len(stem)<25
        q='ok' if ans and not fig and all(0<len(a['text'])<500 for a in alts) else 'revisar'
        notas=[]
        if not ans: notas.append('Sem gabarito (anulada ou não casada).')
        if fig: notas.append('Pode depender de figura/texto de apoio: conferir.')
        res.append(dict(edicao_id=f'ufam-psc-{h}',instituicao='UFAM',exam=nm,ano=ano,fase=etapa,numero=n,disciplina='interdisciplinar',titulo=stem[:70] or f'Questão {n}',enunciado=stem,alternativas=alts,gabarito=ans,url_prova=up,url_gabarito=ug,pagina=None,versao=None,tem_figura=fig,qualidade=q,notas=' '.join(notas)))
    return res,len(g),len(starts)
if __name__=='__main__':
    import urllib.parse
    sel=json.load(open('/tmp/w/ufam/sel.json')); out=open('/tmp/w/out/ufam_v2.jsonl','w'); tot=0
    for h,d in sel.items():
        m=re.search(r'PSC (\d{4}) (\d)ª',d['nm']); ano=int(m.group(1)); et=m.group(2)
        B='https://edoc.ufam.edu.br'
        up=B+urllib.parse.quote(urllib.parse.unquote(d['prova'][0]),safe='/%'); gg=(d['gd'] or d['gp'])[0]; ug=B+urllib.parse.quote(urllib.parse.unquote(gg),safe='/%')
        r,ng,ns=parse(h,f'UFAM PSC {ano} · {et}ª etapa',ano,f'{et}ª etapa',up,ug)
        for x in r: out.write(json.dumps(x,ensure_ascii=False)+'\n')
        tot+=len(r); print(d['nm'],'q',len(r),'gab',ng,'marcadores',ns,dict(collections.Counter(x['qualidade'] for x in r)))
    print(tot)
