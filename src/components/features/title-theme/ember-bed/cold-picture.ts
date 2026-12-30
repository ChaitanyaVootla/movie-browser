/**
 * The photograph as it is when the fire does not reach it: without its red light, darker and bluer. It lies over the
 * picture, under the page's fades; how much of it shows is only an opacity, so the whole hero can darken for nothing.
 */
import { createPictureCanvas, PAINTED_ONCE, styleWriter, type PictureView } from "../kit";
import { PICTURE } from "./layout";
import { piecemeal } from "./piecemeal";

export interface ColdPicture {
  follow: (img: HTMLImageElement, view: PictureView, photo: HTMLImageElement) => void;
  /** 0 the photograph itself, 1 all cold. */
  show: (share: number) => void;
  /** All of it, once it is painted. */
  picture: () => HTMLCanvasElement | null;
  dispose: () => void;
}

function* paint(ctx: CanvasRenderingContext2D, photo: HTMLImageElement, crop: PictureView["crop"]): Generator<void, void, void> {
  const { width: w, height: h } = ctx.canvas;
  const [u0, v0, u1, v1] = crop;
  const [nw, nh] = [photo.naturalWidth, photo.naturalHeight];
  ctx.drawImage(photo, u0 * nw, v0 * nh, (u1 - u0) * nw, (v1 - v0) * nh, 0, 0, w, h);
  yield;
  for (let y = 0; y < h; y += 24) {
    const part = ctx.getImageData(0, y, w, Math.min(24, h - y));
    const d = part.data;
    for (let i = 0; i < d.length; i += 4) {
      const [g, b] = [d[i + 1], d[i + 2]];
      const r = Math.min(d[i], g * 0.8 + 5);
      d[i] = r * 0.5;
      d[i + 1] = g * 0.62;
      d[i + 2] = Math.max(b, g * 0.95) * 0.76 + 3;
    }
    ctx.putImageData(part, 0, y);
    yield;
  }
}

export function createColdPicture(painted: () => void): ColdPicture {
  const canvas = createPictureCanvas();
  const write = styleWriter(canvas.el, "opacity");
  const ctx = canvas.el.getContext("2d", PAINTED_ONCE);
  let stop = () => {};
  let ready = false;
  let last = 0;
  return {
    follow(img, view, photo) {
      canvas.follow(img);
      if (!canvas.resize(view, PICTURE, 1, 620_000) || !ctx) return;
      stop();
      ready = false;
      write("0");
      stop = piecemeal(paint(ctx, photo, view.crop), () => {
        ready = true;
        write(last.toFixed(2));
        painted();
      });
    },
    show(share) {
      last = share;
      if (ready) write(share.toFixed(2));
    },
    picture: () => (ready ? canvas.el : null),
    dispose() {
      stop();
      canvas.remove();
    },
  };
}
