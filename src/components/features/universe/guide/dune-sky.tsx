import { cn } from "@/lib/utils";
import styles from "./guide.module.css";

/** Deterministic PRNG so the star field is identical on server and client. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(10191);
const STARS = Array.from({ length: 90 }, () => ({
  x: Math.round(random() * 1440),
  y: Math.round(random() * 400),
  r: Number((0.4 + random() * 1.1).toFixed(2)),
  o: Number((0.25 + random() * 0.6).toFixed(2)),
}));

/**
 * Arrakis at night: two moons over three dune ridges, drawn as two layers so the
 * title can sit between them (behind the near dunes, in front of the sky).
 * Decorative; the scroll-linked motion lives in the CSS module.
 */
export function DuneSky({ layer }: { layer: "back" | "front" }) {
  const back = layer === "back";
  return (
    <svg
      className={cn(styles.sky, back ? styles.skyBack : styles.skyFront)}
      viewBox="0 0 1440 720"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* Defined once (back layer); the front layer's fills resolve to the same ids. */}
      {back && (
        <defs>
          <radialGradient id="dune-moon-back" cx="38%" cy="34%" r="75%">
            <stop offset="0%" stopColor="#f6ead2" />
            <stop offset="55%" stopColor="#dcc199" />
            <stop offset="100%" stopColor="#8a6a43" />
          </radialGradient>
          <radialGradient id="dune-moon-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#e3c08d" stopOpacity="0.2" />
            <stop offset="38%" stopColor="#e3c08d" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#e3c08d" stopOpacity="0" />
          </radialGradient>
          {/* Sphere shading: clear where the light lands, night on the far limb. */}
          <radialGradient id="dune-moon-shade" cx="34%" cy="30%" r="82%">
            <stop offset="0%" stopColor="#000" stopOpacity="0" />
            <stop offset="48%" stopColor="#000" stopOpacity="0.12" />
            <stop offset="78%" stopColor="#000" stopOpacity="0.66" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.96" />
          </radialGradient>
          <filter
            id="dune-moon-rock"
            x="-4%"
            y="-4%"
            width="108%"
            height="108%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.021"
              numOctaves="6"
              seed="11"
              result="rough"
            />
            <feDiffuseLighting
              in="rough"
              surfaceScale="9"
              diffuseConstant="1.2"
              lightingColor="#f3e3c6"
              result="lit"
            >
              <feDistantLight azimuth="222" elevation="40" />
            </feDiffuseLighting>
            <feComposite in="lit" in2="SourceGraphic" operator="in" />
          </filter>
          <filter
            id="dune-moon-rock-small"
            x="-4%"
            y="-4%"
            width="108%"
            height="108%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.055"
              numOctaves="5"
              seed="4"
              result="rough"
            />
            <feDiffuseLighting
              in="rough"
              surfaceScale="6"
              diffuseConstant="1.15"
              lightingColor="#ecdfc9"
              result="lit"
            >
              <feDistantLight azimuth="222" elevation="40" />
            </feDiffuseLighting>
            <feComposite in="lit" in2="SourceGraphic" operator="in" />
          </filter>
          <linearGradient id="dune-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4a2d15" />
            <stop offset="60%" stopColor="#170d05" />
          </linearGradient>
          <linearGradient id="dune-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#33200f" />
            <stop offset="55%" stopColor="#0d0703" />
          </linearGradient>
          <linearGradient id="dune-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f1309" />
            <stop offset="45%" stopColor="#000000" />
          </linearGradient>
        </defs>
      )}

      {back && (
        <>
          <g className={styles.stars}>
            {STARS.map((star) => (
              <circle
                key={`${star.x}-${star.y}`}
                cx={star.x}
                cy={star.y}
                r={star.r}
                fill="#f1e9da"
                opacity={star.o}
              />
            ))}
          </g>

          {/* Each moon is rough rock lit from the upper left (fractal noise used as a
              height map), then shaded as a sphere so the far limb falls into night. */}
          <g className={styles.moonSmall}>
            <circle cx="905" cy="128" r="27" fill="#d8c8ac" filter="url(#dune-moon-rock-small)" />
            <circle cx="905" cy="128" r="27.5" fill="url(#dune-moon-shade)" />
          </g>
          <g className={styles.moonBig}>
            <circle cx="800" cy="214" r="230" fill="url(#dune-moon-glow)" />
            <circle cx="800" cy="214" r="82" fill="#e2cfa9" filter="url(#dune-moon-rock)" />
            <circle cx="800" cy="214" r="82.5" fill="url(#dune-moon-shade)" />
          </g>

          <g className={styles.ridgeFar}>
            <path
              d="M0,470 C180,430 320,410 520,440 C700,468 820,400 1010,395 C1200,390 1320,430 1440,415 L1440,720 L0,720 Z"
              fill="url(#dune-far)"
            />
            <path
              d="M0,470 C180,430 320,410 520,440 C700,468 820,400 1010,395 C1200,390 1320,430 1440,415"
              fill="none"
              stroke="#e3c08d"
              strokeOpacity="0.4"
              strokeWidth="1.5"
            />
          </g>
        </>
      )}
      {!back && (
        <>
          <g className={styles.ridgeMid}>
            <path
              d="M0,540 C160,500 300,520 470,500 C640,480 760,545 930,520 C1100,495 1250,470 1440,510 L1440,720 L0,720 Z"
              fill="url(#dune-mid)"
            />
            <path
              d="M0,540 C160,500 300,520 470,500 C640,480 760,545 930,520 C1100,495 1250,470 1440,510"
              fill="none"
              stroke="#e3c08d"
              strokeOpacity="0.26"
              strokeWidth="1.25"
            />
          </g>
          <g>
            <path
              d="M0,632 C220,560 420,600 640,585 C860,570 1020,640 1200,610 C1300,595 1380,600 1440,590 L1440,720 L0,720 Z"
              fill="url(#dune-near)"
            />
            <path
              d="M0,632 C220,560 420,600 640,585 C860,570 1020,640 1200,610 C1300,595 1380,600 1440,590"
              fill="none"
              stroke="#e3c08d"
              strokeOpacity="0.16"
              strokeWidth="1"
            />
          </g>
        </>
      )}
    </svg>
  );
}
