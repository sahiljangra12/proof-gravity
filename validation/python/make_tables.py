"""Invented tables of test results for ProofGravity. SciPy, which the engine does not use, sets every P-value and every label.
python3 validation/python/make_tables.py [--check]"""
import json, pathlib, random, sys
from scipy import stats
R=random.Random(20270101); OUT=pathlib.Path(__file__).resolve().parents[1]/"fixtures/tables.json"
def p_of(k,x,a,b): return {"t":lambda:2*stats.t.sf(abs(x),a),"z":lambda:2*stats.norm.sf(abs(x)),"F":lambda:stats.f.sf(x,a,b),"chi2":lambda:stats.chi2.sf(x,a),"r":lambda:2*stats.t.sf(abs(x)*(a/(1-x*x))**.5,a)}[k]()
def one(k,err):
    while True:
        a,b=R.randint(8,300),R.randint(20,400)
        if k in("F","chi2"): a=R.randint(1,6)
        x={"t":lambda:R.uniform(-4,4),"z":lambda:R.uniform(-4,4),"F":lambda:R.uniform(.2,9),"chi2":lambda:R.uniform(.3,18),"r":lambda:R.uniform(-.6,.6)}[k](); x=round(x,2); p=p_of(k,x,a,b)
        if not .002<p<.985: continue
        q=p
        if err:  # far enough from every value the rounding of the statistic allows, two-sided or one-sided
            q=R.uniform(.002,.99); h=.005; lohi=[p_of(k,x+d,a,b) for d in(-h,h)]; bad=[v for w in lohi for v in(w,w/2,min(1,2*w))]
            if any(abs(q-v)<.02+.1*v for v in bad) or min(lohi)-.02<q<max(lohi)+.02: continue
        return dict(k=k,x=x,a=a,b=b,p=round(q,3))
n=lambda v,d:f"{v:.{d}f}"; HEAD=dict(t="t",z="z",F="F",chi2="χ²",r="r")
def table(i):
    k=R.choice(list(HEAD)); err=[R.random()<.3 for _ in range(R.randint(2,6))]; rows=[one(k,e) for e in err]; fmt=("tab","pipe","latex","comma")[i%4]
    df=lambda r:[] if k=="z" else [str(r["a"]),str(r["b"])] if k=="F" else [str(r["a"])]; cols=["Outcome"]+([] if k=="z" else ["df1","df2"] if k=="F" else ["df"])+[HEAD[k],"p"]; order=list(range(1,len(cols))); R.shuffle(order); order=[0]+order
    ps=lambda r:n(r["p"],3) if i%3 else n(r["p"],3)[1:]; body=[[f"Outcome {j+1}"]+df(r)+[n(r["x"],2),ps(r)] for j,r in enumerate(rows)]; g=[[c[o] for o in order] for c in [cols]+body]
    if fmt=="comma": g=[g[0]]+[[c if q==0 else c.replace(".",",") for q,c in enumerate(r)] for r in g[1:]]
    if fmt=="latex": t="\\begin{table}\\caption{Results}\\begin{tabular}{lrrr}\\toprule\n"+"\n\\midrule\n".join(" & ".join("$\\chi^2$" if c=="χ²" else c for c in r)+" \\\\" for r in g)+"\n\\bottomrule\\end{tabular}\\end{table}"
    elif fmt=="pipe": t=f"Table {i+1}. Results\n\n"+"\n".join("| "+" | ".join(r)+" |"+("\n|"+"---|"*len(r) if j==0 else "") for j,r in enumerate(g))
    else: t=f"Table {i+1}. Results\n"+"\n".join("\t".join(r) for r in g)
    return dict(id=f"T{i+1:03d}",format=fmt,kind=k,text=t,errors=[int(e) for e in err])
d=[table(i) for i in range(240)]; s=json.dumps(d,ensure_ascii=False,indent=0)
if "--check" in sys.argv: sys.exit(0 if OUT.read_text()==s else "tables.json is out of date")
OUT.write_text(s); print(len(d),"tables,",sum(len(x["errors"]) for x in d),"tests,",sum(sum(x["errors"]) for x in d),"with an error")
