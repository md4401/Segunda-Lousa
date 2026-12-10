import sys; sys.path.insert(0,'/tmp/w/scripts')
from enem import *
B=BASE; tot=0
with open('/tmp/w/out/enem_ppl_v2.jsonl','w') as out:
  for y,c1,c2 in [(2020,'D1_CD1','D2_CD5'),(2021,'D1_CD1','D2_CD5'),(2022,'D1_CD1','D2_CD7')]:
    for dia,c in ((1,c1),(2,c2)):
        p=f'prova_{y}_PV_reaplicacao_PPL_{c}.pdf'; g=f'prova_{y}_GB_reaplicacao_PPL_{c}.pdf'
        gab=parse_gab(f'{B}/{g}')
        r=parse_prova(f'{B}/{p}',y,dia,'',f'{URLS}/provas/{y}/{p}',f'{URLS}/gabaritos/{y}/{g}',gab,'Azul')
        for x in r:
            x['edicao_id']=f'enem-{y}-ppl-d{dia}'; x['exam']=f'Enem {y} PPL · Dia {dia}'
            for a in x['alternativas']:
                a['text']=re.sub(r'\s*(?:\b(?:CH|CN|LC|MT)\s*[-–•]\s*\d.?\s*dia|LINGUAGENS, CÓDIGOS|CIÊNCIAS (?:HUMANAS|DA NATUREZA)|MATEMÁTICA E SUAS|Questões de \d+|\*[A-Z0-9]{4,}\*|ENEM\s*\d{4}|Caderno \d+ - ).*$','',a['text'],flags=re.S).strip()
            if any(len(a['text'])==0 or len(a['text'])>450 for a in x['alternativas']) and x['qualidade']=='ok':
                x['qualidade']='revisar'; x['notas']=(x['notas']+' Alternativas com texto suspeito: conferir.').strip()
            out.write(json.dumps(x,ensure_ascii=False)+'\n')
        tot+=len(r); print(y,dia,'gab',len(gab),'q',len(r),dict(collections.Counter(x['qualidade'] for x in r)),flush=True)
print(tot)
