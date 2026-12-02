import { geoContains, geoDistance, geoGraticule10, geoOrthographic } from "d3-geo";
import {
  createView,
  packLines,
  projectPoint,
  setView,
  traceFill,
  traceStroke,
} from "./globe-raster";
import {
  AUTO_DEG_PER_MS,
  BORDER,
  FLY_MS,
  GRATICULE,
  LAND,
  MAX_TILT,
  RADIUS_SHARE,
  RESUME_AFTER_FLY_MS,
  RESUME_AFTER_TOUCH_MS,
  SMALL_HIT_PX,
  TAP_SLOP_PX,
  clamp,
  easeInOut,
  wrapLongitude,
  type Motion,
  type Palette,
  type Scene,
} from "./globe-scene";

/*
 * SPIKE: the globe's canvas, pointer input and frame loop. Everything here runs
 * outside React: it reads and writes the shared `Motion` object and only calls
 * back when the hovered or selected country changes, or when drawing fails.
 */

export interface GlobeHandlers {
  getScene: () => Scene | null;
  onHover: (code: string | null) => void;
  onSelect: (code: string | null) => void;
  onUnavailable: () => void;
}

/** Start drawing and listening. Returns the function that stops both. */
export function startGlobe(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  motion: Motion,
  palette: Palette,
  handlers: GlobeHandlers
): () => void {
  // d3's projection is kept in step with the view for the inverse (hit tests).
  const projection = geoOrthographic().clipAngle(90);
  const view = createView();
  const graticule = packLines(geoGraticule10().coordinates);

  let frame = 0;
  let last = 0;
  let inView = false;
  let failed = false;

  const applyRotation = () => {
    projection.rotate([motion.rotation[0], motion.rotation[1], 0]);
  };

  const draw = () => {
    const size = motion.size;
    if (size <= 0) return;
    const scene = handlers.getScene();
    const cx = size / 2;
    const cy = size / 2;
    const r = (size / 2) * RADIUS_SHARE;
    setView(view, motion.rotation[0], motion.rotation[1], cx, cy, r);
    ctx.clearRect(0, 0, size, size);

    // Atmosphere: a glow that starts at the limb and fades into the page.
    const halo = ctx.createRadialGradient(cx, cy, r * 0.98, cx, cy, r * 1.13);
    halo.addColorStop(0, palette.glow(0.5));
    halo.addColorStop(0.4, palette.glow(0.14));
    halo.addColorStop(1, palette.glow(0));
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.13, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();

    const ocean = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.05, cx, cy, r);
    ocean.addColorStop(0, palette.ocean[0]);
    ocean.addColorStop(1, palette.ocean[1]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = ocean;
    ctx.fill();

    ctx.beginPath();
    traceStroke(graticule, view, ctx);
    ctx.strokeStyle = GRATICULE;
    ctx.lineWidth = 0.5;
    ctx.stroke();

    if (scene) {
      ctx.beginPath();
      traceFill(scene.land, view, ctx);
      ctx.fillStyle = LAND;
      ctx.fill("evenodd");

      for (const country of scene.data) {
        ctx.beginPath();
        if (traceFill(country.shape, view, ctx) === 0) continue;
        ctx.fillStyle = country.fill.color;
        ctx.globalAlpha = country.fill.alpha;
        ctx.fill("evenodd");
      }
      ctx.globalAlpha = 1;

      ctx.beginPath();
      traceStroke(scene.borders, view, ctx);
      ctx.strokeStyle = BORDER;
      ctx.lineWidth = 0.6;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // Shade toward the limb so the disc reads as a ball.
    const shade = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.35, cx, cy, r);
    shade.addColorStop(0, "rgb(0 0 0 / 0)");
    shade.addColorStop(0.7, "rgb(0 0 0 / 0.14)");
    shade.addColorStop(1, "rgb(0 0 0 / 0.62)");
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = palette.glow(0.45);
    ctx.lineWidth = 1;
    ctx.stroke();

    if (!scene) return;
    const hoveredCountry = motion.hovered ? scene.byCode.get(motion.hovered) : undefined;
    if (hoveredCountry && hoveredCountry.code !== motion.selected) {
      ctx.beginPath();
      traceStroke(hoveredCountry.shape, view, ctx);
      ctx.strokeStyle = "rgb(255 255 255 / 0.9)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    const selectedCountry = motion.selected ? scene.byCode.get(motion.selected) : undefined;
    if (selectedCountry) {
      ctx.beginPath();
      traceStroke(selectedCountry.shape, view, ctx);
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = "round";
      ctx.stroke();
      // A country a few pixels wide needs more than an outline to be found.
      if (selectedCountry.small) {
        const [lon, lat] = selectedCountry.centre;
        const spot = projectPoint(view, lon, lat);
        if (spot) {
          ctx.beginPath();
          ctx.arc(spot[0], spot[1], 10, 0, Math.PI * 2);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }
  };

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  const safeDraw = () => {
    if (failed) return;
    try {
      draw();
      stage.dataset.live = "true";
    } catch {
      failed = true;
      stop();
      handlers.onUnavailable();
    }
  };

  /** The country with data under a canvas point, or null. */
  const pick = (x: number, y: number): string | null => {
    const scene = handlers.getScene();
    const size = motion.size;
    if (!scene || size <= 0) return null;
    if (Math.hypot(x - size / 2, y - size / 2) > (size / 2) * RADIUS_SHARE) return null;
    applyRotation();
    const point = projection.invert?.([x, y]);
    if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;

    for (const country of scene.data) {
      if (geoDistance(country.centre, point) > country.reach + 0.01) continue;
      if (geoContains(country.feature, point)) return country.code;
    }
    // Near miss on a tiny country: take the closest one within a fingertip.
    let best: string | null = null;
    let bestDistance = SMALL_HIT_PX;
    for (const country of scene.data) {
      if (!country.small || geoDistance(country.centre, point) > 0.2) continue;
      const spot = projection(country.centre);
      if (!spot) continue;
      const distance = Math.hypot(spot[0] - x, spot[1] - y);
      if (distance < bestDistance) {
        best = country.code;
        bestDistance = distance;
      }
    }
    return best;
  };

  const setHover = (code: string | null) => {
    if (motion.hovered === code) return;
    motion.hovered = code;
    motion.dirty = true;
    canvas.style.cursor = code ? "pointer" : "";
    handlers.onHover(code);
  };

  const step = (now: number, dt: number) => {
    if (motion.pointer && !motion.drag) {
      const [x, y] = motion.pointer;
      motion.pointer = null;
      setHover(pick(x, y));
    }

    if (motion.fly) {
      const fly = motion.fly;
      const start = fly.start ?? now;
      fly.start = start;
      const t = clamp((now - start) / FLY_MS, 0, 1);
      const centre = fly.path(easeInOut(t));
      motion.rotation = [-centre[0], -centre[1]];
      motion.dirty = true;
      if (t >= 1) {
        motion.fly = null;
        motion.resumeAt = now + RESUME_AFTER_FLY_MS;
      }
      return;
    }
    if (motion.drag) return;

    const [vx, vy] = motion.velocity;
    if (vx !== 0 || vy !== 0) {
      motion.rotation = [
        wrapLongitude(motion.rotation[0] + vx * dt),
        clamp(motion.rotation[1] + vy * dt, -MAX_TILT, MAX_TILT),
      ];
      const decay = Math.exp(-dt / 350);
      motion.velocity = Math.hypot(vx, vy) * decay < 0.003 ? [0, 0] : [vx * decay, vy * decay];
      motion.dirty = true;
      return;
    }

    if (!motion.reduced && !motion.hovering && now >= motion.resumeAt) {
      motion.rotation = [
        wrapLongitude(motion.rotation[0] + AUTO_DEG_PER_MS * dt),
        motion.rotation[1],
      ];
      motion.dirty = true;
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = clamp(now - last, 0, 50);
    last = now;
    step(now, dt);
    if (motion.dirty) {
      motion.dirty = false;
      safeDraw();
    }
  };

  /** Run the loop only while the globe is on screen in a visible tab. */
  const sync = () => {
    const shouldRun = inView && !document.hidden && !failed;
    if (shouldRun && !frame) {
      last = performance.now();
      motion.dirty = true;
      frame = requestAnimationFrame(tick);
    } else if (!shouldRun) {
      stop();
    }
  };

  const resize = () => {
    const size = stage.clientWidth;
    if (size <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = Math.round(size * dpr);
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    motion.size = size;
    projection.translate([size / 2, size / 2]).scale((size / 2) * RADIUS_SHARE);
    // Resizing wipes the canvas; repaint now instead of waiting for a frame.
    motion.dirty = false;
    safeDraw();
  };

  const local = (event: PointerEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const [x, y] = local(event);
    motion.drag = {
      id: event.pointerId,
      x,
      y,
      startX: x,
      startY: y,
      moved: false,
      lastT: event.timeStamp,
    };
    motion.velocity = [0, 0];
    motion.fly = null;
    canvas.style.cursor = "grabbing";
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a nicety; the drag still works while the pointer stays on the canvas.
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const [x, y] = local(event);
    const drag = motion.drag;
    if (!drag || drag.id !== event.pointerId) {
      if (event.pointerType !== "touch") motion.pointer = [x, y];
      return;
    }
    if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < TAP_SLOP_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setHover(null);
    }
    const radius = Math.max(1, (motion.size / 2) * RADIUS_SHARE);
    const degreesPerPixel = 180 / (Math.PI * radius);
    const dLambda = (x - drag.x) * degreesPerPixel;
    const dPhi = -(y - drag.y) * degreesPerPixel;
    const dt = Math.max(1, event.timeStamp - drag.lastT);
    motion.rotation = [
      wrapLongitude(motion.rotation[0] + dLambda),
      clamp(motion.rotation[1] + dPhi, -MAX_TILT, MAX_TILT),
    ];
    motion.velocity = [
      motion.velocity[0] * 0.6 + (dLambda / dt) * 0.4,
      motion.velocity[1] * 0.6 + (dPhi / dt) * 0.4,
    ];
    drag.x = x;
    drag.y = y;
    drag.lastT = event.timeStamp;
    motion.dirty = true;
  };

  const endDrag = (event: PointerEvent, cancelled: boolean) => {
    const drag = motion.drag;
    if (!drag || drag.id !== event.pointerId) return;
    motion.drag = null;
    canvas.style.cursor = motion.hovered ? "pointer" : "";
    motion.resumeAt = performance.now() + RESUME_AFTER_TOUCH_MS;

    if (!drag.moved && !cancelled) {
      // A tap or click: select what is under it, or clear the selection.
      motion.velocity = [0, 0];
      const [x, y] = local(event);
      handlers.onSelect(pick(x, y));
      return;
    }
    const stale = event.timeStamp - drag.lastT > 80;
    if (cancelled || stale || motion.reduced) {
      motion.velocity = [0, 0];
      return;
    }
    const speed = Math.hypot(motion.velocity[0], motion.velocity[1]);
    const cap = 0.4;
    if (speed > cap) {
      motion.velocity = [(motion.velocity[0] / speed) * cap, (motion.velocity[1] / speed) * cap];
    }
  };

  const onPointerUp = (event: PointerEvent) => endDrag(event, false);
  const onPointerCancel = (event: PointerEvent) => endDrag(event, true);
  const onPointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== "touch") motion.hovering = true;
  };
  const onPointerLeave = () => {
    motion.hovering = false;
    motion.pointer = null;
    motion.resumeAt = Math.max(motion.resumeAt, performance.now() + 600);
    if (!motion.drag) setHover(null);
  };

  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onMotionPreference = () => {
    motion.reduced = media.matches;
    if (motion.reduced) {
      motion.velocity = [0, 0];
      motion.fly = null;
    }
  };
  onMotionPreference();

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  const viewObserver = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    sync();
  });
  viewObserver.observe(canvas);

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointerenter", onPointerEnter);
  canvas.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", sync);
  media.addEventListener("change", onMotionPreference);
  resize();

  return () => {
    stop();
    resizeObserver.disconnect();
    viewObserver.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    canvas.removeEventListener("pointerenter", onPointerEnter);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    document.removeEventListener("visibilitychange", sync);
    media.removeEventListener("change", onMotionPreference);
    motion.drag = null;
    motion.hovering = false;
  };
}
