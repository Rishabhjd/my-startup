import csv
import io
import re
from pathlib import PurePath

import pymupdf
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import HTMLResponse, StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


app = FastAPI(title="FormatFlow")


PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FormatFlow - File Converter</title>
<style>
:root{--ink:#172033;--muted:#68738a;--blue:#5468e8;--bg:#f6f7fb;--border:#e6e8ef}*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,Segoe UI,Arial,sans-serif}
header{height:68px;background:white;border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 7%}
.brand{font-weight:800;font-size:20px}.brand i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--blue);margin-right:8px}
main{max-width:1050px;margin:54px auto;padding:0 24px}.hero{text-align:center;margin-bottom:38px}.hero h1{font-size:42px;margin:0 0 12px}.hero p{color:var(--muted);font-size:18px;margin:0}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.card{background:white;border:1px solid var(--border);border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(31,38,66,.05)}
h2{font-size:21px;margin:0 0 6px}.sub{color:var(--muted);font-size:14px;margin:0 0 22px}
.drop{border:1.5px dashed #cfd4e2;border-radius:12px;padding:34px 20px;text-align:center;background:#fbfbfd}.drop input{display:block;margin:16px auto 0}.drop strong{display:block;margin-bottom:8px}
.options{display:flex;gap:10px;margin-top:18px}.options label{font-size:13px;color:var(--muted)}button{border:0;border-radius:9px;background:var(--blue);color:white;padding:12px 18px;font-weight:700;cursor:pointer;width:100%;margin-top:18px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:28px}.step{background:white;border:1px solid var(--border);border-radius:12px;padding:18px}.step b{color:var(--blue)}.step p{color:var(--muted);font-size:13px;line-height:1.5}
#status{margin-top:16px;color:var(--muted);font-size:14px}@media(max-width:760px){.grid,.steps{grid-template-columns:1fr}.hero h1{font-size:34px}}
</style></head><body>
<header><div class="brand"><i></i>FormatFlow</div></header>
<main><section class="hero"><h1>Turn messy files into clean reports</h1><p>Upload a CSV or PDF. We’ll clean, structure, and format it for you.</p></section>
<div class="grid"><section class="card"><h2>Upload a file</h2><p class="sub">CSV and PDF files up to 10 MB</p>
<form id="upload" enctype="multipart/form-data"><div class="drop"><strong>Choose a file</strong><span style="color:var(--muted);font-size:13px">or drag and drop it here</span><input name="file" type="file" accept=".csv,.pdf" required></div>
<div class="options"><label><input type="checkbox" name="dedupe" checked> Remove duplicate rows</label><label><input type="checkbox" name="empty" checked> Remove empty rows</label></div>
<button>Clean & format report</button></form><div id="status"></div></section>
<section class="card"><h2>What you get</h2><p class="sub">A concise, presentation-ready report</p>
<div class="steps"><div class="step"><b>01</b><p>Normalized headers and consistent values.</p></div><div class="step"><b>02</b><p>Empty and duplicate records removed.</p></div><div class="step"><b>03</b><p>Formatted report ready to download.</p></div></div></section></div></main>
<script>
const form=document.querySelector('#upload'),status=document.querySelector('#status');
form.addEventListener('submit',async e=>{e.preventDefault();const data=new FormData(form);status.textContent='Processing…';
try{const r=await fetch('/convert',{method:'POST',body:data});if(!r.ok)throw new Error(await r.text());const blob=await r.blob(),cd=r.headers.get('Content-Disposition')||'',m=cd.match(/filename=\"?([^\";]+)\"?/);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=m?m[1]: 'report.csv';a.click();URL.revokeObjectURL(a.href);status.textContent='Report ready — download started.'}catch(x){status.textContent='Error: '+x.message}});
</script></body></html>"""


@app.get("/", response_class=HTMLResponse)
def index():
    return PAGE


def clean_name(value):
    name = re.sub(r"[^0-9A-Za-z]+", " ", str(value)).strip().title()
    return name or "Column"


def clean_csv(raw: bytes, dedupe: bool, remove_empty: bool):
    text = raw.decode("utf-8-sig", errors="replace")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
        sep = dialect.delimiter
    except csv.Error:
        sep = ","
    df = pd.read_csv(io.StringIO(text), sep=sep)
    df.columns = [clean_name(c) for c in df.columns]
    df = df.loc[:, ~df.columns.duplicated(keep="first")]
    df = df.replace(r"^\s*$", pd.NA, regex=True)
    df = df.apply(lambda col: col.map(lambda x: x.strip() if isinstance(x, str) else x))
    df = df.dropna(axis=1, how="all")
    if remove_empty:
        df = df.dropna(how="all")
    if dedupe:
        df = df.drop_duplicates()
    df = df.reset_index(drop=True)
    return df


def pdf_rows(text):
    rows = []
    for line in text.splitlines():
        line = " ".join(line.strip().split())
        if not line:
            continue
        parts = [p.strip() for p in re.split(r"\s{2,}|\t|\|", line) if p.strip()]
        if len(parts) == 1:
            parts = [line]
        rows.append(parts)
    return rows


def make_pdf_report(title, rows):
    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, rightMargin=15*mm, leftMargin=15*mm, topMargin=15*mm, bottomMargin=15*mm)
    styles = getSampleStyleSheet()
    story = [Paragraph(title, styles["Title"]), Spacer(1, 5*mm)]
    if rows:
        column_count = max(len(r) for r in rows)
        width = 180*mm / max(1, column_count)
        normalized_rows = [r + [""] * (column_count - len(r)) for r in rows[:200]]
        table = Table([[Paragraph(str(c)[:500], styles["BodyText"]) for c in r] for r in normalized_rows], colWidths=[width] * column_count)
        table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#5468e8")),("TEXTCOLOR",(0,0),(-1,0),colors.white),
                                   ("GRID",(0,0),(-1,-1),0.25,colors.grey),("VALIGN",(0,0),(-1,-1),"TOP"),
                                   ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#f5f6fa")]),("PADDING",(0,0),(-1,-1),5)]))
        story.append(table)
    doc.build(story)
    out.seek(0)
    return out


@app.post("/convert")
async def convert(file: UploadFile = File(...), dedupe: bool = Form(False), empty: bool = Form(False)):
    if file.size is not None and file.size > 10 * 1024 * 1024:
        raise HTTPException(413, "File exceeds 10 MB")
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(413, "File exceeds 10 MB")
    suffix = PurePath(file.filename or "").suffix.lower()
    if suffix not in (".csv", ".pdf"):
        raise HTTPException(400, "Please upload a CSV or PDF file")
    if suffix == ".csv":
        try:
            df = clean_csv(raw, dedupe, empty)
        except Exception as exc:
            raise HTTPException(400, f"Could not parse CSV: {exc}") from exc
        if df.empty:
            raise HTTPException(400, "No data rows found")
        out = io.StringIO()
        df.to_csv(out, index=False)
        name = (PurePath(file.filename).stem or "report") + "-clean.csv"
        return StreamingResponse(io.BytesIO(out.getvalue().encode("utf-8")), media_type="text/csv",
                                 headers={"Content-Disposition": f'attachment; filename="{name}"'})

    try:
        document = pymupdf.open(stream=raw, filetype="pdf")
        text = "\n".join(page.get_text() for page in document)
        document.close()
    except Exception as exc:
        raise HTTPException(400, f"Could not read PDF: {exc}") from exc
    if not text.strip():
        raise HTTPException(400, "No readable text found in this PDF")
    report = make_pdf_report((PurePath(file.filename).stem or "PDF") + " — Clean Report", pdf_rows(text))
    name = (PurePath(file.filename).stem or "report") + "-report.pdf"
    return StreamingResponse(report, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{name}"'})
