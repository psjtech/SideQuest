import html
import os
import re
import subprocess

SRS_DIR = os.path.dirname(os.path.abspath(__file__))
SWE_DIR = os.path.dirname(SRS_DIR)
SRS_MD = os.path.join(SRS_DIR, "SRS.md")
OUT_HTML = os.path.join(SRS_DIR, "SRS-printable.html")
OUT_PDF = os.path.join(SWE_DIR, "SWE_2627_019.pdf")
CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def inline_fmt(text: str) -> str:
    parts = re.split(r"(<br\s*/?>)", text)
    out = []
    for p in parts:
        if re.fullmatch(r"<br\s*/?>", p):
            out.append("<br>")
            continue
        s = html.escape(p)
        s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
        s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
        out.append(s)
    return "".join(out)


def load_svg(filename: str) -> str:
    path = os.path.join(SRS_DIR, filename)
    with open(path, "r", encoding="utf-8") as f:
        svg = f.read()
    svg = re.sub(r'\s+width="[^"]+"', "", svg, count=1)
    svg = re.sub(r'\s+height="[^"]+"', "", svg, count=1)
    return svg


def md_to_html_body(md_text: str) -> str:
    lines = md_text.splitlines()
    start_idx = 0
    for i, line in enumerate(lines):
        if line.strip() == "---":
            start_idx = i + 1
            break

    lines = lines[start_idx:]
    html_parts = []
    i = 0
    n = len(lines)

    while i < n:
        stripped = lines[i].rstrip().strip()
        if not stripped or stripped == "---":
            i += 1
            continue

        m_img = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", stripped)
        if m_img:
            alt, src = m_img.group(1), m_img.group(2)
            svg_code = load_svg(src)
            cls_fig = "diagram-figure diagram-uc" if "UseCase" in src else "diagram-figure"
            html_parts.append(
                f'<figure class="{cls_fig}"><div class="svg-wrap">{svg_code}</div>'
                f'<figcaption>{html.escape(alt)}</figcaption></figure>'
            )
            i += 1
            continue

        if stripped.startswith("## "):
            title = stripped[3:].strip()
            cls = ' class="chapter-start"' if title.startswith("Chapter ") else ""
            html_parts.append(f"<h2{cls}>{inline_fmt(title)}</h2>")
            i += 1
            continue
        if stripped.startswith("### "):
            html_parts.append(f"<h3>{inline_fmt(stripped[4:].strip())}</h3>")
            i += 1
            continue
        if stripped.startswith("#### "):
            html_parts.append(f"<h4>{inline_fmt(stripped[5:].strip())}</h4>")
            i += 1
            continue

        if stripped.startswith("|") and i + 1 < n and re.match(r"^\|[\s|:-]+\|$", lines[i + 1].strip()):
            headers = [c.strip() for c in stripped.strip("|").split("|")]
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            tbl = ["<table><thead><tr>"]
            for h in headers:
                tbl.append(f"<th>{inline_fmt(h)}</th>")
            tbl.append("</tr></thead><tbody>")
            for r in rows:
                tbl.append("<tr>")
                for c in r:
                    tbl.append(f"<td>{inline_fmt(c)}</td>")
                tbl.append("</tr>")
            tbl.append("</tbody></table>")
            html_parts.append("".join(tbl))
            continue

        if stripped.startswith("- "):
            items = []
            while i < n and lines[i].strip().startswith("- "):
                items.append(f"<li>{inline_fmt(lines[i].strip()[2:])}</li>")
                i += 1
            html_parts.append("<ul>" + "".join(items) + "</ul>")
            continue

        if re.match(r"^\d+\.\s+", stripped):
            items = []
            while i < n and re.match(r"^\d+\.\s+", lines[i].strip()):
                item_text = re.sub(r"^\d+\.\s+", "", lines[i].strip())
                sub_items = []
                i += 1
                while i < n and re.match(r"^\s{2,}-\s+", lines[i]):
                    sub_items.append(f"<li>{inline_fmt(lines[i].strip()[2:])}</li>")
                    i += 1
                sub_html = f"<ul>{''.join(sub_items)}</ul>" if sub_items else ""
                items.append(f"<li>{inline_fmt(item_text)}{sub_html}</li>")
            html_parts.append("<ol>" + "".join(items) + "</ol>")
            continue

        para_lines = [stripped]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if (
                not nxt
                or nxt == "---"
                or nxt.startswith("#")
                or nxt.startswith("|")
                or nxt.startswith("- ")
                or re.match(r"^\d+\.\s+", nxt)
                or re.match(r"^!\[", nxt)
            ):
                break
            para_lines.append(nxt)
            i += 1
        html_parts.append(f"<p>{inline_fmt(' '.join(para_lines))}</p>")

    return "\n".join(html_parts)


def main():
    with open(SRS_MD, "r", encoding="utf-8") as f:
        md_text = f.read()

    body_html = md_to_html_body(md_text)

    full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>SideQuest — Software Requirements Specification (Group 2627_019)</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 18mm 16mm 18mm 16mm;
    @top-left {{
      content: "SideQuest · Software Requirements Specification";
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8.5pt;
      color: #64748b;
    }}
    @top-right {{
      content: "Group 2627_019 · A.A. 2026–2027";
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8.5pt;
      color: #64748b;
    }}
    @bottom-left {{
      content: "Università degli Studi di Napoli Federico II · INGSW & TECWEB";
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8.5pt;
      color: #64748b;
    }}
    @bottom-right {{
      content: "Page " counter(page) " of " counter(pages);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8.5pt;
      color: #475569;
      font-weight: 600;
    }}
  }}
  @page :first {{
    @top-left {{ content: none; }}
    @top-right {{ content: none; }}
    @bottom-left {{ content: none; }}
    @bottom-right {{ content: none; }}
  }}
  * {{ box-sizing: border-box; }}
  body {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    font-size: 10pt;
    line-height: 1.48;
    color: #1e293b;
    margin: 0;
  }}
  .cover {{
    min-height: 252mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18mm 10mm 12mm 10mm;
    border-left: 6px solid #1e3a8a;
    page-break-after: always;
  }}
  .cover-uni {{ font-size: 11pt; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #1e3a8a; }}
  .cover-dept {{ font-size: 9.5pt; color: #475569; margin-top: 4px; }}
  .cover-main {{ margin-top: 22mm; margin-bottom: auto; }}
  .cover-badge {{
    display: inline-block; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;
    padding: 4px 10px; border-radius: 999px; font-size: 9pt; font-weight: 700; margin-bottom: 14px;
  }}
  .cover-title {{ font-size: 32pt; font-weight: 800; color: #0f172a; margin: 0 0 8px 0; line-height: 1.1; }}
  .cover-subtitle {{ font-size: 16pt; font-weight: 600; color: #334155; margin: 0 0 22px 0; }}
  .meta-card {{ background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 18px; margin-top: 18px; }}
  .meta-row {{ display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 9.8pt; }}
  .meta-row:last-child {{ border-bottom: none; }}
  .meta-k {{ font-weight: 700; color: #334155; }}
  .meta-v {{ color: #0f172a; text-align: right; max-width: 65%; }}
  .cover-toc {{ margin-top: 18mm; border-top: 1px solid #cbd5e1; padding-top: 12px; }}
  .cover-toc h3 {{ margin: 0 0 8px 0; font-size: 10.5pt; color: #0f172a; }}
  .cover-toc ul {{ margin: 0; padding-left: 18px; color: #475569; font-size: 9.5pt; }}
  .cover-footer {{ font-size: 9pt; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }}

  h2 {{ font-size: 15pt; font-weight: 800; color: #0f172a; border-bottom: 2px solid #1e3a8a; padding-bottom: 4px; margin: 18px 0 10px 0; break-after: avoid; }}
  h2.chapter-start {{ page-break-before: always; margin-top: 0; }}
  h2.chapter-start:first-of-type {{ page-break-before: auto; }}
  h3 {{ font-size: 11.5pt; font-weight: 700; color: #1e3a8a; margin: 14px 0 6px 0; break-after: avoid; }}
  h4 {{ font-size: 10.2pt; font-weight: 700; color: #0f172a; margin: 10px 0 4px 0; break-after: avoid; }}
  p {{ margin: 0 0 8px 0; }}
  ul, ol {{ margin: 4px 0 10px 0; padding-left: 20px; }}
  li {{ margin-bottom: 4px; }}
  code {{ font-family: "SFMono-Regular", Menlo, Consolas, monospace; font-size: 8.8pt; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; color: #0f172a; }}
  table {{ width: 100%; border-collapse: collapse; margin: 8px 0 14px 0; font-size: 9pt; }}
  thead {{ display: table-header-group; }}
  tr {{ break-inside: avoid; }}
  th {{ background: #1e3a8a; color: #ffffff; font-weight: 700; text-align: left; padding: 6px 8px; border: 1px solid #1e3a8a; }}
  td {{ padding: 6px 8px; border: 1px solid #cbd5e1; vertical-align: top; }}
  tbody tr:nth-child(even) td {{ background: #f8fafc; }}
  .diagram-figure {{ margin: 10px 0 14px 0; text-align: center; break-inside: avoid; }}
  .svg-wrap svg {{ width: 100%; height: auto; max-height: 215mm; border: 1px solid #e2e8f0; border-radius: 6px; }}
  .diagram-uc .svg-wrap svg {{ max-height: 96mm; width: auto; max-width: 100%; }}
  figcaption {{ font-size: 8.8pt; color: #475569; margin-top: 6px; font-style: italic; }}
</style>
</head>
<body>
  <section class="cover">
    <div>
      <div class="cover-uni">Università degli Studi di Napoli Federico II</div>
      <div class="cover-dept">Three-Year Degree Course in Computer Science · Software Engineering (INGSW) &amp; Web Technologies (TECWEB) — Channel 1</div>
    </div>
    <div class="cover-main">
      <div class="cover-badge">Academic Year 2026–2027 · Early Delivery Milestone</div>
      <h1 class="cover-title">SideQuest</h1>
      <div class="cover-subtitle">Software Requirements Specification (SRS)</div>
      <div class="meta-card">
        <div class="meta-row"><span class="meta-k">Group Identifier</span><span class="meta-v"><code>2627_019</code></span></div>
        <div class="meta-row"><span class="meta-k">Project Modality</span><span class="meta-v">Integrated Project (TECWEB + INGSW)</span></div>
        <div class="meta-row"><span class="meta-k">Group Size &amp; Route</span><span class="meta-v">1 Student · Early Delivery Route (subject to prior instructor authorization)</span></div>
        <div class="meta-row"><span class="meta-k">Assigned Scope</span><span class="meta-v">Common Functional Core (<code>R01–R06</code>)</span></div>
        <div class="meta-row"><span class="meta-k">Deliverable Deadline</span><span class="meta-v">Friday, December 4, 2026</span></div>
      </div>
      <div class="cover-toc">
        <h3>Contents</h3>
        <ul>
          <li><strong>Chapter 1:</strong> Introduction, Scope, and System Objectives</li>
          <li><strong>Chapter 2:</strong> Domain Glossary</li>
          <li><strong>Chapter 3:</strong> Target Users and Personas</li>
          <li><strong>Chapter 4:</strong> Functional, Non-Functional, Domain Rules &amp; Documented Assumptions</li>
          <li><strong>Chapter 5:</strong> UML Use Case Model &amp; Requirement Traceability</li>
          <li><strong>Chapter 6:</strong> Detailed Cockburn Use Cases &amp; Visual UI Rapid-Prototyping Mockups</li>
        </ul>
      </div>
    </div>
    <div class="cover-footer">
      Prepared in accordance with <em>Project SideQuest — General Rules and Specific Requirements (A.A. 2026–2027)</em>, Appendices A, B, and C.
    </div>
  </section>
  {body_html}
</body>
</html>
"""

    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(full_html)

    cmd = [
        CHROME_BIN,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--user-data-dir=/tmp/chrome_srs_prof",
        "--no-pdf-header-footer",
        f"--print-to-pdf={OUT_PDF}",
        f"file://{OUT_HTML}",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    subprocess.run(["rm", "-rf", "/tmp/chrome_srs_prof"], check=False)
    if res.returncode != 0:
        raise RuntimeError(f"Chrome failed: {res.stderr}")
    print(f"Generated {OUT_PDF} ({os.path.getsize(OUT_PDF)} bytes)")


if __name__ == "__main__":
    main()
