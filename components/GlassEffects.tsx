"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const ns = "http://www.w3.org/2000/svg";

// A neutral center preserves legibility. The rim samples the backdrop along
// the inward normal of the rounded rectangle, as a convex edge would.
function lensMap(w: number, h: number, r: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const frame = ctx.createImageData(w, h);
  const pixels = frame.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - w / 2,
        dy = y + 0.5 - h / 2;
      const nx = Math.max(0, Math.abs(dx) - w / 2 + r) * Math.sign(dx);
      const ny = Math.max(0, Math.abs(dy) - h / 2 + r) * Math.sign(dy);
      const length = Math.sqrt(nx * nx + ny * ny);
      const depth = Math.max(0, r - length);
      const amount =
        length && depth < 14 ? (125 * (1 - depth / 14) ** 2) / length : 0;
      const i = (y * w + x) * 4;
      pixels[i] = 128 - amount * nx;
      pixels[i + 1] = 128 - amount * ny;
      pixels[i + 3] = 255;
    }
  }
  ctx.putImageData(frame, 0, 0);
  return canvas.toDataURL();
}

const surfaces =
  ".glass, .primary, .secondary, .round, .favorite, .search, nav button, footer, .files li, .field, .success";

function trackGlass(
  wave: HTMLDivElement,
  waveFill: HTMLDivElement,
  wallpaper: HTMLElement,
) {
  const still = matchMedia(
    "(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more)",
  );
  let active: HTMLElement[] = [];
  let frame = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  let visible = false;

  function animate() {
    x += (targetX - x) * 0.24;
    y += (targetY - y) * 0.24;
    const maxX = innerWidth * 0.03;
    const maxY = innerHeight * 0.03;
    const px = Math.max(-maxX, Math.min(maxX, (innerWidth / 2 - x) * 0.042));
    const py = Math.max(-maxY, Math.min(maxY, (innerHeight / 2 - y) * 0.042));
    const ox = x + wave.clientWidth * 0.06 - px;
    const oy = y + wave.clientHeight * 0.06 - py;
    wave.style.setProperty("--wave-x", `${x.toFixed(1)}px`);
    wave.style.setProperty("--wave-y", `${y.toFixed(1)}px`);
    waveFill.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    waveFill.style.transform = `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0) scale(1.045)`;
    wallpaper.style.transform = `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0)`;
    frame =
      Math.abs(x - targetX) + Math.abs(y - targetY) > 0.4
        ? requestAnimationFrame(animate)
        : 0;
  }
  function reset() {
    for (const el of active) el.removeAttribute("data-clear");
    active = [];
    visible = false;
    wave.style.opacity = "0";
    cancelAnimationFrame(frame);
    frame = 0;
    wallpaper.style.transition = "transform .48s ease-out";
    wallpaper.style.removeProperty("transform");
    waveFill.style.transition = "transform .48s ease-out";
    waveFill.style.removeProperty("transform");
  }
  function move(e: PointerEvent) {
    if (!(e.target instanceof Element)) return;
    const next: HTMLElement[] = [];
    let el = e.target.closest<HTMLElement>(surfaces);
    while (el) {
      next.push(el);
      el = el.parentElement?.closest<HTMLElement>(surfaces) ?? null;
    }
    if (!next.length) {
      if (active.length) reset();
      return;
    }
    for (const old of active)
      if (!next.includes(old)) old.removeAttribute("data-clear");
    active = next;
    for (const item of active) {
      const box = item.getBoundingClientRect();
      if (!item.hasAttribute("data-clear")) item.setAttribute("data-clear", "");
      if (!still.matches) {
        item.style.setProperty(
          "--spot-x",
          Math.round(e.clientX - box.left) + "px",
        );
        item.style.setProperty(
          "--spot-y",
          Math.round(e.clientY - box.top) + "px",
        );
      }
    }
    if (still.matches) return;
    targetX = Math.max(0, Math.min(innerWidth, e.clientX));
    targetY = Math.max(0, Math.min(innerHeight, e.clientY));
    if (!visible) {
      x = targetX;
      y = targetY;
      wave.style.setProperty("--wave-x", `${x.toFixed(1)}px`);
      wave.style.setProperty("--wave-y", `${y.toFixed(1)}px`);
      wave.style.opacity = "1";
      wallpaper.style.transition = "transform .32s ease-out";
      waveFill.style.transition = "transform .32s ease-out";
      visible = true;
    }
    if (!frame) frame = requestAnimationFrame(animate);
  }
  function endTouch(e: PointerEvent) {
    if (e.pointerType !== "mouse") reset();
  }
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  document.addEventListener("pointermove", move, options);
  document.addEventListener("pointerdown", move, options);
  document.addEventListener("pointerup", endTouch, options);
  document.addEventListener("pointercancel", reset, options);
  document.documentElement.addEventListener("pointerleave", reset, options);
  window.addEventListener("blur", reset, options);
  window.addEventListener("scroll", reset, options);
  still.addEventListener("change", reset, options);
  return () => {
    events.abort();
    reset();
  };
}

export default function GlassEffects() {
  const defs = useRef<SVGDefsElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const waveFill = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => {
    const root = defs.current!;
    const shell = document.querySelector(".shell");
    if (!shell) return;
    const supportsLens =
      CSS.supports("backdrop-filter", "url(#lens)") &&
      /Chrome\//.test(navigator.userAgent);
    const cleanup = trackGlass(
      wave.current!,
      waveFill.current!,
      document.querySelector<HTMLElement>(".wallpaper")!,
    );
    const shapes = new Map<string, SVGFilterElement>();
    const watched = new Set<HTMLElement>();
    const lensIds = new Map<HTMLElement, string>();
    let frame = 0;
    let clipFrame = 0;
    function syncEdgeLenses() {
      clipFrame = 0;
      for (const el of watched) {
        const id = lensIds.get(el);
        if (!id) continue;
        const rect = el.getBoundingClientRect();
        // Suppress inward rim displacement when only a thin slice peeks across a viewport edge.
        const edgeClipped =
          (rect.top < 0 && rect.bottom < 48) ||
          (rect.bottom > innerHeight && rect.top > innerHeight - 48) ||
          (rect.left < 0 && rect.right < 48) ||
          (rect.right > innerWidth && rect.left > innerWidth - 48);
        if (edgeClipped) el.style.removeProperty("--lens");
        else el.style.setProperty("--lens", "url(#" + id + ")");
      }
    }
    function refresh() {
      const used = new Set<string>();
      for (const el of watched) {
        if (!el.isConnected) {
          observer.unobserve(el);
          watched.delete(el);
          lensIds.delete(el);
          continue;
        }
        const w = el.offsetWidth,
          h = el.offsetHeight;
        if (!w || !h || w * h > 850000) {
          lensIds.delete(el);
          el.style.removeProperty("--lens");
          continue;
        }
        const r = Math.round(
          Math.min(
            parseFloat(getComputedStyle(el).borderTopLeftRadius),
            h / 2,
            w / 2,
          ),
        );
        const id = "lens-" + [w, h, r].join("-");
        used.add(id);
        if (!shapes.has(id)) {
          const filter = document.createElementNS(ns, "filter");
          filter.id = id;
          filter.setAttribute("color-interpolation-filters", "sRGB");
          for (const k of ["x", "y", "width", "height"])
            filter.setAttribute(k, k.length === 1 ? "0%" : "100%");
          const map = document.createElementNS(ns, "feImage");
          map.setAttribute("href", lensMap(w, h, r));
          map.setAttribute("preserveAspectRatio", "none");
          map.setAttribute("result", "map");
          const warp = document.createElementNS(ns, "feDisplacementMap");
          warp.setAttribute("in", "SourceGraphic");
          warp.setAttribute("in2", "map");
          warp.setAttribute("scale", "48");
          warp.setAttribute("xChannelSelector", "R");
          warp.setAttribute("yChannelSelector", "G");
          const smooth = document.createElementNS(ns, "feGaussianBlur");
          smooth.setAttribute("stdDeviation", "0.55");
          smooth.setAttribute("edgeMode", "duplicate");
          filter.append(map, warp, smooth);
          root.append(filter);
          shapes.set(id, filter);
        }
        lensIds.set(el, id);
      }
      syncEdgeLenses();
      for (const [id, filter] of shapes)
        if (!used.has(id)) {
          filter.remove();
          shapes.delete(id);
        }
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refresh);
    }
    function scheduleClip() {
      if (!supportsLens || clipFrame) return;
      clipFrame = requestAnimationFrame(syncEdgeLenses);
    }
    const observer = new ResizeObserver(schedule);
    function register() {
      if (!supportsLens) return;
      shell
        ?.querySelectorAll<HTMLElement>(".header,.card,.workspace,.empty")
        .forEach((el) => {
          if (!watched.has(el)) {
            watched.add(el);
            observer.observe(el);
          }
        });
      schedule();
    }
    const changes = new MutationObserver(register);
    register();
    if (supportsLens) {
      changes.observe(shell, { childList: true, subtree: true });
      window.addEventListener("scroll", scheduleClip, { passive: true });
      window.addEventListener("resize", scheduleClip, { passive: true });
    }
    return () => {
      cleanup();
      changes.disconnect();
      observer.disconnect();
      window.removeEventListener("scroll", scheduleClip);
      window.removeEventListener("resize", scheduleClip);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(clipFrame);
      for (const el of watched) el.style.removeProperty("--lens");
      root.replaceChildren();
    };
  }, [path]);
  return (
    <>
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        className="absolute pointer-events-none"
      >
        <defs ref={defs} />
      </svg>
      <div className="caustic" ref={wave} aria-hidden="true">
        <div className="causticFill" ref={waveFill} />
      </div>
    </>
  );
}
