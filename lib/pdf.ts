import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Item, Options, Result } from "./workspace";
import type { Tool } from "./tools";

async function openPdf<T>(
  file: File,
  action: (doc: PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/build/pdf.worker.min.mjs";
  const loading = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
  });
  try {
    const doc = await loading.promise;
    return await action(doc);
  } finally {
    await loading.destroy();
  }
}

async function render(doc: PDFDocumentProxy, number: number, width?: number) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(
    width ? width / base.width : 2,
    8192 / Math.max(base.height, base.width),
    Math.sqrt(16000000 / (base.width * base.height)),
  );
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  page.cleanup();
  return { canvas, scale };
}
export const editorPage = (file: File, page: number) =>
  openPdf(file, (doc) => render(doc, page, 1400));

export async function preview(file: File, input: Tool["input"]): Promise<Item> {
  const item = { file, id: crypto.randomUUID() };
  if (input === "pdf") {
    return openPdf(file, async (doc) => {
      const { canvas } = await render(doc, 1, 130);
      return {
        ...item,
        pages: doc.numPages,
        thumbnail: canvas.toDataURL("image/jpeg", 0.8),
      };
    });
  }
  if (input === "jpg") {
    const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (magic[0] !== 255 || magic[1] !== 216) throw new Error("Invalid JPG");
    const bitmap = await createImageBitmap(file);
    if (bitmap.width * bitmap.height > 48000000) {
      bitmap.close();
      throw new Error("Use photos smaller than 48 megapixels.");
    }
    const thumb = document.createElement("canvas");
    const ratio = 160 / Math.max(bitmap.width, bitmap.height);
    thumb.width = Math.max(1, Math.round(bitmap.width * ratio));
    thumb.height = Math.max(1, Math.round(bitmap.height * ratio));
    thumb.getContext("2d")!.drawImage(bitmap, 0, 0, thumb.width, thumb.height);
    bitmap.close();
    return { ...item, thumbnail: thumb.toDataURL("image/jpeg") };
  }
  return item;
}

export function parseRanges(value: string, count: number) {
  if (!value.trim()) return Array.from({ length: count }, (_, i) => [i]);
  let total = 0;
  return value.split(",").map((part) => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const first = Number(match?.[1]),
      last = Number(match?.[2] ?? first);
    if (!match || first < 1 || last < first || last > count)
      throw new Error("Enter valid page ranges between 1 and " + count + ".");
    total += last - first + 1;
    if (total > count * 2)
      throw new Error("Too many repeated pages. Reduce overlapping ranges.");
    return Array.from({ length: last - first + 1 }, (_, i) => first - 1 + i);
  });
}

async function pack(results: Result[], name: string) {
  if (results.length === 1) return results[0];
  const { default: JSZip } = await import("jszip");
  const archive = new JSZip();
  for (const result of results) archive.file(result.name, result.blob);
  return {
    blob: await archive.generateAsync({ type: "blob" }),
    name: name + ".zip",
  };
}
const pdfBlob = async (pdf: PDFDocument) =>
  new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" });
const jpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not encode image.")),
      "image/jpeg",
      0.93,
    ),
  );

// JPEGs with EXIF orientation or color profiles need the browser's transforms.
function needsTransform(data: Uint8Array) {
  let offset = 2;
  while (offset + 4 <= data.length && data[offset] === 0xff) {
    const marker = data[offset + 1];
    if (marker === 0xda) return false;
    if (marker >= 0xe1 || marker === 0xc3) return true;
    const length = data[offset + 2] * 256 + data[offset + 3];
    if (length < 2) return true;
    offset += 2 + length;
  }
  return true;
}

async function photoBytes(file: File) {
  const data = await file.arrayBuffer();
  if (!needsTransform(new Uint8Array(data))) return data;
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  image.close();
  return (await jpeg(canvas)).arrayBuffer();
}

async function addPhoto(
  doc: PDFDocument,
  file: File,
  orientation: Options["orientation"],
) {
  const photo = await doc.embedJpg(await photoBytes(file));
  const landscape =
    orientation === "Landscape" ||
    (orientation === "Auto" && photo.width > photo.height);
  const page = doc.addPage(landscape ? [841.89, 595.28] : [595.28, 841.89]);
  const { width, height } = photo.scaleToFit(page.getWidth(), page.getHeight());
  page.drawImage(photo, {
    x: (page.getWidth() - width) / 2,
    y: (page.getHeight() - height) / 2,
    width,
    height,
  });
}

async function annotate(doc: PDFDocument, file: File, marks: Options["marks"]) {
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const supported = new Set(font.getCharacterSet());
  await openPdf(file, async (source) => {
    for (const mark of marks) {
      const page = doc.getPage(mark.page - 1);
      const view = (await source.getPage(mark.page)).getViewport({ scale: 1 });
      const [x, y] = view.convertToPdfPoint(
        mark.x * view.width,
        mark.y * view.height,
      );
      const rotate = degrees(view.rotation);
      const size = mark.size / view.userUnit;
      const c = parseInt(mark.color.slice(1), 16);
      const color = rgb(
        (c >> 16) / 255,
        ((c >> 8) & 255) / 255,
        (c & 255) / 255,
      );
      if ([...mark.text].every((ch) => supported.has(ch.codePointAt(0)!))) {
        page.drawText(mark.text, { x, y, rotate, size, color, font });
      } else {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        ctx.font = "96px Arial";
        canvas.width = Math.ceil(ctx.measureText(mark.text).width) + 12;
        canvas.height = 144;
        ctx.font = "96px Arial";
        ctx.fillStyle = mark.color;
        ctx.fillText(mark.text, 6, 108);
        const img = await doc.embedPng(canvas.toDataURL());
        const [px, py] = view.convertToPdfPoint(
          mark.x * view.width - mark.size / 16,
          mark.y * view.height + (mark.size * 36) / 96,
        );
        page.drawImage(img, {
          x: px,
          y: py,
          rotate,
          width: (img.width * size) / 96,
          height: (img.height * size) / 96,
        });
      }
    }
  });
}
export async function processLocal(
  slug: Tool["slug"],
  items: Item[],
  opts: Options,
  progress: (n: number) => void,
): Promise<Result> {
  const file = items[0].file;
  const base = file.name.replace(/\.[^.]+$/, "");
  const update = (n: number, total: number) =>
    progress(Math.round((90 * n) / total));
  if (slug === "pdf-to-jpg")
    return openPdf(file, async (doc) => {
      const results: Result[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const { canvas } = await render(doc, n);
        results.push({
          name: "page-" + String(n).padStart(3, "0") + ".jpg",
          blob: await jpeg(canvas),
        });
        canvas.width = canvas.height = 0;
        update(n, doc.numPages);
      }
      return pack(results, base + "-images");
    });
  if (slug === "split-pdf" || slug === "edit-pdf") {
    const doc = await PDFDocument.load(await file.arrayBuffer());
    if (slug === "edit-pdf") {
      await annotate(doc, file, opts.marks);
      return { blob: await pdfBlob(doc), name: base + "-edited.pdf" };
    }
    const groups = parseRanges(opts.ranges, doc.getPageCount());
    const results: Result[] = [];
    for (const [i, indexes] of groups.entries()) {
      const part = await PDFDocument.create();
      for (const page of await part.copyPages(doc, indexes)) part.addPage(page);
      results.push({
        blob: await pdfBlob(part),
        name: "part-" + String(i + 1).padStart(3, "0") + ".pdf",
      });
      update(i + 1, groups.length);
    }
    return pack(results, base + "-split");
  }
  const out = await PDFDocument.create();
  for (const [i, item] of items.entries()) {
    if (slug === "jpg-to-pdf") await addPhoto(out, item.file, opts.orientation);
    else if (slug === "merge-pdf") {
      const doc = await PDFDocument.load(await item.file.arrayBuffer());
      for (const page of await out.copyPages(doc, doc.getPageIndices()))
        out.addPage(page);
    } else throw new Error("Unsupported operation.");
    update(i + 1, items.length);
  }
  return {
    blob: await pdfBlob(out),
    name: slug === "merge-pdf" ? "merged.pdf" : "images.pdf",
  };
}
