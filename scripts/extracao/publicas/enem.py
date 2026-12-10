import re, subprocess, json, sys, os, collections
sys.path.insert(0,'/tmp/w/scripts')
from enemlib import pageinfo
BASE='/mnt/user-data/uploads/Downloads/enem-baixar/enem'
URLS='https://download.inep.gov.br/educacao_basica/enem'
def gutter(page):
    W=page.width; ws=page.extract_words()
    best=None
    for x in range(int(W*0.40),int(W*0.60)):
        if not any(w['x0']<x<w['x1'] for w in ws):
            if best is None or abs(x-W/2)<abs(best-W/2): best=x
    return best if best else W/2
def pages_text(pdf):
    import pdfplumber
    pages,w,h=pageinfo(pdf); out=[]
    doc=pdfplumber.open(pdf)
    for p in range(1,pages+1):
        g=gutter(doc.pages[p-1]); W=doc.pages[p-1].width; H=doc.pages[p-1].height
        for x0,wd in ((0,g),(g,W-g)):
            t=subprocess.run(['pdftotext','-f',str(p),'-l',str(p),'-x',str(int(x0)),'-y','0','-W',str(int(wd)+1),'-H',str(int(H)),pdf,'-'],capture_output=True,text=True).stdout
            out.append((p,t))
    return out
def img_pages(pdf):
    o=subprocess.run(['pdfimages','-list',pdf],capture_output=True,text=True).stdout.splitlines()[2:]
    c=collections.Counter()
    for l in o:
        f=l.split()
        if len(f)>4 and f[0].isdigit():
            # ignora imagens minúsculas (logos, fios)
            try:
                if int(f[3])>=120 and int(f[4])>=60: c[int(f[0])]+=1
            except: pass
    return c
NOISE=re.compile(r'^(\*\d+[A-Z0-9]*\*|[–-]?\s*(LC|CH|CN|MT)\s*[•·].*|\d{1,3}|ENEM\d{4}.*|2?\s*º?\s*DIA.*|CADERNO.*|[A-Z]{2}\s*•.*)$')
def grupo(ano,n):
    if ano<=2016: return 'interdisciplinar' if n<=90 else ('interdisciplinar' if n<=135 else 'matematica')
    return 'interdisciplinar' if n<=135 else 'matematica'
def parse_prova(pdf, ano, dia, exam, url_p, url_g, gab, caderno):
    pt=pages_text(pdf); imgs=img_pages(pdf)
    stream=[]
    for p,t in pt:
        for ln in t.split('\n'): stream.append((p,ln))
    marks=[(i,int(m.group(1))) for i,(p,ln) in enumerate(stream) if (m:=re.match(r'^QUEST[ÃA]O\s+(\d{1,3})\s*$',ln.strip(),re.I))]
    # blocos
    blocks=[]
    for k,(i,n) in enumerate(marks):
        j=marks[k+1][0] if k+1<len(marks) else len(stream)
        blocks.append((n,stream[i][0],[ln for _,ln in stream[i+1:j]]))
    seen=collections.Counter(); res=[]
    # primeiro: identificar números duplicados (idioma)
    cnt=collections.Counter(n for n,_,_ in blocks)
    for n,pg,lines in blocks:
        seen[n]+=1
        idioma=None
        if cnt[n]>=2: idioma='ingles' if seen[n]==1 else 'espanhol'
        lines=[l.rstrip() for l in lines]
        lines=[l for l in lines if not NOISE.match(l.strip())]
        # localizar alternativas A..E (de trás para frente)
        idx={}
        hi=len(lines)
        for L in 'EDCBA':
            found=None
            for i in range(hi-1,-1,-1):
                if re.match(r'^%s(\s+\S|\s*$)'%L,lines[i].strip() if False else lines[i]): found=i;break
            if found is None: idx=None;break
            idx[L]=found; hi=found
        if not idx or not(idx['A']<idx['B']<idx['C']<idx['D']<idx['E']):
            continue
        stem=' '.join(l.strip() for l in lines[:idx['A']] if l.strip())
        alts=[]
        order='ABCDE'
        for k2,L in enumerate(order):
            a=idx[L]; b=idx[order[k2+1]] if k2<4 else len(lines)
            txt=' '.join(l.strip() for l in lines[a:b] if l.strip())
            txt=re.sub(r'^%s\s*'%L,'',txt).strip()
            alts.append({'key':L,'text':txt})
        # alternativa E pode ter apanhado lixo (rodapé/texto do próximo): corta em 400 caracteres de ruído improvável
        stem=re.sub(r'\s{2,}',' ',stem)
        key=(n,idioma)
        g=gab.get((n,idioma))
        if idioma is None: g=gab.get((n,None))
        fig = imgs.get(pg,0)>0 or len(stem)<40
        disc = idioma or grupo(ano,n)
        q='ok'
        notas=[]
        if not g: q='revisar'; notas.append('Sem gabarito casado.')
        if fig: q='revisar'; notas.append('Página com imagem na prova original: conferir enunciado.')
        if any(len(a['text'])<1 for a in alts): q='revisar'
        res.append(dict(edicao_id=f'enem-{ano}-d{dia}',instituicao='Inep',exam=f'Enem {ano} · Dia {dia}',ano=ano,fase=(f'Dia {dia} · Espanhol' if idioma=='espanhol' else f'Dia {dia}'),numero=n,disciplina=disc if disc in ('ingles','espanhol','matematica') else 'interdisciplinar',
            titulo=(stem[:70] or f'Questão {n}'),enunciado=stem,alternativas=alts,gabarito=g,url_prova=url_p,url_gabarito=url_g,pagina=pg,versao=caderno,tem_figura=fig,qualidade=q,notas=' '.join(notas)))
    return res
def parse_gab(pdf):
    t=subprocess.run(['pdftotext','-layout',pdf,'-'],capture_output=True,text=True).stdout
    g={}
    for ln in t.split('\n'):
        m=re.match(r'^\s*(\d{1,3})\s+([A-E*])\s+([A-E*])\s+(\d{1,3})\s+([A-E*])\s*$',ln)
        if m:
            n=int(m.group(1)); g[(n,'ingles')]=m.group(2); g[(n,'espanhol')]=m.group(3); g[(int(m.group(4)),None)]=m.group(5); continue
        m=re.match(r'^\s*(\d{1,3})\s+([A-E*])\s+(\d{1,3})\s+([A-E*])\s*$',ln)
        if m: g[(int(m.group(1)),None)]=m.group(2); g[(int(m.group(3)),None)]=m.group(4); continue
        m=re.match(r'^\s*(\d{1,3})\s+([A-E*])\s+([A-E*])\s*$',ln)
        if m: n=int(m.group(1)); g[(n,'ingles')]=m.group(2); g[(n,'espanhol')]=m.group(3); continue
        m=re.match(r'^\s*(\d{1,3})\s+([A-E*])\s*$',ln)
        if m: g[(int(m.group(1)),None)]=m.group(2)
    return {k:(None if v=='*' else v) for k,v in g.items()}
