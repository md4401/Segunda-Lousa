import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import utfpr, uem
utfpr.MODE = 'q'
uem.ITEM = re.compile(r'^\s*\(([A-E])\)\s*(.*)$')
D = '/tmp/w/ufgd/'; OUT = '/tmp/w/out/ufgd23'; os.makedirs(OUT, exist_ok=True)
U = 'https://files.ufgd.edu.br/arquivos/arquivos/78/PROCESSO-SELETIVO-VESTIBULAR-PSV/PSV%20-%202023/'
g = {}
for ln in utfpr.txt(D+'psv2023_gab.pdf').splitlines():
    m = re.match(r'^\s*(\d{1,2})\s+([A-E])\s*$', ln)
    if m and 6 <= int(m[1]) <= 60: g[int(m[1])] = m[2]
print('gab', len(g))
dr = {}
for n in range(6, 21): dr[n] = 'Linguagens, Códigos e suas Tecnologias'
for n in range(21, 35): dr[n] = 'Ciências Humanas e suas Tecnologias'
for n in range(35, 53): dr[n] = 'Ciências da Natureza e suas Tecnologias'
for n in range(53, 61): dr[n] = 'Matemática e suas Tecnologias'
pdf = D+'psv2023.pdf'
rows, qs = utfpr.build(pdf, g, U+'Caderno%20de%20Provas%20-%20PSV-2023.pdf', U+'Edital_homologacao_CCS_08_gabarito_definitivo_PSV2023.pdf', 'ufgd-2023', 'UFGD Vestibular 2023 (PSV-2023)', 'Prova única', 2023, dr, inst='UFGD')
for r in rows:
    if r['disciplina'] == 'Matemática e suas Tecnologias': r['disciplina'] = 'Matemática'
FT2 = re.compile(r'\s*(VESTIBULAR 20\d\d UFGD.*|PSV-20\d\d/UFGD.*|P[áa]gina \d+.*)$')
for r in rows:
    for a in r['alternativas']: a['text'] = FT2.sub('', a['text']).strip()
    r['enunciado'] = FT2.sub('', r['enunciado']).strip()
keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
man = []
for r in keep:
    if re.search(r'\bObserve\b|a seguir|\bseguinte', r['enunciado'], re.I) and not r['tem_figura']:
        r['tem_figura'] = True; r['qualidade'] = 'revisar'; r['notas'] = (r['notas'] + ' Pode ter figura/quadro: conferir o recorte anexado.').strip()
    if r['tem_figura'] or 'Texto de apoio' in r['notas']:
        im = uem.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
        if im: man.append({'instituicao': 'UFGD', 'exam': r['exam'], 'ano': 2023, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True
print('qs', len(qs), 'rows', len(rows), 'keep', len(keep), 'ok', sum(r['qualidade'] == 'ok' for r in keep), 'img', len(man))
with open('/tmp/w/out/publicas-ufgd23.jsonl', 'w') as fh:
    for r in keep: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
