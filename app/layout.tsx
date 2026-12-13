import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import GlassEffects from "@/components/GlassEffects";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Docify — Your PDF toolkit", template: "%s · Docify" },
  applicationName: "Docify",
  description:
    "Organize, convert, compress and annotate PDF files with Docify.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wallpaper" aria-hidden="true" />
        <GlassEffects />
        {children}
      </body>
    </html>
  );
}
