export const inputs = {
  pdf: { "application/pdf": [".pdf"] },
  jpg: { "image/jpeg": [".jpg", ".jpeg"] },
  word: {
    "application/msword": [".doc"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
      ".docx",
    ],
  },
  powerpoint: {
    "application/vnd.ms-powerpoint": [".ppt"],
    "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      [".pptx"],
  },
  excel: {
    "application/vnd.ms-excel": [".xls"],
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
      ".xlsx",
    ],
  },
};
export const tools = [
  {
    slug: "merge-pdf",
    title: "Merge PDF",
    description: "Combine multiple PDFs into one file.",
    color: "red",
    input: "pdf",
  },
  {
    slug: "split-pdf",
    title: "Split PDF",
    description: "Separate pages into individual PDFs.",
    color: "coral",
    input: "pdf",
  },
  {
    slug: "compress-pdf",
    title: "Compress PDF",
    description: "Reduce file size while keeping quality.",
    color: "mint",
    input: "pdf",
    api: "compress",
    output: "pdf",
  },
  {
    slug: "pdf-to-word",
    title: "PDF to Word",
    description: "Convert PDFs into editable Word files.",
    color: "blue",
    input: "pdf",
    api: "pdf-to-word",
    output: "docx",
  },
  {
    slug: "pdf-to-powerpoint",
    title: "PDF to PowerPoint",
    description: "Turn PDF pages into PowerPoint slides.",
    color: "orange",
    input: "pdf",
    api: "pdf-to-pptx",
    output: "pptx",
  },
  {
    slug: "pdf-to-excel",
    title: "PDF to Excel",
    description: "Extract PDF tables into Excel sheets.",
    color: "green",
    input: "pdf",
    api: "pdf-to-excel",
    output: "xlsx",
  },
  {
    slug: "word-to-pdf",
    title: "Word to PDF",
    description: "Convert Word documents to PDF.",
    color: "blue",
    input: "word",
    api: "office-to-pdf",
    output: "pdf",
  },
  {
    slug: "powerpoint-to-pdf",
    title: "PowerPoint to PDF",
    description: "Convert presentations to PDF.",
    color: "orange",
    input: "powerpoint",
    api: "office-to-pdf",
    output: "pdf",
  },
  {
    slug: "excel-to-pdf",
    title: "Excel to PDF",
    description: "Turn spreadsheets into PDF files.",
    color: "green",
    input: "excel",
    api: "office-to-pdf",
    output: "pdf",
  },
  {
    slug: "edit-pdf",
    title: "Edit PDF",
    description: "Add custom text to your PDF pages.",
    color: "purple",
    input: "pdf",
  },
  {
    slug: "pdf-to-jpg",
    title: "PDF to JPG",
    description: "Save each PDF page as a JPG image.",
    color: "gold",
    input: "pdf",
  },
  {
    slug: "jpg-to-pdf",
    title: "JPG to PDF",
    description: "Combine JPG images into a PDF.",
    color: "gold",
    input: "jpg",
  },
] as const;
export type Tool = (typeof tools)[number];
export type Slug = Tool["slug"];
export type View = "All tools" | "Favorites" | "Recent";

export function stored(key: "favorites" | "recent"): Slug[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("docify:" + key) ??
        localStorage.getItem("glasspdf:" + key) ??
        "[]",
    );
    return Array.isArray(value)
      ? value.filter((slug) => tools.some((t) => t.slug === slug))
      : [];
  } catch {
    return [];
  }
}
export function remember(key: "favorites" | "recent", values: Slug[]) {
  try {
    localStorage.setItem("docify:" + key, JSON.stringify(values));
    localStorage.removeItem("glasspdf:" + key);
  } catch {}
}
