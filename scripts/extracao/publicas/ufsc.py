import re, subprocess, json, sys
ITEM = re.compile(r'^\s*(01|02|04|08|16|32|64)\.\s+(.*)$')
QST = re.compile(r'^\s*(\d{1,2})\)\s+(.*)$')
TXT = re.compile(r'^\s*(Texto|Text)\s+(\d+)\s*$')
TXT2 = re.compile(r'^\s*Texto\s+(\d+)\s{3,}Texto\s+(\d+)\s*$')
FOOT = re.compile(r'^\s*(COPERVE|Coperve)\b.*\d+\s*$')
HEAD = re.compile(r'^\s{6,}(LÍNGUA PORTUGUESA|MATEMÁTICA|BIOLOGIA|FÍSICA|QUÍMICA|CIÊNCIAS HUMANAS E SOCIAIS|CIÊNCIAS DA NATUREZA|LITERATURA|HISTÓRIA|GEOGRAFIA|FILOSOFIA|SOCIOLOGIA|LÍNGUA INGLESA|LÍNGUA ESPANHOLA|DADOS E FORMU.*|INGLÊS|ESPANHOL)\s*$')

def txt(pdf):
    return subprocess.run(['pdftotext','-layout',pdf,'-'],capture_output=True,text=True).stdout

def gabarito(pdf):
    """{numero: (disciplina, soma, nprop)}; ABERTA -> None"""
    out = {}; disc = None
    for ln in txt(pdf).splitlines():
        mo = re.match(r'^\s*(\d{1,2})\s+.*ABERTA', ln)
        if mo:
            out[int(mo[1])] = (disc, None, None); continue
        m = re.match(r'^\s*(\d{1,2})\s+(?:([A-ZÀ-Ú][A-ZÀ-Ú ]+?)\s{2,})?(\d+|ABERTA)\b(.*)$', ln)
        if not m: continue
        n, d, np_, rest = int(m[1]), m[2], m[3], m[4]
        if d: disc = d.strip()
        if np_ == 'ABERTA':
            out[n] = (disc, None, None); continue
        g = re.search(r'(\d{2,3})\s*$', rest)
        if g: out[n] = (disc, g[1], int(np_))
    return out

def clean_lines(t):
    ls = []
    for ln in t.replace('\x0c','\n').splitlines():
        if FOOT.match(ln): continue
        ls.append(ln.rstrip())
    return ls

def parse(pdf):
    ls = clean_lines(txt(pdf))
    texts = {}; qs = {}
    cur = None; curtxt = None; curq = None; curitem = None
    for ln in ls:
        s = ln.strip()
        if HEAD.match(ln): curtxt = None; continue
        m2 = TXT2.match(ln)
        if m2:
            for g in (m2[1], m2[2]): texts[('t', int(g))] = None
            curtxt = None; curq = None; continue
        m = TXT.match(ln)
        if m:
            curtxt = ('e' if m[1] == 'Text' else 't', int(m[2])); texts[curtxt] = []; curq = None; continue
        m = QST.match(ln)
        mq = re.match(r'^\s*QUEST[ÃA]O\s+(\d{1,2})\s*$', ln)
        if mq: m = re.match(r'^\s*(\d{1,2})()$', mq[1])
        if m and 1 <= int(m[1]) <= 99 and not (curq and curq['items'] and int(m[1]) != curq['n']+1 and False):
            n = int(m[1])
            if n not in qs and (n == 1 or (n-1) in qs):
                curq = {'n': n, 'stem': [m[2]] if m[2] else [], 'items': [], 'pg': None, 'gap': False}; qs[n] = curq; curtxt = None; curitem = None; continue
        if s == 'RESPOSTA':
            curq = None; curitem = None; continue
        if curq is not None:
            if re.search(r'\S {5,}\S', ln): curq['gap'] = True
            mi = ITEM.match(ln)
            if mi:
                curitem = [mi[1], [mi[2]]]; curq['items'].append(curitem); continue
            if s:
                (curitem[1] if curitem else curq['stem']).append(s)
            elif curitem is None:
                curq['stem'].append('')
        elif curtxt is not None:
            texts[curtxt].append(ln)
    return qs, texts

def refs(stem):
    out = []
    for lang, pat in (('t', r'\btextos?\s+(\d+)(?:\s*(,|e|a)\s*(\d+))?(?:\s*(,|e)\s*(\d+))?'), ('e', r'\btexts?\s+(\d+)(?:\s*(,|and|to)\s*(\d+))?(?:\s*(,|and)\s*(\d+))?')):
        for m in re.finditer(pat, stem, flags=re.I):
            a = int(m[1])
            if m[3] and m[2] in ('a', 'to'):
                out += [(lang, k) for k in range(a, int(m[3])+1)]
            else:
                out.append((lang, a))
                for g in (m[3], m[5]):
                    if g: out.append((lang, int(g)))
    return sorted(set(out))

def strip_nums(block):
    out = []
    for ln in block:
        if re.match(r'^\s*\d{2}\s{2,}\S', ln): out.append(re.sub(r'^\s*\d{2}\s{2,}', '', ln).strip())
        else: out.append(ln.strip())
    t = '\n'.join(out)
    return re.sub(r'\n{3,}', '\n\n', t).strip()

def disc_slug(d, qtxt):
    d = (d or '').upper()
    if 'PORTUGUESA' in d or d.startswith('PORTU'): return 'lingua-portuguesa'
    if d.startswith('SEGUNDA') or d.startswith('LÍNGUA'):
        return 'ingles' if re.search(r'\b(according|select|text \d|the )\b', qtxt, re.I) else 'espanhol'
    if d.startswith('MATEM'): return 'matematica'
    if d.startswith('BIOL'): return 'biologia'
    if d.startswith('F'): return 'fisica'
    if d.startswith('QU'): return 'quimica'
    return 'interdisciplinar'

def pages(pdf):
    t = txt(pdf).split('\x0c')
    return t

def question_pages(pdf, nums):
    pg = pages(pdf); out = {}; cur = 0
    for n in sorted(nums):
        for i in range(cur, len(pg)):
            if re.search(r'^\s*(%02d\) |QUEST[ÃA]O %02d\s*$)' % (n, n), pg[i], re.M): out[n] = i+1; cur = i; break
    return out

def build(prova_pdf, gab_pdf, url_prova, url_gab, edicao, exam, ano, fase, versao, g=None):
    g = g if g is not None else gabarito(gab_pdf); qs, tx = parse(prova_pdf); pg = question_pages(prova_pdf, qs)
    rows = []
    for n, q in sorted(qs.items()):
        gg = g.get(n)
        if not gg or gg[1] is None: continue
        disc, soma, nprop = gg[0], gg[1], gg[2]
        stem = '\n'.join(q['stem']).strip(); stem = re.sub(r'\n{3,}', '\n\n', stem)
        stem = re.sub(r'\s*Determine a soma dos n[úu]meros associados à\(s\) proposi[çc][ãa]o\(ões\) correta\(s\) e transfira o\s+resultado para o cart[ãa]o-resposta\.?', ' Determine a soma dos números associados às proposições corretas.', stem).strip()
        notas = []; qual = 'ok'; tem_fig = False
        rf = refs(stem); blocks = []
        if len(rf) > 4: notas.append('Referencia muitos textos (%d); textos de apoio não incluídos.' % len(rf)); qual = 'revisar'
        else:
            for r in rf:
                if r in tx and tx[r] is None: notas.append('Texto de apoio %d é imagem na prova.' % r[1]); tem_fig = True; qual = 'revisar'
                elif r in tx and tx[r]: blocks.append(('Texto %d' % r[1] if r[0]=='t' else 'Text %d' % r[1]) + '\n' + strip_nums(tx[r]))
                else: notas.append('Texto de apoio %d não localizado.' % r[1]); qual = 'revisar'
        enun = '\n\n'.join(blocks + [stem]) if blocks else stem
        items = [(k, ' '.join(x for x in t if x).strip()) for k, t in q['items']]
        if not items and nprop:
            items = [(f'{b:02d}', '(texto da proposição na imagem da questão)') for b in (1, 2, 4, 8, 16, 32, 64)[:nprop]]
            notas.append('Proposições não lidas do texto; ver imagem anexada.')
        if not enun.strip():
            enun = 'Determine a soma dos números associados às proposições corretas. (Enunciado completo na imagem anexada.)'
        if nprop is not None and len(items) != nprop: notas.append('Proposições lidas (%d) ≠ esperadas (%d).' % (len(items), nprop)); qual = 'revisar'
        keys = {k for k, _ in items}
        bits = [f'{b:02d}' for b in (1,2,4,8,16,32,64) if int(soma) & b]
        if not set(bits) <= keys: notas.append('Gabarito inclui proposição ausente.'); qual = 'revisar'
        if q['gap']: notas.append('Fórmulas/símbolos possivelmente perdidos: conferir.'); qual = 'revisar'
        if re.search(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|abaixo|figure|chart|picture|image)\b', stem, re.I) and not blocks: tem_fig = True
        if tem_fig:
            qual = 'revisar'
            if not notas: notas.append('Tem figura/imagem: conferir o recorte anexado.')
        rows.append(dict(edicao_id=edicao, instituicao='UFSC', exam=exam, ano=ano, fase=fase, numero=n, disciplina=disc_slug(disc, stem + ' ' + ' '.join(t for _, t in items)),
            titulo=re.sub(r'\s+', ' ', stem)[:70], enunciado=enun, alternativas=[{'key': k, 'text': t} for k, t in items], gabarito=soma.zfill(2),
            url_prova=url_prova, url_gabarito=url_gab, pagina=pg.get(n), versao=versao, tem_figura=tem_fig, qualidade=qual, notas=' '.join(notas), **({'somatorio': True})))
    return rows, g, qs

def gabarito_html(path):
    h = open(path, encoding='latin-1').read()
    segs = re.split(r'<td[^>]*>', h, flags=re.I)[1:]
    cells = [re.sub(r'\s+', ' ', re.sub(r'<[^>]*>', ' ', x.split('</td')[0].split('</TD')[0]).replace('&nbsp;', ' ')).strip() for x in segs]
    out = {}; disc = None; k = 0
    while k < len(cells):
        c = cells[k]
        if re.fullmatch(r'\d{2}', c) and k + 10 < len(cells):
            d = cells[k + 1]; npr = cells[k + 2]; marks = cells[k + 3:k + 10]; g = cells[k + 10]
            if re.fullmatch(r'\d{2}', npr) and re.fullmatch(r'\d{2,3}', g or '') and all(m in ('', 'X') for m in marks):
                if d and not re.fullmatch(r'\d+', d): disc = d
                bits = sum(b for b, m in zip((1, 2, 4, 8, 16, 32, 64), marks) if m == 'X')
                out[int(c)] = (disc, g.zfill(2), int(npr), bits == int(g)); k += 11; continue
        k += 1
    return out
