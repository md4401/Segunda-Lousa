import sys,json,re,subprocess,os,glob
sys.path.insert(0,'/tmp/w/scripts')
from ufjf import *
P='/tmp/w/ufjf/pdf'
urls={os.path.basename(u.strip()):u.strip() for f in ('../u2016.txt','../u2017.txt') for u in open(f'{P}/{f}')}
pairs=[]
for f in sorted(os.listdir(P)):
    m=re.match(r'^OBJETIVA-PISM-(\d)-(\d)-DIA',f)
    if m:
        g=[x for x in os.listdir(P) if x.startswith(f'GABARITO-OBJETIVA-PISM-{m.group(1)}-{m.group(2)}-DIA') and not x.endswith(('DIA1.pdf','DIA4.pdf'))]
        if g: pairs.append((f,g[0],int(m.group(2))))
    m=re.match(r'^PISM-(I+)-OBJETIVA-DIA-(\d)-final',f)
    if m:
        d=m.group(2); r=m.group(1)
        g=[x for x in os.listdir(P) if re.match(rf'^GABARITO-PISM-{r}[_-]DIA-?1?{d}\.pdf$',x) or (x.startswith(f'GABARITO-PISM-{r}_DIA-{d}') and 'sRecurso' not in x)]
        g=[x for x in g if 'Recurso' not in x]
        if g: pairs.append((f,g[0],int(d)))
CANON={'LÍNGUAPORTUGUESA':'portugues','LÍNGUA PORTUGUESA':'portugues','QUÍMICA':'quimica','MATEMÁTICA':'matematica','GEOGRAFIA':'geografia','HISTÓRIA':'historia','FÍSICA':'fisica','BIOLOGIA':'biologia','FILOSOFIA':'filosofia','SOCIOLOGIA':'sociologia','LITERATURA':'literatura','INGLÊS':'ingles','LÍNGUAINGLESA':'ingles','LÍNGUA INGLESA':'ingles','ARTES':'artes','ARTE':'artes','REDAÇÃO':'redacao'}
out=open('/tmp/w/out/ufjf.jsonl','w'); seen=set()
for pf,gf,dia in pairs:
    head=subprocess.run(['pdftotext','-layout',f'{P}/{gf}','-'],capture_output=True,text=True).stdout
    m=re.search(r'M[ÓO]DULO\s+(I+)\s+DO PISM\s*[–-]\s*TRIÊNIO\s+(\d{4})-(\d{4})',head)
    if not m: print('sem cabeçalho',gf); continue
    mod=m.group(1); ini=int(m.group(2)); ano=ini+len(mod)-1
    qs,disc=parse(f'{P}/{pf}')
    if len(qs)<10: qs,disc=parse2(f'{P}/{pf}')
    g=gab(f'{P}/{gf}')
    n_ok=0
    for x in qs:
        n=x['n']
        key=(mod,ano,dia,n)
        if key in seen: continue
        seen.add(key)
        gk=g.get(n); alts=x['alts']
        nome=disc.get(n); disc_k=CANON.get(nome or '', (nome or 'interdisciplinar').lower())
        notas=[]; q='ok'
        if x['nmarks']!=5 or len(alts)!=5 or any(not a['text'] for a in alts): q='revisar'; notas.append('Alternativas não lidas por inteiro (imagem?): conferir.')
        if not gk: q='revisar'; notas.append('Sem gabarito casado.')
        fig=bool(re.search(r'figura|gráfico|tabela|mapa|charge|tirinha|imagem|esquema|ilustra',x['stem'],re.I)) or x['nmarks']!=5
        if fig and q=='ok': q='revisar'; notas.append('Pode depender de figura.')
        out.write(json.dumps(dict(edicao_id=f'ufjf-pism-{mod.lower()}-{ano}',instituicao='UFJF',exam=f'UFJF PISM {ano} · Módulo {mod}',ano=ano,fase=f'Dia {dia}',numero=n,disciplina=disc_k,titulo=x['stem'][:70] or f'Questão {n}',enunciado=x['stem'],alternativas=alts,gabarito=gk,url_prova=urls.get(pf),url_gabarito=urls.get(gf),pagina=x['pg'],versao=None,tem_figura=fig,qualidade=q,notas=' '.join(notas)),ensure_ascii=False)+'\n'); n_ok+=1
    print(pf,gf,mod,ano,'q',n_ok,'gab',len(g))
