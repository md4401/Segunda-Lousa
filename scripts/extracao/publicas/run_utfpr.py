import sys, os, json, re, collections
sys.path.insert(0, '/tmp/w/scripts')
import utfpr, uem
D = '/tmp/w/utfpr/'; OUT = '/tmp/w/out/utfpr'; os.makedirs(OUT, exist_ok=True)
B = 'https://www.utfpr.edu.br/cursos/estudenautfpr/exame-de-selecao/provas-anteriores/%s/@@download/file'
# (id, prova, gabarito, combinado, ano, fase)
EX = [('2010-2','2010-2-prova-e-gabarito','gaba_sel_inv10',False,2010,'Inverno 2010'),
 ('2011-1','2011-1-prova','2011-1-gabarito',False,2011,'Verão 2011'),
  ('2011-2','2011-2-prova-e-gabarito','2011-2-prova-e-gabarito',True,2011,'Inverno 2011'),
 ('2012-1','2012-1-prova','2012-1-gabarito',False,2012,'Verão 2012'),('2012-2','2012-2-prova','2012-2-gabarito',False,2012,'Inverno 2012'),
 ('2013-1','2013-1-prova','2013-1-gabarito',False,2013,'Verão 2013'),('2013-2','2013-2-prova','2013-2-gabarito',False,2013,'Inverno 2013'),
 ('2014-1','2014-1-prova','2014-1-gabarito',False,2014,'Verão 2014'),('2014-2','2014-2-prova','2014-2-gabarito',False,2014,'Inverno 2014'),
 ('2015-1','2015-1-prova','2015-1-gabarito',False,2015,'Verão 2015'),('2015-2','2015-2-prova','2015-2-gabarito',False,2015,'Inverno 2015'),
 ('2016-1','2016-1-prova','2016-1-gabarito',False,2016,'Verão 2016'),('2016-2','2016-2-prova','2016-2-gabarito',False,2016,'Inverno 2016'),
 ('2017-1cm','2017-1-cm-e-pb','2017-1-cm-e-pb-gabarito',False,2017,'Verão 2017 (CM e PB)'),('2017-1ct','2017-1-ct','2017-1-ct-gabarito',False,2017,'Verão 2017 (CT)'),
 ('2018-1','prova-2018_1','gaba_sel_verao-2018-definitivo',False,2018,'Verão 2018')]
only = sys.argv[1:] 
allrows = []; man = []
for eid, pv, gb, comb, ano, fase in EX:
    if only and eid not in only: continue
    pdf = D+pv+'.pdf'; g = utfpr.gab(D+gb+'.pdf', after_gab=comb)
    rows, qs = utfpr.build(pdf, g, B % pv, B % gb, 'utfpr-'+eid, 'UTFPR Exame de Seleção (Técnico Integrado) '+fase, 'Prova única', ano)
    keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
    for r in keep:
        if r['tem_figura'] or 'Texto de apoio' in r['notas']:
            im = uem.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
            if im: man.append({'instituicao':'UTFPR','exam':r['exam'],'ano':ano,'fase':r['fase'],'numero':r['numero'],'imagens':im,'pagina':r['pagina']}); r['tem_figura']=True
    print(eid, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'keep', len(keep), 'ok', sum(r['qualidade']=='ok' for r in keep), flush=True)
    allrows += keep
with open('/tmp/w/out/publicas-utfpr.jsonl','w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl','w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
