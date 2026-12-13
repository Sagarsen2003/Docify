import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Grid2X2, History, Search, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import type { View } from "@/lib/tools";

type Props = {
  view: View;
  select: (v: View) => void;
  query: string;
  search: (s: string) => void;
};
const views = [
  ["All tools", Grid2X2],
  ["Favorites", Star],
  ["Recent", History],
] as const;

export default function Header({ menu }: { menu?: Props }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (
        field.current &&
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        document.activeElement !== field.current
      ) {
        e.preventDefault();
        field.current.focus();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  return (
    <header className={`glass header ${menu ? "" : "simple"}`}>
      <Link href="/" className="brand" aria-label="Docify home">
        <Image
          src="/icon.svg?v=docify"
          width={42}
          height={42}
          alt=""
          unoptimized
        />
        Docify
      </Link>
      {menu ? (
        <>
          <nav aria-label="Tool collections">
            {views.map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={menu.view === name}
                onClick={() => menu.select(name)}
              >
                <Icon size={17} />
                {name}
              </button>
            ))}
          </nav>
          <label className="search">
            <Search size={18} />
            <input
              ref={field}
              type="search"
              aria-label="Search tools"
              placeholder="Search tools"
              value={menu.query}
              onChange={(e) => menu.search(e.target.value)}
            />
            {!menu.query && <kbd>/</kbd>}
          </label>
        </>
      ) : (
        <Link href="/" className="secondary">
          <ArrowLeft size={17} />
          All tools
        </Link>
      )}
    </header>
  );
}
