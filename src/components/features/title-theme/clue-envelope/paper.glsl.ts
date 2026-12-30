import { GLSL_COMMON } from "../kit";

/** Units: the envelope is 1 tall and A wide, y down from its top edge. FLAP = how far the flap's point reaches; PAD = room round each sheet for its shadow. */
export const A = 1.42;
export const FLAP = 0.64;
export const PAD = 0.1;
export const CARD = { w: A * 0.925, h: 0.86 } as const;
/** uPart values. */
export const PART = { back: 0, pocket: 1, flapOut: 2, flapIn: 3, card: 4 } as const;

/** One sheet of paper per draw: its outline, the folds that show through, fibre, soft creases, a lit edge, and its shadow on what lies under it. */
export const PAPER_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec4 uWin; uniform float uPart;
out vec4 outColor;
${GLSL_COMMON}
const float A=${A.toFixed(3)}, F=${FLAP.toFixed(3)};
bool part(float i){ return abs(uPart - i) < .5; }
float box(vec2 p, vec2 a, vec2 b, float r){ vec2 c = .5 * (a + b), q = abs(p - c) - .5 * (b - a) + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float s1(float x){ return abs(2. * x / A - 1.); }
float tip(float x){ float s = s1(x); return F * (1. - pow(smoothstep(-.02, 1.03, s) * .22 + s * .78, 1.16)); }          // the flap's edge
float seam(float x){ float s = s1(x); return 1. - .63 * (1. - pow(s * .94 + .06 * s * s, 1.1)); }                       // the bottom flap's edge
float dip(float x){ float s = s1(x); return .45 * (1. - pow(s, 1.22)); }                                                   // where the side flaps leave the pocket open
float outline(vec2 p){
  if (part(4.)) return box(p, vec2(0), vec2(${CARD.w.toFixed(4)}, ${CARD.h.toFixed(4)}), .012);
  if (part(2.)) return max(box(p, vec2(.002, -.004), vec2(A - .002, 2.), .010), (p.y - tip(p.x)) * .80);
  if (part(3.)) return max(box(p, vec2(.002, -2.), vec2(A - .002, .012), .004), (-p.y - tip(p.x)) * .80);
  float d = box(p, vec2(0), vec2(A, 1), .014);
  return part(1.) ? max(d, (dip(p.x) - p.y) * .84) : d;
}
float relief(vec2 p){                                                                                                       // paper height, in envelope heights
  float h = .0006 * vnoise(vec3(p * vec2(88., 120.), 1.)) + .0005 * vnoise(vec3(p * vec2(190., 150.), 2.)) + .016 * fbm(vec3(p * 1.7, uPart + 3.));
  float cr = p.y - .93 + .34 * p.x + .02 * sin(p.x * 9.); h += .0035 * smoothstep(.02, .0, abs(cr)) * smoothstep(.62, .35, p.x) * float(uPart < 1.5);   // pressed in a drawer: one soft crease
  float d = -outline(p); h -= .010 * exp(-max(d, 0.) / .008);
  if (part(1.)) {
    h += .0055 * smoothstep(-.004, .005, p.y - seam(p.x));                                                                    // bottom flap glued over the sides
    h += .004 * smoothstep(.0, .02, box(p, vec2(.06, .10), vec2(A - .06, .955), .02));                                         // the card inside, felt through
    vec2 c = p - vec2(A, 1.); h += .010 * smoothstep(.012, -.004, abs(c.x + c.y * .82 + .15)); h -= .06 * max(c.x + c.y * .82 + .15, 0.);   // a corner that was bent once
  }
  if (part(2.)) { h += .012 * smoothstep(.25, F, p.y) * (p.y - .25); h -= .005 * exp(-abs(p.y - .012) / .010); }
  if (part(3.)) h -= .006 * exp(-abs(p.y + .010) / .012);
  if (part(4.)) h += .0009 * vnoise(vec3(p * vec2(34., 120.), 5.));
  return h;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec2 p = uWin.xy + vec2(uv.x, 1. - uv.y) * uWin.zw; float px = uWin.z / uRes.x;
  float sd = outline(p), cov = smoothstep(px * .75, -px * .75, sd);
  float e = max(px, .0035), h = relief(p); vec3 n = normalize(vec3((h - relief(p + vec2(e, 0))) / e, (relief(p + vec2(0, e)) - h) / e, 1.));
  // Low sky from the right, over the river; the room behind the title is dark.
  vec3 l = normalize(vec3(.52, .60, .62)); float nl = max(dot(n, l), 0.);
  vec2 g = part(4.) ? p / vec2(${CARD.w.toFixed(4)}, 1.) : vec2(p.x / A, part(3.) ? -p.y : p.y);
  float falloff = mix(.62, 1.06, smoothstep(-.1, 1.05, g.x)) * mix(1.05, .84, g.y);
  float blot = fbm(vec3(p * 2.6, uPart * 3. + 9.)), fib = vnoise(vec3(p * vec2(120., 26.), 7.)) * .5 + vnoise(vec3(p * vec2(30., 130.), 8.)) * .5;
  vec3 alb = mix(vec3(.385, .510, .595), vec3(.435, .560, .635), blot);
  if (part(0.) || part(3.)) alb = mix(vec3(.060, .108, .175), vec3(.085, .140, .215), blot) * (.9 + .25 * fib);               // the tissue lining
  if (part(4.)) alb = mix(vec3(.60, .595, .555), vec3(.66, .65, .60), blot);
  if (part(4.)) {                                                                                                             // good stationery: a hairline printed border, worn in places
    float bd = abs(-sd - .042 - .0012 * vnoise(vec3(p * 22., 4.))); alb = mix(alb, vec3(.12, .20, .32), .75 * smoothstep(.0052, .0022, bd) * (.45 + .55 * smoothstep(.25, .6, vnoise(vec3(p * 17., 6.)))));
  }
  alb *= .94 + .10 * fib;
  float dirt = smoothstep(.55, .85, fbm(vec3(p * 3.3, uPart + 31.))); alb *= 1. - .16 * dirt;
  if (uPart < 2.5) { vec2 k = p - vec2(A * .80, .74); float whorl = .5 + .5 * sin(length(k * vec2(1., .8)) * 190. + 3. * vnoise(vec3(p * 14., 2.))); alb *= 1. - .13 * smoothstep(.075, .03, length(k * vec2(1., .72))) * (.5 + .5 * whorl);   // a thumb was on it
    alb = mix(alb, vec3(.30, .32, .33), .38 * smoothstep(.030, .0, -sd + .022 * fbm(vec3(p * 9., 6.)))); }                          // handled edges
  if (part(3.)) {                                                                                                             // the gum along the edge
    float d = -sd, gum = smoothstep(.012, .020, d) * smoothstep(.100, .085, d + .010 * vnoise(vec3(p * 30., 1.))) * step(p.y, -.05);
    alb = mix(alb, vec3(.27, .30, .31) * (.75 + .5 * vnoise(vec3(p * vec2(60., 14.), 3.))), gum * .62);
    float rim = smoothstep(.012, .0, d); alb = mix(alb, vec3(.42, .51, .60), rim);
  }
  vec3 c = alb * (vec3(.12, .15, .19) + vec3(.90, .93, .95) * nl * falloff);
  if (part(0.)) c *= mix(.35, 1., smoothstep(.55, .0, p.y));
  if (part(1.)) {
    float y = p.y - seam(p.x), left = step(p.x, A * .5); c *= 1. - (left > .5 ? .30 : .14) * exp(-max(-y, 0.) / .012) * step(y, 0.);
    c += alb * .16 * exp(-pow((y - .004) / .005, 2.)) * (1. - left * .6);
    c *= 1. - .22 * exp(-max(1. - p.y, 0.) / .05);
  }
  if (part(2.)) c *= 1. + .10 * exp(-pow((p.y - .008) / .008, 2.));
  c += vec3(.55, .60, .62) * .16 * smoothstep(px * 2.2, 0., abs(sd + px)) * smoothstep(.2, .9, dot(normalize(vec2(dFdx(sd), dFdy(sd)) + 1e-5), vec2(.6, .8)));   // light on the cut edge
  c += vec3(.42, .24, .11) * .55 * alb * pow(max(dot(n, normalize(vec3(-.8, -.45, .25))), 0.), 1.5) * smoothstep(1.1, .1, g.x);                     // the last warm light, low on the left
  float a = cov, shade = 0.;
  if (part(2.)) { float soft = mix(.008, .050, clamp(p.y / F, 0., 1.)); vec2 q = p + vec2(.010, -.016) * (1. + 1.4 * p.y); shade = .55 * smoothstep(soft, -soft, outline(q)) * smoothstep(.006, -.006, box(p, vec2(0), vec2(A, 1), .014)); }
  if (part(4.)) shade = .6 * smoothstep(.05, -.03, outline(p + vec2(.018, -.012)));
  if (part(1.)) shade = .6 * smoothstep(.03, -.01, outline(p + vec2(0., .012))) * step(0., p.y) * step(p.y, .5) * step(0., p.x) * step(p.x, A);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  float t = a + shade * (1. - a);
  outColor = vec4(c * a, t);
}`;
