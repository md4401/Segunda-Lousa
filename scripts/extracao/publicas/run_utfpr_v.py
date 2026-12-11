import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import utfpr
D = '/tmp/w/utfpr/v/'; OUT = '/tmp/w/out/utfpr_v'; os.makedirs(OUT, exist_ok=True)
B = 'https://www.utfpr.edu.br/cursos/estudenautfpr/vestibular/edicoes/'
EX = [('2024_1','dot',2024,'Verão 2024',B+'2024-1/provas-e-gabaritos/vestibular-de-verao-2024-prova-oficial-19_11_2023.pdf',B+'2024-1/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2024_2','qd',2024,'Inverno 2024',B+'2024-2/provas-e-gabaritos/prova-inverno-2024-utfpr.pdf',B+'2024-2/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2025_1','dot',2025,'Verão 2025',B+'2025-1/provas-e-gabaritos/prova-verao-2025-utfpr-em-17_11_2024.pdf',B+'2025-1/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2026_1','sp',2026,'Verão 2026',B+'2026-1/provas-e-gabaritos/prova-vestibular-utfpr-verao-2026.pdf',B+'2026-1/provas-e-gabaritos/gabarito_definitivo.pdf'),
 ('2027_1','sp',2027,'Verão 2027',B+'vestibular-2027-1/provas-e-gabaritos/caderno-definitivo-vestibular-verao-utfpr-2027.pdf',B+'vestibular-2027-1/provas-e-gabaritos/gaba-def.pdf')]
allrows = []; man = []
for tag, mode, ano, nome, up, ug in EX:
    utfpr.MODE = mode; pdf = D+'p'+tag+'.pdf'
    g = utfpr.gab_v(D+'g'+tag+'.pdf'); dr = utfpr.disc_ranges(pdf)
    rows, qs = utfpr.build(pdf, g, up, ug, 'utfpr-v'+tag, 'UTFPR Vestibular '+nome, 'Prova única', ano, dr)
    keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
    for r in keep:
        if r['tem_figura'] or 'Texto de apoio' in r['notas']:
            im = utfpr.crops2(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
            if im: man.append({'instituicao':'UTFPR','exam':r['exam'],'ano':ano,'fase':r['fase'],'numero':r['numero'],'imagens':im,'pagina':r['pagina']}); r['tem_figura']=True
    print(tag, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'keep', len(keep), 'ok', sum(r['qualidade']=='ok' for r in keep), flush=True)
    allrows += keep
with open('/tmp/w/out/publicas-utfpr-vest.jsonl','w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl','w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
