import sys,json,re
sys.path.insert(0,'/tmp/w/scripts')
import ufjf26 as U
import ufjf as O
D='/tmp/w/ufjf/p23'; B='https://www2.ufjf.br/copese/wp-content/uploads/sites/42/2022/12'
NM={'P1D1':'PROVA-PISM-2023-DIA_1-M%C3%93DULO_I-3','P2D1':'PROVA-PISM-2023-DIA_1-M%C3%93DULO_II','P1D2':'PROVA-PISM-2023-DIA_2-M%C3%93DULO_I','P2D2':'PROVA-PISM-2023-DIA_2-M%C3%93DULO_II',
    'G1D1':'RETI-GABARITO-PISM-2023-OBJETIVA-D1-P1-MATEM%C3%81TICA','G2D1':'RETI-GABARITO-PISM-2023-OBJETIVA-D1-P2_GEOGRAFIA','G1D2':'RETI-GABARITO-PISM-2023-OBJETIVA-D2-P1-HIST%C3%93RIA','G2D2':'GABARITO-PISM-2023-OBJETIVA-D2-P2'}
out=open('/tmp/w/out/ufjf23.jsonl','w'); tot=0
for pf,gf,mod,dia in [('P1D1','G1D1','I',1),('P2D1','G2D1','II',1),('P1D2','G1D2','I',2),('P2D2','G2D2','II',2)]:
    g,disc=U.gab(f'{D}/{gf}.pdf'); qs0,_=O.parse(f'{D}/{pf}.pdf')
    qs=[dict(n=q['n'],pg=q['pg'],stem=q['stem'],alts=q['alts']) for q in qs0]
    keep=[]
    for q in qs:
        if keep and q['n']!=keep[-1]['n']+1: break
        keep.append(q)
    qs=keep
    print(pf,len(qs),len(g),sum(1 for v in g.values() if v),set(disc.values()))
    for x in qs:
        n=x['n']; gk=g.get(n); alts=x['alts']; notas=[]; ql='ok'
        if len(alts)!=5 or any(not a['text'] for a in alts): ql='revisar'; notas.append('Alternativas não lidas por inteiro: conferir.')
        if not gk: ql='revisar'; notas.append('Questão anulada ou sem gabarito.')
        fig=bool(re.search(r'figura|gráfico|tabela|mapa|charge|tirinha|imagem|esquema|ilustra',x['stem'],re.I))
        if fig and ql=='ok': ql='revisar'; notas.append('Pode depender de figura.')
        out.write(json.dumps(dict(edicao_id=f'ufjf-pism-{mod.lower()}-2023-d{dia}',instituicao='UFJF',exam=f'UFJF PISM 2023 · Módulo {mod}',ano=2023,fase=f'Dia {dia}',numero=n,disciplina=U.CANON.get(disc.get(n,''),'interdisciplinar'),titulo=x['stem'][:70] or f'Questão {n}',enunciado=x['stem'],alternativas=alts,gabarito=gk,url_prova=f'{B}/{NM[pf]}.pdf',url_gabarito=f'{B}/{NM[gf]}.pdf',pagina=x['pg'],versao=None,tem_figura=fig,qualidade=ql,notas=' '.join(notas)),ensure_ascii=False)+'\n'); tot+=1
print(tot)
