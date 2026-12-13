<div align="center">

<img src="./app/icon.svg" alt="Docify Logo" width="88" />

# DOCIFY

**Hybrid Liquid-Glass PDF & Office Document Toolkit with On-Device Browser Processing & Containerized FastAPI Conversion Engine**

Built with a **Liquid Glass** refraction design system, 12 PDF and Office tools, client-side `pdf-lib` & `PDF.js` execution for zero-upload workflows, and a containerized Python FastAPI backend running **Ghostscript**, **LibreOffice**, and **pdf2docx** on Vercel Services.

### [Live Demo — Launch DOCIFY](https://docify-psi.vercel.app/)

[![Live Site](https://img.shields.io/badge/LIVE_DEMO-docify-10B981?style=for-the-badge&logo=vercel&logoColor=white)](https://docify-psi.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-16.5.1-060B14?style=for-the-badge&logo=nextdotjs&logoColor=38BDF8)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-060B14?style=for-the-badge&logo=react&logoColor=38BDF8)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-060B14?style=for-the-badge&logo=typescript&logoColor=38BDF8)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-060B14?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-060B14?style=for-the-badge&logo=fastapi&logoColor=10B981)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12-060B14?style=for-the-badge&logo=python&logoColor=FACC15)](https://www.python.org/)

Developed by **[Sagar Sengupta](https://github.com/Sagarsen2003)**

</div>

---

## Live Working Demo

> **Live Website:** https://docify-psi.vercel.app/  
> Captures taken directly from the live Vercel production deployment — showcasing the **12-Tool Liquid Glass Dashboard**, **Server-Backed Compression Workspace**, **Interactive On-Device PDF Editor**, **File Privacy & History Modal**, and **Mobile Responsive Experience** (`390×844`).

---

## Visual Showcase

### 1. Liquid-Glass Toolkit Dashboard & Search
![Desktop Toolkit Dashboard](./docs/screenshots/01-home-desktop.png)

### 2. Server-Side Compression Workspace & On-Device Interactive PDF Editor
<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/04-compress-pdf-workspace.png" alt="Compress PDF Workspace with Low, Medium, and High Presets" />
    </td>
    <td width="50%">
      <img src="./docs/screenshots/03-edit-pdf-workspace.png" alt="Interactive Browser PDF Editor with Placed Text Annotation" />
    </td>
  </tr>
</table>

### 3. File Privacy & History Controls
<div align="center">
  <img src="./docs/screenshots/02-privacy-dialog.png" alt="File Privacy and History Modal Explaining Browser vs Server Processing" width="85%" />
</div>

### 4. Mobile Responsive Experience (`390×844` — Zero Horizontal Overflow)
<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/05-mobile-home.png" alt="Mobile Dashboard with Search, Tabs, and Responsive Tool Cards" />
    </td>
    <td width="50%">
      <img src="./docs/screenshots/06-mobile-workspace.png" alt="Mobile Merge PDF Workspace Dropzone" />
    </td>
  </tr>
</table>

<details>
<summary><strong>View Full-Size Smartphone Captures (390×844)</strong></summary>
<br />
<div align="center">
  <img src="./docs/screenshots/05-mobile-home.png" alt="Mobile Dashboard Capture" width="340" />
  &nbsp;&nbsp;&nbsp;
  <img src="./docs/screenshots/06-mobile-workspace.png" alt="Mobile Tool Workspace Capture" width="340" />
</div>
</details>

---

## Key Features

- **Liquid-Glass Refraction & Pointer-Tracked UI**
  - Dynamic frosted-glass surfaces (`GlassEffects.tsx`, `globals.css`) with SVG `feDisplacementMap` rim refraction (`--lens`), radial spotlight borders, pointer-following caustic ripple, and subtle backdrop wallpaper parallax.
  - Respects `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast: more`, disabling motion/caustics automatically for accessibility.
- **5 On-Device Browser Tools (Zero File Uploads)**
  - **Merge PDF** (`pdf-lib`): Combine multiple PDFs in custom drag/reorder sequence into `merged.pdf`.
  - **Split PDF** (`pdf-lib`, `jszip`): Extract comma-separated page ranges (or every page individually when blank) into a single PDF or ZIP archive.
  - **Edit PDF** (`Editor.tsx`, `pdfjs-dist`, `pdf-lib`): Render pages at up to 1400 px width to place colored, sized annotations via pointer click or `Enter` key, with undo and automatic transparent-PNG fallback for characters outside Helvetica.
  - **JPG to PDF** (`pdf-lib`, Canvas): Normalize EXIF-oriented JPEGs and fit each photo onto A4 pages (`Auto`, `Portrait`, or `Landscape`).
  - **PDF to JPG** (`pdfjs-dist`, `jszip`): Render PDF pages at `0.93` JPEG quality and download a single image or numbered ZIP archive.
- **7 Server-Backed Document Converters (`/api/*`)**
  - **Compress PDF** (`POST /api/compress`): Ghostscript (`gs` / `gswin64c`) compression with `Low`, `Medium`, and `High` presets; returns the original file untouched if the preset cannot reduce size.
  - **PDF to Word** (`POST /api/pdf-to-word`): Structured DOCX generation powered by `pdf2docx`.
  - **PDF to PowerPoint** (`POST /api/pdf-to-pptx`): Rendered high-DPI slide deck exported with `PyMuPDF` and `python-pptx`.
  - **PDF to Excel** (`POST /api/pdf-to-excel`): Table extraction via `pdfplumber` into `openpyxl` workbooks with cell values stored as text (`data_type = "s"`).
  - **Word, PowerPoint & Excel to PDF** (`POST /api/office-to-pdf`): Converts `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, and `.xlsx` using headless LibreOffice.
- **Privacy-First Storage & Ephemeral Worker Isolation**
  - Only starred tool slugs (`docify:favorites`) and recent tool slugs (`docify:recent`) are stored in `localStorage` (with automatic migration from legacy `glasspdf:*` keys); file names and document contents are never stored.
  - Server endpoints verify `Content-Length`, file extension, magic headers (`%PDF-`, OLE2, or OOXML XML entries with a 300 MiB expanded-archive guard), enforce a 500-page PDF-to-Office cap and 150s converter timeout, and delete each request's temporary directory immediately after streaming the response.
  - Warm persistent worker mode (`PdfEngine` + LibreOffice UNO pipe via `OfficeEngine`) for low-latency desktop runs, and `DOCIFY_WARM=lazy` inside the Vercel container (keeps `PdfEngine` and `OfficeEngine` warm across requests while lazily loading parsers/UNO on first use, or `DOCIFY_WARM=0` for strict per-request process isolation).
- **Cross-Device Grid & Keyboard Shortcuts**
  - Responsive grid transitions cleanly from 6 columns on desktop (`1440px` / `1024px`) down to 3 (`800px`), 2 (`670px`), and 1 (`390px` / `320px`) with zero horizontal overflow, plus `/` to focus search and `All tools` / `Favorites` / `Recent` instant filtering.

---

## How the Site Works

```text
Browser (Next.js App Router)
 ├── Previews & Validation ──▶ PDF.js (/pdfjs/*) + createImageBitmap (up to 50 MiB UI limit)
 ├── 5 Browser-Only Tools  ──▶ pdf-lib + JSZip + Canvas (100% local, zero uploads)
 └── 7 Server Tools        ──▶ POST /api/{compress,pdf-to-word,pdf-to-pptx,pdf-to-excel,office-to-pdf}
                                  │
                                  ▼ (Same-origin rewrite on Vercel via vercel.json Services)
FastAPI Container (backend/main.py)
 ├── Magic-Byte & Size Checks ──▶ Isolated TemporaryDirectory per job (cleaned on finish/error)
 └── Conversion Engines       ──▶ Ghostscript | pdf2docx | PyMuPDF + python-pptx | pdfplumber + openpyxl | LibreOffice
```

| Tool | Execution | Engine / Route | Output |
| --- | --- | --- | --- |
| Merge PDF | Browser (On-device) | `pdf-lib` | Combined `merged.pdf` in selected order |
| Split PDF | Browser (On-device) | `pdf-lib` + `JSZip` | Single PDF or ZIP of split parts |
| Edit PDF | Browser (On-device) | `PDF.js` canvas + `pdf-lib` | Annotated PDF (`*-edited.pdf`) |
| JPG to PDF | Browser (On-device) | Canvas + `pdf-lib` | A4 PDF (`Auto` / `Portrait` / `Landscape`) |
| PDF to JPG | Browser (On-device) | `PDF.js` + `JSZip` | Single JPG or ZIP of numbered page JPGs |
| Compress PDF | FastAPI Server | `POST /api/compress` (Ghostscript) | Compressed PDF (`low`, `medium`, `high`) |
| PDF to Word | FastAPI Server | `POST /api/pdf-to-word` (`pdf2docx`) | Editable `.docx` document |
| PDF to PowerPoint | FastAPI Server | `POST /api/pdf-to-pptx` (`PyMuPDF` + `python-pptx`) | `.pptx` presentation (one image per slide) |
| PDF to Excel | FastAPI Server | `POST /api/pdf-to-excel` (`pdfplumber` + `openpyxl`) | `.xlsx` workbook (one sheet per detected table) |
| Word / PPT / Excel to PDF | FastAPI Server | `POST /api/office-to-pdf` (LibreOffice) | Exported `.pdf` document |

---

## Project Architecture

```text
docify/
├── app/
│   ├── globals.css                    # Liquid Glass tokens, layout & responsive styles
│   ├── icon.svg                       # Docify brand mark
│   ├── layout.tsx                     # Root metadata, Inter Variable font & GlassEffects mount
│   ├── page.tsx                       # Dashboard entry page
│   └── tool/[slug]/page.tsx           # Static-params dynamic route for all 12 tools
├── components/
│   ├── Dashboard.tsx                  # Searchable 12-tool grid, Favorites, Recent & Privacy dialog
│   ├── Editor.tsx                     # Interactive canvas PDF text annotation tool
│   ├── GlassEffects.tsx               # SVG lens displacement maps, caustic pointer & parallax
│   ├── Header.tsx                     # Navigation bar, collection tabs & '/' search focus
│   ├── ToolIcon.tsx                   # Color-coded glass tool badges
│   └── Workspace.tsx                  # Dropzone, file queue/reordering, tool options & downloads
├── lib/
│   ├── pdf.ts                         # Client PDF.js renderer, pdf-lib & JSZip pipelines
│   ├── tools.ts                       # Tool registry (12 slugs), MIME inputs & localStorage helpers
│   └── workspace.ts                   # Client upload validation, formatting & /api/* fetch wrapper
├── backend/
│   ├── .dockerignore                  # Excludes caches and test files from container context
│   ├── Dockerfile.vercel              # Python 3.12 + Ghostscript + libreoffice-nogui image
│   ├── engines.py                     # Persistent PdfEngine & OfficeEngine worker managers
│   ├── main.py                        # FastAPI routes, magic-byte validation & temp cleanup
│   ├── office.py                      # LibreOffice pyuno pipe client
│   ├── requirements.txt               # FastAPI, Uvicorn, pdf2docx, pdfplumber, PyMuPDF, python-pptx
│   └── test_api.py                    # Backend API & conversion roundtrip tests
├── docs/
│   └── screenshots/                   # Live Vercel production desktop & mobile UI captures
├── public/
│   └── silver.png                     # Liquid-glass satin backdrop wallpaper
├── tests/
│   └── tools.spec.ts                  # Playwright E2E suite (glass effects, responsive grid, tools)
├── .gitignore
├── AGENTS.md
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts                     # Copies PDF.js assets to public/pdfjs & sets Vercel API origin
├── package.json
├── package-lock.json
├── playwright.config.ts
├── postcss.config.mjs
├── tsconfig.json
└── vercel.json                        # Vercel Services config (Next.js frontend + container backend)
```

> `next.config.ts` copies the installed `pdfjs-dist` worker, character maps, standard fonts, and WebAssembly binaries into `public/pdfjs/` at build/dev time (`public/pdfjs/` is gitignored).

---

## Getting Started

### Prerequisites
- **Node.js** `22.13+` and **npm**
- **Python** `3.12`
- **LibreOffice** (`soffice`) and **Ghostscript** (`gs` / `gswin64c`) for server-side Office and PDF compression routes

### Fresh Installation (Windows PowerShell)

```powershell
# 1. Clone the repository
git clone https://github.com/Sagarsen2003/Docify.git
cd Docify

# 2. Install Node.js dependencies
npm install

# 3. Create Python 3.12 virtual environment and install backend dependencies
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

If `py -3.12` is unavailable, create the environment with `uv`:

```powershell
python -m pip install uv
python -m uv venv --python 3.12 --seed .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Install [LibreOffice](https://www.libreoffice.org/download/download-libreoffice/) and [Ghostscript](https://ghostscript.com/releases/gsdnld.html) and make `soffice` and `gs` / `gswin64c` available on `PATH` (or set `SOFFICE_PATH` and `GS_PATH`; on Windows, the backend also checks `Program Files` and `.setup/lo/program/soffice.com` / `.setup/gs/bin/gswin64c.exe`).

### Run Locally (Two PowerShell Terminals)

```powershell
# Terminal 1 — Next.js frontend
npm.cmd run dev -- --hostname 127.0.0.1 --port 3140
```

```powershell
# Terminal 2 — FastAPI conversion server
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:3140](http://127.0.0.1:3140) (or `http://localhost:3000`) and [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

<details>
<summary><strong>Linux / Debian Production Setup</strong></summary>

```bash
sudo apt-get install libreoffice ghostscript
npm ci
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm run build
npm run start
```

Start the backend in a separate process:

```bash
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

</details>

### Lint, Build & Tests

Playwright uses Chrome by default (set `$env:BROWSER_CHANNEL="msedge"` to use Edge). Backend tests skip Ghostscript/LibreOffice assertions when the binaries are unavailable.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
.\.venv\Scripts\python.exe -m unittest backend.test_api -v
```

To run Playwright against a running local FastAPI server (including live compression and Office conversion flows):

```powershell
$env:LIVE_API="1"
npm.cmd test
```

### Vercel Services Deployment (Included)

This project deploys as a single unified Vercel application using **Vercel Services** (Beta):

- **`vercel.json`** declares `frontend` (`root: "."`, `framework: "nextjs"`) and `backend` (`root: "backend"`, `runtime: "container"`, `entrypoint: "Dockerfile.vercel"`), routing `/api/(.*)` to `backend` and `/(.*)` to `frontend`.
- **`backend/Dockerfile.vercel`** builds a `python:3.12-slim` OCI image with `ghostscript`, `libreoffice-nogui`, pre-seeded `/opt/lo-profile`, precompiled Python bytecode, `UNO_PYTHON=/usr/bin/python3`, `DOCIFY_WARM=lazy`, and `backend/requirements.txt`, serving Uvicorn on `${PORT:-80}`.
- **`next.config.ts`** sets `NEXT_PUBLIC_API_URL=""` during Vercel builds (`VERCEL=1`) when unset, keeping API calls same-origin.

```powershell
npx vercel --prod
```

> **Vercel platform limits:** On Vercel Functions, `/api/*` request and response payloads are capped at **4.5 MB** with a **300s** default/max execution timeout on the Hobby plan. The 5 browser-only tools run entirely on-device and are unaffected by server payload limits.

### Self-Hosted / Separate Origins

- Set `NEXT_PUBLIC_API_URL` before building to the backend origin without a trailing slash (or `""` behind a same-origin reverse proxy).
- Set `CORS_ORIGINS` on the FastAPI backend to a comma-separated list of exact allowed frontend origins.
- Set `UNO_PYTHON` if LibreOffice uses a separate `pyuno`-enabled interpreter, or `DOCIFY_WARM=0` for per-request process isolation.
- Before exposing publicly, configure HTTPS, authentication/rate limits, proxy body size limits, proxy timeouts above the 150s converter timeout, and unprivileged isolated workers.

---

## Author

**Sagar Sengupta**
- GitHub: [@Sagarsen2003](https://github.com/Sagarsen2003)
- Live App: [docify-psi.vercel.app](https://docify-psi.vercel.app/)

*Built with Next.js, TypeScript, Tailwind CSS, PDF.js, pdf-lib, FastAPI, Ghostscript, and LibreOffice.*
