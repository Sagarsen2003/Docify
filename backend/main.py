"""Docify conversion API. Every job gets its own temporary directory."""

import os
import shutil
import subprocess
import sys
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore
from typing import Literal
from zipfile import BadZipFile, ZipFile

from fastapi import FastAPI, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

if __name__ != "__main__":
    from .engines import OfficeEngine, PdfEngine, QUIET, TIMEOUT, seed_profile

    pdf_engine = PdfEngine()
    office_engine = OfficeEngine()


def warm_mode() -> str:
    return os.environ.get("DOCIFY_WARM", os.environ.get("GLASSPDF_WARM", "1"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    mode = warm_mode()
    try:
        if mode != "0":
            pdf_engine.start()
            if mode != "lazy":
                try:
                    office_engine.start(executable("SOFFICE_PATH", ["soffice.com", "soffice", "libreoffice"]))
                except (OSError, HTTPException):
                    office_engine.close(force=True)
        yield
    finally:
        pdf_engine.close()
        office_engine.close()


app = FastAPI(title="Docify", version="1.0", lifespan=lifespan)
origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://127.0.0.1:3140")


@app.middleware("http")
async def check_length(request: Request, call_next):
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if not length.isdecimal():
            return JSONResponse({"detail": "A content length is required."}, status_code=411)
        if int(length) > LIMIT + 1024 * 1024:
            return JSONResponse({"detail": "File exceeds the 50 MB limit."}, status_code=413)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
    expose_headers=["Content-Disposition"],
)

LIMIT = 50 * 1024 * 1024
MAX_PAGES = 500
JOBS = BoundedSemaphore(2)
OFFICE = {".docx": "word/document.xml", ".pptx": "ppt/presentation.xml", ".xlsx": "xl/workbook.xml"}
LEGACY = {".doc", ".ppt", ".xls"}
MIME = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
FORMATS = {"compress": ".pdf", "pdf-to-word": ".docx", "pdf-to-pptx": ".pptx",
           "pdf-to-excel": ".xlsx", "office-to-pdf": ".pdf"}


class TemporaryResponse(FileResponse):
    def __init__(self, path: Path, folder: TemporaryDirectory, filename: str):
        super().__init__(path, media_type=MIME[path.suffix], filename=filename,
                         headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})
        self.folder = folder

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            self.folder.cleanup()


def executable(env: str, names: list[str]) -> str:
    override = os.getenv(env)
    candidates = [override] if override else names.copy()
    if not override and os.name == "nt":
        programs = Path(os.getenv("ProgramFiles", "C:/Program Files"))
        local = Path(__file__).resolve().parents[1] / ".setup"
        if env == "SOFFICE_PATH":
            candidates.append(str(programs / "LibreOffice/program/soffice.com"))
            candidates.append(str(local / "lo/program/soffice.com"))
        else:
            candidates.extend(str(p) for p in sorted(programs.glob("gs/gs*/bin/gswin64c.exe"), reverse=True))
            candidates.append(str(local / "gs/bin/gswin64c.exe"))
    for candidate in candidates:
        if candidate and (path := shutil.which(candidate)):
            return str(Path(path).resolve())
    name = "LibreOffice" if env == "SOFFICE_PATH" else "Ghostscript"
    raise HTTPException(503, f"{name} is unavailable on the conversion server.")


def receive(upload: UploadFile, folder: Path, office: bool) -> Path:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in (set(OFFICE) | LEGACY if office else {".pdf"}):
        raise HTTPException(415, "Unsupported file type.")
    dest = folder / ("source" + ext)
    with dest.open("wb") as stream:
        while chunk := upload.file.read(1024 * 1024):
            if stream.tell() + len(chunk) > LIMIT:
                raise HTTPException(413, "File exceeds the 50 MB limit.")
            stream.write(chunk)
    with dest.open("rb") as stream:
        header = stream.read(1024)
    if ext == ".pdf" and b"%PDF-" in header:
        return dest
    if ext in LEGACY and header.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
        return dest
    if ext in OFFICE:
        try:
            with ZipFile(dest) as archive:
                if sum(info.file_size for info in archive.infolist()) > 300 * 1024**2:
                    raise HTTPException(413, "Expanded document is too large.")
                if OFFICE[ext] in archive.namelist():
                    return dest
        except BadZipFile:
            pass
    raise HTTPException(422, "The file contents do not match the expected format.")


def command(job: str, source: Path, output: Path, level: str) -> list[str]:
    if job == "office-to-pdf":
        seed_profile(source.parent / "profile")
        profile = (source.parent / "profile").as_uri()
        return [executable("SOFFICE_PATH", ["soffice.com", "soffice", "libreoffice"]),
                "-env:UserInstallation=" + profile, "--headless", "--nologo", "--norestore",
                "--convert-to", "pdf", "--outdir", str(source.parent), str(source)]
    if job == "compress":
        preset = {"low": "printer", "medium": "ebook", "high": "screen"}[level]
        return [executable("GS_PATH", ["gs", "gswin64c", "gswin32c"]),
                "-dSAFER", "-dBATCH", "-dNOPAUSE", "-dQUIET", "-sDEVICE=pdfwrite",
                "-dCompatibilityLevel=1.7", "-dPDFSETTINGS=/" + preset,
                "-sOutputFile=" + str(output), "-f", str(source)]
    return [sys.executable, str(Path(__file__).resolve()), job, str(source), str(output)]


def process(upload: UploadFile, job: str, level: str = "medium"):
    if not JOBS.acquire(blocking=False):
        raise HTTPException(503, "All converters are busy. Please try again shortly.")
    try:
        folder = TemporaryDirectory(prefix="docify-")
        try:
            root = Path(folder.name).resolve()
            source = receive(upload, root, job == "office-to-pdf")
            output = root / (("source" if job == "office-to-pdf" else "output") + FORMATS[job])
            code = None
            mode = warm_mode()
            if job == "office-to-pdf":
                binary = executable("SOFFICE_PATH", ["soffice.com", "soffice", "libreoffice"]) if mode == "lazy" else None
                code = office_engine.run(source, output, binary=binary)
            elif job != "compress":
                code = pdf_engine.run(job, source, output, lazy=(mode == "lazy"))
            if code is None:
                code = subprocess.run(command(job, source, output, level),
                                      cwd=root, timeout=TIMEOUT, **QUIET).returncode
            if code == 42:
                raise HTTPException(422, "No tables found. Select a PDF containing text-based tables.")
            if code == 43:
                raise HTTPException(422, f"Use an unlocked PDF with 1 to {MAX_PAGES} pages.")
            if code or not output.is_file() or not output.stat().st_size:
                raise HTTPException(422, "Conversion failed. Check that the file is valid and unlocked.")
            if job == "compress" and output.stat().st_size >= source.stat().st_size:
                output = source
            return TemporaryResponse(output, folder, job + output.suffix)
        except Exception:
            folder.cleanup()
            raise
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(504, "Conversion timed out. Try a smaller document.") from exc
    except OSError as exc:
        raise HTTPException(503, "The converter is temporarily unavailable.") from exc
    finally:
        JOBS.release()


@app.post("/api/compress")
def compress(file: UploadFile, level: Literal["low", "medium", "high"] = Form("medium")):
    return process(file, "compress", level)


@app.post("/api/pdf-to-word")
def pdf_to_word(file: UploadFile):
    return process(file, "pdf-to-word")


@app.post("/api/pdf-to-pptx")
def pdf_to_pptx(file: UploadFile):
    return process(file, "pdf-to-pptx")


@app.post("/api/pdf-to-excel")
def pdf_to_excel(file: UploadFile):
    return process(file, "pdf-to-excel")


@app.post("/api/office-to-pdf")
def office_to_pdf(file: UploadFile):
    return process(file, "office-to-pdf")


def slides(document, output: Path):
    import pymupdf
    from pptx import Presentation
    from pptx.util import Inches

    deck = Presentation()
    ratio = document[0].rect.width / document[0].rect.height
    deck.slide_width = Inches(12 * min(1, max(1 / 12, ratio)))
    deck.slide_height = Inches(12 * min(1, max(1 / 12, 1 / ratio)))
    for page in document:
        scale = min(2, 1800 / max(page.rect.width, page.rect.height))
        bitmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
        factor = min(deck.slide_width / bitmap.width, deck.slide_height / bitmap.height)
        width, height = int(bitmap.width * factor), int(bitmap.height * factor)
        slide = deck.slides.add_slide(deck.slide_layouts[6])
        slide.shapes.add_picture(BytesIO(bitmap.tobytes("jpg", jpg_quality=90)),
                                 (deck.slide_width - width) // 2,
                                 (deck.slide_height - height) // 2, width, height)
    deck.save(str(output))


def tables(source: Path, output: Path):
    import pdfplumber
    from openpyxl import Workbook
    from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
    from openpyxl.utils import get_column_letter

    book = Workbook()
    book.remove(book.active)
    with pdfplumber.open(source) as pdf:
        for page in pdf.pages:
            for number, table in enumerate(page.extract_tables(), 1):
                sheet = book.create_sheet(f"Page {page.page_number} Table {number}")
                widths = {}
                for row_index, row in enumerate(table, 1):
                    for index, value in enumerate(row, 1):
                        text = ILLEGAL_CHARACTERS_RE.sub("", value or "")
                        cell = sheet.cell(row_index, index, text)
                        cell.data_type = "s"
                        widths[index] = max(widths.get(index, 0), len(text))
                for index, length in widths.items():
                    sheet.column_dimensions[get_column_letter(index)].width = min(60, max(12, length + 3))
            page.close()
    if not book.sheetnames:
        sys.exit(42)
    book.save(output)


def worker(job: str, source: Path, output: Path):
    import pymupdf

    with pymupdf.open(source) as doc:
        if doc.needs_pass or not 1 <= len(doc) <= MAX_PAGES:
            sys.exit(43)
        if job == "pdf-to-pptx":
            slides(doc, output)
            return
    if job == "pdf-to-word":
        from pdf2docx import Converter
        converter = Converter(str(source))
        try:
            converter.convert(str(output), multi_processing=False)
        finally:
            converter.close()
    elif job == "pdf-to-excel":
        tables(source, output)


if __name__ == "__main__":
    worker(sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]))
