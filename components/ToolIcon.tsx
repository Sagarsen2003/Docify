import { Image as Picture, PencilLine, Shrink } from "lucide-react";
import type { Tool } from "@/lib/tools";

export default function ToolIcon({ tool }: { tool: Tool }) {
  const { slug, color, input } = tool;
  const letter = { blue: "W", green: "X", orange: "P" }[color as string];
  const reverse = input !== "pdf";
  const picture = color === "gold";
  return (
    <div
      className={`art ${color} ${reverse ? "reverse" : ""}`}
      aria-hidden="true"
    >
      <div className="sheet">
        <i />
        <i />
        <i />
      </div>
      <div className="tile">
        {letter ||
          (picture ? (
            <Picture />
          ) : slug === "edit-pdf" ? (
            <PencilLine />
          ) : slug === "compress-pdf" ? (
            <Shrink />
          ) : (
            <svg
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {slug === "merge-pdf" ? (
                <path d="M6 27v-4c0-6 10-5 10-12V4m-6 6 6-6 6 6m4 17v-4c0-6-10-5-10-12" />
              ) : (
                <path d="M16 28v-7C16 14 6 16 6 9V4m-5 5 5-5 5 5m5 12c0-7 10-5 10-12V4m-5 5 5-5 5 5" />
              )}
            </svg>
          ))}
      </div>
    </div>
  );
}
