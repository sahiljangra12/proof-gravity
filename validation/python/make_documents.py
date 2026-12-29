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
