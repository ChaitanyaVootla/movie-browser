import { litFragment } from "../kit";

/** The hilt in its own units (y up, middle at 0): the picture's size, the blade's mouth, the vents' height and mouths, the snow line. */
export const HILT = { view: { w: 1.5, h: 2.8 }, mouth: 1.24, ventY: 0.62, ventX: 0.56, snow: -0.98 } as const;

/**
 * Kylo's hilt: a crude thing built in anger. A ribbed grip, a bolted box, a bare red wire up the side, a rough block with a vent
 * out of each end, and a cracked crystal inside that shows through every split. uGlow = the blade's light on it, uEmber = the
 * heat left in the mouths when the blade is out.
 */
export const HILT_FRAGMENT = litFragment(`
uniform float uGlow, uEmber;
const float VY = ${HILT.ventY.toFixed(3)};
float body(vec3 p){
  float r = length(p.xz), y = p.y, R = .150; R -= .016 * smoothstep(.22, .34, abs(fract(y * 8.) - .5)) * step(-1.08, y) * step(y, -.24);
  R += .020 * (smoothstep(.055, .045, abs(y + 1.18)) + smoothstep(.035, .027, abs(y + .19)) + smoothstep(.028, .020, abs(y - .40))); if (y > .74) R = .128 + .016 * smoothstep(.028, .020, abs(y - 1.20));
  float d = max(r - R, abs(y + .02) - 1.26) * .8; d = max(d, -max(r - .078, .86 - y));                                  // the mouth
  vec3 s = vec3(abs(p.x) , p.y - 1.02, p.z); return max(d, -sdBox(s, vec3(.022, .115, .4))); }                          // slots that show the fire
float guard(vec3 p){
  vec3 q = vec3(abs(p.x), p.y - VY, p.z); float d = sdRoundBox(q, vec3(.200, .128, .160), .026); d = max(d, -sdBox(q - vec3(.07, .0, .17), vec3(.012, .2, .02)));
  float r = length(q.yz), c = max(r - .094 - .014 * smoothstep(.026, .018, abs(q.x - .53)) - .010 * smoothstep(.022, .015, abs(q.x - .27)), abs(q.x - .36) - .20) * .85;
  c = max(c, -max(r - .054, .33 - q.x)); c = max(c, -sdBox(q - vec3(.425, 0., 0.), vec3(.062, .018, .3))); return min(d, c); }
float parts(vec3 p, out float wire){
  float d = sdRoundBox(p - vec3(.025, .10, .150), vec3(.078, .220, .050), .012); d = min(d, sdRoundBox(p - vec3(.025, .20, .205), vec3(.050, .055, .014), .008));
  d = min(d, sdCapsule(p, vec3(.025, .02, .19), vec3(.025, .02, .216), .021)); d = min(d, sdRoundBox(p - vec3(-.01, -.62, .148), vec3(.030, .34, .020), .008));
  float t = clamp((p.y + .52) / 1.02, 0., 1.), b = sin(t * 3.1416); vec3 c = vec3(-.118 - .075 * b, p.y, .098 + .035 * b), e = vec3(-.080 - .055 * b, p.y, .130 + .045 * b * b);
  float off = max(abs(p.y + .01) - .51, 0.); wire = length(vec2(min(length(p.xz - c.xz) - .0165, length(p.xz - e.xz) - .012), off) * vec2(1., 1.)) * sign(min(length(p.xz - c.xz) - .0165, length(p.xz - e.xz) - .012) + off) * .8; return d; }
float map(vec3 p){ float far = sdBox(p, vec3(.60, 1.30, .24)); if (far > .12) return far; float w; float d = parts(p, w); return min(min(body(p), guard(p)), min(d, w)); }
Mat material(vec3 p, vec3 n){
  float wire, d = parts(p, wire), b = body(p), g = guard(p), m = min(min(b, g), min(d, wire)), blot = fbm(p * 6.), fine = fbm(p * 24.);
  vec3 c = mix(vec3(.105, .102, .100), vec3(.050, .046, .044), blot), glow = vec3(0.); float metal = .85, rough = .36 + .2 * fine;
  float r = length(p.xz), rq = length(vec2(p.y - VY, p.z)); bool inMouth = (p.y > .84 && r < .092) || (abs(p.x) > .32 && rq < .064);
  if (m == wire) { c = p.x < -.105 ? vec3(.30, .020, .014) : vec3(.030); metal = 0.; rough = .42; }
  else if (m == d) { c = mix(vec3(.135, .125, .110), vec3(.060, .054, .048), blot); if (p.z > .200) c = vec3(.17, .11, .045); }
  else if (m == b && p.y < -.24 && p.y > -1.08) { c *= .55; metal = .4; rough = .55; }
  c = mix(c, vec3(.34, .33, .32), smoothstep(.62, .78, fine + .12 * blot) * .55 + scratches(p.xy * 2.6) * .25);                   // bare metal where hands wore it
  c = mix(c, vec3(.020, .017, .015), smoothstep(.56, .74, fbm(p * 9. + 4.)) * .7);                                              // soot and grease
  float near = exp(-3.2 * min(abs(p.y - VY), abs(p.y - 1.)));                                                                    // splits: the fire shows through
  float split = smoothstep(.905, .965, ridged(p * vec3(2.7, 1.9, 2.7) + 1.3)); c *= 1. - .85 * split; glow += vec3(1.7, .16, .07) * split * near * (.9 * uGlow + .7 * uEmber);
  if (inMouth) { c = vec3(.03); glow += vec3(2.4, .55, .30) * uGlow + vec3(1.3, .20, .04) * uEmber; }
  // The blades are lamps, close by: one above the mouth, one off each vent.
  vec3 red = vec3(1., .10, .085) * uGlow * .62, u = vec3(0., 1.62, .22) - p, v = vec3(sign(p.x) * .80, VY, .16) - p; float lu = dot(u, u), lv = dot(v, v);
  glow += (c + .018) * red * (3.4 * max(dot(n, u) / sqrt(lu), 0.) / (.10 + lu) + 1.5 * max(dot(n, v) / sqrt(lv), 0.) / (.06 + lv));
  float rest = smoothstep(.55, .85, n.y + .5 * (blot - .5)) * step(p.y, .5) * (1. - near); c = mix(c, vec3(.55, .60, .68), rest * .8);       // snow settles where it is not hot
  return Mat(c, rough, metal * (1. - rest), glow);
}`);
