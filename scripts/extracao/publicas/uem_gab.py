import pdfplumber, re
def decode(pdf):
    """lê o gabarito UEM (fonte sem unicode): aprende glifo->dígito nas 10 primeiras linhas (numeração conhecida) e decodifica número e resposta.
    Retorna {n: [(soma|None, retificada)]} (lista: mais de um item = número repetido, ex. línguas estrangeiras)."""
    res = {}; nxt = 1
    with pdfplumber.open(pdf) as d:
        for p in d.pages:
            rows = {}
            for c in p.chars: rows.setdefault(round(c['top']/3), []).append(c)
            table = []
            for k in sorted(rows):
                cs = sorted(rows[k], key=lambda c: c['x0'])
                L = [c for c in cs if 105 < c['x0'] < 160]
                R = [c for c in cs if 225 <= c['x0'] < 290]
                if len(L) == 3 and len(R) in (3, 4): table.append((L, R))
            if len(table) < 10: continue
            m = {}
            ok = True
            for i in range(10):
                n = nxt + i
                for g, dg in ((table[i][0][0]['text'], str(n // 10)), (table[i][0][1]['text'], str(n % 10))):
                    if m.setdefault(g, dg) != dg: ok = False
            if not ok: continue
            mx = nxt - 1
            for L, R in table:
                a, b = m.get(L[0]['text']), m.get(L[1]['text'])
                if a is None or b is None: continue
                n = int(a + b)
                ds = [m.get(c['text']) for c in R[:2]]
                soma = None if (None in ds or len(R) not in (3, 4)) else a_ if False else ''.join(ds)
                star = len(R) == 4
                res.setdefault(n, []).append((soma, star)); mx = max(mx, n)
            nxt = mx + 1
    return res

def text_decode(pdf):
    import subprocess
    t = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    res = {}; seen_g = 0
    for ln in t.splitlines():
        if re.search(r'GABARITO', ln, re.I) and re.search(r'DEFINITIVO|PROVIS', ln, re.I):
            seen_g += 1
            if seen_g >= 2: break
        if re.search(r'ANEXO\s+II\b', ln): break
        m = re.match(r'^\s*(\d{2})(\*?)\s+(\d{2})\s+((?:\d{2}-?)+)\s*$', ln)
        if m:
            soma = m[3]; alts = [int(x) for x in m[4].strip('-').split('-')]
            if sum(alts) != int(soma): continue
            res.setdefault(int(m[1]), []).append((soma, bool(m[2])))
    return res

def provisorio(pdf):
    import subprocess
    t = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    return 'PROVISÓRIO' in t.upper() or 'PROVISORIO' in t.upper()

def pas_decode(pdf, etapa):
    """Gabarito PAS: arquivo único com ETAPA 1/2/3 ou arquivo por etapa. Linhas 'NN SS alt-alt'."""
    import subprocess
    t = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    res = {}; cur = None; multi = len(set(re.findall(r'ETAPA\s+(\d)\s*$', t, re.M))) > 1
    for ln in t.splitlines():
        m = re.search(r'ETAPA\s+(\d)\s*$', ln)
        if m: cur = int(m[1]); continue
        if re.search(r'ANEXO\s+II\b', ln): break
        if multi and cur != etapa: continue
        m = re.match(r'^\s*(\d{2})(\*?)\s+(\d{2})\s+((?:\d{2}-?)+)\s*$', ln)
        if m:
            soma = m[3]; alts = [int(x) for x in m[4].strip('-').split('-')]
            if sum(alts) != int(soma): continue
            res.setdefault(int(m[1]), []).append((soma, bool(m[2])))
    return res
