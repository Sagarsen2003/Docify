import type { Tool } from "./tools";

export type Item = {
  id: string;
  file: File;
  thumbnail?: string;
  pages?: number;
};
export type Mark = {
  page: number;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
};
export type Options = {
  ranges: string;
  orientation: "Auto" | "Portrait" | "Landscape";
  level: "Low" | "Medium" | "High";
  marks: Mark[];
};
export const defaults: Options = {
  ranges: "",
  orientation: "Auto",
  level: "Medium",
  marks: [],
};
export type Result = { blob: Blob; name: string };
export const LIMIT = 50 * 1024 * 1024;

export function size(n: number) {
  return n < 1024
    ? n + " B"
    : n < 1024 ** 2
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1024 ** 2).toFixed(2) + " MB";
}
export function download({ blob, name }: Result) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function convert(
  tool: Extract<Tool, { api: string }>,
  file: File,
  options: Options,
): Promise<Result> {
  const form = new FormData();
  form.append("file", file);
  if (tool.api === "compress")
    form.append("level", options.level.toLowerCase());
  const host = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
  let response: Response;
  try {
    response = await fetch(host + "/api/" + tool.api, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(210000),
    });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError")
      throw new Error("The conversion timed out. Try a smaller file.");
    throw new Error(
      "Cannot reach the conversion service. Check that the FastAPI server is running.",
    );
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Conversion failed. Check your document and try again.",
    );
  }
  const blob = await response.blob();
  if (!blob.size || response.headers.get("content-type")?.includes("text/html"))
    throw new Error("No output received from the conversion service.");
  const base = file.name.replace(/\.[^.]+$/, "");
  return {
    blob,
    name:
      base + (tool.api === "compress" ? "-compressed" : "") + "." + tool.output,
  };
}
