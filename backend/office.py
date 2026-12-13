"""Run using LibreOffice's Python interpreter to convert through a local UNO pipe."""

import sys
import time
from pathlib import Path

import uno
from com.sun.star.beans import PropertyValue
from com.sun.star.connection import NoConnectException
from com.sun.star.lang import DisposedException
from com.sun.star.document.MacroExecMode import NEVER_EXECUTE
from com.sun.star.document.UpdateDocMode import NO_UPDATE


def prop(name, value):
    item = PropertyValue()
    item.Name = name
    item.Value = value
    return item


def connect(name):
    local = uno.getComponentContext()
    resolver = local.ServiceManager.createInstanceWithContext(
        "com.sun.star.bridge.UnoUrlResolver", local
    )
    deadline = time.monotonic() + (90 if sys.argv[2:3] == ["--warm"] else 5)
    while True:
        try:
            ctx = resolver.resolve(f"uno:pipe,name={name};urp;StarOffice.ComponentContext")
            return ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
        except NoConnectException:
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.1)


def export(desktop, source, output):
    settings = (
        prop("Hidden", True), prop("ReadOnly", True), prop("Silent", True),
        prop("MacroExecutionMode", NEVER_EXECUTE), prop("UpdateDocMode", NO_UPDATE),
        prop("PickListEntry", False),
    )
    document = desktop.loadComponentFromURL(source.as_uri(), "_blank", 0, settings)
    if document is None:
        raise ValueError("Document could not be loaded")
    try:
        family = {".doc": "writer", ".xls": "calc", ".ppt": "impress"}[source.suffix[:4]]
        document.storeToURL(output.as_uri(), (
            prop("FilterName", family + "_pdf_Export"), prop("Overwrite", True)
        ))
    finally:
        try:
            document.close(True)
        except DisposedException:
            # storeToURL is synchronous. The application may already have closed.
            pass


def main():
    desktop = connect(sys.argv[1])
    if len(sys.argv) == 2:
        desktop.terminate()
    elif sys.argv[2] == "--warm":
        document = desktop.loadComponentFromURL(
            "private:factory/swriter", "_blank", 0, (prop("Hidden", True),)
        )
        # Keep one empty hidden document open so the last export doesn't exit Office.
        document.storeToURL(Path(sys.argv[3]).as_uri(), (prop("FilterName", "writer_pdf_Export"),))
    else:
        export(desktop, Path(sys.argv[2]), Path(sys.argv[3]))


if __name__ == "__main__":
    try:
        main()
    except (NoConnectException, DisposedException):
        sys.exit(70)
