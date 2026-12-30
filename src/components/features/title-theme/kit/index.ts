/**
 * The hero prop kit: the plumbing every hand-made title prop needs, so a new
 * prop is only its own physics, drawing and choreography. Read
 * `.claude/rules/title-looks.md` for the rules this encodes; `locket/` is the
 * reference for a new prop (runProp + litFragment); `compass/` shows the lower-level parts.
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
 * grab.ts        createGrab (used by runProp): the hand cursor over a prop, press / drag / throw, text selection held off only
 *                while it is held. In runProp: `cursor`, `onPress` (return true to hold), `onDrag`, `onRelease`.
 * canvas.ts      endWithHero(el, heroHeight, gap?): the page's own soft lower edge, for anything that reaches the hero's
 *                last row · propDpr(level, cap 2) (1x from level 2) · canvasSize / sizeCanvas (capped backing
 *                store) · styleWriter (write a transform / opacity only when it changed).
 * logo-pixels.ts loadReadableCopy (CORS copy of the logo, with the retry) · readAlpha · logoInkBox
 *                · firstInkLine · letterTops · perchPoints (where to land on the letters).
 * ledge.ts       watchLogoLedge(layer, section, changed) -> read(): the logo's ink box + letter tops with the
 *                CORS plumbing done · ledgeLevel(tops, ink, x0, x1): the y a base of that span rests on.
 * physics.ts     stepSpring / springAtRest · stepPendulum · createRope / stepRope / ropeSpeed (2D verlet).
 * glsl.ts        GLSL_COMMON (ZERO, noise, sdf helpers) · litFragment(object): a ray-marched object lit like the
 *                still. You write `map` and `material`; start every loop from ZERO (see the rule file).
 * gl-prop.ts     createGlProp(canvas, fragment, defaults) -> draw(uniforms) / ready: WebGL2 with the link off the main
 *                thread (a draw before it is ready is kept and fades in) · rotation · normalize3 · DEFAULT_LIGHT.
 * picture.ts     the photo itself as the prop: viewPicture (null when the hero shows another still), createPictureCanvas (lies on
 *                the backdrop <img>, under the page's fades), toPicture / fromPicture, readPixels, rasterMask (polygon masks in
 *                picture pixels: people, windows, ground), createTilt (parallax). Example: `last-shot/`.
 * place.ts       besideLogo(ledge, options): where an object stands right of the wordmark, on its baseline ·
 *                standClear(ledge, options, faceCircles(section, origin, FACES)): the same, but off the still's faces
 *                between phones and roomy windows (1280 px and not tall) (beside, smaller, on the letters, or null = do not draw it).
 * run-prop.ts    runProp(layer, build): the whole runner (measure, loop, pointer, click near the prop, scroll, sleep,
 *                reduced motion). Start here; `locket/` is the reference · sizeGlCanvas.
 * dev-hook.ts    exposeProp(hook): `window.__prop` for the render tools (dev only).
 *
 * Not in the kit, on purpose: the `next/dynamic` wrapper. Next's compiler must see a literal
 * `dynamic(() => import("./x-layer"), { ssr: false, loading: () => null })` in the prop's own
 * `lazy-<id>.tsx` (copy `compass/lazy-compass.tsx`); a factory would hide the import from it.
 *
 * A prop's shape (see compass/): `<id>-layer.tsx` (refs + parse params + devQuery switches,
 * calls run<Id>) · `run-<id>.ts` (state, measure, apply, input, built on createPropLoop +
 * watchHeroLayout + listenPassive) · pure `layout.ts` / `params.ts` / physics + tests.
 */

export * from "./params";
export * from "./rng";
export * from "./geometry";
export * from "./hero-dom";
export * from "./loop";
export * from "./input";
export * from "./grab";
export * from "./canvas";
export * from "./logo-pixels";
export * from "./ledge";
export * from "./physics";
export * from "./glsl";
export * from "./gl-prop";
export * from "./link";
export * from "./dev-hook";
export * from "./place";
export * from "./picture";
export * from "./run-prop";
