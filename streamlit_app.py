import csv
import io
import re

import pandas as pd
import pymupdf
import streamlit as st
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


st.set_page_config(page_title="FormatFlow", page_icon="F", layout="wide")


def clean_name(value):
    name = re.sub(r"[^0-9A-Za-z]+", " ", str(value)).strip().title()
    return name or "Column"


def clean_csv(raw, dedupe, remove_empty):
    text = raw.decode("utf-8-sig", errors="replace")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
        separator = dialect.delimiter
    except csv.Error:
        separator = ","

    df = pd.read_csv(io.StringIO(text), sep=separator)
    df.columns = [clean_name(column) for column in df.columns]
    df = df.loc[:, ~df.columns.duplicated(keep="first")]
    df = df.replace(r"^\s*$", pd.NA, regex=True)
    df = df.apply(lambda column: column.map(lambda value: value.strip() if isinstance(value, str) else value))
    df = df.dropna(axis=1, how="all")
    if remove_empty:
        df = df.dropna(how="all")
    if dedupe:
        df = df.drop_duplicates()
    return df.reset_index(drop=True)


def pdf_rows(text):
    rows = []
    for line in text.splitlines():
        line = " ".join(line.strip().split())
        if not line:
            continue
        parts = [part.strip() for part in re.split(r"\s{2,}|\t|\|", line) if part.strip()]
        rows.append(parts or [line])
    return rows


def make_pdf_report(title, rows):
    out = io.BytesIO()
    document = SimpleDocTemplate(
        out,
        pagesize=A4,
        rightMargin=15 * mm,
        leftMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm,
    )
    styles = getSampleStyleSheet()
    story = [Paragraph(title, styles["Title"]), Spacer(1, 5 * mm)]
    if rows:
        column_count = max(len(row) for row in rows)
        normalized_rows = [row + [""] * (column_count - len(row)) for row in rows[:200]]
        width = 180 * mm / column_count
        table = Table(
            [[Paragraph(str(cell)[:500], styles["BodyText"]) for cell in row] for row in normalized_rows],
            colWidths=[width] * column_count,
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#5468e8")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f6fa")]),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(table)
    document.build(story)
    return out.getvalue()


st.markdown(
    """
    <style>
    .block-container {max-width: 1100px; padding-top: 3rem;}
    h1 {letter-spacing: -1px;}
    .subtle {color: #68738a; font-size: 1.05rem;}
    </style>
    """,
    unsafe_allow_html=True,
)

st.title("FormatFlow")
st.markdown("### Turn messy files into clean reports")
st.markdown('<p class="subtle">Upload a CSV or PDF. FormatFlow cleans, structures, and formats it for you.</p>', unsafe_allow_html=True)

left, right = st.columns([1.35, 1], gap="large")
with left:
    uploaded = st.file_uploader("Upload a CSV or PDF", type=["csv", "pdf"])
    dedupe = st.checkbox("Remove duplicate rows", value=True)
    remove_empty = st.checkbox("Remove empty rows", value=True)

    if uploaded:
        if uploaded.size > 10 * 1024 * 1024:
            st.error("File exceeds 10 MB")
        elif uploaded.name.lower().endswith(".csv"):
            try:
                df = clean_csv(uploaded.getvalue(), dedupe, remove_empty)
                if df.empty:
                    st.error("No data rows found")
                else:
                    st.success(f"Cleaned {len(df)} rows and {len(df.columns)} columns.")
                    st.dataframe(df, use_container_width=True)
                    output = df.to_csv(index=False).encode("utf-8")
                    st.download_button(
                        "Download clean CSV",
                        output,
                        file_name=f"{uploaded.name.rsplit('.', 1)[0]}-clean.csv",
                        mime="text/csv",
                    )
            except Exception as exc:
                st.error(f"Could not parse CSV: {exc}")
        else:
            try:
                document = pymupdf.open(stream=uploaded.getvalue(), filetype="pdf")
                text = "\n".join(page.get_text() for page in document)
                document.close()
                if not text.strip():
                    st.error("No readable text found in this PDF")
                else:
                    title = f"{uploaded.name.rsplit('.', 1)[0]} — Clean Report"
                    output = make_pdf_report(title, pdf_rows(text))
                    st.success("PDF text extracted and formatted.")
                    st.download_button(
                        "Download formatted PDF",
                        output,
                        file_name=f"{uploaded.name.rsplit('.', 1)[0]}-report.pdf",
                        mime="application/pdf",
                    )
            except Exception as exc:
                st.error(f"Could not read PDF: {exc}")

with right:
    st.markdown("#### What you get")
    st.markdown(
        """
        **01 — Normalized data**  
        Consistent headers and trimmed values.

        **02 — Cleaner records**  
        Empty and duplicate records removed.

        **03 — Ready to download**  
        Clean CSV or presentation-ready PDF.
        """
    )
