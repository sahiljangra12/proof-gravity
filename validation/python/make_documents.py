"""Test documents written by reportlab, python-docx, openpyxl and pyarrow, so the readers are tested on files we did not write ourselves."""
import pathlib, sys
import pandas as pd
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet
from docx import Document
root = pathlib.Path(__file__).parents[2]; out = root / "validation" / "fixtures" / "documents"; out.mkdir(parents=True, exist_ok=True); text = (root / "examples" / "sample-paper.txt").read_text()
st = getSampleStyleSheet(); heads = {"Abstract", "1. Introduction", "2. Methods", "3. Results", "4. Discussion", "Funding", "References"}
def pdf(name, two=False):
    s = []; esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace("χ²", "chi2")
    for i, l in enumerate(text.split("\n")):
        if not l.strip(): s.append(Spacer(1, 8)); continue
        if l == "3. Results": s.append(PageBreak())
        s.append(Paragraph(esc(l), st["Title"] if i == 0 else st["Heading2"] if l in heads else st["BodyText"]))
    SimpleDocTemplate(str(out / name), pagesize=A4, title="Demonstration", invariant=1).build(s)
pdf("sample-paper.pdf")
from reportlab.pdfgen import canvas
c = canvas.Canvas(str(out / "scan-like.pdf"), pagesize=A4, invariant=1); c.rect(80, 200, 300, 400, fill=1); c.showPage(); c.save()
d = Document()
for i, l in enumerate(text.split("\n")):
    if l.strip(): d.add_heading(l, 1) if l in heads else d.add_paragraph(l)
d.save(out / "sample-paper.docx")
df = pd.read_csv(root / "examples" / "sample-data.csv", parse_dates=[]); x = df.copy(); x["d"] = pd.Timestamp("2026-03-04")
with pd.ExcelWriter(out / "sample-data.xlsx") as w: x.to_excel(w, index=False, sheet_name="Main"); pd.DataFrame({"a": [1, 2], "b": ["=1+1", "x"]}).to_excel(w, index=False, sheet_name="Second")
df.to_parquet(out / "sample-data.parquet", compression="snappy"); print(sorted(p.name for p in out.iterdir()))

# One short paper with the same two results in a sentence and in a table, saved by five different programs.
from reportlab.platypus import Table, TableStyle
import shutil, subprocess, tempfile
L = [["Outcome", "df", "t", "p"], ["First group", "28", "2.10", ".045"], ["Second group", "28", "0.50", ".003"]]
T1, P1 = "Two groups, two tests (invented example)", "We used two-sided tests. In the first group, t(28) = 2.10, p = .045. In the second group, t(28) = 0.50, p = .003."; CAP = "Table 1. Two-sided t tests"
s = [Paragraph(T1, st["Title"]), Paragraph("Results", st["Heading2"]), Paragraph(P1, st["BodyText"]), Spacer(1, 12), Paragraph(CAP, st["BodyText"]), Table(L, colWidths=[140, 50, 50, 50], style=TableStyle([("LINEABOVE", (0, 0), (-1, 0), .8, "black"), ("LINEBELOW", (0, 0), (-1, 0), .5, "black"), ("ALIGN", (1, 0), (-1, -1), "RIGHT")]))]
SimpleDocTemplate(str(out / "table-paper.pdf"), pagesize=A4, title="Demonstration", invariant=1).build(s)
d = Document(); d.add_heading(T1, 0); d.add_heading("Results", 1); d.add_paragraph(P1); d.add_paragraph(CAP); t = d.add_table(rows=0, cols=4)
for r in L:
    for c, v in zip(t.add_row().cells, r): c.text = v
d.save(out / "table-paper.docx")
(out / "table-paper.html").write_text(f"<!doctype html><title>x</title><script>document.title='ran'</script><h1>{T1}</h1><h2>Results</h2><p>{P1}</p><table><caption>{CAP}</caption>" + "".join("<tr>" + "".join(f"<{k}>{v}</{k}>" for v in r) + "</tr>" for k, r in zip(("th", "td", "td"), L)) + "</table>")
tex = "\\documentclass{article}\n\\title{" + T1 + "}\n\\begin{document}\\maketitle\n\\section{Results}\n" + P1.replace("t(28)", "$t(28)$") + "\n\\begin{table}[h]\\centering\n\\caption{Two-sided t tests}\n\\begin{tabular}{lrrr}\n\\hline\nOutcome & $df$ & $t$ & $p$ \\\\\n\\hline\n" + "\n".join(" & ".join(r) + " \\\\" for r in L[1:]) + "\n\\hline\n\\end{tabular}\n\\end{table}\n\\end{document}\n"
(out / "table-paper.tex").write_text(tex); (out / "table-paper.txt").write_text("\n".join([T1, "", "Results", "", P1, "", CAP] + ["\t".join(r) for r in L]) + "\n")
if shutil.which("pdflatex"):
    with tempfile.TemporaryDirectory() as w: pathlib.Path(w, "a.tex").write_text("\\pdfinfoomitdate=1\\pdftrailerid{}" + tex); subprocess.run(["pdflatex", "-interaction=batchmode", "a.tex"], cwd=w, check=True, stdout=subprocess.DEVNULL); shutil.copy(pathlib.Path(w, "a.pdf"), out / "table-paper-latex.pdf")
