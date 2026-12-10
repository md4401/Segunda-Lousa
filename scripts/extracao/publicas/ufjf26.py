import re,sys,json,subprocess,os,unicodedata
sys.path.insert(0,'/tmp/w/scripts')
from enem import pages_text
D='/tmp/w/ufjf/p26'; B='https://www2.ufjf.br/copese/wp-content/uploads/sites/42'
def gab(path):
    t=subprocess.run(['pdftotext','-layout',path,'-'],capture_output=True,text=True).stdout.split('\n')
    g={}; disc={}
    for i,l in enumerate(t):
        m=re.match(r'^\s*([A-Za-zÀ-ú ]{4,30}?)\s{2,}((?:\d{2}\s+)+\d{2})\s*$',l)
        if m:
            nums=[int(x) for x in m.group(2).split()]
            j=i+1
            while j<len(t) and not t[j].strip(): j+=1
            L=re.findall(r'[A-E]\*?',t[j])
            if len(L)==len(nums):
                for n,x in zip(nums,L): g[n]=x.rstrip('*'); disc[n]=m.group(1).strip()
    return g,disc
def parse(path):
    L=[]
    for p,tx in pages_text(path):
        for ln in unicodedata.normalize('NFC',tx.replace('ı','i')).split('\n'): L.append((p,ln.rstrip()))
    qs=[];cur=None
    for p,ln in L:
        s=ln.strip()
        m=re.match(r'^QUEST[ÃA]O\s+(\d+)\.?\s*(.*)$',s)
        if m: cur=dict(n=int(m.group(1)),pg=p,lines=[m.group(2)] if m.group(2) else []); qs.append(cur); continue
        if cur is not None and s and not s.startswith(('Pró Reitoria','Coordenação Geral','PISM 2026')): cur['lines'].append(s)
    keep=[]
    for q in qs:
        if keep and q['n']!=keep[-1]['n']+1: break
        keep.append(q)
    qs=keep
    out=[]
    for q in qs:
        ls=q['lines']; idx={}
        for i,l in enumerate(ls):
            m=re.match(r'^\(([A-E])\)\s*',l)
            if m and len(idx)<5 and m.group(1)=='ABCDE'[len(idx)]: idx[m.group(1)]=i
        alts=[];stem=ls
        if len(idx)==5:
            stem=ls[:idx['A']]
            for k,key in enumerate('ABCDE'):
                a=idx[key]; b=idx['ABCDE'[k+1]] if k<4 else len(ls)
                seg=ls[a:b]
                if key=='E':  # corta texto-base que vem a seguir (linha em maiúsculas ou 'TEXTO')
                    keep=[]
                    for s in seg:
                        if keep and re.match(r'^(TEXTO\s*\d|[A-ZÀ-Ú ]{12,}$|Disponível)',s): break
                        keep.append(s)
                    seg=keep
                alts.append({'key':key,'text':re.sub(r'^\([A-E]\)\s*','',re.sub(r'\s+',' ',' '.join(seg))).strip()})
        out.append(dict(n=q['n'],pg=q['pg'],stem=re.sub(r'\s+',' ',' '.join(stem)).strip(),alts=alts))
    return out
JOBS=[('Pism-1-dia-1','GABARITO-PISM-2026-OBJETIVA-D1-P1_alterado','2026/07','I',1),('Pism-2-dia-1','GABARITO-PISM-2026-OBJETIVA-D1-P2','2025/12','II',1),
      ('Pism-1-dia-2','GABARITO-PISM-2026-OBJETIVA-D2-P1','2025/12','I',2),('Pism-2-dia-2','GABARITO-PISM-2026-OBJETIVA-D2-P2','2025/12','II',2)]
CANON={'Língua Portuguesa':'portugues','Literaturas':'literatura','Literatura':'literatura','Biologia':'biologia','Matemática':'matematica','Geografia':'geografia','História':'historia','Química':'quimica','Física':'fisica','Filosofia':'filosofia','Sociologia':'sociologia','Inglês':'ingles','Língua Inglesa':'ingles','Artes':'artes'}
if __name__=='__main__':
    out=open('/tmp/w/out/ufjf26.jsonl','w'); tot=0
    for pf,gf,gdir,mod,dia in JOBS:
        g,disc=gab(f'{D}/{gf}.pdf'); qs=parse(f'{D}/{pf}.pdf')
        print(pf,len(qs),len(g),[q['n'] for q in qs][:25])
        for x in qs:
            n=x['n']; gk=g.get(n); alts=x['alts']; notas=[]; ql='ok'
            if len(alts)!=5 or any(not a['text'] for a in alts): ql='revisar'; notas.append('Alternativas não lidas por inteiro: conferir.')
            if not gk: ql='revisar'; notas.append('Sem gabarito casado.')
            fig=bool(re.search(r'figura|gráfico|tabela|mapa|charge|tirinha|imagem|esquema|ilustra',x['stem'],re.I))
            if fig and ql=='ok': ql='revisar'; notas.append('Pode depender de figura.')
            out.write(json.dumps(dict(edicao_id=f'ufjf-pism-{mod.lower()}-2026-d{dia}',instituicao='UFJF',exam=f'UFJF PISM 2026 · Módulo {mod}',ano=2026,fase=f'Dia {dia}',numero=n,disciplina=CANON.get(disc.get(n,''),'interdisciplinar'),titulo=x['stem'][:70] or f'Questão {n}',enunciado=x['stem'],alternativas=alts,gabarito=gk,url_prova=f'{B}/2025/12/{pf}.pdf',url_gabarito=f'{B}/{gdir}/{gf}.pdf',pagina=x['pg'],versao=None,tem_figura=fig,qualidade=ql,notas=' '.join(notas)),ensure_ascii=False)+'\n'); tot+=1
    print(tot)
