import { litFragment } from "../kit";

/**
 * The brown music player from the end of the film, in our own drawing: a thick rounded slab of dull
 * brown soft-touch plastic with an olive layer showing at its edges, a rectangular screen in the
 * upper two thirds (our own bars and song rows), one round pad under it. Years in somebody's pocket.
 */
export const ZUNE_FRAGMENT = litFragment(`
uniform vec3 uInk; uniform vec3 uInkNext; uniform float uWipe; uniform float uTrack; uniform float uList; uniform float uWheel; uniform float uPress; uniform float uPlay; uniform float uGlow;
const vec2 SCREEN = vec2(0., .325); const vec2 SHALF = vec2(.392, .49);
const vec2 PAD = vec2(0., -.545);
float box2(vec2 q, vec2 h, float r){ vec2 d = abs(q) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float plate(vec2 q){ return box2(q, vec2(.52, .92), .125); }
float slab(float d2, float z, float h, float r){ vec2 w = vec2(d2 + r, abs(z) - h + r); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }
float shell(vec3 p){
  float front = step(0., p.z), r = length(p.xy - PAD);
  float h = .135 + .012 * (1. - p.x * p.x * 3.);                                                  // a little fuller along the middle
  float d = slab(plate(p.xy), p.z, h, .068);
  d += .007 * smoothstep(.014, .003, abs(p.z - .035));                                            // where brown meets olive
  d += front * .010 * smoothstep(.0, -.012, box2(p.xy - SCREEN, SHALF, .035));                    // the glass sits a hair low
  d += front * (.012 * smoothstep(.014, .003, abs(r - .236)) + .016 * smoothstep(.225, .06, r) + .007 * smoothstep(.012, .003, abs(r - .092)) + .012 * uPress * smoothstep(.09, .07, r));
  return d + .005 * (vnoise(p * 3.6) - .5);
}
float plug(vec3 p){ vec3 q = p - vec3(-.27, .92, -.01); float c = sdCyl(q - vec3(0, .05, 0), .05, .045) - .008; float s = sdCone2(q, vec3(0, .1, 0), vec3(.004, .25, 0), .044, .026) + .005 * sin(q.y * 110.); return min(c, s); }
float map(vec3 p){ return min(shell(p), plug(p)); }

float bars(vec2 u, float seed, float t){                                                          // seven columns of lit segments
  float x = (u.x + .8) / .2286, i = floor(x); if (i < 0. || i > 6.) return 0.;
  float beat = .5 + .5 * sin(t * (2.1 + hash21(vec2(i, seed)) * 2.6) + 6.3 * hash21(vec2(i, seed + 3.)));
  float top = floor(1. + 9. * mix(.1, .22 + .78 * beat * (.6 + .4 * sin(i * .8 + .7)), uPlay)), y = (u.y + .12) / .098, k = floor(y);
  return step(0., k) * step(k, top - 1.) * smoothstep(.41, .33, abs(fract(x) - .5)) * smoothstep(.5, .38, abs(fract(y) - .5)) * mix(.55, 1.3, k / 9.);
}
float words(vec2 u, float seed, float w){                                                         // a line of marks that only looks like writing
  float x = (u.x + .8) / .062, i = floor(x), n = hash21(vec2(i, seed));
  float tall = .35 + .65 * hash21(vec2(i, seed + 7.));
  return step(-.8, u.x) * step(u.x, w) * step(.2, n) * smoothstep(.46, .3, abs(fract(x) - .5)) * smoothstep(tall, tall - .25, abs(u.y));
}
float rows(vec2 u){                                                                               // the song list running past, one row picked out
  float y = (u.y + uWheel * .4) / .25, k = floor(y), pick = smoothstep(.15, .11, abs(u.y + .02));
  float line = words(vec2(u.x, (fract(y) - .5) * 4.2), k, -.1 + .75 * hash21(vec2(k, 4.)));
  return mix(line * .55, .55 - line * .5, pick);
}
vec3 display(vec2 u){
  float edge = 1. - 2.15 * uWipe, on = step(edge, u.x);                                           // the next song slides over from the right
  vec3 ink = mix(uInk, uInkNext, on); float seed = uTrack + on;
  float played = fract(uTime * .011 + seed * .37) * 1.6 - .8;
  float song = bars(u, seed, uTime) + words(vec2(u.x, (u.y + .37) / .085), seed * 3. + 1., .1 + .6 * hash21(vec2(seed, 2.))) * 1.25 + words(vec2(u.x, (u.y + .56) / .06), seed * 3. + 2., -.25 + .5 * hash21(vec2(seed, 5.))) * .6;
  float line = smoothstep(.028, .012, abs(u.y + .78)) * step(abs(u.x), .8);
  song += line * mix(.2, 1.1, step(u.x, played)) + smoothstep(.075, .045, length((u - vec2(played, -.78)) * vec2(.8, 1.)));
  song += smoothstep(.02, .008, abs(u.y - .87)) * (step(-.8, u.x) * step(u.x, -.62) + step(.5, u.x) * step(u.x, .8)) * .5;
  float lit = mix(song, rows(u), uList) + .8 * smoothstep(.09, .0, abs(u.x - edge)) * step(.01, uWipe) * step(uWipe, .97);
  return ink * (lit * 1.05 + .085 + .05 * u.y) + vec3(1., .9, .75) * lit * lit * .07;
}
Mat material(vec3 p, vec3 n){
  float g = fbm(p * 5.), fine = fbm(p * 21.);
  if (p.y > .915 && length(p.xz - vec2(-.27, -.01)) < .075) {
    if (p.y < 1.03) return Mat(vec3(.3, .25, .17) * (.6 + .6 * g), .34, 1., vec3(0));
    return Mat(vec3(.05, .036, .028) * (.6 + .8 * fine), .5, 0., vec3(0));
  }
  float sd = box2(p.xy - SCREEN, SHALF, .035), front = step(.09, p.z) * step(.35, n.z);
  if (front > .5 && sd < -.006) {                                                                 // glass: hairline scratches, dust in the corners
    vec2 u = (p.xy - SCREEN) / (SHALF - vec2(.036, .04));
    float sc = scratches(p.xy * 1.5 + 5.) * smoothstep(.35, .62, vnoise(p * 4.)), dust = smoothstep(-.05, -.008, sd) * smoothstep(.35, .7, fine);
    float inside = smoothstep(.0, .015, -box2(p.xy - SCREEN, SHALF - vec2(.03), .02));
    return Mat(vec3(.005) + vec3(.16, .13, .1) * (sc * .4 + dust * .5), .09 + .35 * sc + .3 * dust + .14 * smoothstep(.45, .8, g), 0., display(u) * inside * (1. - .4 * dust - .25 * sc) * (.8 + .35 * g));
  }
  float d2 = plate(p.xy), r = length(p.xy - PAD);
  vec3 brown = mix(vec3(.074, .050, .031), vec3(.115, .080, .051), g);
  vec3 olive = mix(vec3(.10, .125, .02), vec3(.15, .18, .035), g);
  float behind = smoothstep(.04, .026, p.z), rim = smoothstep(-.045, -.004, d2) * smoothstep(.135, .06, p.z);
  vec3 c = mix(brown, olive, clamp(behind * .9 + rim * .7, 0., 1.));                             // the olive layer under the brown
  float handled = clamp(smoothstep(-.085, -.015, d2) + smoothstep(.24, .1, r) * .8 + smoothstep(.5, .68, fbm(p * 2.3 + 20.)) * .5, 0., 1.);  // rubbed shiny by hands
  c = mix(c, c * 1.35 + vec3(.012, .008, .004), handled * .55);
  float worn = smoothstep(-.06, -.012, d2) * smoothstep(.08, .13, abs(p.z)) * smoothstep(.42, .62, fbm(p * 7. + 3.));
  c = mix(c, vec3(.24, .17, .10), worn * .62);                                                    // edges gone through to pale plastic
  float s = scratches(p.xy * 1.9 + 2.) * step(0., n.z) * smoothstep(.52, .7, vnoise(p * 5.5 + 2.));
  c = mix(c, c * 1.9 + .018, s * .6);
  float seat = smoothstep(.03, .002, abs(sd)) * front + front * smoothstep(.03, .004, abs(r - .236)) + front * .6 * smoothstep(.02, .003, abs(r - .092)) + smoothstep(.022, .004, abs(p.z - .035));
  float smear = smoothstep(.45, .74, fbm(p * vec3(2.6, 4.2, 2.) + 5.)) * .5;
  float grime = clamp(seat * (.5 + .7 * g) + smear, 0., 1.);
  c = mix(c, vec3(.022, .016, .011), grime * .78);
  vec3 ink = mix(uInk, uInkNext, step(.5, uWipe));
  vec3 e = ink * (.10 + .4 * uGlow) * smoothstep(.16 + .34 * uGlow, 0., max(sd, 0.)) * step(.05, p.z) * (c * 3.5 + .012);   // the screen lights its frame
  e += olive * (.3 * rim + .13 * behind);                                                                         // and the olive layer lets light through
  return Mat(c, mix(.66, .3, handled) + .22 * grime, 0., e);
}`);
