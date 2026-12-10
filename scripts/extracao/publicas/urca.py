import sys,re,json,subprocess,unicodedata
sys.path.insert(0,'/tmp/w/scripts')
from enem import pages_text
D='/tmp/w/urca'; B='https://www.urca.br/cev/wp-content/uploads/sites/39/2026/05'
def fix(s):
    s=s.replace('ı́','í').replace('ı','i')
    return unicodedata.normalize('NFC',s)
def gab(p):
    t=subprocess.run(['pdftotext','-layout',p,'-'],capture_output=True,text=True).stdout.split('\n')
    g={}; disc={}; name=None
    for i,l in enumerate(t):
        s=l.strip()
        if re.fullmatch(r'[A-ZÀ-Ú ()]{4,60}',s) and not s.startswith(('GOVERNO','UNIVERS','COMISS','PROCESSO','GABARITO')): name=s
        nums=re.findall(r'\b\d{1,2}\b',l)
        if len(nums)>=5 and re.fullmatch(r'[\s\d]+',l):
            j=i+1
            L=re.findall(r'NULA|[A-E]',t[j])
            if len(L)==len(nums):
                for n,x in zip(nums,L):
                    g.setdefault(name,{})[int(n)]=None if x=='NULA' else x
    return g
def parse(pdf):
    pt=pages_text(pdf); L=[]
    for p,t in pt:
        for ln in fix(t).split('\n'): L.append((p,ln.rstrip()))
    qs=[]; cur=None; exp=1
    for p,ln in L:
        m=re.match(r'^\s*(\d{2})\.\s*\(URCA[^)]*\)\s*(.*)',ln)
        if m and int(m.group(1))==exp:
            cur=dict(n=exp,pg=p,lines=[m.group(2)]); qs.append(cur); exp+=1; continue
        if cur is not None and ln.strip() and not re.match(r'^(GOVERNO|UNIVERSIDADE|COMISS|PROCESSO SELETIVO|E CAMPUS|PROVA DE|\s*\d{1,2}\s*$)',ln.strip()) and 'DEMAIS CAMPUS' not in ln: cur['lines'].append(ln.strip())
    out=[]
    for q in qs:
        ls=q['lines']; idx={}
        for i,l in enumerate(ls):
            m=re.match(r'^([A-E])\)\s*',l)
            if m and len(idx)<5 and m.group(1)=='ABCDE'[len(idx)]: idx[m.group(1)]=i
        alts=[]; stem=ls
        if len(idx)==5:
            stem=ls[:idx['A']]
            for k,key in enumerate('ABCDE'):
                a=idx[key]; b=idx['ABCDE'[k+1]] if k<4 else len(ls)
                seg=ls[a:b]
                alts.append({'key':key,'text':re.sub(r'^[A-E]\)\s*','',re.sub(r'\s+',' ',' '.join(seg))).strip()})
        out.append(dict(n=q['n'],pg=q['pg'],stem=re.sub(r'\s+',' ',' '.join(stem)).strip(),alts=alts))
    return out
FOOT=re.compile(r'\s+(?:PROCESSO SELETIVO|FIA, |[A-ZÀ-Ú]{3,}, [A-ZÀ-Ú]{3,}|\(PSU).*$')
CANON={'FÍSICA':'fisica','MATEMÁTICA':'matematica','QUÍMICA':'quimica','BIOLOGIA':'biologia','HISTÓRIA':'historia','GEOGRAFIA':'geografia','LÍNGUA PORTUGUESA':'portugues','LÍNGUA ESTRANGEIRA (INGLÊS)':'ingles','LÍNGUA ESTRANGEIRA (ESPANHOL)':'espanhol'}
JOBS=[(1,'p1.pdf','PROVA-I-FIS-MAT-QUI-E-BIO.pdf','g1.pdf','GABARITO-OFICIAL-1o-DIA.pdf',None),
      (2,'p2i.pdf','PROVA-II-HIS-GEO-PORT-RED-E-ING.pdf','g2.pdf','GABARITO-OFICIAL-2o-DIA.pdf','LÍNGUA ESTRANGEIRA (INGLÊS)'),
      (2,'p2e.pdf','PROVA-II-HIS-GEO-PORT-RED-E-ESP.pdf','g2.pdf','GABARITO-OFICIAL-2o-DIA.pdf','LÍNGUA ESTRANGEIRA (ESPANHOL)')]
if __name__=='__main__':
    out=open('/tmp/w/out/urca.jsonl','w'); seen=set()
    for dia,pf,pn,gf,gn,lang in JOBS:
        g=gab(f'{D}/{gf}'); qs=parse(f'{D}/{pf}')
        # ordem das disciplinas para este dia (sem a língua que não é desta prova)
        order=[k for k in g if k and (not k.startswith('LÍNGUA ESTRANGEIRA') or k==lang)]
        rng={}
        for k in order:
            for n in g[k]: rng[n]=k
        c=0
        for x in qs:
            n=x['n']; k=rng.get(n)
            ispart=(k and k.startswith('LÍNGUA ESTRANGEIRA'))
            key=(dia,n,k if ispart else None)
            if key in seen: continue
            seen.add(key)
            gk=g.get(k,{}).get(n) if k else None
            for a in x['alts']: a['text']=FOOT.sub('',a['text']).strip()
            alts=x['alts']; notas=[]; ql='ok'
            if len(alts)!=5 or any(not a['text'] for a in alts): ql='revisar'; notas.append('Alternativas não lidas por inteiro: conferir.')
            if gk is None: ql='revisar'; notas.append('Questão anulada ou sem gabarito.')
            fig=bool(re.search(r'figura|gráfico|tabela|mapa|charge|tirinha|imagem|esquema|ilustra|desenho|representa',x['stem'],re.I))
            if k in('MATEMÁTICA','FÍSICA','QUÍMICA') and ql=='ok': ql='revisar'; notas.append('Fórmulas/símbolos: conferir.')
            if fig and ql=='ok': ql='revisar'; notas.append('Pode depender de figura.')
            nm=f'{CANON.get(k,"interdisciplinar")}'
            fase=f'Dia {dia}'+(' · Espanhol' if k=='LÍNGUA ESTRANGEIRA (ESPANHOL)' else '')
            out.write(json.dumps(dict(edicao_id=f'urca-2026-d{dia}',instituicao='URCA',exam=f'URCA PSU 2026.1 · Dia {dia}',ano=2026,fase=fase,numero=n,disciplina=nm,titulo=x['stem'][:70],enunciado=x['stem'],alternativas=alts,gabarito=gk,url_prova=f'{B}/{pn}',url_gabarito=f'{B}/{gn}',pagina=x['pg'],versao=None,tem_figura=fig,qualidade=ql,notas=' '.join(notas)),ensure_ascii=False)+'\n'); c+=1
        print(pf,len(qs),'q; gab',{k:len(v) for k,v in g.items()},c)
