import sys,json,re
sys.path.insert(0,'/tmp/w/scripts')
from unicentro import *
DISC={'LÍNGUA PORTUGUESA E LITERATURA':'portugues','LÍNGUA PORTUGUESA':'portugues','PORTUGUÊS':'portugues','INGLÊS':'ingles','ESPANHOL':'espanhol','LITERATURA':'literatura','ARTE':'artes','BIOLOGIA':'biologia','FILOSOFIA':'filosofia','FÍSICA':'fisica','GEOGRAFIA':'geografia','HISTÓRIA':'historia','MATEMÁTICA':'matematica','QUÍMICA':'quimica','SOCIOLOGIA':'sociologia'}
BASE='https://www.unicentro.br/vestibular/anteriores'
out=open('/tmp/w/out/unicentro.jsonl','w')
for y in sys.argv[1:]:
    ano=int(y[:4]); sem=int(y[4])
    g=gabarito(f'{D}/gabaritos_gabarito_{y}.pdf')
    s=prova(f'{D}/provas_provas_{y}.pdf',g,y,'','','',True)
    assert [len(d) for n,d in g]==[len(x) for x in s],y
    n_tot=0
    for (nome,gd),sec in zip(g,s):
        pre=''
        for n,lines in sec:
            idx={}
            for i,l in enumerate(lines):
                m=ALT.match(l)
                if m and m.group(1).lower()==('abcde'[len(idx)] if len(idx)<5 else 'z') and m.group(1).islower(): idx[m.group(1).lower()]=i
            stem_l=lines[:idx['a']] if 'a' in idx else lines
            alts=[]
            trailing=[]
            if len(idx)==5:
                keys='abcde'
                for k,key in enumerate(keys):
                    a=idx[key]; b=idx[keys[k+1]] if k<4 else len(lines)
                    seg=lines[a:b]
                    if key=='e':
                        # corta no primeiro parágrafo em branco (resto é texto-base da questão seguinte)
                        cut=next((i for i,l in enumerate(seg) if not l.strip() and i>0),len(seg))
                        trailing=[l for l in seg[cut:] if l.strip()]; seg=seg[:cut]
                    txt=' '.join(l.strip() for l in seg if l.strip())
                    txt=re.sub(r'^[a-e]\)\s*','',txt)
                    alts.append({'key':key.upper(),'text':txt})
            stem=re.sub(r'\s+',' ',' '.join(l.strip() for l in stem_l if l.strip()))
            stem=re.sub(r'\(\s+\)','( )',stem)
            if pre: stem=re.sub(r'\s+',' ',pre)+' '+stem
            pre=' '.join(trailing)
            gk=gd.get(n)
            gab=None if (gk is None or '*' in gk or gk in('-','—','X')) else gk
            notas=[]; q='ok'
            if len(alts)!=5: q='revisar'; notas.append('Alternativas não lidas (imagem?): conferir.')
            if not gab: q='revisar'; notas.append('Questão anulada ou sem gabarito.')
            if re.search(r'figura|imagem|gráfico|tabela|mapa|tirinha|charge|ilustra|obras',stem,re.I): notas.append('Pode depender de figura.'); 
            fig=bool(re.search(r'figura|imagem|gráfico|tabela|mapa|tirinha|charge|ilustra|relacione as imagens',stem,re.I)) or len(alts)!=5
            if fig and q=='ok': q='revisar'
            disc=DISC.get(nome,nome.lower())
            out.write(json.dumps(dict(edicao_id=f'unicentro-{ano}-{sem}',instituicao='Unicentro',exam=f'Unicentro {ano} · Vestibular',ano=ano,fase=None,numero=(n if disc not in('ingles','espanhol') else n),disciplina=disc,titulo=stem[:70],enunciado=stem,alternativas=alts,gabarito=gab,url_prova=f'{BASE}/provas/provas_{y}.pdf',url_gabarito=f'{BASE}/gabaritos/gabarito_{y}.pdf',pagina=None,versao=nome.title(),tem_figura=fig,qualidade=q,notas=' '.join(notas)),ensure_ascii=False)+'\n')
            n_tot+=1
    print(y,n_tot)
