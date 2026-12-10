/**
 * The hero prop kit: the plumbing every hand-made title prop needs, so a new
 * prop is only its own physics, drawing and choreography. Read
 * `.claude/rules/title-looks.md` for the rules this encodes; `feather/` and
 * `compass/` are the reference props built on it.
 *
 * API (import from "../kit"):
 *
 * params.ts      num / int (clamped authored value) · defaultsOf + parseNumbers(spec, params):
 *                declare `{ key: { default, min, max, int? } }` once, get defaults + parser.
 * rng.ts         createRng(seed) (mulberry32) · randomSeed() · between · pick.
 * geometry.ts    Rect / Circle / Point · imagePoint (picture share -> screen, fill/cover/contain)
 *                · parseFocal · containLeft (where the logo's letters sit) · unionRect · inflateRect
 *                · rectContains · circleHitsRect · clearOf (keep-outs) · clamp / lerp / smoothstep.
 * hero-dom.ts    PHONE_WIDTH 768 · NAVBAR_PX 64 · heroOf(layer) -> { section, article }
 *                · measureLogo · measureBackdrop + backdropPoint + faceKeepOut · titleColumnBox
 *                · heroControls (real Trailer/Watch buttons) · pageOrigin · relRect
 *                · watchHeroLayout(section, measure) (resize + streaming content + image load)
 *                · readFxQuality · prefersReducedMotion · devQuery · isPhone · isInteractiveTarget.
 *                All measuring reads layout: call from a measure step, never per frame.
 * loop.ts        createPropLoop({ section, article, reducedMotion, frame(now, dt) => keepGoing,
 *                ready?, onLevel?, fps 60, cheapFps 30, stats? }) -> { start, stop, sleepFor(ms, then?),
 *                running, level, queued, sleeping, dispose }: pauses off screen / hidden tab, governor
 *                level 2 = 30 fps, 3 = stop, never runs under reduced motion, sleeps at rest.
 * input.ts       trackPointer (position + smoothed velocity) · pointerAtRest · isTapClick (700 ms)
 *                · listenPassive({ pointermove, click, scroll, ... }) -> remove · scrollFade.
 * canvas.ts      propDpr(level, cap 2) (1x from level 2) · canvasSize / sizeCanvas (capped backing
 *                store) · styleWriter (write a transform / opacity only when it changed).
 * logo-pixels.ts loadReadableCopy (CORS copy of the logo, with the retry) · readAlpha · logoInkBox
 *                · firstInkLine · letterTops · perchPoints (where to land on the letters).
 * ledge.ts       watchLogoLedge(layer, section, changed) -> read(): the logo's ink box + letter tops with the
 *                CORS plumbing done · ledgeLevel(tops, ink, x0, x1): the y a base of that span rests on.
 *
 * Not in the kit, on purpose: the `next/dynamic` wrapper. Next's compiler must see a literal
 * `dynamic(() => import("./x-layer"), { ssr: false, loading: () => null })` in the prop's own
 * `lazy-<id>.tsx` (copy `feather/lazy-feather.tsx`); a factory would hide the import from it.
 *
 * A prop's shape (see feather/): `<id>-layer.tsx` (refs + parse params + devQuery switches,
 * calls run<Id>) · `run-<id>.ts` (state, measure, apply, input, built on createPropLoop +
 * watchHeroLayout + listenPassive) · pure `layout.ts` / `params.ts` / physics + tests.
 */

export * from "./params";
export * from "./rng";
export * from "./geometry";
export * from "./hero-dom";
export * from "./loop";
export * from "./input";
export * from "./canvas";
export * from "./logo-pixels";
export * from "./ledge";
