import type { NextConfig } from "next";
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const pdfjs = dirname(
  createRequire(join(process.cwd(), "package.json")).resolve(
    "pdfjs-dist/package.json",
  ),
);
mkdirSync("public/pdfjs", { recursive: true });
for (const name of [
  "build/pdf.worker.min.mjs",
  "cmaps",
  "standard_fonts",
  "wasm",
]) {
  cpSync(join(pdfjs, name), join("public/pdfjs", name), {
    recursive: true,
    force: true,
  });
}

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  ...(process.env.VERCEL && process.env.NEXT_PUBLIC_API_URL === undefined
    ? { env: { NEXT_PUBLIC_API_URL: "" } }
    : {}),
};
export default config;
