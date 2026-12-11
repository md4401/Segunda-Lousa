import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import uem, uem_gab
D = '/tmp/w/uem/pas/'; OUT = '/tmp/w/out/uem_pas'; os.makedirs(OUT, exist_ok=True)
U = 'https://www.vestibular.uem.br/provas/'
def urls(y, e):
    if y <= 17: return U+'pas%d/E%dG1.pdf'%(y,e), U+'pas%d/GabDef%d.pdf'%(y,e)
    if y in (18, 19): return U+'pas%d/E%dG1.pdf'%(y,e), U+'pas%d/gabdef.pdf'%y
    if y == 20: return U+'pas20/e%d.pdf'%e, U+'pas20/pasdef.pdf'
    if y in (21, 22, 23): return U+'pas%d/E%d.pdf'%(y,e), U+'pas%d/pasdef.pdf'%y
    return U+'pas%d/E%d.pdf'%(y,e), U+'pas%d/gabdef.pdf'%y
allrows = []; man = []
for y in range(16, 26):
    for e in (1, 2, 3):
        pdf = D+'pas%d_E%d.pdf'%(y,e); gp = D+('pas%d_gab%d.pdf'%(y,e) if y <= 17 else 'pas%d_gab.pdf'%y)
        if uem_gab.provisorio(gp): print('provisório', y, e); continue
        g = uem_gab.pas_decode(gp, e); ano = 2000+y
        up, ug = urls(y, e)
        rows, qs = uem.build(pdf, g, up, ug, 'uem-pas%d-e%d'%(y,e), 'UEM PAS %d'%ano, 'Etapa %d'%e, ano)
        for r in rows:
            weak = any(len(a['text']) < 14 for a in r['alternativas'])
            if weak and r['qualidade'] == 'ok': r['qualidade'] = 'revisar'; r['notas'] = (r['notas']+' Proposição curta: conferir o recorte anexado.').strip(); r['tem_figura'] = True
            if r['tem_figura'] or 'Texto de apoio' in r['notas']:
                im = uem.crops(pdf, r['numero'], OUT, '%s__%d'%(r['edicao_id'], r['numero']))
                if im: man.append({'instituicao':'UEM','exam':r['exam'],'ano':ano,'fase':r['fase'],'numero':r['numero'],'imagens':im,'pagina':r['pagina']}); r['tem_figura'] = True
        print(y, e, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'ok', sum(r['qualidade']=='ok' for r in rows), flush=True)
        allrows += rows
with open('/tmp/w/out/publicas-uem-pas.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
