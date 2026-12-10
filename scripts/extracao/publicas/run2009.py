import sys,glob; sys.path.insert(0,'/tmp/w/scripts')
from enem import *
B=BASE
def f(p): return B+'/'+p
CUT=re.compile(r'\s*(?:\b(?:CH|CN|LC|MT)\s*[-–•]\s*\d.?\s*dia|LINGUAGENS, CÓDIGOS|CIÊNCIAS (?:HUMANAS|DA NATUREZA)|MATEMÁTICA E SUAS|Questões de \d+|\*[A-Z0-9]{4,}\*|ENEM\s*\d{4}|Caderno \d+ - ).*$',re.S)
def post(x):
    for a in x['alternativas']: a['text']=CUT.sub('',a['text']).strip()
    if x['qualidade']=='ok' and (any(len(a['text'])==0 or len(a['text'])>450 for a in x['alternativas']) or len(x['enunciado'])>6000):
        x['qualidade']='revisar'; x['notas']=(x['notas']+' Alternativas com texto suspeito: conferir.').strip()
E={
2009:[(1,'2009/prova_dia1_caderno1_azul.pdf','2009/gabarito_gabarito_dia1.pdf','Azul'),(2,'2009/prova_dia2_caderno5_amarelo.pdf','2009/gabarito_gabarito_dia2.pdf','Amarelo')],
2010:[(1,'2010/prova_dia1_caderno1_azul_com_gab.pdf','2010/prova_dia1_caderno1_azul_com_gab.pdf','Azul'),(2,'2010/prova_dia2_caderno6_cinza_com_gab.pdf','2010/prova_dia2_caderno6_cinza_com_gab.pdf','Cinza')],
2011:[(1,'2011/prova_dia1_caderno1_azul.pdf','2011/gabarito_01_AZUL_GABARITO.pdf','Azul'),(2,'2011/prova_dia2_caderno7_azul.pdf','2011/gabarito_07_AZUL_GABARITO.pdf','Azul')],
2012:[(1,'2012/prova_dia1_caderno1_azul.pdf','2012/gabarito_dia1_azul.pdf','Azul'),(2,'2012/prova_dia2_caderno5_amarelo.pdf','2012/gabarito_dia2_amarelo.pdf','Amarelo')],
2013:[(1,'2013/prova_dia1_caderno1_azul.pdf','2013/gabarito_dia1_azul.pdf','Azul'),(2,'2013/prova_dia2_caderno5_amarelo.pdf','2013/gabarito_dia2_amarelo.pdf','Amarelo')],
2014:[(1,'2014/prova_2014_PV_impresso_D1_CD1.pdf','2014/gabarito_CADERNO_1_AZUL_SABADO.pdf','Azul'),(2,'2014/prova_2014_PV_impresso_D2_CD5.pdf','2014/gabarito_CADERNO_5_AMARELO_DOMINGO.pdf','Amarelo')],
2015:[(1,'2015/prova_2015_PV_impresso_D1_CD1.pdf','2015/gabarito_CADERNO_1_AZUL_SABADO.pdf','Azul'),(2,'2015/prova_2015_PV_impresso_D2_CD7.pdf','2015/gabarito_CADERNO_7_AZUL_DOMINGO.pdf','Azul')],
2016:[(1,'2016/prova_2016_PV_impresso_D1_CD1.pdf','2016/gabarito_GAB_ENEM_2016_DIA_1_01_AZUL.pdf','Azul'),(2,'2016/prova_2016_PV_impresso_D2_CD5.pdf','2016/gabarito_GAB_ENEM_2016_DIA_2_05_AMARELO_2.pdf','Amarelo')],
2017:[(1,'2017/prova_2017_PV_impresso_D1_CD1.pdf','2017/gabarito_cad_1_gabarito_azul_5112017.pdf','Azul'),(2,'2017/prova_2017_PV_impresso_D2_CD5.pdf','2017/gabarito_cad_5_gabarito_amarelo_12112017.pdf','Amarelo')],
2018:[(1,'2018/prova_1DIA_01_AZUL_BAIXA.pdf','2018/gabarito_GAB_ENEM_2018_DIA_1_AZUL.pdf','Azul'),(2,'2018/prova_2DIA_07_AZUL_BAIXA.pdf','2018/gabarito_GAB_ENEM_2018_DIA_2_AZUL.pdf','Azul')],
2019:[(1,'2019/prova_caderno_de_questoes_1_dia_caderno_1_azul_aplicacao_regular.pdf','2019/gabarito_gabarito_1_dia_caderno_1_azul_aplicacao_regular.pdf','Azul'),(2,'2019/prova_caderno_de_questoes_2_dia_caderno_7_azul_aplicacao_regular.pdf','2019/gabarito_gabarito_2_dia_caderno_7_azul_aplicacao_regular.pdf','Azul')],
}
for y,c1,c2 in [(2020,'D1_CD1','D2_CD5'),(2021,'D1_CD1','D2_CD5'),(2022,'D1_CD1','D2_CD5'),(2023,'D1_CD1','D2_CD5'),(2024,'D1_CD1','D2_CD6'),(2025,'D1_CD1','D2_CD7')]:
    E[y]=[(1,f'prova_{y}_PV_impresso_{c1}.pdf',f'prova_{y}_GB_impresso_{c1}.pdf','Azul' if y<2024 else 'Azul'),(2,f'prova_{y}_PV_impresso_{c2}.pdf',f'prova_{y}_GB_impresso_{c2}.pdf','Azul')]
sel=[int(a) for a in sys.argv[1:]] or sorted(E)
os.makedirs('/tmp/w/out',exist_ok=True)
with open('/tmp/w/out/enem_2009.jsonl','w') as out:
  for y in sel:
    for dia,p,g,cad in E[y]:
        if y==2009:
            gab={}
            for ln in subprocess.run(['pdftotext','-layout',f(g),'-'],capture_output=True,text=True).stdout.split('\n'):
                m=re.match(r'^\s*(\d{1,3})\s+([A-E])(?:\s|$)',ln)
                if m: gab[(int(m.group(1)),None)]=m.group(2)
        else: gab=parse_gab(f(g))
        up=f'{URLS}/provas/{y}/{os.path.basename(p)}'; ug=f'{URLS}/gabaritos/{y}/{os.path.basename(g)}'
        r=parse_prova(f(p),y,dia,'',up,ug,gab,cad)
        for x in r:
            post(x); out.write(json.dumps(x,ensure_ascii=False)+'\n')
        c=collections.Counter(x['qualidade'] for x in r)
        print(y,dia,'gab',len(gab),'q',len(r),dict(c),flush=True)
