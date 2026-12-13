"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Star, X } from "lucide-react";
import { tools, stored, remember, type View, type Slug } from "@/lib/tools";
import Header from "./Header";
import ToolIcon from "./ToolIcon";

export default function Dashboard() {
  const [view, setView] = useState<View>("All tools");
  const [query, search] = useState("");
  const [favorites, setFavorites] = useState<Slug[]>([]);
  const [recent, setRecent] = useState<Slug[]>([]);
  const info = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function refresh() {
      setFavorites(stored("favorites"));
      setRecent(stored("recent"));
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  function toggle(slug: Slug) {
    const next = favorites.includes(slug)
      ? favorites.filter((s) => s !== slug)
      : [...favorites, slug];
    setFavorites(next);
    remember("favorites", next);
  }
  const collection =
    view === "Recent"
      ? recent.flatMap((s) => tools.filter((t) => t.slug === s))
      : tools.filter((t) => view === "All tools" || favorites.includes(t.slug));
  const visible = collection.filter((t) =>
    [t.title, t.description, t.slug, "output" in t ? t.output : ""]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <main className="shell">
      <Header
        menu={{
          view,
          query,
          search,
          select: (name) => {
            setView(name);
            search("");
          },
        }}
      />
      <section className="hero">
        <h1>
          {view === "All tools"
            ? "Your PDF toolkit"
            : view === "Recent"
              ? "Recent tools"
              : "Favorites"}
        </h1>
        <p>
          {view === "All tools"
            ? "Everything you need to organize, convert, and edit PDFs."
            : view === "Recent"
              ? "Tools you’ve opened on this device."
              : "Quick access to your starred tools."}
        </p>
      </section>
      {visible.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {visible.map((tool) => {
            const active = favorites.includes(tool.slug);
            return (
              <article className="card glass" key={tool.slug}>
                <Link href={"/tool/" + tool.slug} className="cardLink">
                  <ToolIcon tool={tool} />
                  <div>
                    <h2>{tool.title}</h2>
                    <p>{tool.description}</p>
                  </div>
                </Link>
                <button
                  className="favorite"
                  aria-label={`${active ? "Unstar" : "Star"} ${tool.title}`}
                  aria-pressed={active}
                  onClick={() => toggle(tool.slug)}
                >
                  <Star
                    size={18}
                    strokeWidth={1.8}
                    fill={active ? "currentColor" : "none"}
                  />
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="glass empty" role="status">
          {query
            ? "No matching tools."
            : view === "Favorites"
              ? "Select the star on a tool to save it here."
              : "Open a tool to see it here."}
          <button
            className="secondary"
            onClick={() => {
              search("");
              setView("All tools");
            }}
          >
            Show all tools
          </button>
        </div>
      )}
      <footer>
        <span>
          Developed By <strong>Sagar Sengupta</strong>
        </span>
        <a
          href="https://github.com/Sagarsen2003"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <button
          aria-label="File privacy and history"
          title="File privacy and history"
          onClick={() => info.current?.showModal()}
        >
          <ShieldCheck size={17} />
        </button>
      </footer>
      <dialog ref={info} className="glass privacy">
        <button
          className="round float-right"
          aria-label="Close"
          onClick={() => info.current?.close()}
        >
          <X size={18} />
        </button>
        <h2>File privacy and history</h2>
        <p>
          Merge, split, edit, and JPG conversions run in your browser. These
          files stay on your device.
        </p>
        <p>
          Compression and Office conversions send your file to the conversion
          server when you start processing. The server removes temporary files
          after the response.
        </p>
        <p>
          This browser remembers favorites and recent tools. It doesn’t save
          file names or contents.
        </p>
        <button
          className="secondary"
          onClick={() => {
            remember("recent", []);
            setRecent([]);
            info.current?.close();
          }}
        >
          Clear recent tools
        </button>
      </dialog>
    </main>
  );
}
