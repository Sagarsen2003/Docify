from io import BytesIO
from pathlib import Path
from unittest import TestCase, skipUnless
from unittest.mock import patch

import pymupdf
from docx import Document
from fastapi import HTTPException
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from pptx import Presentation

from backend import main

client = TestClient(main.app)


def setUpModule():
    client.__enter__()


def tearDownModule():
    client.__exit__(None, None, None)


def available(name):
    try:
        main.executable(name, ["soffice", "soffice.com"] if name == "SOFFICE_PATH" else ["gs", "gswin64c"])
        return True
    except HTTPException:
        return False


def sample():
    with pymupdf.open() as doc:
        page = doc.new_page()
        page.insert_text((60, 60), "Docify sample")
        for offset in range(3):
            page.draw_line((60, 90 + offset * 32), (300, 90 + offset * 32))
            page.draw_line((60 + offset * 120, 90), (60 + offset * 120, 154))
        for x, y, value in [(70, 110, "Team"), (190, 110, "Count"),
                            (70, 142, "Testing"), (190, 142, "=1+1")]:
            page.insert_text((x, y), value)
        doc.new_page(width=600, height=400).insert_text((60, 60), "Second page")
        return doc.tobytes()


def send(route, content=None, name="demo.pdf", **data):
    return client.post("/api/" + route, files={"file": (name, sample() if content is None else content)},
                       data=data, headers={"Origin": "http://localhost:3000"})


class ConversionTests(TestCase):
    def success(self, route, *args, **kwargs):
        response = send(route, *args, **kwargs)
        self.assertEqual(response.status_code, 200, response.content[:250])
        self.assertIn("attachment", response.headers["content-disposition"])
        self.assertEqual(response.headers["access-control-allow-origin"], "http://localhost:3000")
        self.assertEqual(response.headers["cache-control"], "no-store")
        return response.content

    def test_word(self):
        doc = Document(BytesIO(self.success("pdf-to-word")))
        self.assertIn("Docify", " ".join(p.text for p in doc.paragraphs))

    def test_slides(self):
        deck = Presentation(BytesIO(self.success("pdf-to-pptx")))
        self.assertEqual(len(deck.slides), 2)
        self.assertTrue(all(slide.shapes[0].image.blob for slide in deck.slides))

    def test_table(self):
        book = load_workbook(BytesIO(self.success("pdf-to-excel")))
        self.assertEqual(book.active["A2"].value, "Testing")
        self.assertEqual(book.active["B2"].data_type, "s")

    @skipUnless(available("GS_PATH"), "Ghostscript unavailable")
    def test_compression(self):
        from PIL import Image
        buf = BytesIO()
        Image.effect_noise((1500, 1500), 60).save(buf, format="PNG")
        with pymupdf.open() as doc:
            page = doc.new_page()
            page.insert_image(page.rect, stream=buf.getvalue())
            source = doc.tobytes()
        output = self.success("compress", source, level="high")
        self.assertLess(len(output), len(source))
        with pymupdf.open(stream=output, filetype="pdf") as result:
            self.assertEqual(len(result), 1)

    @skipUnless(available("SOFFICE_PATH"), "LibreOffice unavailable")
    def test_office_roundtrips(self):
        warm = main.office_engine.process is not None
        for route, suffix in [("pdf-to-word", "docx"), ("pdf-to-excel", "xlsx"), ("pdf-to-pptx", "pptx")]:
            with self.subTest(suffix=suffix):
                office = self.success(route)
                output = self.success("office-to-pdf", office, "test." + suffix)
                with pymupdf.open(stream=output, filetype="pdf") as doc:
                    self.assertGreater(len(doc), 0)
                if warm:
                    self.assertIsNotNone(main.office_engine.process)
                    self.assertIsNone(main.office_engine.process.poll())

    def test_rejections(self):
        self.assertEqual(send("pdf-to-word", b"not pdf").status_code, 422)
        self.assertEqual(send("office-to-pdf", b"invalid", "bad.docx").status_code, 422)
        self.assertEqual(send("compress", level="invalid").status_code, 422)
        self.assertEqual(send("office-to-pdf").status_code, 415)
        with patch.object(main, "LIMIT", 50):
            self.assertEqual(send("pdf-to-excel").status_code, 413)

    def test_worker_recovers_after_no_tables(self):
        with pymupdf.open() as doc:
            doc.new_page()
            self.assertEqual(send("pdf-to-excel", doc.tobytes()).status_code, 422)
        self.success("pdf-to-excel")

    def test_cleanup(self):
        created = []
        original = main.TemporaryDirectory

        def tracked(**kwargs):
            folder = original(**kwargs)
            created.append(Path(folder.name))
            return folder

        with patch.object(main, "TemporaryDirectory", side_effect=tracked):
            self.success("pdf-to-excel")
            send("pdf-to-word", b"invalid")
        self.assertEqual(len(created), 2)
        self.assertFalse(any(path.exists() for path in created))
