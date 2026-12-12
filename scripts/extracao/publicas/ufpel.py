"""UFPel · PAVE (Programa de Avaliação da Vida Escolar) 2013–2026: extrai questões objetivas dos PDFs oficiais
(wp.ufpel.edu.br/pave/provas-anteriores/) e os gabaritos, e recorta PNG das questões com figura/fórmula.

Uso: python3 -I ufpel.py <pasta com os PDFs baixados> <saida.jsonl> <pasta das figuras> [ano ...]
Os PDFs são nomeados <ano>e<etapa>.pdf (provas) e <ano>g[<etapa>].pdf (gabaritos), como em URLS abaixo.
Leitura: pdfplumber por palavras; páginas em duas colunas são lidas coluna a coluna (linhas largas, que cruzam a calha, quebram a faixa).
Alternativas (a)–(e); a (f) "I.R." (ignoro a resposta) é descartada. Só entram questões com as cinco alternativas lidas."""
import sys, os, re, json, subprocess, unicodedata, collections
import pdfplumber
from PIL import Image

C = "http://ces.ufpel.edu.br/vestibular/pave/download"
P = "https://wp.ufpel.edu.br/pave/files"
R = "https://wp.ufpel.edu.br/cra/files"
URLS = {  # ano -> (url da prova por etapa, url do gabarito por etapa ou único)
    2014: (lambda i: f"{C}/PAVE{i}14.pdf", lambda i: f"{C}/gabarito_pave14_{i}_def.pdf"),
    2015: (lambda i: f"{C}/Prova_Pave_2015_Etapa_{i}.pdf", lambda i: f"{C}/gabaritodefinitivo_2015.pdf"),
    2016: (lambda i: f"{P}/2016/11/pave16et{i}.pdf", lambda i: f"{P}/2016/11/gabaritopave16def.pdf"),
    2017: (lambda i: f"https://wp.ufpel.edu.br/pave/files/2017/12/PAVE17E{i}.pdf", lambda i: "https://wp.ufpel.edu.br/pave/files/2017/12/gabaritopave17def.pdf"),
    2018: (lambda i: f"{P}/2018/12/pave{i}18.pdf", lambda i: f"{P}/2018/12/gabaritopave18pre.pdf"),
    2019: (lambda i: f"{P}/2019/12/PAVE19{i}.pdf", lambda i: f"{P}/2019/12/gabaritopave19DEF.pdf"),
    2020: (lambda i: f"{P}/2021/12/ETAPA-{i}-PAVE-2020.pdf", lambda i: f"{P}/2022/01/gabarito-PAVE-2020.pdf"),
    2021: (lambda i: f"{P}/2022/04/Prova_Pave_2021_Etapa{i}.pdf", lambda i: {1: f"{P}/2022/04/GABARITO_ETAPA_1-1.pdf", 2: f"{P}/2022/04/GABARITO_ETAPA_2-1.pdf", 3: f"{P}/2022/04/GABARITO_ETAPA_3___retificado_26_04.pdf"}[i]),
    2022: (lambda i: f"{R}/2022/12/PROVA_ETAPA_{i}.pdf", lambda i: f"{P}/2022/12/GABARITO_FINAL-final.pdf"),
    2023: (lambda i: f"{P}/2023/12/Etapa-{i}-PAVE-2023.pdf", lambda i: f"{P}/2023/12/GABARITOS-DEFINITIVOS.pdf"),
    2024: (lambda i: {1: f"{R}/2024/12/etapa-1-diagramada-CORRIGIDA.pdf", 2: f"{R}/2024/12/etapa-2-diagramada-corrigida.pdf", 3: f"{R}/2024/12/etapa-3-diagramado-CORRIGIDA.pdf"}[i], lambda i: f"{R}/2024/12/GABARITO-DEFINITIVO-PAVE-2024-1.pdf"),
    2025: (lambda i: f"{R}/2025/12/PAVE-etapa-{i}.pdf", lambda i: f"{R}/2025/12/GABARITO-DEFINITIVO-PAVE-2025.pdf"),
    2026: (lambda i: f"{R}/2026/12/PAVE-etapa-{i}.pdf", lambda i: f"{R}/2026/12/GABARITO-PRELIMINAR-2026.pdf"),
}
PRELIMINAR = {2018: "gabarito preliminar (o site só publica este)", 2026: "gabarito preliminar"}
SPLIT_ALTS = set()  # 2013 (alternativas a-c / d-f lado a lado) não é lido com segurança: fora da extração  # alternativas (a-c) e (d-f) lado a lado, em página de coluna única

# ---------- leitura de linhas ----------
class L:
    __slots__ = ("t", "x0", "x1", "top", "bot", "pg", "col", "full", "cr", "num", "cl")
    def __init__(s, **k):
        for a in s.__slots__: setattr(s, a, k.get(a))

def clusters(words):
    out = []
    for w in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if out and abs(w["top"] - out[-1][0]) <= 3: out[-1][1].append(w)
        else: out.append([w["top"], [w]])
    return [sorted(c[1], key=lambda w: w["x0"]) for c in out]

def gutter(words, W):
    best = None
    for x in range(int(W * .40), int(W * .60)):
        n = sum(1 for w in words if w["x0"] < x < w["x1"])
        if best is None or n < best[0] or (n == best[0] and abs(x - W / 2) < abs(best[1] - W / 2)): best = (n, x)
    return best[1]

def join_words(ws):
    return re.sub(r"\s+", " ", " ".join(w["text"] for w in ws)).strip()

def mk(ws, pg, col, full, W, G, split):
    ws = sorted(ws, key=lambda w: w["x0"])
    num = None
    left = 0 if col != "R" else G
    # número de linha do texto (coluna estreita à esquerda, separado do texto): descartado
    if len(ws) > 1 and re.fullmatch(r"\d{1,2}", ws[0]["text"]) and ws[1]["x0"] - ws[0]["x1"] > 9 and ws[0]["x0"] < (left + 30 if not full else 60):
        num = ws[0]["text"]; ws = ws[1:]
    cr = G if col == "L" else W - 20
    if full: cr = W - 20
    return L(cl=(page_lines.m[1] if col == "R" else page_lines.m[0]), t=join_words(ws), x0=min(w["x0"] for w in ws), x1=max(w["x1"] for w in ws), top=min(w["top"] for w in ws), bot=max(w["bottom"] for w in ws), pg=pg, col=col, full=full, cr=cr, num=num)

def page_lines(page, pg, split):
    W, H = page.width, page.height
    words = [w for w in page.extract_words(x_tolerance=2, y_tolerance=2, keep_blank_chars=False, extra_attrs=["size"]) if 26 < w["top"] and w["bottom"] < H - 42]
    for w in words: w["text"] = re.sub(r"\(cid:\d+\)", " ", w["text"]).strip()
    words = [w for w in words if w["text"]]
    big = [w for w in words if w["size"] >= 8.2]
    for w in [w for w in words if w["size"] < 8.2 and re.fullmatch(r"[\d+\-−]{1,3}", w["text"])]:
        b = [x for x in big if abs(x["x1"] - w["x0"]) < 2.5 and abs(x["top"] - w["top"]) < 9]
        if b: b[0]["text"] += w["text"]; b[0]["x1"] = w["x1"]; w["dead"] = True
    words = [w for w in words if not w.get("dead")]
    if not words: return []
    G = gutter(words, W)
    mL = min([w["x0"] for w in words if w["x1"] <= G + 1] or [0]); mR = min([w["x0"] for w in words if w["x0"] >= G - 1] or [G])
    page_lines.m = (mL, mR)
    out = []; band = {"L": [], "R": []}
    def flush():
        ls, rs = band["L"], band["R"]
        if split:  # número de questão sozinho dentro da faixa vai para o fim dela
            nums = [l for l in ls if re.fullmatch(r"\d{1,2}", l.t)]
            ls = [l for l in ls if l not in nums] + nums
        out.extend(ls); out.extend(rs); band["L"] = []; band["R"] = []
    cl_all = clusters(words)
    sc = sum(1 for c in cl_all if any(w["x0"] < G - 1 and w["x1"] > G + 1 for w in c)) >= 0.45 * len(cl_all)  # página de coluna única
    for c in cl_all:
        crossing = sc or any(w["x0"] < G - 1 and w["x1"] > G + 1 for w in c)
        lw = [w for w in c if w["x1"] <= G + 1]; rw = [w for w in c if w["x0"] >= G - 1]
        gap = (min(w["x0"] for w in rw) - max(w["x1"] for w in lw)) if lw and rw else 99
        if crossing or (lw and rw and gap < 9):
            flush(); out.append(mk(c, pg, "F", True, W, G, split))
        else:
            if lw: band["L"].append(mk(lw, pg, "L", False, W, G, split))
            if rw: band["R"].append(mk(rw, pg, "R", False, W, G, split))
    flush()
    return out

# ---------- cabeçalhos de disciplina ----------
def nrm(s):
    return re.sub(r"[^a-z ]", "", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip()
HEAD = [(r"lingua portuguesa( e literatura( brasileira)?)?", "lingua-portuguesa"), (r"literatura( brasileira)?", "literatura"), (r"matematica", "matematica"), (r"fisica", "fisica"), (r"quimica", "quimica"), (r"biologia", "biologia"),
        (r"historia", "historia"), (r"geografia", "geografia"), (r"filosofia", "filosofia"), (r"sociologia", "sociologia"), (r"artes?", "arte"), (r"ciencias da natureza( e matematica)?", "ciencias"), (r"ciencias humanas", "interdisciplinar"),
        (r"linguagens( e suas tecnologias)?", "interdisciplinar"), (r"lingua estrangeira", "LANG"), (r"(lingua )?ingles(a)?", "ingles"), (r"(lingua )?espanhol(a)?", "espanhol"), (r"(lingua )?frances(a)?", "frances"), (r"redacao", "redacao")]
def heading(t):
    s = nrm(t)
    if not s or len(s) > 70: return None
    s = re.sub(r"^(lingua estrangeira)\s*(moderna)?\s*", r"\1 ", s).strip()
    for rx, d in HEAD:
        if re.fullmatch(rx.replace(' ', ''), s.replace(' ', '')): return d
    m = re.fullmatch(r"lingua estrangeira\s*(ingles|espanhol|frances).*", s)
    if m: return m.group(1)
    return None
NOISE = re.compile(r"^(UFPel\b.*|PAVE\b.*(ETAPA|\d{4}).*|\d{1,2}\s*/\s*\d{1,2}|Página \d+.*)$", re.I)

# ---------- parse da prova ----------
RANGE = re.compile(r"quest[õo]es?\s*(?:de\s*)?(?:n[úu]meros?\s*)?(\d{1,2})\s*(?:a|e|ao|até|à|,)\s*(\d{1,2})", re.I)
def parse(pdf, ano):
    doc = pdfplumber.open(pdf)
    lines = []
    for i, pg in enumerate(doc.pages, 1):
        if i == 1: continue
        for l in page_lines(pg, i, ano in SPLIT_ALTS):
            if NOISE.match(l.t): continue
            lines.append(l)
    qs = []; cur = None; pre = []; disc = None; lang = None; started = False
    seen = set(); maxn = 0; gt = None
    def nova(l, n, rest):
        nonlocal cur, pre, maxn
        q = dict(n=n, lang=lang, disc=disc, pg=l.pg, ls=[], alts={}, last=None, state="stem", pre=pre, seg=[], first=l, flag=False)
        if n < maxn: q["flag"] = True
        pre = []; seen.add((n, lang)); maxn = max(maxn, n); qs.append(q); cur = q
        if rest:
            l2 = L(**{a: getattr(l, a) for a in L.__slots__}); l2.t = rest; q["ls"].append(l2); q["seg"].append(l2)
    for l in lines:
        t = l.t
        h = heading(t)
        if h and gt is None:
            if h in ("ingles", "espanhol", "frances"): lang = h; disc = h if h != "frances" else "interdisciplinar"
            elif h == "LANG": lang = None; disc = "interdisciplinar"
            else: disc = h; lang = None
            started = True; continue
        if not started: continue
        m = re.fullmatch(r"(\d{1,2})", t) or re.match(r"^(\d{1,2})\.\s+\S", t)
        n = int(m.group(1)) if m else None
        if n is not None and (l.x0 - l.cl > 32 or gt is not None or n < 1 or n > maxn + 4 or (n, lang) in seen): n = None
        if n is not None:
            nova(l, n, re.sub(r"^\d{1,2}\.\s+", "", t) if not re.fullmatch(r"\d{1,2}", t) else "")
            continue
        am = re.match(r"^\(([a-fA-F])\)\s*(.*)$", t)
        if gt is None and am and am.group(1).lower() == "a":
            op = [q for q in qs if not q["alts"] and q["state"] == "stem"]
            if op:
                gt = min(op, key=lambda q: q["n"])
                if gt is not cur: gt["flag"] = True; cur["flag"] = True
        if gt is not None:
            nxt = "abcdef"[len(gt["alts"])] if len(gt["alts"]) < 6 else None
            if am and am.group(1).lower() == nxt:
                k = nxt; gt["alts"][k] = [am.group(2)]; gt["last"] = k; gt["seg"].append(l)
                if k == "f": gt["state"] = "post"; gt = None
            else:
                gt["alts"][gt["last"]].append(t); gt["seg"].append(l)
            continue
        op = [q for q in qs if not q["alts"] and q["state"] == "stem"]
        if cur is not None and not cur["alts"]:
            cur["ls"].append(l); cur["seg"].append(l)
        else:
            pre.append(l)
    return qs, None

def reflow(ls):
    out = ""; prev = None
    for l in ls:
        t = l.t
        if prev is None: out = t
        else:
            if prev.t.endswith(("-", "\u00ad")) and re.match(r"[a-zà-ú]", t): out = out[:-1] + t
            elif prev.x1 < prev.cr - 40 or re.match(r"^(I{1,3}V?|IV|V)\)", t): out += "\n" + t
            else: out += " " + t
        prev = l
    return out.replace("\u00ad", "-").strip()

def joinwrap(parts):
    out = ""
    for p in parts:
        p = p.strip()
        if not p: continue
        if out.endswith(("-", "\u00ad")) and re.match(r"[a-zà-ú]", p): out = out[:-1] + p
        else: out = (out + " " + p).strip()
    return re.sub(r"\s+", " ", out.replace("\u00ad", "-")).strip()

# ---------- gabaritos ----------
def gabaritos(pdf, etapa_unica=None):
    txt = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True).stdout
    g = collections.defaultdict(dict); cur = etapa_unica; side = False
    ORD = {"primeira": 1, "segunda": 2, "terceira": 3}
    for ln in txt.split("\n"):
        low = nrm(ln)
        ets = re.findall(r"etapa[\s\-–]*(\d)|(primeira|segunda|terceira)\s+etapa|etapa[\s\-–]*(primeira|segunda|terceira)", unicodedata.normalize("NFD", ln).encode("ascii", "ignore").decode().lower())
        if len(ets) >= 2 and not etapa_unica:
            side = True; continue
        if ets and not etapa_unica:
            a, b, c = ets[0]
            cur = int(a) if a else ORD[b or c]; side = False; continue
        pairs = re.findall(r"(?<![\d/])(\d{1,2})\s+(Anulada|ANULADA|anulada|\*|[A-E])(?![A-Za-z0-9])", ln)
        for k, (n, x) in enumerate(pairs):
            e = (k % 3) + 1 if side else cur
            if e is None: continue
            g[e].setdefault(int(n), None if x in ("*",) or x.lower() == "anulada" else x)
    return g

# ---------- figuras ----------
FORM = re.compile(r"[=√²³∫∑π±×÷≤≥→∆Δ°]|\b\d+\s?(?:mol|kg|cm|mL|L|m/s|km|Hz|kJ|J|W|V|N|g)\b|\bpH\b|\bx\b\s*[+\-]", re.I)
FIGW = re.compile(r"\b(figura|gr[áa]fico|tabela|charge|tirinha|tira|mapa|imagem|esquema|ilustra|fotografia|desenho|quadro)\b", re.I)
def seg_boxes(q, extra):
    ls = list(extra) + q["seg"] if q["first"] is None else list(extra) + [q["first"]] + q["seg"]
    g = collections.OrderedDict()
    for l in ls:
        g.setdefault((l.pg, l.col), []).append(l)
    return g

def has_graphic(page, box):
    x0, t, x1, b = box
    n = 0
    for im in page.images:
        w = im["x1"] - im["x0"]; h = im["bottom"] - im["top"]
        if w >= 40 and h >= 25 and not (w > page.width * .9 and h > page.height * .9) and im["x0"] < x1 and im["x1"] > x0 and im["top"] < b and im["bottom"] > t: return True
    k = sum(1 for o in page.curves + page.lines + page.rects if o["x0"] < x1 and o["x1"] > x0 and o["top"] < b and o["bottom"] > t and o["top"] > 30 and o["bottom"] < page.height - 30)
    return k >= 12

def crop(pdf, doc, groups, dest, dpi=100):
    ims = []
    for (pg, col), ls in groups.items():
        page = doc.pages[pg - 1]
        x0 = max(0, min(l.x0 for l in ls) - 8); x1 = min(page.width, max(l.x1 for l in ls) + 8)
        top = max(0, min(l.top for l in ls) - 5); bot = min(page.height, max(l.bot for l in ls) + 5)
        f = dpi / 72
        tmp = dest + ".tmp"
        subprocess.run(["pdftoppm", "-r", str(dpi), "-f", str(pg), "-l", str(pg), "-x", str(int(x0 * f)), "-y", str(int(top * f)), "-W", str(int((x1 - x0) * f)), "-H", str(int((bot - top) * f)), "-png", "-singlefile", pdf, tmp], check=True)
        ims.append(Image.open(tmp + ".png").convert("RGB"))
        os.remove(tmp + ".png")
    W = max(i.width for i in ims); H = sum(i.height for i in ims) + 6 * (len(ims) - 1)
    out = Image.new("RGB", (W, H), "white"); y = 0
    for i in ims: out.paste(i, (0, y)); y += i.height + 6
    out.quantize(colors=48, method=Image.Quantize.MEDIANCUT).save(dest, optimize=True)  # 64 tons: figuras ficam leves
    return out.width, out.height

def main():
    pasta, saida, figdir = sys.argv[1:4]
    anos = [int(a) for a in sys.argv[4:]] or sorted(URLS)
    os.makedirs(figdir, exist_ok=True)
    out = open(saida, "w", encoding="utf-8"); man = open(os.path.join(figdir, "manifesto.jsonl"), "w", encoding="utf-8")
    resumo = []
    for ano in anos:
        purl, gurl = URLS[ano]
        gcache = {}
        for et in (1, 2, 3):
            pdf = f"{pasta}/{ano}e{et}.pdf"
            if not os.path.exists(pdf): continue
            gf = f"{pasta}/{ano}g{et}.pdf" if os.path.exists(f"{pasta}/{ano}g{et}.pdf") else f"{pasta}/{ano}g.pdf"
            multi = gf.endswith(f"{ano}g.pdf")
            if gf not in gcache: gcache[gf] = gabaritos(gf, None if multi else et)
            gab = gcache[gf].get(et, {})
            qs, _ = parse(pdf, ano)
            doc = pdfplumber.open(pdf)
            ok = tot = 0; sem_alt = 0
            # preface compartilhado: "questões N a M"
            shared = {}
            for q in qs:
                txt = " ".join(l.t for l in q["pre"] + q["ls"])
                for m in RANGE.finditer(" ".join(l.t for l in q["pre"])):
                    lo, hi = int(m.group(1)), int(m.group(2))
                    if 1 <= lo < hi <= 60 and lo <= q["n"] <= hi: shared[(lo, hi, q["lang"])] = q["pre"]
            nums = {q["n"] for q in qs if q["lang"] in (None, "ingles", "espanhol", "frances")}
            falta = {m for m in range(1, max(gab or [0]) + 1) if m not in nums}
            for q in qs:
                alts = q["alts"]
                if q["flag"]: sem_alt += 1; print("  descartada (colunas intercaladas, alternativas podem ser de outra questão)", ano, et, q["n"], flush=True); continue
                if (q["n"] - 1) in falta and q["lang"] is None: sem_alt += 1; print("  descartada (vizinha de número faltante)", ano, et, q["n"], flush=True); continue
                if not all(k in alts for k in "abcde"): sem_alt += 1; print("  descartada", ano, et, q["n"], q["lang"], "alts:", "".join(alts), flush=True); continue
                extra = [l for l in q["pre"] if not heading(l.t)]
                pre_used = list(extra)
                for (lo, hi, lg), pl in shared.items():
                    if lo <= q["n"] <= hi and lg == q["lang"] and pl is not q["pre"]:
                        pre_used = [l for l in pl if not heading(l.t)] + extra if extra and not RANGE.search(" ".join(l.t for l in extra)) else [l for l in pl if not heading(l.t)]
                stem = reflow(pre_used + q["ls"]) if pre_used else reflow(q["ls"])
                if len(stem) < 15: sem_alt += 1; continue
                altl = [{"key": k.upper(), "text": joinwrap(alts[k])} for k in "abcde"]
                if any(not a["text"] for a in altl): sem_alt += 1; continue
                gk = gab.get(q["n"])
                has_g = q["n"] in gab
                disc = q["disc"] or "interdisciplinar"
                fase = f"Etapa {et}" + {"espanhol": " · Espanhol", "frances": " · Francês"}.get(q["lang"], "") if q["lang"] != "ingles" else f"Etapa {et}"
                groups = seg_boxes(q, pre_used)
                notas = []
                fig = bool(FIGW.search(stem)) and any(has_graphic(doc.pages[pg - 1], (min(l.x0 for l in ls), min(l.top for l in ls), max(l.x1 for l in ls), max(l.bot for l in ls))) for (pg, c), ls in groups.items()) \
                    or any(has_graphic(doc.pages[pg - 1], (min(l.x0 for l in ls), min(l.top for l in ls), max(l.x1 for l in ls), max(l.bot for l in ls))) for (pg, c), ls in groups.items())
                form = disc in ("matematica", "fisica", "quimica") or bool(FORM.search(stem + " " + " ".join(a["text"] for a in altl))) and disc in ("ciencias", "interdisciplinar")
                ql = "ok"
                if not has_g: ql = "revisar"; notas.append("Gabarito não localizado para esta questão.")
                elif gk is None: ql = "revisar"; notas.append("Questão anulada pela banca.")
                if ano in PRELIMINAR: ql = "revisar"; notas.append(PRELIMINAR[ano].capitalize() + ".")
                if disc in ("ingles", "espanhol") or q["lang"]: ql = "revisar"; notas.append("Disciplina/idioma atribuídos pelo cabeçalho da seção da prova: conferir.")
                if q["flag"]: ql = "revisar"; notas.append("Colunas da prova intercaladas: conferir enunciado e alternativas.")
                if re.search(r"\blinhas?\b", stem, re.I): ql = "revisar"; notas.append("Cita números de linha do texto, que não foram mantidos.")
                if pre_used: notas.append("Texto de apoio compartilhado incluído no enunciado.")
                imgs = []
                if fig or form:
                    nm = f"{ano}-e{et}-q{q['n']:02d}" + ({"espanhol": "-esp", "frances": "-fr"}.get(q["lang"], ""))
                    try:
                        w, h = crop(pdf, doc, groups, os.path.join(figdir, nm + ".png"))
                        imgs.append({"arquivo": nm + ".png", "w": w, "h": h})
                    except Exception as e:
                        notas.append(f"Recorte falhou: {e}")
                    ql = "revisar"; notas.append("Figura: ver recorte da questão." if fig else "Fórmulas/símbolos: conferir com o recorte.")
                rec = dict(edicao_id=f"ufpel-{ano}-pave-etapa-{et}", instituicao="ufpel", exam=f"UFPel {ano} · PAVE · Etapa {et}", ano=ano, fase=fase, numero=q["n"], disciplina=disc,
                           titulo=re.sub(r"\s+", " ", stem)[:70], enunciado=stem, alternativas=altl, gabarito=gk, url_prova=purl(et), url_gabarito=gurl(et), pagina=q["pg"], versao=None,
                           tem_figura=bool(fig), qualidade=ql, notas=" ".join(notas))
                out.write(json.dumps(rec, ensure_ascii=False) + "\n"); ok += 1
                if imgs: man.write(json.dumps(dict(instituicao="ufpel", exam=rec["exam"], ano=ano, fase=fase, numero=q["n"], imagens=imgs, pagina=q["pg"]), ensure_ascii=False) + "\n")
            line = f"{ano} E{et}: marcadores {len(qs)} · gravadas {ok} · sem 5 alternativas {sem_alt} · gabarito {len(gab)}"
            print(line, flush=True); resumo.append(line)
    out.close(); man.close()

if __name__ == "__main__":
    main()
