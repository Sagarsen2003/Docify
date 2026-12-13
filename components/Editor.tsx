import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import type { Item, Mark } from "@/lib/workspace";

type Props = { item: Item; marks: Mark[]; change: (marks: Mark[]) => void };
export default function Editor({ item, marks, change }: Props) {
  const [page, setPage] = useState(1);
  const [text, setText] = useState("");
  const [color, setColor] = useState("#21265a");
  const [size, setSize] = useState(20);
  const [error, setError] = useState(false);
  const [image, setImage] = useState<{
    canvas: HTMLCanvasElement;
    scale: number;
    page: number;
  }>();
  const base = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    import("@/lib/pdf")
      .then((pdf) => pdf.editorPage(item.file, page))
      .then((data) => {
        if (active) setImage({ ...data, page });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [item, page]);
  useEffect(() => {
    if (!image || !base.current || !layer.current) return;
    base.current.getContext("2d")!.drawImage(image.canvas, 0, 0);
    const { width, height } = image.canvas;
    const ctx = layer.current.getContext("2d")!;
    ctx.clearRect(0, 0, width, height);
    for (const mark of marks.filter((m) => m.page === page)) {
      ctx.fillStyle = mark.color;
      ctx.font = mark.size * image.scale + "px Arial";
      ctx.fillText(mark.text, mark.x * width, mark.y * height);
    }
  }, [image, page, marks]);
  function place(x: number, y: number) {
    if (!text.trim() || image?.page !== page) return;
    const ctx = image.canvas.getContext("2d")!;
    ctx.font = size * image.scale + "px Arial";
    const left = Math.max(
      0,
      Math.min(x, 1 - ctx.measureText(text).width / image.canvas.width),
    );
    const baseline = Math.max(
      (size * image.scale) / image.canvas.height,
      Math.min(y, 1 - (size * 0.25 * image.scale) / image.canvas.height),
    );
    change([...marks, { x: left, y: baseline, page, text, color, size }]);
  }
  return (
    <section className="editor">
      <div className="row">
        <input
          aria-label="Annotation text"
          className="field flex-1 min-w-36"
          placeholder="Type your text"
          value={text}
          maxLength={120}
          onChange={(e) => setText(e.target.value)}
        />
        <input
          type="color"
          aria-label="Text color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
        <select
          className="field"
          aria-label="Font size"
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
        >
          {[8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 60, 72].map((n) => (
            <option value={n} key={n}>
              {n} pt
            </option>
          ))}
        </select>
        <button
          className="secondary"
          disabled={!marks.length}
          onClick={() => {
            setPage(marks.at(-1)!.page);
            change(marks.slice(0, -1));
          }}
        >
          <Undo2 size={16} />
          Undo
        </button>
      </div>
      <p>
        Enter text, then click the page to place it. Press Enter on the page to
        place it in the center.
      </p>
      <div className="row justify-center">
        <button
          className="round"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        Page {page} of {item.pages}
        <button
          className="round"
          aria-label="Next page"
          disabled={page === item.pages}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      {error ? (
        <p role="alert">Couldn’t render this page.</p>
      ) : image?.page === page ? (
        <div className="paper">
          <canvas
            ref={base}
            width={image.canvas.width}
            height={image.canvas.height}
          />
          <canvas
            ref={layer}
            width={image.canvas.width}
            height={image.canvas.height}
            aria-label="Place text"
            role="button"
            tabIndex={0}
            aria-disabled={!text.trim()}
            onKeyDown={(e) => {
              if (e.key === "Enter") place(0.5, 0.5);
            }}
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              place(
                (e.clientX - box.left) / box.width,
                (e.clientY - box.top) / box.height,
              );
            }}
          />
        </div>
      ) : (
        <p role="status">Rendering page…</p>
      )}
    </section>
  );
}
