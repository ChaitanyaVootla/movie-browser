"use client";

import { useEffect, useRef } from "react";
import styles from "./guide.module.css";

/** Delay before the canvas takes over, so the HTML title's own entrance finishes first. */
const TAKEOVER_MS = 1700;
const MAX_GRAINS = 16000;
/** Radius, in CSS pixels, of the wind around the pointer. */
const POINTER_RADIUS = 120;

/**
 * The page title as loose sand. Each grain has a home on a letter and is held
 * there by a spring. The pointer pushes grains away like a hand through sand,
 * and scrolling lets the wind take them; scroll back and they settle again.
 *
 * Progressive enhancement over the real HTML title (`#${titleId}`): that element
 * supplies the position, size and typeface, stays in the DOM for readers and
 * crawlers, and is only hidden once the canvas is drawing. With reduced motion,
 * no 2D canvas, or no title element, nothing happens and the HTML title remains.
 */
export function SandTitle({ titleId }: { titleId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const title = document.getElementById(titleId);
    if (!canvas || !title) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const text = (title.textContent ?? "").toUpperCase();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0;
    let height = 0;
    let count = 0;
    let homeX = new Float32Array(0);
    let homeY = new Float32Array(0);
    let posX = new Float32Array(0);
    let posY = new Float32Array(0);
    let velX = new Float32Array(0);
    let velY = new Float32Array(0);
    let seed = new Float32Array(0);
    let pointerX = -9999;
    let pointerY = -9999;
    let grainStep = 2;
    let frame = 0;
    let visible = true;
    let disposed = false;

    function build() {
      if (!canvas || !title || !ctx) return;
      const box = canvas.getBoundingClientRect();
      const rect = title.getBoundingClientRect();
      width = Math.max(1, Math.round(box.width));
      height = Math.max(1, Math.round(box.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      // Draw the word off-screen with the title's own typography, then keep the
      // pixels that landed on a letter as grain homes.
      const style = window.getComputedStyle(title);
      const fontSize = parseFloat(style.fontSize);
      const off = document.createElement("canvas");
      off.width = width;
      off.height = height;
      const offCtx = off.getContext("2d", { willReadFrequently: true });
      if (!offCtx) return;
      offCtx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
      offCtx.textAlign = "center";
      offCtx.textBaseline = "alphabetic";
      const spacing = parseFloat(style.letterSpacing) || 0;
      if ("letterSpacing" in offCtx) {
        (offCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          `${spacing}px`;
      }
      offCtx.fillStyle = "#fff";
      // Ask the layout where the baseline really is: a zero-size inline-block sits on it.
      const probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      title.appendChild(probe);
      const baseline = probe.getBoundingClientRect().bottom - box.top;
      probe.remove();
      const centreX = rect.left - box.left + rect.width / 2 + spacing / 2;
      offCtx.fillText(text, centreX, baseline);

      const pixels = offCtx.getImageData(0, 0, width, height).data;
      const homes: number[] = [];
      let step = 2;
      for (;;) {
        homes.length = 0;
        for (let y = 0; y < height; y += step) {
          for (let x = 0; x < width; x += step) {
            if ((pixels[(y * width + x) * 4 + 3] ?? 0) > 110) homes.push(x, y);
          }
        }
        if (homes.length / 2 <= MAX_GRAINS) break;
        step += 1;
      }

      grainStep = step;
      count = homes.length / 2;
      homeX = new Float32Array(count);
      homeY = new Float32Array(count);
      posX = new Float32Array(count);
      posY = new Float32Array(count);
      velX = new Float32Array(count);
      velY = new Float32Array(count);
      seed = new Float32Array(count);
      for (let i = 0; i < count; i += 1) {
        const x = homes[i * 2] ?? 0;
        const y = homes[i * 2 + 1] ?? 0;
        homeX[i] = x;
        homeY[i] = y;
        // Start at home: the swap from HTML text to grains is invisible.
        posX[i] = x;
        posY[i] = y;
        seed[i] = Math.random();
      }
      if (count > 0) title.dataset.sand = "on";
    }

    function tick(now: number) {
      if (disposed || !ctx) return;
      frame = window.requestAnimationFrame(tick);
      if (!visible || count === 0) return;

      // 0 at the top of the page, 1 once the hero has mostly scrolled away.
      const wind = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.75)));
      const hold = 0.05 * (1 - wind) * (1 - wind);
      const radiusSq = POINTER_RADIUS * POINTER_RADIUS;
      // Grains nearly touch at rest, so the settled word reads as solid as type.
      const grain = Math.max(1, grainStep * dpr * 0.94);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx.fillStyle = "#f1e9da";

      for (let i = 0; i < count; i += 1) {
        const s = seed[i] ?? 0;
        let ax = ((homeX[i] ?? 0) - (posX[i] ?? 0)) * hold;
        let ay = ((homeY[i] ?? 0) - (posY[i] ?? 0)) * hold;

        // Wind: a steady push with a little turbulence per grain.
        ax += wind * (0.5 + s * 1.3);
        ay += wind * (Math.sin(now * 0.0016 + s * 40) * 0.45 - 0.12);

        const dx = (posX[i] ?? 0) - pointerX;
        const dy = (posY[i] ?? 0) - pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq < radiusSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const push = (1 - dist / POINTER_RADIUS) * 2.6;
          ax += (dx / dist) * push;
          ay += (dy / dist) * push;
        }

        const vx = ((velX[i] ?? 0) + ax) * 0.86;
        const vy = ((velY[i] ?? 0) + ay) * 0.86;
        velX[i] = vx;
        velY[i] = vy;
        posX[i] = (posX[i] ?? 0) + vx;
        posY[i] = (posY[i] ?? 0) + vy;

        ctx.globalAlpha = 0.78 + s * 0.22;
        ctx.fillRect((posX[i] ?? 0) * dpr, (posY[i] ?? 0) * dpr, grain, grain);
      }
      ctx.globalAlpha = 1;
    }

    function onPointer(event: PointerEvent) {
      const box = canvas!.getBoundingClientRect();
      pointerX = event.clientX - box.left;
      pointerY = event.clientY - box.top;
    }
    function onLeave() {
      pointerX = -9999;
      pointerY = -9999;
    }

    const observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);

    let resizeTimer = 0;
    function onResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        // Measure against the real title again: show it for one frame of layout.
        delete title!.dataset.sand;
        build();
      }, 200);
    }

    const start = window.setTimeout(() => {
      void document.fonts.ready.then(() => {
        if (disposed) return;
        build();
        frame = window.requestAnimationFrame(tick);
      });
    }, TAKEOVER_MS);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      window.clearTimeout(start);
      window.clearTimeout(resizeTimer);
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      delete title.dataset.sand;
    };
  }, [titleId]);

  return <canvas ref={canvasRef} className={styles.sand} aria-hidden="true" />;
}
