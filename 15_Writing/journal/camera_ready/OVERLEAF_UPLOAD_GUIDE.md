# Camera-Ready Journal & Thesis Export Guide (Zero Internal Jargon)

All files in this folder (`15_Writing/journal/camera_ready/`) and `15_Writing/thesis/camera_ready/` are **100% clean, submission-ready academic prose** with **zero internal repository tags** (no `EXP0001`, `DS0001`, `DEC0001`, `KI0001`, `WR0001`, `CLAIM0001`, `GAP0001`, `EVAL0007`, `PP0001`, `SPLIT0001`, `Checklist`, or `Policy A.9`).

---

## Option 1: Instant Q1 Elsevier Journal PDF via Overleaf (Recommended)

1. Go to **https://www.overleaf.com** and log in.
2. Click **New Project** -> **Upload Project**.
3. Upload **`15_Writing/journal/camera_ready/overleaf_bundle.zip`** (pre-bundled with single-column `manuscript_elsevier.tex`, `references.bib` containing all 48 verified BibTeX entries including all five dataset citations, and all 15 vector `.pdf` figures inside `figures/`).
4. Verify the pre-populated 10-author and 6-affiliation frontmatter block in `manuscript_elsevier.tex` (lines 24–91).
5. Click **Recompile** -> click **Download PDF**!
   - *(Note: `manuscript_elsevier.tex` is configured in clean single-column layout `\documentclass[preprint,11pt,times,numafflabel]{elsarticle}` with `[H]` exact float placement so every table and figure appears immediately alongside its discussion with zero text overlaps.)*

---

## Option 2: Word `.docx` Export via Pandoc (Journal + Supplementary + Full Clean Thesis)

Install Pandoc once:
```powershell
winget install --id JohnMacFarlane.Pandoc -e
```
Restart terminal, then run:
```powershell
# 1. Clean Journal Manuscript (.docx)
pandoc 15_Writing/journal/camera_ready/manuscript_clean.md --resource-path=15_Writing/journal/camera_ready -o journal_manuscript_clean.docx

# 2. Clean Journal Supplementary (.docx)
pandoc 15_Writing/journal/camera_ready/supplementary_clean.md --resource-path=15_Writing/journal/camera_ready -o journal_supplementary_clean.docx

# 3. Clean Full Thesis (.docx)
pandoc 15_Writing/thesis/camera_ready/thesis_clean.md --resource-path=15_Writing/thesis/camera_ready --toc -o thesis_clean.docx
```
Open in Microsoft Word -> add your cover page -> **File -> Save As -> PDF**.
