import { litFragment } from "../kit";

/**
 * A Birmingham flat cap: eight slack panels of grey herringbone with a button,
 * a band black with hair grease, a short stiff peak, and three razor blades
 * sewn along the peak's edge. The peak points to +x, up is +y.
 */
export const CAP_FRAGMENT = litFragment(`
uniform float uGlint, uFlash;
const vec3 CROWN = vec3(-.13, .15, 0);
const vec2 PEAK = vec2(.24, 0), PR = vec2(.80, .56);
float peakY(vec2 p){ return -.075 - .30 * (p.x - .5) - .44 * p.y * p.y; }
float peakRim(vec2 p){ return (length((p - PEAK) / PR) - 1.) * .56; }
// Where the cloth is, seen from the middle of the cap: x round it (8 panels), y from the button (0) to the edge (1.57) and under.
vec2 around(vec3 q){ return vec2(atan(q.z, q.x) * 1.27324, atan(length(q.xz) / .85, q.y / .30)); }
// The crown falls away to the front, on to the peak.
vec3 slope(vec3 p){ p -= CROWN; p.y += .20 * p.x + .15 * max(p.x - .2, 0.) + .07 * p.z; return p; }
float cloth(vec3 p){
  vec3 q = slope(p);
  vec2 m = around(q); float r = length(q.xz), a = m.x / 1.27324, seam = abs(fract(m.x) - .5);
  float d = sdEllipsoid(q, vec3(.86, .30, .77));
  d = smax(d, q.y - .205 + .06 * r, .15);
  d += .013 * smoothstep(.40, .5, seam) * smoothstep(.03, .25, r);
  // The cloth is slack: a few folds that start at the band and die out on top, a dent where a thumb goes.
  float low = smoothstep(.95, 1.9, m.y);
  d += low * (.020 * sin(a * 7. + 2.6 * sin(a * 2. + .6)) + .016 * sin(a * 12. + 1.7 + 2. * sin(a * 5.))) + .017 * sin(q.x * 4.6 + 1.1) * sin(q.z * 4.1 + .6);
  return smax(d, peakY(p.xz) - p.y - .6 * smoothstep(.42, .20, p.x), .02);                                  // it sits on the peak, never under it
}
float crown(vec3 p){
  float d = cloth(p);
  d = max(d, -(d + .045));                                                                               // one layer of cloth, open where the head goes
  d = max(d, -max((length(p.xz / vec2(.60, .50)) - 1.) * .50 + .01, p.y - .02));
  return min(d, sdEllipsoid(slope(p) - vec3(0, .205, 0), vec3(.056, .028, .056)));
}
float band(vec3 p){ return max(abs((length(p.xz / vec2(.60, .50)) - 1.) * .50) - .022, abs(p.y + .05 + .10 * p.x) - .10 + .05 * p.x); }
float peak(vec3 p){ return smax(max(peakRim(p.xz), max(.02 - p.x, -(length(p.xz / vec2(.60, .50)) - 1.) * .50 - .015)), abs(p.y - peakY(p.xz)) - .020, .016); }
// Five safety blades side by side along the rim. Returns: along the blade, out from the cloth, up.
vec3 bladeAt(vec3 p){
  float t = clamp(floor(atan(p.z / PR.y, (p.x - PEAK.x) / PR.x) / .37 + .5), -2., 2.) * .37;
  vec2 c = PEAK + PR * vec2(cos(t), sin(t)), n = normalize(vec2(cos(t), sin(t)) / PR), r = p.xz - c;
  return vec3(dot(r, vec2(-n.y, n.x)), dot(r, n), p.y - peakY(p.xz) + .003 * sin(t * 40.));
}
float blades(vec3 p){ vec3 b = bladeAt(p); return sdBox(b - vec3(0, .000, 0), vec3(.121, .062, .0055)); }
float map(vec3 p){ return min(min(crown(p) * .80, band(p)), min(peak(p) * .86, blades(p) * .80)); }
// Twill that turns back on itself in columns: x across, y along the cloth.
float herring(vec2 c){
  float k = c.x / .092, col = floor(k), s = fract(k), up = mod(col, 2.);
  float l = fract((c.y + mix(s, 1. - s, up) * .092 + up * .021) / .043);
  return smoothstep(.16, .40, abs(l - .5)) * smoothstep(.0, .07, min(s, 1. - s));
}
Mat material(vec3 p, vec3 n){
  float g = fbm(p * 6.), fine = vnoise(p * 70.);
  if (blades(p) < .003) {
    vec3 b = bladeAt(p); float a = atan(p.z, p.x - PEAK.x), hone = smoothstep(.044, .051, b.y);
    float rust = smoothstep(.50, .72, g + .25 * smoothstep(.02, -.01, b.y)) * (1. - hone);
    vec3 c = mix(vec3(.105, .115, .120) * (.7 + .6 * vnoise(vec3(b.x * 9., b.y * 220., 1.))), vec3(.075, .032, .014), rust);
    float run = exp(-pow((a - uGlint) * 5.5, 2.));
    return Mat(mix(c, vec3(.52, .55, .57), hone), mix(.42 + .3 * rust, .20, hone), .92, vec3(.85, .95, 1.) * (run * 1.3 + uFlash * 2.2) * (.12 + .88 * hone) + vec3(.16, .20, .18) * hone);
  }
  bool under = n.y < -.25;
  if (cloth(p) < -.02 && blades(p) > .003 && (peak(p) > .004 || length(p.xz / vec2(.60, .50)) < 1.)) {
    // A leather sweatband, then cheap satin gone brown.
    float sweat = smoothstep(.06, .05, p.y);
    return Mat(mix(vec3(.030, .020, .014), vec3(.075, .036, .016) * (.6 + .8 * g), sweat), mix(.45, .38, sweat), 0., vec3(0));
  }
  vec2 c; float seam = 1., greasy = 0.;
  float pk = peak(p), ring = atan(p.z, p.x - PEAK.x);
  if (pk < .004) {
    c = p.zx + .013 * (g - .5);
    float e = -peakRim(p.xz), at = abs(e - .040);
    float st = abs(fract(ring * 17.) - .5);
    seam = 1. - .55 * smoothstep(.012, .004, at);
    // The blades are sewn on with waxed thread, by someone who was no tailor.
    float sew = smoothstep(.24, .16, st) * smoothstep(.030, .020, abs(e - .022 - .012 * sin(ring * 23.))) * step(abs(ring), .76);
    if (sew > .5 && !under) return Mat(vec3(.23, .20, .14) * (.6 + .6 * fine), .7, 0., vec3(0));
    greasy = smoothstep(.40, .0, length(p.xz - vec2(.96, .10))) * .8;
  } else {
    vec3 q = slope(p); vec2 m = around(q); float f = fract(m.x) - .5, wide = sin(min(m.y, 1.57)) * .85;
    c = vec2(f * .7854 * wide + .37 * floor(m.x), m.y * .60) + .016 * (g - .5);
    seam = 1. - .62 * smoothstep(.020, .004, (.5 - abs(f)) * .7854 * wide) * smoothstep(.12, .3, m.y);
    if (band(p) < .004) { c = vec2(atan(p.z, p.x) * .6, p.y); greasy = 1.; }
    greasy = max(greasy, smoothstep(.12, -.12, p.y) * .75);
  }
  float t = herring(c);
  vec3 dark = vec3(.026, .025, .022), pale = vec3(.200, .190, .162);
  vec3 col = mix(dark, pale, t * (.72 + .28 * fine)) * (.62 + .75 * g);
  // Slubs of brown and slate in the yarn; soot rubbed into the top.
  float slub = hash21(floor(c * vec2(60., 26.)));
  col = mix(col, vec3(.150, .085, .040), .55 * step(.955, slub)); col = mix(col, vec3(.060, .085, .115), .55 * step(slub, .040));
  col *= seam * (1. - .55 * greasy) * mix(1., .55, smoothstep(.50, .75, fbm(p * 3.1 + 4.)));
  return Mat(col, mix(.93, .46, greasy), 0., vec3(0));
}`);
