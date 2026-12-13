"""Warm converters owned by one API process. Each handles one job at a time."""

import multiprocessing
import os
import shutil
import signal
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from uuid import uuid4

TIMEOUT = 150
QUIET = dict(stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
LO_SEED = Path("/opt/lo-profile")


def seed_profile(profile_dir: Path):
    if LO_SEED.is_dir():
        shutil.copytree(LO_SEED, profile_dir, dirs_exist_ok=True)


def pdf_loop(connection):
    from backend.main import worker
    import pymupdf  # preload core PDF engine; parser modules stay cached in sys.modules after first use

    if os.environ.get("DOCIFY_WARM") != "lazy":
        import pdf2docx, pptx, pdfplumber, openpyxl  # preload the parsers before the first request

    while True:
        try:
            request = connection.recv()
        except EOFError:
            break
        if request is None:
            break
        try:
            worker(*request)
            code = 0
        except SystemExit as exc:
            code = exc.code
        except Exception:
            code = 1
        connection.send_bytes(bytes([code]))


class PdfEngine:
    def __init__(self):
        self.lock = Lock()
        self.init_lock = Lock()
        self.process = None

    def start(self):
        with self.init_lock:
            if self.process and self.process.is_alive():
                return
            ctx = multiprocessing.get_context("spawn")
            self.pipe, child = ctx.Pipe()
            self.process = ctx.Process(target=pdf_loop, args=(child,), daemon=True)
            self.process.start()
            child.close()

    def run(self, job, source, output, lazy=False):
        if lazy and (not self.process or not self.process.is_alive()):
            self.start()
        if not self.process or not self.lock.acquire(blocking=False):
            return None
        try:
            if not self.process.is_alive():
                self.close()
                if not lazy:
                    return None
                self.start()
            self.pipe.send((job, source, output))
            if not self.pipe.poll(TIMEOUT):
                self.close(force=True)
                raise subprocess.TimeoutExpired(job, TIMEOUT)
            return self.pipe.recv_bytes(1)[0]
        except (EOFError, OSError):
            self.close(force=True)
            return None
        finally:
            self.lock.release()

    def close(self, force=False):
        if not self.process:
            return
        if self.process.is_alive() and not force:
            try:
                self.pipe.send(None)
                self.process.join(2)
            except OSError:
                pass
        if self.process.is_alive():
            self.process.kill()
        self.process.join()
        self.pipe.close()
        self.process.close()
        self.process = None


class OfficeEngine:
    def __init__(self):
        self.lock = Lock()
        self.init_lock = Lock()
        self.process = None
        self.folder = None
        self.warmup = None
        self.binary = None

    def start(self, binary):
        with self.init_lock:
            if self.process and self.process.poll() is None:
                return
            # A standalone soffice installation may not provide Python with pyuno.
            interpreter = os.getenv("UNO_PYTHON") or Path(binary).with_name(
                "python.exe" if os.name == "nt" else "python"
            )
            if not Path(interpreter).is_file():
                return
            self.binary = binary
            pipe = "docify_" + uuid4().hex
            self.folder = TemporaryDirectory(prefix="docify-office-")
            root = Path(self.folder.name).resolve()
            seed_profile(root / "profile")
            self.client = [str(Path(interpreter).resolve()), str(Path(__file__).with_name("office.py")), pipe]
            self.process = subprocess.Popen([
                binary, "-env:UserInstallation=" + (root / "profile").as_uri(),
                "--headless", "--nologo", "--norestore", "--nofirststartwizard", "--nodefault",
                "--accept=pipe,name=" + pipe + ";urp;StarOffice.ComponentContext",
            ], cwd=root, start_new_session=os.name != "nt", **QUIET)
            self.warmup = subprocess.Popen(
                self.client + ["--warm", str(root / "blank.pdf")], cwd=root, **QUIET
            )

    def run(self, source, output, binary=None):
        if binary and (not self.process or self.process.poll() is not None):
            self.start(binary)
        if not self.process or not self.lock.acquire(blocking=False):
            return None
        try:
            if self.process.poll() is not None:
                self.close()
                self.start(self.binary)
            if self.warmup is not None:
                if self.warmup.wait(timeout=100) and self.process.poll() is not None:
                    self.close()
                    return None
                self.warmup = None
            result = subprocess.run(self.client + [str(source), str(output)],
                                    cwd=source.parent, timeout=TIMEOUT, **QUIET)
            if result.returncode == 70:
                self.close(force=True)
                self.start(self.binary)
                return None
            return result.returncode
        except subprocess.TimeoutExpired:
            self.close(force=True)
            raise
        finally:
            self.lock.release()

    def close(self, force=False):
        if self.warmup and self.warmup.poll() is None:
            self.warmup.kill()
            self.warmup.wait()
        if self.process and self.process.poll() is None:
            if not force:
                try:
                    subprocess.run(self.client, timeout=5, **QUIET)
                    self.process.wait(timeout=5)
                except (subprocess.TimeoutExpired, OSError):
                    pass
            if self.process.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(self.process.pid), "/T", "/F"], **QUIET)
                else:
                    os.killpg(self.process.pid, signal.SIGKILL)
                self.process.wait(timeout=5)
        self.process = None
        if self.folder:
            self.folder.cleanup()
            self.folder = None
