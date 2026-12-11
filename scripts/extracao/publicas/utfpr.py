import re, subprocess, sys
sys.path.insert(0, '/tmp/w/scripts')
import uem, uepg
uem.QH = re.compile(r'^[—–\-_\s]*QUEST[ÃA]O\s+(\d{1,2})\s*\)?\s*[—–\-_\s]*$', re.I)
uem.ITEM = re.compile(r'^\s*\(?([A-Ea-e])\)\s*(.*)$')
NUM_HDR = False
MODE = 'q'
uem.FOOT = re.compile(r'(UEM/CVU|Caderno de Prova|^\d{1,2}$|UTFPR VESTIBULAR|^Vestibular (de|do) )', re.I)
def gutter2(page):
    W = page.width; ws = [w for w in page.extract_words() if 60 < w['top'] < page.height-55]; best = None
    for x in range(int(W*0.35), int(W*0.65)):
        if not any(w['x0'] < x+6 and w['x1'] > x-6 for w in ws):
            if best is None or abs(x-W/2) < abs(best-W/2): best = x
    return best if best is not None else W
uepg.gutter = gutter2
def cols2(pdf):
    import pdfplumber
    out = []; expect = [1]
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = gutter2(p); W, H = p.width, p.height
            spans = [(0, g), (g, W-g)] if g < W else [(0, W)]
            for c, (x0, wd) in enumerate(spans):
                t = subprocess.run(['pdftotext','-layout','-f',str(pi+1),'-l',str(pi+1),'-x',str(int(x0)),'-y','0','-W',str(int(wd)+1),'-H',str(int(H)),pdf,'-'],capture_output=True,text=True).stdout
                L = []
                for l in t.replace('\x0c','').split('\n'):
                    l = l.rstrip(); m = re.match(r'^\s*(QUEST[ÃA]O\s+\d{1,2})\)?\s{2,}(\S.*)$', l, re.I)
                    m2 = None
                    if MODE == 'dot': m2 = re.match(r'^\s*(\d{1,2})\.\s+(\S.*)$', l)
                    elif MODE == 'sp': m2 = re.match(r'^\s*(\d{2})\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ“"(][^\n]*)$', l)
                    elif MODE == 'qd': m2 = re.match(r'^\s*Quest[ãa]o\s+(\d{1,2})\s*[-–]\s*(\S.*)$', l, re.I)
                    if m2 and not (m2.group(1).isdigit() and int(m2.group(1)) in range(expect[0], expect[0] + 4)): m2 = None
                    if m2: expect[0] = int(m2.group(1)) + 1
                    if m: L += [m[1], m[2]]
                    elif m2: L += ['QUESTÃO ' + m2[1], m2[2]]
                    else: L.append(l)
                out.append((pi, c, x0, x0+wd, L))
    return out
uepg.cols = cols2
DISC = ['PORTUGUÊS','LÍNGUA PORTUGUESA','MATEMÁTICA','FÍSICA','QUÍMICA','BIOLOGIA','HISTÓRIA','GEOGRAFIA','INGLÊS','LÍNGUA INGLESA','CIÊNCIAS','LITERATURA','REDAÇÃO']
def txt(p): return subprocess.run(['pdftotext','-layout',p,'-'],capture_output=True,text=True).stdout
def gab(p, after_gab=False):
    t = txt(p)
    if after_gab:
        i = t.upper().rfind('GABARITO'); t = t[i:] if i >= 0 else ''
    res = {}
    L = t.splitlines()
    for i, ln in enumerate(L[:-1]):
        m = re.match(r'^\s*QUEST[ÃA]O\s+((?:\d{1,2}\s+)+\d{1,2})\s*$', ln, re.I)
        n2 = re.match(r'^\s*ALTERNATIVA\s+(.*)$', L[i+1], re.I)
        if m and n2:
            ns = m[1].split(); ls = n2[1].split()
            for a_, b_ in zip(ns, ls):
                if re.fullmatch(r'[A-E]|ANULADA|X', b_, re.I): res.setdefault(int(a_), b_.upper().replace('ANULADA','X'))
    if len(res) >= 20: return res
    for ln in L:
        for m in re.finditer(r'(?<![\d/])(\d{1,2})\s*\)?\s*([A-E]|ANULADA|Anulada)\b(?![/])', ln):
            n = int(m[1])
            if 1 <= n <= 80 and n not in res: res[n] = 'X' if m[2].lower()=='anulada' else m[2]
    return res
def disciplinas(p):
    cur=None; d={}
    for ln in txt(p).splitlines():
        s=ln.strip()
        if s in DISC: cur=s; continue
        for m in re.finditer(r'QUEST[ÃA]O\s+(\d{1,2})', ln):
            n=int(m[1]); 
            if n not in d: d[n]=cur
    return d
def build(pdf, gb, url_p, url_g, edicao, exam, fase, ano, dr=None, inst='UTFPR'):
    qs, blocks = uem.parse(pdf); disc = disciplinas(pdf); rows = []
    for n, q in sorted(qs.items()):
        a = gb.get(n)
        if a is None or a == 'L': continue
        stem = re.sub(r'\s+',' ',' '.join(uepg.dehyph(q['stem']))).strip()
        items = [(k, re.sub(r'\s+',' ',' '.join(uepg.dehyph(t))).strip()) for k,t in q['items']]
        FT = re.compile(r'\s*(CONTINUA NA PR[ÓO]XIMA P[ÁA]GINA.*|Exame de Sele[çc].*|\d+\s*•.*|•\s*Exame.*)$', re.I)
        items = [(k, FT.sub('', t)) for k, t in items]; stem = FT.sub('', stem)
        notas=[]; qual='ok'; fig=False
        enun = stem
        if q['pre']: enun = '\n\n'.join('\n'.join(b['lines']) for b in q['pre']) + '\n\n' + stem
        if [k.upper() for k,_ in items] != list('ABCDE'): notas.append('Alternativas lidas: %s.' % ''.join(k.upper() for k,_ in items)); qual='revisar'
        if a == 'X': notas.append('Questão anulada pela banca.'); qual='revisar'
        alltxt = stem+' '+' '.join(t for _,t in items)
        if re.search(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|abaixo|acima|circuito|fluxograma|cartaz|anúncio|propaganda|quadrinho)\b', alltxt, re.I) or re.search(r'[∑∫√∆→⇌]|[𝑎-𝑧𝐴-𝑍]', alltxt) or any(len(t)<2 for _,t in items) or any(len(t)<6 for _,t in items): fig=True
        if re.search(r'apenas:|correta\(s\)|proposi|assertiv', enun, re.I) and not re.search(r'\bI\)', enun): fig=True
        if q['pre']: pass
        elif re.search(r'\b(texto|canção|poema|música|crônica|conto|trecho|fragmento|charge|tirinha|reportagem|notícia)\b', stem, re.I): notas.append('Texto de apoio fora do enunciado: conferir na prova original.'); qual='revisar'
        if fig:
            qual='revisar'
            if not notas: notas.append('Tem figura/fórmula: conferir o recorte anexado.')
        rows.append(dict(edicao_id=edicao, instituicao=inst, exam=exam, ano=ano, fase=fase, numero=n, disciplina=((dr or {}).get(n) or 'interdisciplinar'), titulo=stem[:70], enunciado=enun,
            alternativas=[{'key':k.upper(),'text':t} for k,t in items], gabarito=(None if a=='X' else a), url_prova=url_p, url_gabarito=url_g, pagina=q['pg'], versao=None, tem_figura=fig, qualidade=qual, notas=' '.join(notas)))
    return rows, qs


def gab_v(p):
    """Gabarito de vestibular: duas colunas 'N X'; N com duas letras (Inglês/Espanhol) vira 'L' (pulada)."""
    res = {}
    for ln in txt(p).splitlines():
        for m in re.finditer(r'(?<![\d/])(\d{1,2})\s+([A-E]|ANULADA|Anulada)(?:\s+([A-E])\b)?(?!\w)', ln):
            n = int(m[1])
            if not (1 <= n <= 80) or n in res: continue
            res[n] = 'L' if m[3] else ('X' if m[2].lower() == 'anulada' else m[2])
    return res

def disc_ranges(p):
    t = re.sub(r'\s+', ' ', txt(p)[:6000]); r = {}
    for m in re.finditer(r'(\d+) quest[õo]es de ([A-Za-zÀ-ú ]+?)\s*\((?:[^)]*?-\s*)?de (\d+) a (\d+)\)', t):
        nome = m[2].strip()
        for n in range(int(m[3]), int(m[4]) + 1): r.setdefault(n, nome)
    return r


import pdfplumber, pypdfium2 as pdfium
def crops2(pdf, n, outdir, nome, scale=2.2):
    if MODE in ('q', 'qd'): return uem.crops(pdf, n, outdir, nome, scale)
    doc = pdfium.PdfDocument(pdf); segs = []; open_ = False; expect = 1
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = uepg.gutter(p); H = p.height; W = p.width
            allw = p.extract_words(); cand = []
            body = [w for w in allw if 60 < w['top'] < H - 55]
            cmin = {c: min([w['x0'] for w in body if (w['x0'] < g) == (c == 0)] or [0]) for c in (0, 1)}
            for w in allw:
                col = 0 if w['x0'] < g else 1
                if w['x0'] > cmin[col] + 10: continue
                m = re.fullmatch(r'(\d{1,2})\.?' if MODE == 'dot' else r'(\d{2})', w['text'])
                if not m: continue
                nxt = [v for v in allw if abs(v['top'] - w['top']) < 7 and v['x0'] > w['x1'] and (v['x0'] < g) == (w['x0'] < g)]
                if not nxt: continue
                nx = min(nxt, key=lambda v: v['x0'])['text']
                if MODE == 'dot' or nx[:1].isupper() or nx[:1] in '“"(':
                    cand.append((w['top'], col, int(m[1])))
            hs = []
            for top, col, num in sorted(cand, key=lambda t: (t[1], t[0])):
                if num in range(expect, expect + 4): hs.append((num, col, top)); expect = num + 1
            hs.sort(key=lambda t: (t[1], t[2]))
            for col in (0, 1):
                x0, x1 = (0, g) if col == 0 else (g, W)
                if x1 - x0 < 20: continue
                hc = [h for h in hs if h[1] == col]; top_lim, bot_lim = 30.0, H - 30.0
                if open_:
                    first = hc[0][2] if hc else bot_lim
                    segs.append((pi, x0, x1, top_lim, uepg.trim(p, x0, x1, top_lim, first - 10))); open_ = not hc
                for k, h in enumerate(hc):
                    if h[0] == n:
                        end = hc[k+1][2] - 10 if k+1 < len(hc) else bot_lim
                        segs.append((pi, x0, x1, h[2] - 12, uepg.trim(p, x0, x1, h[2] - 12, end)))
                        if k+1 < len(hc): return uepg.render(doc, segs, outdir, nome, scale)
                        open_ = True
    return uepg.render(doc, segs, outdir, nome, scale)
