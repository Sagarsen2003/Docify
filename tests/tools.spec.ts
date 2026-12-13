import { expect, test, type Page } from "@playwright/test";
import { PDFDocument, degrees } from "pdf-lib";
import JSZip from "jszip";
import { readFile, writeFile } from "node:fs/promises";

async function pdf(name: string, widths: number[], rotate = false) {
  const doc = await PDFDocument.create();
  for (const width of widths) {
    const page = doc.addPage([width, 420]);
    page.drawText("Docify", { x: 30, y: 370, size: 20 });
    if (rotate) page.setRotation(degrees(90));
  }
  return {
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}
async function output(page: Page, button: string) {
  const download = page.waitForEvent("download", {
    timeout: process.env.LIVE_API ? 180000 : 20000,
  });
  await page.getByRole("button", { name: button, exact: true }).click();
  const file = await download;
  await expect(
    page.getByRole("heading", { name: "Your file is ready" }),
  ).toBeVisible();
  return readFile(await file.path());
}
async function load(page: Page, slug: string) {
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
  await page.goto("/tool/" + slug);
  await expect(page.locator("input[type=file]")).toBeAttached();
  await page.waitForLoadState("networkidle");
  return page.locator("input[type=file]");
}
test("glass reveals the wallpaper and restores the frost when leaving", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const card = page.locator("article").first();
  const clear = "rgba(0, 0, 0, 0)";
  await expect(card).not.toHaveCSS("background-color", clear);
  await card.hover();
  await expect(card).toHaveCSS("background-color", clear);
  await expect(card).toHaveCSS("backdrop-filter", /blur\(0px\)/);
  await expect(page.locator(".caustic")).toHaveCSS("opacity", "1");
  await page.mouse.move(2, 2);
  await expect(card).not.toHaveCSS("background-color", clear);
  await page.keyboard.press("Tab");
  await expect(page.locator("header")).toHaveCSS("background-color", clear);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await card.hover();
  await expect(page.locator(".caustic")).toHaveCSS("opacity", "0");
  await expect(card).toHaveCSS("background-color", clear);
});

test.describe("touch glass", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("the upload area and workspace clear together on press", async ({
    page,
  }) => {
    await load(page, "merge-pdf");
    const area = page.locator(".drop");
    const box = await area.boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box!.x + 40, y: box!.y + 80 }],
    });
    for (const target of [area, page.locator(".workspace")]) {
      await expect(target).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    await expect(area).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});

test("responsive grid, search, favorites and recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("article")).toHaveCount(12);
  await expect(page).toHaveTitle("Docify — Your PDF toolkit");
  await expect(page.getByRole("link", { name: "Docify home" })).toHaveText(
    "Docify",
  );
  await expect(page.locator("footer")).toContainText(
    "Developed By Sagar Sengupta",
  );
  await expect(page.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/Sagarsen2003",
  );
  for (const [width, cols] of [
    [1440, 6],
    [1024, 6],
    [800, 3],
    [670, 2],
    [390, 1],
    [320, 1],
  ]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page
        .locator("article")
        .evaluateAll(
          (nodes) =>
            nodes.filter(
              (n) =>
                n.getBoundingClientRect().top ===
                nodes[0].getBoundingClientRect().top,
            ).length,
        ),
    ).toBe(cols);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Star Merge PDF" }).click();
  await page.getByRole("button", { name: "Favorites" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: "All tools" }).click();
  await page.getByRole("searchbox").fill("split");
  await expect(page.locator("article")).toHaveCount(1);
  await page.locator("article a").click();
  await expect(page.getByRole("heading", { name: "Split PDF" })).toBeVisible();
  await expect(page).toHaveTitle("Split PDF · Docify");
  await page.getByRole("link", { name: "All tools" }).click();
  await page.getByRole("button", { name: "Recent" }).click();
  await expect(page.locator("article h2")).toHaveText("Split PDF");
});
test("Docify keeps favorites from the previous name", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("glasspdf:favorites", '["edit-pdf"]');
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Favorites" }).click();
  await expect(page.locator("article h2")).toHaveText("Edit PDF");
  await page.getByRole("button", { name: "Unstar Edit PDF" }).click();
  await expect(page.locator("article")).toHaveCount(0);
  await page.getByRole("button", { name: "File privacy and history" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("merge order and reset", async ({ page }) => {
  const input = await load(page, "merge-pdf");
  await input.setInputFiles([
    await pdf("one.pdf", [310]),
    await pdf("two.pdf", [340, 380]),
  ]);
  await page
    .getByRole("button", { name: "Move up two.pdf" })
    .click({ timeout: 15000 });
  const doc = await PDFDocument.load(await output(page, "Merge PDF"));
  expect(doc.getPages().map((p) => p.getWidth())).toEqual([340, 380, 310]);
  await page.getByText("Start Over").click();
  await expect(page.getByText("Select files")).toBeVisible();
});
test("split validation and ZIP groups", async ({ page }) => {
  const input = await load(page, "split-pdf");
  await input.setInputFiles(await pdf("input.pdf", [300, 310, 320]));
  await page.getByLabel("Page ranges").fill("1-4");
  await page.getByRole("button", { name: "Split PDF", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "valid page ranges",
  );
  await page.getByLabel("Page ranges").fill("1-2,3");
  const zip = await JSZip.loadAsync(await output(page, "Split PDF"));
  expect(Object.keys(zip.files)).toHaveLength(2);
  expect(
    (
      await PDFDocument.load(
        await zip.file("part-001.pdf")!.async("uint8array"),
      )
    ).getPageCount(),
  ).toBe(2);
});
test("page images and landscape JPG import", async ({ page }) => {
  const input = await load(page, "pdf-to-jpg");
  await input.setInputFiles(await pdf("input.pdf", [300, 310]));
  const zip = await JSZip.loadAsync(await output(page, "PDF to JPG"));
  expect(Object.keys(zip.files)).toHaveLength(2);
  const jpeg = await zip.file("page-001.jpg")!.async("nodebuffer");
  expect(jpeg[0]).toBe(255);
  const photo = await load(page, "jpg-to-pdf");
  await photo.setInputFiles({
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: jpeg,
  });
  await page.getByText("Landscape").click();
  const doc = await PDFDocument.load(await output(page, "JPG to PDF"));
  expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
});
test("place text on a rotated second page", async ({ page }, testInfo) => {
  const input = await load(page, "edit-pdf");
  const original = await pdf("input.pdf", [300, 310], true);
  await input.setInputFiles(original);
  await page.getByLabel("Annotation text").fill("Approved");
  await page.getByLabel("Next page").click();
  await page.getByRole("button", { name: "Place text" }).click();
  const data = await output(page, "Edit PDF");
  await writeFile(testInfo.outputPath("edited.pdf"), data);
  const doc = await PDFDocument.load(data);
  expect(doc.getPageCount()).toBe(2);
  expect(data.length).toBeGreaterThan(original.buffer.length);
});
test("rejected input never enables processing", async ({ page }) => {
  const input = await load(page, "word-to-pdf");
  await expect(page.getByText(/Sent to the conversion server/i)).toHaveCount(0);
  await input.setInputFiles(await pdf("wrong.pdf", [300]));
  await expect(page.locator("main").getByRole("alert")).toContainText("DOCX");
});

if (process.env.LIVE_API) {
  test("live compression and three Office round trips", async ({ page }) => {
    test.setTimeout(720000);
    const doc = await PDFDocument.create();
    const sheet = doc.addPage([500, 500]);
    sheet.drawText("Sales summary", { x: 60, y: 433, size: 16 });
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 130,
        y = 210 + i * 55;
      sheet.drawLine({ start: { x, y: 210 }, end: { x, y: 320 } });
      sheet.drawLine({ start: { x: 60, y }, end: { x: 320, y } });
    }
    sheet.drawText("City", { x: 70, y: 290, size: 12 });
    sheet.drawText("Sales", { x: 200, y: 290, size: 12 });
    sheet.drawText("Pune", { x: 70, y: 235, size: 12 });
    sheet.drawText("145", { x: 200, y: 235, size: 12 });
    const source = {
      name: "sales.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await doc.save()),
    };
    await (await load(page, "compress-pdf")).setInputFiles(source);
    await page.getByRole("button", { name: "High" }).click();
    expect(
      (
        await PDFDocument.load(await output(page, "Compress PDF"))
      ).getPageCount(),
    ).toBe(1);
    for (const [type, ext] of [
      ["Word", "docx"],
      ["PowerPoint", "pptx"],
      ["Excel", "xlsx"],
    ]) {
      const slug = type.toLowerCase();
      await (await load(page, "pdf-to-" + slug)).setInputFiles(source);
      const buffer = await output(page, "PDF to " + type);
      expect(
        (await JSZip.loadAsync(buffer)).file("[Content_Types].xml"),
      ).toBeTruthy();
      await (
        await load(page, slug + "-to-pdf")
      ).setInputFiles({
        name: "office." + ext,
        mimeType: "application/octet-stream",
        buffer,
      });
      const result = await PDFDocument.load(
        await output(page, type + " to PDF"),
      );
      expect(result.getPageCount()).toBeGreaterThan(0);
    }
  });
}
