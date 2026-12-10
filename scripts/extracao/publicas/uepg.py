import re, subprocess, json, os, sys
import pdfplumber, pypdfium2 as pdfium
from PIL import Image

HDR = re.compile(r'^(\d{2})\s*[–-]\s*(.*)$')
ITEM = re.compile(r'^\s*(01|02|04|08|16)\)\s*(.*)$')
TXTH = re.compile(r'^\s*TEXTOS?\s+PARA\s+(?:AS?|O)\s+QUEST(?:Õ|O)ES?\s+(\d{1,2})(?:\s*(A|E)\s*(\d{1,2}))?', re.I)
SUBJ = {'PORTUGUÊS': 'lingua-portuguesa', 'LÍNGUA PORTUGUESA E LITERATURA BRASILEIRA': 'lingua-portuguesa', 'MATEMÁTICA': 'matematica', 'HISTÓRIA': 'historia', 'GEOGRAFIA': 'geografia',
        'FÍSICA': 'fisica', 'QUÍMICA': 'quimica', 'BIOLOGIA': 'biologia', 'ARTE': 'arte', 'EDUCAÇÃO FÍSICA': 'interdisciplinar', 'FILOSOFIA': 'filosofia', 'SOCIOLOGIA': 'sociologia'}

def gutter(page):
    W = page.width; ws = page.extract_words(); best = None
    for x in range(int(W*0.40), int(W*0.60)):
        if not any(w['x0'] < x < w['x1'] for w in ws):
            if best is None or abs(x-W/2) < abs(best-W/2): best = x
    return best or W/2

def cols(pdf):
    """[(pagina_idx, col, x0, x1, linhas)] em ordem de leitura"""
    out = []
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = gutter(p); W, H = p.width, p.height
            for c, (x0, wd) in enumerate(((0, g), (g, W-g))):
                t = subprocess.run(['pdftotext', '-f', str(pi+1), '-l', str(pi+1), '-x', str(int(x0)), '-y', '0', '-W', str(int(wd)+1), '-H', str(int(H)), pdf, '-'], capture_output=True, text=True).stdout
                out.append((pi, c, x0, x0+wd, [l.rstrip() for l in t.replace('\x0c', '').split('\n')]))
    return out

def ranges(pdf):
    t = subprocess.run(['pdftotext', '-layout', '-f', '1', '-l', '2', pdf, '-'], capture_output=True, text=True).stdout
    rg = []
    for m in re.finditer(r'(\d{2})\s+a\s+(\d{2})\s{2,}([A-ZÀ-Úa-zà-ú][^\n]*?)(?=\s{3,}\d{2}\s+a\s+\d{2}|\n|$)', t):
        rg.append((int(m[1]), int(m[2]), m[3].strip()))
    return rg

def slug(nome):
    n = nome.upper().strip()
    for k, v in SUBJ.items():
        if n.startswith(k): return v
    if n.startswith('LÍNGUA ESTRANGEIRA'): return 'ingles'
    return 'interdisciplinar'

def dehyph(lines):
    out = []
    for l in lines:
        if out and re.search(r'[a-zà-ú]-$', out[-1]) and l and l[0].islower(): out[-1] = out[-1][:-1] + l
        else: out.append(l)
    return out

def parse(pdf, ini=1):
    stream = []
    for pi, c, x0, x1, ls in cols(pdf):
        for l in ls: stream.append((pi+1, c, l))
    qs = {}; texts = []; cur = None; curitem = None; txt = None
    for pg, c, l in stream:
        s = l.strip()
        if not s: 
            if txt is not None: txt['lines'].append('')
            continue
        m = TXTH.match(s)
        if m:
            a = int(m[1]); b = int(m[3]) if m[3] else a
            if m[2] and m[2].upper() == 'E': rng = [a, b]
            else: rng = list(range(a, b+1))
            txt = {'rng': rng, 'lines': [s]}; texts.append(txt); cur = None; curitem = None; continue
        mh = HDR.match(s)
        if mh and 1 <= int(mh[1]) <= 99 and (int(mh[1]) not in qs):
            n = int(mh[1])
            if n == ini or (n - 1) in qs or n >= ini:
                cur = {'n': n, 'stem': [mh[2]], 'items': [], 'pg': pg, 'col': c}; qs[n] = cur; curitem = None; txt = None; continue
        mi = ITEM.match(s)
        if cur is not None and mi:
            curitem = [mi[1], [mi[2]]]; cur['items'].append(curitem); continue
        if cur is not None:
            (curitem[1] if curitem else cur['stem']).append(s)
        elif txt is not None:
            txt['lines'].append(s)
    return qs, texts

def gabarito(pdf):
    """{(subject_slot, n): soma}: lê blocos número/bits/soma"""
    res = []
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            ws = p.extract_words()
            rows = {}
            for w in ws: rows.setdefault(round(w['top']/4), []).append(w)
            keys = sorted(rows)
            for i, k in enumerate(keys):
                r = sorted(rows[k], key=lambda w: w['x0'])
                if i+2 < len(keys) and any(w['text'] == '-' for w in rows[keys[i+1]]) or (i+2 < len(keys) and i > 0):
                    pass
            # triplas: linha de números, bits (com '-'), somas
            isnum = lambda w: re.fullmatch(r'\d{2}\*?', w['text'])
            for i, k in enumerate(keys[:-2]):
                r0 = [w for w in sorted(rows[k], key=lambda w: w['x0']) if isnum(w)]
                if len(r0) < 3: continue
                r1 = sorted(rows[keys[i+1]], key=lambda w: w['x0'])
                if not any(w['text'] == '-' for w in r1): continue
                r2 = [w for w in sorted(rows[keys[i+2]], key=lambda w: w['x0']) if isnum(w) or w['text'] == 'ANULADA']
                if len(r2) != len(r0): continue
                for w0, w2 in zip(r0, r2):
                    n = int(w0['text'].rstrip('*'))
                    x0 = w0['x0'] - 25; x1 = w0['x0'] + 60
                    anul = any(w['text'] == 'A' and x0 <= w['x0'] <= x1 for w in r1)
                    res.append((pi, n, None if w2['text'] == 'ANULADA' else w2['text'].rstrip('*'), anul))
    return res

def slugs_blocks(res, order):
    """res em ordem do documento; separa em blocos pela sequência de números, associa assunto por 'order' [(lo,hi,subject)]"""
    out = {}; k = 0; last = 0; bi = 0
    cur = None
    for pi, n, soma, anul in res:
        if n <= last and n != last + 1: bi += 1
        # novo bloco quando número volta para trás ou salta para outro intervalo
        if cur is None or n < last: bi = bi if cur is None else bi + 1
        cur = True; last = n
        out.setdefault(bi, {})[n] = (soma, anul)
    return out

def trim(page, x0, x1, y0, y1):
    ws = [w for w in page.extract_words() if x0 <= w['x0'] < x1 and y0 <= w['top'] < y1 and w['text'] not in ('ESPAÇO', 'RESERVADO', 'PARA', 'ANOTAÇÕES')]
    if not ws: return y1
    ymax = max(w['bottom'] for w in ws)
    return min(y1, ymax + 42)

def header_words(page, g):
    """[(n, col, top)] dos cabeçalhos 'NN–' no começo de cada coluna"""
    ws = page.extract_words(); out = []
    for i, w in enumerate(ws):
        m = re.fullmatch(r'(\d{2})[–-]', w['text'])
        if not m:
            m2 = re.fullmatch(r'(\d{2})', w['text'])
            if m2 and i+1 < len(ws) and ws[i+1]['text'] in ('–', '-') and abs(ws[i+1]['top']-w['top']) < 2: m = m2
        if not m: continue
        col = 0 if w['x0'] < g else 1
        edge = 0 if col == 0 else g
        if w['x0'] - edge < 45: out.append((int(m[1]), col, w['top'], w))
    return sorted(out, key=lambda t: (t[1], t[2]))

def crops(pdf, n, outdir, nome, scale=2.2, ordinal=0):
    """recorta a questão n (coluna-consciente); ordinal=1 pega a segunda ocorrência (ex.: Espanhol)"""
    doc = pdfium.PdfDocument(pdf); segs = []
    with pdfplumber.open(pdf) as d:
        occ = 0; open_ = False
        for pi, p in enumerate(d.pages):
            g = gutter(p); H = p.height; W = p.width
            hs = header_words(p, g)
            for col in (0, 1):
                hc = [h for h in hs if h[1] == col]
                x0, x1 = (0, g) if col == 0 else (g, W)
                top_lim, bot_lim = 36.0, H - 36.0
                if open_:
                    first = hc[0][2] if hc else bot_lim
                    ws = [w for w in p.extract_words() if x0 <= w['x0'] < x1 and top_lim <= w['top'] < first - 2]
                    if ws and re.match(r'^(01|02|04|08|16)\)$', ws[0]['text']) or (ws and ws[0]['text'][0].islower()):
                        segs.append((pi, x0, x1, top_lim, trim(p, x0, x1, top_lim, first - 2)))
                    open_ = False if (hc or not ws) else open_
                    if not (ws and (re.match(r'^(01|02|04|08|16)\)$', ws[0]['text']) or ws[0]['text'][0].islower())): open_ = False
                for k, h in enumerate(hc):
                    if h[0] == n:
                        if occ != ordinal: occ += 1; continue
                        occ += 1
                        end = hc[k+1][2] - 2 if k+1 < len(hc) else bot_lim
                        segs.append((pi, x0, x1, h[2] - 4, trim(p, x0, x1, h[2] - 4, end)))
                        if k+1 == len(hc): open_ = True
                        else: return render(doc, segs, outdir, nome, scale)
    return render(doc, segs, outdir, nome, scale)

def render(doc, segs, outdir, nome, scale, pdf=None):
    out = []
    for k, (pi, x0, x1, y0, y1) in enumerate(segs):
        if y1 - y0 < 20: continue
        page = doc[pi]; W, H = page.get_size()
        img = page.render(scale=scale).to_pil().convert('RGB')
        crop = img.crop((int(max(0, x0-4)*scale), int(max(0, y0)*scale), int(min(W, x1+4)*scale), int(min(H, y1)*scale)))
        arq = f'{nome}__{k}.png'
        crop.convert('P', palette=Image.ADAPTIVE, colors=64).save(os.path.join(outdir, arq), optimize=True)
        out.append({'arquivo': arq, 'w': crop.width, 'h': crop.height})
    return out

def gab_lookup(blk, slg, n):
    b = {'lingua-portuguesa': 4, 'matematica': 4, 'fisica': 4, 'quimica': 6, 'biologia': 6, 'historia': 6, 'geografia': 8}.get(slg)
    return blk.get(b, {}).get(n)

def build(pdf, gabres, url_p, url_g, edicao, exam, fase_base, ano, tipo):
    """tipo: 'cg' (Conhecimentos Gerais) ou 'voc' (Vocacionada)"""
    blk = slugs_blocks(gabres, None)
    rg = ranges(pdf)
    qs, tx = parse(pdf)
    lim = max(h for _, h, _ in rg) if rg else 60
    rows = []; man = []
    def subj(n):
        for lo, hi, nm in rg:
            if lo <= n <= hi: return slug(nm), nm
        return 'interdisciplinar', ''
    for n, q in sorted(qs.items()):
        if n > lim: continue
        sl, nm = subj(n)
        if tipo == 'cg':
            g = blk[0].get(n) if n <= 60 else None
        else:
            g = gab_lookup(blk, sl, n)
        if not g or g[0] is None: continue
        soma, anul = g
        stem = ' '.join(dehyph([x for x in q['stem']])).strip()
        stem = re.sub(r'\s+', ' ', stem)
        items = [(k, re.sub(r'\s+', ' ', ' '.join(dehyph(t))).strip()) for k, t in q['items']]
        notas = []; qual = 'ok'; tem_fig = False
        blocks = []
        for t in tx:
            if n in t['rng']:
                body = '\n'.join(l for l in t['lines'][1:] if l.strip().upper() not in SUBJ and not re.fullmatch(r'\d{1,2}', l.strip()))
                blocks.append(re.sub(r'\n{3,}', '\n\n', body).strip())
        enun = ('\n\n'.join(blocks) + '\n\n' if blocks else '') + stem
        esperado = 4 if tipo == 'cg' else 5
        if len(items) != esperado: notas.append('Proposições lidas (%d) ≠ %d.' % (len(items), esperado)); qual = 'revisar'
        keys = {k for k, _ in items}
        bits = [f'{b:02d}' for b in (1, 2, 4, 8, 16) if int(soma) & b]
        if not set(bits) <= keys: notas.append('Gabarito inclui proposição ausente.'); qual = 'revisar'
        if anul: notas.append('Há alternativa anulada pela banca nesta questão.'); qual = 'revisar'
        alltxt = stem + ' ' + ' '.join(t for _, t in items)
        if re.search(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|abaixo|acima|seguir|fluxograma|circuito)\b', alltxt, re.I) and not blocks: tem_fig = True
        if re.search(r'\b(fórmula|equação|reação|estrutura)\b', alltxt, re.I) or re.search(r'[∑∫√∆→⇌]', alltxt): tem_fig = True
        if any(len(t) < 2 for _, t in items): tem_fig = True; notas.append('Proposição vazia: possivelmente imagem.')
        if tem_fig:
            qual = 'revisar'
            if not notas: notas.append('Tem figura/fórmula: conferir o recorte anexado.')
        fase = fase_base
        if tipo == 'cg' and n >= 56: fase = 'Conhecimentos Gerais · Língua Estrangeira (Inglês)'
        r = dict(edicao_id=edicao, instituicao='UEPG', exam=exam, ano=ano, fase=fase, numero=n, disciplina=sl, titulo=stem[:70], enunciado=enun,
                 alternativas=[{'key': k, 'text': t} for k, t in items], gabarito=soma.zfill(2), url_prova=url_p, url_gabarito=url_g, pagina=q['pg'], versao=None,
                 tem_figura=tem_fig, qualidade=qual, notas=' '.join(notas))
        rows.append(r)
    return rows, qs, tx, rg
