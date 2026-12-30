import { litFragment } from "../kit";

/** Units: the light is at LAMP, the water at SEA; the canvas shows ±HALF_W by ±HALF_H round the origin. */
export const HALF_W = 0.86;
export const HALF_H = 1.26;
export const LAMP = 0.8;
export const SEA = -1.12;

/** A tapered tower of wet granite on a broken rock: corbelled gallery with a rail, a small iron lantern, a dome that has seen a century of salt. */
export const TOWER_FRAGMENT = litFragment(`
uniform float uLamp;
const float DECK = .60;
float girth(float y){ float k = clamp((DECK - y) / 1.26, 0., 1.); return mix(.150, .236, k * (.42 + .58 * k)); }
float ring(vec3 p, float n, float R, float r){ float s = 6.28318 / n, a = atan(p.z, p.x); a = mod(a + .5 * s, s) - .5 * s; return length(vec2(length(p.xz) * cos(a) - R, length(p.xz) * sin(a))) - r; }
float tri(float x){ return abs(fract(x) - .5); }
// Straight breaks, not lumps: sums of triangle waves are flat facets with hard edges.
float facets(vec3 p){ return tri(dot(p, vec3(.83, .31, .47)) * 1.55 + .2) + tri(dot(p, vec3(-.52, .22, .82)) * 1.83 + .1) + .8 * tri(dot(p, vec3(.24, .93, -.27)) * 2.35 + .4 * tri(p.x * 1.3)); }
float map(vec3 p){
  float r = length(p.xz), y = p.y;
  float d = max(r - girth(y), y - DECK) * .97;
  if (y > .38) {
    d = min(d, max(r - mix(.150, .214, smoothstep(.50, .59, y)), abs(y - .555) - .045) * .8);                       // corbels
    d = min(d, sdCyl(p - vec3(0, .612, 0), .226, .015));                                                               // the gallery
    float posts = max(ring(p, 14., .214, .0052), abs(y - .672) - .055);
    d = min(d, min(posts, min(sdTorus(p - vec3(0, .727, 0), .214, .0056), sdTorus(p - vec3(0, .680, 0), .214, .0036))));
    d = min(d, sdCyl(p - vec3(0, .655, 0), .128, .036));
    d = min(d, sdCyl(p - vec3(0, .790, 0), .112, .110));                                                               // glass
    d = min(d, max(ring(p, 8., .116, .0075), abs(y - .790) - .110));
    d = min(d, sdCyl(p - vec3(0, .905, 0), .150, .011));
    d = min(d, max(sdEllipsoid(p - vec3(0, .905, 0), vec3(.136, .142, .136)), .905 - y));
    d = min(d, min(sdSphere(p - vec3(0, 1.062, 0), .027), sdCapsule(p, vec3(0, 1.06, 0), vec3(.004, 1.205, 0), .0048)));
  }
  if (y < -.30) {
    vec3 q = p + vec3(-.06, 0, 0); float n = vnoise(q * vec3(2.6, 1.9, 2.6) + 3.7), m = vnoise(q * vec3(13., 19., 13.) + 5.);
    float w = mix(.25, .70, smoothstep(-.46, -.98, y));
    float rock = max(length(q.xz * vec2(.96, 1.12)) - w, y + .57 + .20 * p.x) - .20 * (facets(q + .10 * n) - .62) - .055 * (facets(q.zxy * 3.1 + 2.) - .62) - .22 * (n - .5) - .040 * (m - .5);
    d = min(d, rock * .62);
  }
  return d;
}
Mat material(vec3 p, vec3 n){
  float r = length(p.xz), y = p.y, a = atan(p.z, p.x);
  vec3 warm = vec3(1., .74, .40);
  float g = fbm(p * vec3(9., 5., 9.));
  if (y > .69 && y < .894 && r < .1135) {                                                                              // glass with the lens behind it
    float rib = .55 + .45 * cos((y - .79) * 190.), body = exp(-pow(p.x / .070, 2.)) * smoothstep(.112, .05, abs(y - .79));
    return Mat(vec3(.012), .10, 0., warm * uLamp * (.55 + 5.5 * body * (.6 + .4 * rib)));
  }
  float spill = uLamp * smoothstep(.36, .02, abs(y - .79)) * smoothstep(.30, .10, r - .02);                              // the lamp on its own ironwork
  if (y > .60 || (y > .50 && r > girth(y) + .004)) {
    bool iron = y > .632;
    vec3 c = iron ? mix(vec3(.030, .033, .036), vec3(.105, .050, .024), smoothstep(.48, .70, g)) : mix(vec3(.085, .088, .086), vec3(.030, .034, .036), smoothstep(.35, .7, g));
    float face = y > .9 ? max(-n.y, 0.) * .8 : iron ? clamp(dot(n, normalize(vec3(p.x, (y - .79) * 3., p.z) * -1.)) * .5 + .5, 0., 1.) : clamp(n.y, 0., 1.);
    return Mat(c, iron ? .38 : .55, 0., (c + .02) * warm * spill * 3.6 * face);
  }
  bool stone = r < girth(y) + .012 && y > -.72;
  if (stone) {
    float row = y * 17.5, id = floor(row), u = a * 2.55 + .5 * mod(id, 2.) + .13 * hash21(vec2(id, 4.)), col = floor(u);
    float mort = max(smoothstep(.40, .5, abs(fract(row) - .5)), smoothstep(.45, .5, abs(fract(u) - .5)));
    float tone = hash21(vec2(id, col));
    vec3 c = mix(vec3(.070, .074, .074), vec3(.140, .142, .134), tone * .7 + .3 * g);
    c = mix(c, vec3(.19, .20, .195), .5 * smoothstep(.50, .74, fbm(vec3(a * 3., y * 5., 2.))));                            // what is left of the whitewash
    c *= 1. - .62 * mort;
    float run = vnoise(vec3(a * 11., y * 1.6, 3.)) * .65 + vnoise(vec3(a * 26., y * 2.4, 8.)) * .35;                       // rain and rust running down from the gallery
    float wet = smoothstep(.42, .72, run + .22 * smoothstep(-.2, .6, y));
    c = mix(c, c * vec3(.32, .33, .35), wet * .85); c = mix(c, vec3(.10, .052, .026), .45 * smoothstep(.62, .80, run) * smoothstep(-.1, .55, y));
    c = mix(c, vec3(.020, .030, .020), .8 * smoothstep(-.44, -.74, y + .10 * g));                                         // weed and spray at the foot
    // Three slits of windows, winding with the stair, and a door nobody opens.
    float win = 0.;
    vec2 e1 = vec2(p.x - .035, y - .33) / vec2(.022, .042), e2 = vec2(p.x + .055, y - .02) / vec2(.025, .046), e3 = vec2(p.x - .060, y + .30) / vec2(.027, .050);
    win = max(max(step(max(abs(e1.x), abs(e1.y)), 1.), step(max(abs(e2.x), abs(e2.y)), 1.)), step(max(abs(e3.x), abs(e3.y)), 1.)) * step(0., p.z);
    c = mix(c, vec3(.004, .005, .007), win);
    float sill = step(0., p.z) * (step(abs(p.x - .035), .030) * step(abs(y - .281), .007) + step(abs(p.x + .055), .034) * step(abs(y + .034), .007) + step(abs(p.x - .060), .036) * step(abs(y + .358), .007));
    c = mix(c, vec3(.21), clamp(sill, 0., 1.) * .8);
    return Mat(c, mix(.62, .24, wet), 0., vec3(0.));
  }
  float strata = vnoise(vec3(p.x * 2., p.y * 30. + p.x * 9., p.z * 2.)), crack = smoothstep(.07, .0, abs(vnoise(p * vec3(7., 4., 7.) + 4.) - .5));
  vec3 c = mix(vec3(.012, .014, .016), vec3(.052, .052, .050), g * .55 + strata * .45);
  c *= .55 + .9 * vnoise(p * 34.);
  c *= 1. - .8 * crack; c = mix(c, vec3(.120, .120, .110), .55 * smoothstep(.55, .75, fbm(p * 7. + 3.)) * smoothstep(-1., -.6, y) * clamp(n.y, 0., 1.));   // lichen, gull lime
  float tide = smoothstep(-.80, -.98, y + .1 * g); c = mix(c, vec3(.006, .009, .009), .85 * tide);
  return Mat(c, mix(.72, .30, max(tide, .7 * smoothstep(.45, .75, g) * clamp(n.y, 0., 1.))), 0., vec3(0.));
}`);
