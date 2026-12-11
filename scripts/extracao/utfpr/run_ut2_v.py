import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import ut2, utfpr
D = '/tmp/w/utfpr/v/'; OUT = '/tmp/w/out/ut2_v'; os.makedirs(OUT, exist_ok=True)
B = 'https://www.utfpr.edu.br/cursos/estudenautfpr/vestibular/edicoes/'
EX = [('2023_2',2023,'Inverno 2023',B+'2023-2/provas-e-gabaritos/caderno-de-provas.pdf',B+'2023-2/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2024_1',2024,'Verão 2024',B+'2024-1/provas-e-gabaritos/vestibular-de-verao-2024-prova-oficial-19_11_2023.pdf',B+'2024-1/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2024_2',2024,'Inverno 2024',B+'2024-2/provas-e-gabaritos/prova-inverno-2024-utfpr.pdf',B+'2024-2/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2025_1',2025,'Verão 2025',B+'2025-1/provas-e-gabaritos/prova-verao-2025-utfpr-em-17_11_2024.pdf',B+'2025-1/provas-e-gabaritos/gabarito-definitivo.pdf'),
 ('2026_1',2026,'Verão 2026',B+'2026-1/provas-e-gabaritos/prova-vestibular-utfpr-verao-2026.pdf',B+'2026-1/provas-e-gabaritos/gabarito_definitivo.pdf'),
 ('2027_1',2027,'Verão 2027',B+'vestibular-2027-1/provas-e-gabaritos/caderno-definitivo-vestibular-verao-utfpr-2027.pdf',B+'vestibular-2027-1/provas-e-gabaritos/gaba-def.pdf')]
def gab_v(p):
    res = {}
    for ln in utfpr.txt(p).splitlines():
        for m in re.finditer(r'(?<![\d/])(\d{1,2})\s+([A-E]|ANULAD[AO]|Anulad[ao])(?:\s+([A-E])\b)?(?!\w)', ln):
            n = int(m[1])
            if not (1 <= n <= 80) or n in res: continue
            a = 'X' if m[2].lower().startswith('anulad') else m[2]
            res[n] = (a, m[3]) if m[3] else a
    L = utfpr.txt(p).splitlines()
    for n in range(1, 61):
        if n in res: continue
        for i, ln in enumerate(L):
            if re.match(r'^\s*%d\s' % n, ln) and not re.match(r'^\s*%d\s+[A-E]\b' % n, ln):
                for ln2 in L[i+1:i+3]:
                    m2 = re.match(r'^\s*([A-E])\s+([A-E])\s', ln2 + ' ')
                    if m2: res[n] = (m2[1], m2[2]); break
                if n in res: break
    for i, ln in enumerate(L):
        m = re.match(r'^\s*(\d{1,2})\s+Alterado de [A-E] para ([A-E])', ln)
        if m: res[int(m[1])] = m[2]
    return res
only = [a for a in sys.argv[1:]]
if __name__ != "__main__": only = ["__none__"]
allrows = []; man = []
for tag, ano, nome, up, ug in EX:
    if only and tag not in only: continue
    up += '/@@display-file/file'; ug += '/@@display-file/file'; pdf = D+'p'+tag+'.pdf'; g = gab_v(D+'g'+tag+'.pdf'); dr = utfpr.disc_ranges(pdf)
    rows, mn, mode, qs = ut2.build(pdf, g, up, ug, 'utfpr-v'+tag, 'UTFPR Vestibular '+nome, 'Prova única', ano, OUT, dr=dr)
    print(tag, mode, 'gab', len(g), 'qs', len(qs), 'dup', sum(q['dup'] for q in qs), 'rows', len(rows), 'ok', sum(r['qualidade']=='ok' for r in rows), 'fig', len(mn), flush=True)
    allrows += rows; man += mn
with open('/tmp/w/out/ut2_v.jsonl','w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl','w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
