import { litFragment } from "../kit";

/** Units: the canvas shows ±HALF_W by ±HALF_H round the origin; the frame runs from FLOOR to TOP, lamp and clamp above it up to EYE. */
export const HALF_W = 1.0;
export const HALF_H = 1.34;
export const FLOOR = -1.24;
export const TOP = 0.84;
export const EYE = 1.25;
/** Half the frame's width. */
export const SIDE = 0.52;
/** The middle of the red lamp. */
export const LAMP_Y = 0.985;

/** A child's white closet door in its white frame: four sunk panels, pink flowers painted right over them, a brass knob; clamped to a steel yoke with a caged red lamp. */
export const DOOR_FRAGMENT = litFragment(`
uniform float uOpen, uKnob, uLight, uLamp;
float box2(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return max(d.x, d.y); }
// The leaf's own space: hinge on the right, x runs from 0 to -.84 at the latch.
vec3 leafOf(vec3 p){ vec3 q = p - vec3(.42, 0, .045); float c = cos(uOpen), s = sin(uOpen); return vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c); }
float panels(vec2 f){ vec2 q = vec2(abs(f.x) - .192, f.y); return min(box2(q, vec2(0, .205), vec2(.138, .440)), box2(q, vec2(0, -.775), vec2(.138, .305))); }
float leaf(vec3 l){
  vec2 f = vec2(l.x + .42, l.y);
  float d = sdRoundBox(vec3(f.x, f.y + .215, l.z), vec3(.416, .968, .034), .010);
  float pn = panels(f);
  d += step(0., l.z) * (.017 * smoothstep(.006, -.012, pn) - .013 * smoothstep(-.030, -.052, pn));          // sunk, with a raised field
  vec3 k = l - vec3(-.765, -.330, 0.);
  d = min(d, sdCapsule(k, vec3(0, 0, .03), vec3(0, 0, .10), .015));
  d = min(d, max(length(k.xy) - .046, abs(k.z - .038) - .008));
  return min(d, sdEllipsoid(k - vec3(0, 0, .118), vec3(.047, .047, .036)));
}
float rig(vec3 p){                                                                                         // yoke, two hangers with jaws, the caged lamp
  vec3 a = vec3(abs(p.x), p.yz);
  float d = sdRoundBox(p - vec3(0, 1.155, 0), vec3(.375, .026, .040), .008);
  d = min(d, sdRoundBox(a - vec3(.315, .985, 0), vec3(.026, .175, .026), .006));
  d = min(d, sdRoundBox(a - vec3(.315, .800, .083), vec3(.050, .062, .013), .006));
  d = min(d, sdRoundBox(a - vec3(.315, .862, .030), vec3(.050, .012, .064), .005));
  d = min(d, length(a - vec3(.315, .790, .100)) - .019);
  d = min(d, length(vec2(length(vec2(p.x, p.y - 1.215)) - .034, p.z)) - .011);
  vec3 q = p - vec3(0, .985, 0); float r = length(q.xz), da = mod(atan(q.z, q.x) + .3, 1.0472) - .5236;
  d = min(d, max(r - .088, abs(q.y + .112) - .022));
  d = min(d, sdEllipsoid(q + vec3(0, .012, 0), vec3(.058, .082, .058)));
  float cage = min(length(vec2(r - .082, abs(q.y) - .040)) - .008, max(length(vec2(r * cos(da) - .082, r * sin(da))) - .007, abs(q.y) - .085));
  return min(min(d, cage), max(length(q - vec3(0, .062, 0)) - .078, .078 - q.y));
}
float map(vec3 p){
  float hole = box2(p.xy, vec2(0, -.40), vec2(.428, 1.166));
  float d = max(sdRoundBox(p - vec3(0, -.20, 0), vec3(.520, 1.040, .070), .012), -hole);
  float bead = abs(box2(p.xy, vec2(0, -.40), vec2(.462, 1.200)));
  d -= .008 * smoothstep(.020, .006, bead) * step(.03, p.z);
  d = min(d, sdRoundBox(p - vec3(0, -1.222, .010), vec3(.500, .018, .085), .006));                            // threshold: it holds the frame square
  d = min(d, max(max(hole, -1.21 - p.y), abs(p.z + .062) - .006));                                         // the light in the room
  d = min(d, leaf(leafOf(p)) * .94);
  return p.y > .66 ? min(d, rig(p) * .94) : d;
}
// Five petals with a notch each, brushed by hand. x covers, y runs from the heart to the tip.
vec2 flower(vec2 p, float r, float turn){
  float a = atan(p.y, p.x) + turn, l = length(p) / r, k = abs(cos(a * 2.5));
  float rim = .50 + .50 * pow(k, .55) - .07 * smoothstep(.93, 1., k);
  return vec2(smoothstep(rim + .045, rim - .045, l), l / rim);
}
vec4 bloom(int i){ return i == 0 ? vec4(-.185, .425, .158, .3) : i == 1 ? vec4(.185, .130, .172, 1.1) : i == 2 ? vec4(-.215, -.085, .128, 2.) : i == 3 ? vec4(.205, -.560, .138, .7) : vec4(-.165, -.700, .112, 1.7); }
Mat material(vec3 p, vec3 n){
  vec3 l = leafOf(p), warm = vec3(1., .66, .30), red = vec3(1., .035, .012);
  vec2 f = vec2(l.x + .42, l.y);
  float g = fbm(p * 5.), lf = leaf(l);
  vec3 fromLamp = red * uLamp * 1.5 * exp(-7. * dot(p.xy - vec2(0, .93), p.xy - vec2(0, .93)));
  if (p.y > .70 && rig(p) < .004) {
    vec3 q = p - vec3(0, .985, 0); float r = length(q.xz);
    if (r < .068 && abs(q.y) < .088) { float core = .35 + .65 * smoothstep(.10, .0, length(q.xy)); return Mat(vec3(.20, .010, .008), .16, 0., red * (.035 + uLamp * 3.4 * core) + vec3(1., .42, .22) * uLamp * uLamp * core * core * 1.2); }
    float rust = smoothstep(.50, .72, g);
    vec3 c = mix(vec3(.060, .063, .068), vec3(.130, .056, .024), rust * .8);
    if (abs(abs(p.x) - .315) < .07 && p.y < .90) c = mix(vec3(.300, .185, .020), c, smoothstep(.38, .56, g + .2 * vnoise(p * 40.)));   // the jaws were yellow once
    return Mat(c, mix(.42, .75, rust), .55, fromLamp * c * (r < .10 ? 6. : 2.));
  }
  if (lf > .004 && p.z < -.050 && abs(p.x) < .43) {                                                                  // the bedroom, out of focus: a lamp low on the left
    float lamp = exp(-dot(p.xy - vec2(-.10, -.30), p.xy - vec2(-.10, -.30)) * 1.3);
    float stripes = .93 + .07 * smoothstep(.3, .6, abs(fract(p.x * 9.) - .5) * 2.);
    vec3 c = mix(vec3(1., .46, .15), vec3(1., .80, .50), lamp) * (.12 + .62 * lamp * lamp) * stripes * (1. - .5 * smoothstep(.0, .75, p.y));
    return Mat(vec3(0.), 1., 0., c * uLight * uLight * 1.7);
  }
  float fine = vnoise(vec3(p.x * 80., p.y * 11., p.z * 30.)), blotch = vnoise(p * 17.);
  if (lf < .004) {
    vec3 k = l - vec3(-.765, -.330, 0.);
    if (l.z > .036 && length(k.xy) < .052) { float hand = smoothstep(.09, .14, k.z); return Mat(mix(vec3(.16, .095, .030), vec3(.66, .43, .14), clamp(hand + .4 * g, 0., 1.)), mix(.42, .20, hand), .9, fromLamp * .1); }
    // White gloss, brushed on more than once; it has gone to cream, and grey where hands go.
    float brush = vnoise(vec3(f.x * 70., f.y * 3., 2.)), pn = panels(f);
    vec3 c = mix(vec3(.470, .455, .415), vec3(.600, .590, .555), .5 * brush + .5 * g);
    c = mix(c, vec3(.300, .265, .205), .75 * smoothstep(.017, .0, abs(pn + .006)) * step(.0, l.z));
    c = mix(c, vec3(.330, .290, .230), .60 * smoothstep(.17, .04, length(k.xy * vec2(1., .8))) * g * 1.5);
    float ink = 0.; vec3 art = vec3(0.);
    for (int i = ZERO; i < 5; i++) {
      vec4 b = bloom(i); float down = b.y - f.y, bend = .050 * sin(down * 3.6 + float(i) * 2.) - .050 * sin(float(i) * 2.);
      float stem = smoothstep(.0145, .0085, abs(f.x - b.x - bend)) * step(0., down) * smoothstep(-1.120, -1.105, f.y);
      vec2 lp = vec2(abs(f.x - b.x - bend) - .058, down - .285 - .07 * sign(f.x - b.x - bend)); lp = rot2(.75) * lp;
      float lv = smoothstep(.006, -.004, length(vec2(lp.x, abs(lp.y) + .055)) - .078) * step(-1.09, f.y);
      float gr = max(stem, lv); art = mix(art, mix(vec3(.030, .170, .045), vec3(.085, .330, .080), brush), gr); ink = max(ink, gr);
    }
    for (int i = ZERO; i < 5; i++) {
      vec4 b = bloom(i); vec2 fl = flower(f - b.xy, b.z, b.w);
      vec3 pink = mix(vec3(.560, .030, .150), vec3(.900, .230, .400), smoothstep(.15, .95, fl.y + .25 * (brush - .5)));
      pink = mix(pink, vec3(.880, .560, .070), smoothstep(.30, .24, fl.y));
      art = mix(art, pink, fl.x); ink = max(ink, fl.x);
    }
    c = mix(c, art, ink * (1. - .85 * smoothstep(.70, .78, .55 * fine + .50 * blotch)));
    // Crayon, as high as a two-year-old reaches.
    float w1 = abs(f.y + .985 - .040 * sin(f.x * 31.) - .10 * f.x), w2 = abs(length((f - vec2(.120, -.900)) * vec2(1., 1.25)) - .052 - .008 * sin(atan(f.y + .9, f.x - .12) * 2.));
    c = mix(c, vec3(.040, .110, .480), .8 * smoothstep(.011, .004, w1) * step(abs(f.x + .06), .25) * smoothstep(.25, .5, fine));
    c = mix(c, vec3(.330, .060, .400), .8 * smoothstep(.011, .004, w2) * smoothstep(.25, .5, fine));
    float edge = smoothstep(.024, .0, .416 - abs(f.x)) + smoothstep(.12, .0, f.y + 1.183) * .9 + smoothstep(.022, .0, .753 - f.y) + .8 * smoothstep(.10, .03, length(k.xy));
    float bare = smoothstep(.98, 1.06, edge * .48 + .50 * g + .42 * blotch);
    c = mix(c, mix(vec3(.105, .062, .032), vec3(.230, .145, .080), fine), bare);
    float back = clamp(step(l.z, -.02) + .9 * step(l.z, .028) * step(.395, abs(f.x)), 0., 1.);                       // its lit side and the edge
    vec3 glow = c * warm * uLight * uLight * back * smoothstep(.02, .5, uOpen) * 1.5 * (.35 + .65 * exp(-2. * (l.y + .3) * (l.y + .3)));
    return Mat(c, mix(.38, .72, bare), 0., glow + fromLamp * c);
  }
  // The frame: the same white, more knocked about; it has been round the building a few thousand times.
  vec3 c = mix(vec3(.400, .390, .355), vec3(.540, .530, .495), .5 * g + .5 * fine);
  float hole = box2(p.xy, vec2(0, -.40), vec2(.428, 1.166));
  c = mix(c, vec3(.170, .145, .110), .7 * smoothstep(.014, .0, abs(hole - .050)));
  float edge = smoothstep(.020, .0, .520 - abs(p.x)) + smoothstep(.030, .0, .840 - p.y) + smoothstep(.10, .0, p.y + 1.24);
  float bare = smoothstep(.96, 1.05, edge * .45 + .52 * g + .42 * blotch);
  c = mix(c, mix(vec3(.105, .062, .032), vec3(.230, .145, .080), fine), bare);
  c = mix(c, vec3(.120, .105, .085), .55 * smoothstep(.16, .0, .84 - p.y) * smoothstep(.10, .03, abs(abs(p.x) - .315)));     // grease under the jaws
  float inner = smoothstep(.030, .0, abs(hole)) * step(p.z, .069);
  return Mat(c, mix(.42, .72, bare), 0., (c * .9 + .004) * warm * uLight * uLight * inner * smoothstep(.0, .4, uOpen) * 3. + fromLamp * c);
}`);
