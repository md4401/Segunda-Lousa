import re, json, subprocess, sys
sys.path.insert(0,'/tmp/w/scripts')
SUBJ=[(1,9,'geografia'),(10,18,'historia'),(19,27,'filosofia'),(28,36,'sociologia'),(37,45,'biologia'),(46,54,'fisica'),(55,63,'matematica'),(64,72,'quimica')]
def subj(n):
    for a,b,s in SUBJ:
        if a<=n<=b: return s
def gabarito(path):
    t=subprocess.run(['pdftotext','-layout',path,'-'],capture_output=True,text=True).stdout
    tarde=t.split('2ª Etapa (tarde)')[1]
    g={}
    for n,flag,l in re.findall(r'(\d{2}) = (\*{0,2})\s*([A-E])?',tarde):
        g[int(n)]=(l or None, flag)
    return g
def parse(pdf,gab,exam,ano,url_p,url_g):
    raw=subprocess.run(['pdftotext',pdf,'-'],capture_output=True,text=True).stdout
    # remove cabeçalhos de página
    raw=re.sub(r'Universidade Estadual do Oeste Paran[aá] - Unioeste\s*\n+\s*\d+\s*\n',' \n',raw)
    raw=re.sub(r'\n(GEOGRAFIA|HIST[ÓO]RIA|FILOSOFIA|SOCIOLOGIA|BIOLOGIA|F[ÍI]SICA|MATEM[ÁA]TICA|QU[ÍI]MICA)\s*\n','\n',raw)
    starts=[];pos=0
    for n in range(1,73):
        m=re.compile(r'(?m)^%02d(?:\.[ \t]*|[ \t]*$)'%n).search(raw,pos)
        if not m: starts.append(None); continue
        starts.append(m); pos=m.end()
    out=[]
    for n in range(1,73):
        m0=starts[n-1]
        if not m0: continue
        nxt=[x for x in starts[n:] if x]
        body=raw[m0.end():(nxt[0].start() if nxt else len(raw))]
        m=re.search(r'(?m)^a\)\s',body)
        if not m: continue
        stem=body[:m.start()].strip(); rest=body[m.start():]
        alts=re.split(r'(?m)^([a-e])\)\s',rest)
        al=[]
        for j in range(1,len(alts),2):
            al.append({'key':alts[j].upper(),'text':re.sub(r'\s*\n\s*',' ',alts[j+1]).strip()})
        stem_c=re.sub(r'[ \t]*\n[ \t]*',' ',stem)
        stem_c=re.sub(r'\s{2,}',' ',stem_c).strip()
        g,flag=gab.get(n,(None,''))
        fig=bool(re.search(r'\b(figura|gr[aá]fico|tabela|imagem|mapa|charge|tirinha|esquema|fotografia|ilustra)',stem_c,re.I)) or len(al)<5
        notas=[]
        if flag=='*': notas.append('Questão anulada pela banca.'); g=None
        if flag=='**': notas.append('Gabarito alterado pela banca.')
        q='ok'
        if fig or not g or len(al)!=5 or len(stem_c)<20: q='revisar'
        out.append(dict(edicao_id=f'unioeste-{ano}-padrao-tarde',instituicao='Unioeste',exam=exam,ano=ano,fase='2ª etapa (tarde)',numero=n,disciplina=subj(n),
            titulo=stem_c[:70],enunciado=stem_c,alternativas=al,gabarito=g,url_prova=url_p,url_gabarito=url_g,pagina=None,versao='Padrão',tem_figura=fig,qualidade=q,notas=' '.join(notas)))
    return out
if __name__=='__main__':
    gab=gabarito('/tmp/w/unioeste/gab.pdf')
    B='https://www.unioeste.br/portal/arq/files/ingresso/DCV/Vestibular/2025'
    r=parse('/tmp/w/unioeste/padrao.pdf',gab,'Unioeste 2025 · Padrão (2ª etapa, tarde)',2025,B+'/cadernos/padrao-tarde.pdf',B+'/gabaritos/Gabarito_Definitivo-Padrao.pdf')
    import collections
    print(len(r),collections.Counter(x['qualidade'] for x in r),collections.Counter(len(x['alternativas']) for x in r))
    with open('/tmp/w/out/unioeste.jsonl','w') as f:
        for x in r: f.write(json.dumps(x,ensure_ascii=False)+'\n')
    for x in (r[2],r[60]): print(json.dumps(x,ensure_ascii=False)[:700])
