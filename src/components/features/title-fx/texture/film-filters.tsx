import { GRAIN_TILE } from "@/lib/title-fx/texture/drivers";

/*
 * SVG filter definitions for the FILM layer. Each is used as
 * `backdrop-filter: url(#id)` on one element, so `SourceGraphic` is the
 * composited hero behind that element (backdrop, fades, logo).
 *
 * Techniques (all written from the underlying math, no copied shader code):
 *  - grain:     a device-pixel gaussian noise tile, its amplitude weighted by
 *               luma (most in the lower midtones, little in deep shadow and
 *               bright sky), soft-light blended.
 *  - vhs:       BT.601 YUV split; luma kept nearly sharp, chroma blurred
 *               horizontally and delayed a few px (the colour-under bandwidth
 *               of VHS), chroma slightly desaturated, blacks lifted.
 *  - crt:       an aperture grille + scanline mask built from feFlood tiles,
 *               multiplied in screen space, then phosphor bloom screened back.
 *  - halftone:  three rotated amplitude-modulated screens (one per channel,
 *               like CMY plates, so they form rosettes): a distance-field
 *               tile thresholded against each channel, applied only in the
 *               shadows and the fade into the base, never on lit midtones.
 *  - glitch:    a displacement map of a few flood bands (horizontal tears) plus
 *               an RGB split; floods are rewritten from JS during a burst.
 *  - paper:     two turbulence fields (mottled tooth + fine fiber) multiplied
 *               in as a near-white warm sheet.
 *  - chromatic: lateral chromatic aberration: red magnified, blue minified
 *               about the frame centre via a linear-ramp displacement field.
 */

const CI = { colorInterpolationFilters: "sRGB" } as const;
const FULL = { x: "0", y: "0", width: "100%", height: "100%" } as const;

function svgUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Size of the halftone screen tiles; every screen below repeats on it. */
const SCREEN_TILE = 40;

/**
 * A tile of one halftone screen: for each point, the distance to the nearest
 * dot centre, 0 (black) to 1 (white, the cell corner). The dot lattice is
 * u * (p, q) and u * (-q, p): rotated by atan(q / p), spacing u * hypot(p, q),
 * and periodic on SCREEN_TILE when (p, q, u) are chosen for it. Each Voronoi
 * cell is the rotated square around its dot, filled with a radial gradient.
 */
function screenTile(p: number, q: number, u: number): string {
  const size = SCREEN_TILE;
  const spacing = u * Math.hypot(p, q);
  const angle = Math.atan2(q, p);
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const h = spacing / 2;
  const corners = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ].map(([x, y]) => [x * c - y * sn, x * sn + y * c]);
  // The rotated square's bounding box is square, so a bbox gradient stays circular.
  const r = spacing / Math.SQRT2 / (spacing * (Math.abs(c) + Math.abs(sn)));
  const range = Math.ceil(size / u) + 2;
  const polys: string[] = [];
  for (let a = -range; a <= range; a++) {
    for (let b = -range; b <= range; b++) {
      const x = u * (p * a - q * b);
      const y = u * (q * a + p * b);
      if (x < -spacing || x > size + spacing || y < -spacing || y > size + spacing) continue;
      const pts = corners.map(([dx, dy]) => `${(x + dx).toFixed(2)},${(y + dy).toFixed(2)}`).join(" ");
      polys.push(`<polygon points="${pts}" fill="url(#g)"/>`);
    }
  }
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="${r.toFixed(4)}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient></defs><rect width="${size}" height="${size}" fill="#fff"/>${polys.join("")}</svg>`,
  );
}

// Print-style angles: about 18, 72 and 45 degrees; spacing about 12.6, 12.6 and 14.1 px.
const SCREEN_C = screenTile(3, 1, 4);
const SCREEN_M = screenTile(1, 3, 4);
const SCREEN_Y = screenTile(1, 1, 10);

const RAMP_X = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/></svg>`,
);
const RAMP_Y = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0f0"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/></svg>`,
);

// Channel isolators (alpha forced opaque, so sums only clamp alpha to 1).
const ONLY_R = "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1";
const ONLY_G = "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1";
const ONLY_B = "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 0 1";

/** Primitives the drivers in film-live.tsx rewrite, found by `data-role`. */
export const ROLE = {
  grain: "grain",
  flood: "glitch-flood",
  splitR: "glitch-r",
  splitB: "glitch-b",
  ramp: "chroma-ramp",
  aspect: "chroma-aspect",
} as const;

export function GrainFilter({ id, grainTile }: { id: string; grainTile: string }) {
  return (
    <filter id={id} {...FULL} {...CI}>
      <feImage data-role={ROLE.grain} href={grainTile} x="0" y="0" width={GRAIN_TILE} height={GRAIN_TILE} preserveAspectRatio="none" result="n" />
      <feTile in="n" result="nt" />
      {/* Where film shows grain: most in the lower midtones, little in deep shadow, less in bright flat sky. */}
      <feColorMatrix
        in="SourceGraphic"
        type="matrix"
        values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 0 1"
        result="luma"
      />
      <feComponentTransfer in="luma" result="weight">
        <feFuncR type="table" tableValues="0.1 0.7 1 0.85 0.5 0.3 0.2" />
        <feFuncG type="table" tableValues="0.1 0.7 1 0.85 0.5 0.3 0.2" />
        <feFuncB type="table" tableValues="0.1 0.7 1 0.85 0.5 0.3 0.2" />
      </feComponentTransfer>
      {/* (noise - 0.5) * weight + 0.5; alpha stays 1 (k1 + k3 + k4 = 1). */}
      <feComposite in="nt" in2="weight" operator="arithmetic" k1="1" k2="0" k3="-0.5" k4="0.5" result="nw" />
      {/* Amplitude about mid-grey: slope = strength. */}
      <feComponentTransfer in="nw" result="nc">
        <feFuncR type="linear" slope="0.2" intercept="0.4" />
        <feFuncG type="linear" slope="0.2" intercept="0.4" />
        <feFuncB type="linear" slope="0.2" intercept="0.4" />
      </feComponentTransfer>
      <feBlend in="nc" in2="SourceGraphic" mode="soft-light" />
    </filter>
  );
}

export function VhsFilters({ id }: { id: string }) {
  const sat = 0.7;
  const u = [-0.14713, -0.28886, 0.436].map((v) => v * sat);
  const v = [0.615, -0.51499, -0.10001].map((x) => x * sat);
  return (
    <>
      <filter id={id} {...FULL} {...CI}>
        <feGaussianBlur in="SourceGraphic" stdDeviation="0.9 0.25" result="soft" />
        <feColorMatrix in="soft" type="matrix" values="0.299 0.587 0.114 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="y" />
        <feGaussianBlur in="SourceGraphic" stdDeviation="4.5 0.5" result="cb" />
        <feOffset in="cb" dx="3.5" result="cbo" />
        <feColorMatrix
          in="cbo"
          type="matrix"
          values={`0 0 0 0 0  ${u.join(" ")} 0 0.5  ${v.join(" ")} 0 0.5  0 0 0 0 1`}
          result="uv"
        />
        <feComposite in="y" in2="uv" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="yuv" />
        <feColorMatrix
          in="yuv"
          type="matrix"
          values="1 0 1.13983 0 -0.569915  1 -0.39465 -0.5806 0 0.487625  1 2.03211 0 0 -1.016055  0 0 0 0 1"
        />
        {/* Tape blacks are never black: a slightly blue lift, highlights eased. */}
        <feComponentTransfer>
          <feFuncR type="linear" slope="0.93" intercept="0.035" />
          <feFuncG type="linear" slope="0.93" intercept="0.035" />
          <feFuncB type="linear" slope="0.91" intercept="0.055" />
        </feComponentTransfer>
      </filter>
      {/* Tracking error / head switching: rows torn sideways by a noise that only varies vertically. */}
      <filter id={`${id}-t`} {...FULL} {...CI}>
        <feTurbulence type="fractalNoise" baseFrequency="0 0.09" numOctaves="2" seed="7" result="t" />
        <feDisplacementMap in="SourceGraphic" in2="t" scale="34" xChannelSelector="R" yChannelSelector="A" result="d" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="d" />
        </feMerge>
      </filter>
    </>
  );
}

export function CrtFilter({ id }: { id: string }) {
  // Aperture grille: one R, G, B phosphor stripe per px column; every third row is the scanline gap.
  const m = 0.3;
  const lo = Math.round(255 * (1 - m));
  return (
    <filter id={id} {...FULL} {...CI}>
      <feFlood floodColor={`rgb(255,${lo},${lo})`} x="0" y="0" width="1" height="3" result="c0" />
      <feFlood floodColor={`rgb(${lo},255,${lo})`} x="1" y="0" width="1" height="3" result="c1" />
      <feFlood floodColor={`rgb(${lo},${lo},255)`} x="2" y="0" width="1" height="3" result="c2" />
      <feMerge x="0" y="0" width="3" height="3" result="cols">
        <feMergeNode in="c0" />
        <feMergeNode in="c1" />
        <feMergeNode in="c2" />
      </feMerge>
      <feFlood floodColor="#fff" x="0" y="0" width="3" height="2" result="r0" />
      <feFlood floodColor="rgb(150,150,150)" x="0" y="2" width="3" height="1" result="r1" />
      <feMerge x="0" y="0" width="3" height="3" result="rows">
        <feMergeNode in="r0" />
        <feMergeNode in="r1" />
      </feMerge>
      <feBlend in="cols" in2="rows" mode="multiply" x="0" y="0" width="3" height="3" result="cell" />
      <feTile in="cell" result="mask" />
      <feBlend in="mask" in2="SourceGraphic" mode="multiply" result="lit" />
      {/* Phosphor bloom: highlights glow across the gaps. */}
      <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="glow" />
      <feComponentTransfer in="glow" result="glowHi">
        <feFuncR type="gamma" amplitude="0.75" exponent="1.6" offset="0" />
        <feFuncG type="gamma" amplitude="0.75" exponent="1.6" offset="0" />
        <feFuncB type="gamma" amplitude="0.75" exponent="1.6" offset="0" />
      </feComponentTransfer>
      <feBlend in="glowHi" in2="lit" mode="screen" />
    </filter>
  );
}

export function HalftoneFilter({ id }: { id: string }) {
  // Dot edge sharpness: 1 / s is the anti-aliased band, in distance-field units.
  const s = 6;
  const screen = (href: string, only: string, name: string) => (
    <>
      <feImage href={href} x="0" y="0" width={SCREEN_TILE} height={SCREEN_TILE} result={`${name}t`} />
      <feTile in={`${name}t`} result={`${name}f`} />
      <feColorMatrix in={`${name}f`} type="matrix" values={only} result={name} />
    </>
  );
  return (
    <filter id={id} {...FULL} {...CI}>
      {/* Three screens, one per ink, at different angles: together they form rosettes. */}
      {screen(SCREEN_C, ONLY_R, "sc")}
      {screen(SCREEN_M, ONLY_G, "sm")}
      {screen(SCREEN_Y, ONLY_B, "sy")}
      <feComposite in="sc" in2="sm" operator="arithmetic" k2="1" k3="1" result="scm" />
      <feComposite in="scm" in2="sy" operator="arithmetic" k2="1" k3="1" result="screen" />
      {/* Per channel: dot area grows with that channel's light, so the dots carry the picture's colour. */}
      <feComponentTransfer in="SourceGraphic" result="cov">
        <feFuncR type="linear" slope="2.4" intercept="0" />
        <feFuncG type="linear" slope="2.4" intercept="0" />
        <feFuncB type="linear" slope="2.4" intercept="0" />
      </feComponentTransfer>
      {/* dot = 1 inside a dot, gap = 1 between dots (alpha stays 1: k2 + k3 + k4 = 1). */}
      <feComposite in="cov" in2="screen" operator="arithmetic" k2={s} k3={-s} k4="1" result="dot" />
      <feComposite in="cov" in2="screen" operator="arithmetic" k2={-s} k3={s} k4="1" result="gap" />
      <feComponentTransfer in="SourceGraphic" result="lit">
        <feFuncR type="linear" slope="1.55" intercept="0.015" />
        <feFuncG type="linear" slope="1.55" intercept="0.015" />
        <feFuncB type="linear" slope="1.55" intercept="0.015" />
      </feComponentTransfer>
      <feComponentTransfer in="SourceGraphic" result="dim">
        <feFuncR type="linear" slope="0.5" />
        <feFuncG type="linear" slope="0.5" />
        <feFuncB type="linear" slope="0.5" />
      </feComponentTransfer>
      <feBlend in="dot" in2="lit" mode="multiply" result="inked" />
      <feBlend in="gap" in2="dim" mode="multiply" result="paper" />
      <feComposite in="inked" in2="paper" operator="arithmetic" k2="1" k3="1" result="print" />
      {/* Only in the shadows and the fade into the base: weight = 1 at luma <= 0.12, 0 at >= 0.26. */}
      <feColorMatrix
        in="SourceGraphic"
        type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.519 -5.108 -0.516 0 1.857"
        result="shadow"
      />
      <feComposite in="print" in2="shadow" operator="in" result="printShadow" />
      <feMerge>
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="printShadow" />
      </feMerge>
    </filter>
  );
}

export const GLITCH_SLICES = 4;

export function GlitchFilter({ id }: { id: string }) {
  const floods = Array.from({ length: GLITCH_SLICES }, (_, i) => i);
  return (
    <filter id={id} {...FULL} {...CI}>
      <feFlood floodColor="rgb(128,128,128)" result="n" />
      {floods.map((i) => (
        <feFlood key={i} data-role={ROLE.flood} floodColor="rgb(128,128,128)" x="0" y="0" width="100%" height="0" result={`s${i}`} />
      ))}
      <feMerge result="map">
        <feMergeNode in="n" />
        {floods.map((i) => (
          <feMergeNode key={i} in={`s${i}`} />
        ))}
      </feMerge>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="110" xChannelSelector="R" yChannelSelector="G" result="d" />
      <feMerge result="torn">
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="d" />
      </feMerge>
      <feOffset data-role={ROLE.splitR} in="torn" dx="0" dy="0" result="or" />
      <feOffset data-role={ROLE.splitB} in="torn" dx="0" dy="0" result="ob" />
      <feMerge result="mr">
        <feMergeNode in="torn" />
        <feMergeNode in="or" />
      </feMerge>
      <feMerge result="mb">
        <feMergeNode in="torn" />
        <feMergeNode in="ob" />
      </feMerge>
      <feColorMatrix in="mr" type="matrix" values={ONLY_R} result="r" />
      <feColorMatrix in="torn" type="matrix" values={ONLY_G} result="g" />
      <feColorMatrix in="mb" type="matrix" values={ONLY_B} result="b" />
      <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg" />
      <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1" />
    </filter>
  );
}

export function PaperFilter({ id }: { id: string }) {
  return (
    <filter id={id} {...FULL} {...CI}>
      {/* Mottled tooth (soft, uneven sheet) */}
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="11" result="mottle" />
      {/* Fine fibre and grit */}
      <feTurbulence type="fractalNoise" baseFrequency="0.55 0.9" numOctaves="2" seed="5" result="fibre" />
      <feComposite in="mottle" in2="fibre" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="noise" />
      {/* Near-white warm sheet: 1 - a * (noise - 0.5), tinted. */}
      <feColorMatrix
        in="noise"
        type="matrix"
        values="0.3 0 0 0 0.85  0.3 0 0 0 0.84  0.3 0 0 0 0.81  0 0 0 0 1"
        result="sheet"
      />
      <feBlend in="sheet" in2="SourceGraphic" mode="multiply" result="printed" />
      {/* Ink on paper never reaches black: a warm lift in the shadows. */}
      <feComponentTransfer in="printed">
        <feFuncR type="linear" slope="0.97" intercept="0.03" />
        <feFuncG type="linear" slope="0.97" intercept="0.025" />
        <feFuncB type="linear" slope="0.97" intercept="0.015" />
      </feComponentTransfer>
    </filter>
  );
}

export function ChromaticFilter({ id }: { id: string }) {
  return (
    <filter id={id} {...FULL} {...CI}>
      <feImage data-role={ROLE.ramp} href={RAMP_X} x="0" y="0" width="1440" height="540" preserveAspectRatio="none" result="rx" />
      <feImage data-role={ROLE.ramp} href={RAMP_Y} x="0" y="0" width="1440" height="540" preserveAspectRatio="none" result="ry0" />
      {/* Vertical field scaled by height/width, so displacement is radial in px. */}
      <feComponentTransfer in="ry0" result="ry">
        <feFuncG data-role={ROLE.aspect} type="linear" slope="0.375" intercept="0.3125" />
      </feComponentTransfer>
      <feComposite in="rx" in2="ry" operator="arithmetic" k2="1" k3="1" result="field" />
      {/* Red magnified (sampled toward the centre), blue minified. */}
      <feDisplacementMap in="SourceGraphic" in2="field" scale="4" xChannelSelector="R" yChannelSelector="G" result="dr" />
      <feDisplacementMap in="SourceGraphic" in2="field" scale="-2.6" xChannelSelector="R" yChannelSelector="G" result="db" />
      <feMerge result="mr">
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="dr" />
      </feMerge>
      <feMerge result="mb">
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="db" />
      </feMerge>
      <feColorMatrix in="mr" type="matrix" values={ONLY_R} result="r" />
      <feColorMatrix in="SourceGraphic" type="matrix" values={ONLY_G} result="g" />
      <feColorMatrix in="mb" type="matrix" values={ONLY_B} result="b" />
      <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg" />
      <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1" />
    </filter>
  );
}
