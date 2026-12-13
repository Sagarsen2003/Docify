"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useDropzone } from "react-dropzone";
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  CircleCheck,
  CloudUpload,
  Download,
  FileText,
  HardDrive,
  LoaderCircle,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { inputs, remember, stored, type Tool } from "@/lib/tools";
import {
  convert,
  defaults,
  download,
  LIMIT,
  size,
  type Item,
  type Options,
  type Result,
} from "@/lib/workspace";
import Header from "./Header";
import ToolIcon from "./ToolIcon";
import Editor from "./Editor";

export default function Workspace({ tool }: { tool: Tool }) {
  const { slug, title, input } = tool;
  const multi = slug === "merge-pdf" || slug === "jpg-to-pdf";
  const [items, setItems] = useState<Item[]>([]);
  const [opts, setOpts] = useState<Options>(defaults);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Result>();
  const accept = inputs[input];
  const extensions = Object.values(accept).flat();
  const types = extensions.join(", ").replaceAll(".", "").toUpperCase();
  useEffect(() => {
    remember("recent", [slug, ...stored("recent").filter((s) => s !== slug)]);
  }, [slug]);

  function reset() {
    setItems([]);
    setResult(undefined);
    setOpts(defaults);
    setError("");
    setProgress(0);
  }
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept,
    multiple: multi,
    maxSize: LIMIT,
    minSize: 1,
    disabled: !!busy || !!result,
    onDrop: async (files, rejected) => {
      if (
        rejected.length ||
        !files.length ||
        files.some(
          (f) => !extensions.some((ext) => f.name.toLowerCase().endsWith(ext)),
        )
      ) {
        setError(
          "Select " +
            (multi ? "" : "one ") +
            types +
            " file" +
            (multi ? "s" : "") +
            " up to 50 MB" +
            (multi ? " in total." : "."),
        );
        return;
      }
      if (
        [...items, ...files].reduce(
          (s, f) => s + ("file" in f ? f.file.size : f.size),
          0,
        ) > LIMIT
      ) {
        setError("Select files totaling 50 MB or less.");
        return;
      }
      setBusy("Reading files");
      setError("");
      try {
        if (input !== "pdf" && input !== "jpg") {
          setItems([{ file: files[0], id: crypto.randomUUID() }]);
          return;
        }
        const { preview } = await import("@/lib/pdf");
        const next: Item[] = [];
        for (const file of files) next.push(await preview(file, input));
        setItems((prev) => (multi ? [...prev, ...next] : next));
      } catch {
        setError(
          "Couldn’t preview this file. Choose a valid, unlocked " +
            types +
            " file.",
        );
      } finally {
        setBusy("");
      }
    },
  });
  function move(i: number, delta: number) {
    const copy = [...items];
    [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]];
    setItems(copy);
  }
  async function run() {
    setBusy("Processing");
    setProgress(0);
    setError("");
    try {
      const output =
        "api" in tool
          ? await convert(tool, items[0].file, opts)
          : await (
              await import("@/lib/pdf")
            ).processLocal(slug, items, opts, setProgress);
      setResult(output);
      download(output);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Processing failed. Please try again.",
      );
    } finally {
      setBusy("");
    }
  }
  const disabled =
    !!busy ||
    (slug === "merge-pdf" && items.length < 2) ||
    (slug === "edit-pdf" && !opts.marks.length);
  return (
    <main className="shell">
      <Header />
      <section className="workspace glass">
        <div className="toolTitle">
          <ToolIcon tool={tool} />
          <div>
            <h1>{title}</h1>
            <p className="subtitle">{tool.description}</p>
          </div>
        </div>
        {result ? (
          <div className="success" role="status">
            <CircleCheck size={52} color="#009565" />
            <h2>Your file is ready</h2>
            <p>
              {result.name} · {size(result.blob.size)}
            </p>
            {slug === "compress-pdf" && (
              <p>
                {result.blob.size === items[0].file.size
                  ? "This setting couldn’t reduce the file size. Your original PDF was returned."
                  : `Reduced from ${size(items[0].file.size)} by ${((1 - result.blob.size / items[0].file.size) * 100).toFixed(1)}%.`}
              </p>
            )}
            <div className="row justify-center">
              <button className="primary" onClick={() => download(result)}>
                <Download size={19} />
                Download again
              </button>
              <button className="secondary" onClick={reset}>
                <RotateCcw size={16} />
                Start Over
              </button>
            </div>
          </div>
        ) : (
          <>
            <input {...getInputProps({ "aria-label": "Choose files" })} />
            {!items.length ? (
              <div
                {...getRootProps({
                  className: "drop glass" + (isDragActive ? " dragging" : ""),
                  role: "button",
                  "aria-label": "Select " + types + " files",
                })}
              >
                <CloudUpload size={58} strokeWidth={1.45} />
                <h2>
                  {isDragActive
                    ? "Drop to add"
                    : multi
                      ? "Drop your files here"
                      : "Drop your file here"}
                </h2>
                <p>
                  {types} · Up to 50 MB{multi ? " total" : ""}
                </p>
                <span className="primary">
                  <Plus size={19} />
                  {multi ? "Select files" : "Select file"}
                </span>
              </div>
            ) : (
              <fieldset disabled={!!busy}>
                <div className="row justify-between mb-4">
                  <strong>
                    {items.length} {items.length === 1 ? "file" : "files"}{" "}
                    selected
                  </strong>
                  {multi && (
                    <button className="secondary" onClick={open}>
                      <Plus size={16} />
                      Add files
                    </button>
                  )}
                </div>
                <ol className="files">
                  {items.map((item, i) => (
                    <li key={item.id}>
                      {item.thumbnail ? (
                        <Image
                          src={item.thumbnail}
                          width={46}
                          height={58}
                          alt=""
                          unoptimized
                        />
                      ) : (
                        <FileText size={32} />
                      )}
                      <div className="fileName">
                        <strong title={item.file.name}>{item.file.name}</strong>
                        <p>
                          {size(item.file.size)}
                          {item.pages &&
                            " · " +
                              item.pages +
                              (item.pages === 1 ? " page" : " pages")}
                        </p>
                      </div>
                      {multi && (
                        <>
                          <button
                            className="round"
                            aria-label={"Move up " + item.file.name}
                            disabled={!i}
                            onClick={() => move(i, -1)}
                          >
                            <ArrowUp size={17} />
                          </button>
                          <button
                            className="round"
                            aria-label={"Move down " + item.file.name}
                            disabled={i === items.length - 1}
                            onClick={() => move(i, 1)}
                          >
                            <ArrowDown size={17} />
                          </button>
                        </>
                      )}
                      <button
                        className="round"
                        aria-label={"Remove " + item.file.name}
                        onClick={() =>
                          items.length === 1
                            ? reset()
                            : setItems(items.filter((f) => f.id !== item.id))
                        }
                      >
                        <X size={17} />
                      </button>
                    </li>
                  ))}
                </ol>
                {slug === "merge-pdf" && items.length === 1 && (
                  <p className="hint">Add at least one more PDF to merge.</p>
                )}
                {slug === "split-pdf" && (
                  <div className="options">
                    <label>
                      Page ranges
                      <input
                        className="field"
                        placeholder="1-3, 4, 5-7"
                        value={opts.ranges}
                        onChange={(e) =>
                          setOpts({ ...opts, ranges: e.target.value })
                        }
                      />
                    </label>
                    <p>
                      Each range becomes one PDF. Leave blank for one PDF per
                      page. Multiple PDFs download as a ZIP.
                    </p>
                  </div>
                )}
                {slug === "compress-pdf" && (
                  <div className="options">
                    <strong>Compression level</strong>
                    <div className="row">
                      {(["Low", "Medium", "High"] as const).map((level) => (
                        <button
                          key={level}
                          className="secondary"
                          aria-pressed={opts.level === level}
                          onClick={() => setOpts({ ...opts, level })}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                    <p>
                      Higher compression makes images smaller and can reduce
                      detail.
                    </p>
                  </div>
                )}
                {slug === "jpg-to-pdf" && (
                  <div className="options">
                    <strong>A4 orientation</strong>
                    <div className="row">
                      {(["Auto", "Portrait", "Landscape"] as const).map(
                        (orientation) => (
                          <button
                            key={orientation}
                            className="secondary"
                            aria-pressed={opts.orientation === orientation}
                            onClick={() => setOpts({ ...opts, orientation })}
                          >
                            {orientation}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                )}
                {slug === "edit-pdf" && (
                  <Editor
                    item={items[0]}
                    marks={opts.marks}
                    change={(marks) => setOpts({ ...opts, marks })}
                  />
                )}
                {slug === "pdf-to-jpg" && (
                  <p className="hint">
                    Multiple pages download together as a ZIP.
                  </p>
                )}
                {slug === "pdf-to-powerpoint" && (
                  <p className="hint">Each page becomes a full-slide image.</p>
                )}
                <div className="row justify-end mt-7">
                  <button className="secondary" onClick={reset}>
                    Start Over
                  </button>
                  <button className="primary" disabled={disabled} onClick={run}>
                    {title}
                    <ArrowRight size={18} />
                  </button>
                </div>
              </fieldset>
            )}
            {busy && (
              <p role="status" className="row justify-center mt-5">
                <LoaderCircle className="animate-spin" size={20} />
                {busy}
                {progress ? " " + progress + "%" : "…"}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </>
        )}
        {!("api" in tool) && (
          <div className="processing">
            <HardDrive size={16} />
            Processed in your browser. No uploads.
          </div>
        )}
      </section>
    </main>
  );
}
