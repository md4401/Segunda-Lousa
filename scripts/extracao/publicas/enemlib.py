import re, subprocess, json
def pageinfo(pdf):
    o=subprocess.run(['pdfinfo','-f','1','-l','1',pdf],capture_output=True,text=True).stdout
    pages=int(re.search(r'Pages:\s+(\d+)',o).group(1)); w=re.search(r'Page.*size:\s+([\d.]+) x ([\d.]+)',o)
    return pages,float(w.group(1)),float(w.group(2))
def coltext(pdf):
    pages,w,h=pageinfo(pdf); out=[]
    for p in range(1,pages+1):
        cols=[]
        for x in (0,w/2):
            t=subprocess.run(['pdftotext','-f',str(p),'-l',str(p),'-x',str(int(x)),'-y','0','-W',str(int(w/2)),'-H',str(int(h)),pdf,'-'],capture_output=True,text=True).stdout
            cols.append(t)
        out.append(cols)
    return out
def fulltext(pdf):
    # esquerda e direita por página, em sequência
    return "\n".join(c for pg in coltext(pdf) for c in pg)
