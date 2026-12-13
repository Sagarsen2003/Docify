# Docify

Docify is a Next.js App Router application with a FastAPI conversion service. It includes 12 tools, a searchable dashboard, favorites and a recent tools list. Browser storage holds tool identifiers only.

## Project layout

```text
docify/
├── app/
│   ├── globals.css
│   ├── icon.svg
│   ├── layout.tsx
│   ├── page.tsx
│   └── tool/[slug]/page.tsx
├── public/silver.png
├── components/
│   ├── Dashboard.tsx
│   ├── Editor.tsx
│   ├── GlassEffects.tsx
│   ├── Header.tsx
│   ├── ToolIcon.tsx
│   └── Workspace.tsx
├── lib/
│   ├── pdf.ts
│   ├── tools.ts
│   └── workspace.ts
├── backend/
│   ├── engines.py
│   ├── main.py
│   ├── office.py
│   ├── requirements.txt
│   └── test_api.py
├── tests/tools.spec.ts
├── .gitignore
├── AGENTS.md
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts
├── package.json
├── package-lock.json
├── playwright.config.ts
├── postcss.config.mjs
├── README.md
└── tsconfig.json
```

Next.js generates AGENTS.md and next-env.d.ts. The Next config copies the installed PDF.js worker, character maps, fonts and WebAssembly files to public/pdfjs. Generated dependencies, caches and browser test outputs are excluded above.

## Local startup

Use Node 22.13 or newer and Python 3.12. On this Windows machine the dependencies and converters are already available inside this project. Run the following from the project root in two PowerShell terminals to restart the app.

```powershell
npm.cmd run dev -- --hostname 127.0.0.1 --port 3140
```

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [Docify](http://127.0.0.1:3140) or [API docs](http://127.0.0.1:8000/docs). The default Next.js port 3000 is also allowed.

## Fresh installation

From the project root on Windows with Python 3.12 available, run

```powershell
npm install
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

If Python 3.12 is missing, substitute these commands for the virtual environment creation step.

```powershell
python -m pip install uv
python -m uv venv --python 3.12 --seed .venv
```

On a new machine, install [LibreOffice](https://www.libreoffice.org/download/download-libreoffice/) and [Ghostscript](https://ghostscript.com/releases/gsdnld.html). Make soffice and gs or gswin64c available on PATH. Alternatively, set SOFFICE_PATH and GS_PATH to their absolute executable paths before launching Uvicorn. On Windows the service also checks Program Files and the project-local .setup/lo/program/soffice.com and .setup/gs/bin/gswin64c.exe. The local Windows binaries and Python environment are excluded from version control.

For a Debian-based host with Python 3.12, venv and Node installed, run

```bash
sudo apt-get install libreoffice ghostscript
npm ci
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm run build
npm run start
```

Run the service separately with `.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`.

## Processing behavior

The API starts a Python worker in the background to load PDF conversion libraries once. When LibreOffice includes Python with UNO support, the API also starts a headless instance with a private profile and a randomly named local pipe. A blank hidden document keeps the instance open until shutdown. Each request uses a separate folder, closes its input document and removes its files after the response. No converted files are cached for reuse. The dashboard shield opens file privacy details and recent tool controls.

If your LibreOffice installation uses a separate Python interpreter with UNO support, set UNO_PYTHON to its absolute path. Without this interpreter, Office export uses the regular command line. A first request during startup may need to wait for initialization. Concurrent requests can use separate command-line processes when a worker is busy. Set DOCIFY_WARM=0 before starting the API to use a fresh process per request, for example when process isolation is required.

| Tools | Processing | Output |
| --- | --- | --- |
| Merge PDF | Browser, pdf-lib | One PDF in the chosen file order |
| Split PDF | Browser, pdf-lib and JSZip | One PDF per range, zipped for multiple ranges. Blank ranges export every page separately. |
| Edit PDF | Browser, PDF.js canvas and pdf-lib | Text placed at the selected position. Unsupported Helvetica characters use a transparent image. |
| JPG to PDF | Browser, JPEG canvas and pdf-lib | A4 pages in automatic, portrait or landscape orientation |
| PDF to JPG | Browser, PDF.js and JSZip | One JPG or a ZIP of numbered images |
| Compress PDF | POST /api/compress | Ghostscript PDF. Returns the original when the preset cannot reduce size. |
| PDF to Word | POST /api/pdf-to-word | DOCX from pdf2docx |
| PDF to PowerPoint | POST /api/pdf-to-pptx | PPTX with one rendered image per slide |
| PDF to Excel | POST /api/pdf-to-excel | One sheet per detected text table, with cell values stored as text |
| Word, PowerPoint or Excel to PDF | POST /api/office-to-pdf | PDF exported by headless LibreOffice |

All endpoints take multipart form field `file`. Compression also accepts `level` set to `low`, `medium` or `high`. The Office route accepts DOC, DOCX, PPT, PPTX, XLS and XLSX. The browser reads previews before any API transfer. Only starting a server conversion sends the file.

The browser limits each selection to 50 MiB total. Server conversions accept one file up to 50 MiB, require a content length, and allow up to 150 seconds per converter. PDF-to-Office jobs accept up to 500 pages. The API runs two conversion jobs concurrently per worker and removes each temporary folder after the response or an error. Large images and many pages can still exhaust browser memory. Use unlocked documents. Scans need OCR before text extraction. Editing adds content to the page and does not change existing text. Rewriting a PDF can affect signatures, form fields and annotations.

## Verification

Run from the project root. Playwright uses installed Chrome by default. Set BROWSER_CHANNEL to msedge to use Edge. The API tests skip external converters when the binaries are unavailable.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
.\.venv\Scripts\python.exe -m unittest backend.test_api -v
```

To include the live compression and Office workflows, start the API first, then run

```powershell
$env:LIVE_API="1"
npm.cmd test
```

## Deployment

Set NEXT_PUBLIC_API_URL before building to the browser-accessible service origin without a trailing slash. Use an empty string for a same-origin reverse proxy serving /api. The default is http://127.0.0.1:8000. Set CORS_ORIGINS on the API to a comma-separated list of exact frontend origins. Build with `npm run build` and serve with `npm run start`.

The supplied configuration is for local use. Before exposing the API publicly, use HTTPS, access controls, rate limits, proxy body limits, and isolated, unprivileged workers with bounded memory, CPU, disk and network access. Configure proxy timeouts above the conversion timeout. Keep document parsers updated, clean stale temporary files after abnormal shutdowns and review the licenses of the conversion engines for your deployment.
