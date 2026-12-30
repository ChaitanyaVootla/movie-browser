import { litFragment } from "../kit";

/** The camera head's picture is square, `HEAD_VIEW` units on a side; the head is ~1.3 units wide and turns about the origin. */
export const HEAD_VIEW = 2.5;

/**
 * The stereo camera: a dented white-painted drum of a head with two deep eyes of coated glass, a bent brow plate, foil round
 * its back, on a yoke that turns with it. uTilt = its nod inside the yoke (positive looks down), uIris = how wide the eyes are.
 */
export const HEAD_FRAGMENT = litFragment(`
uniform float uTilt, uIris;
const float PY = .20;                                                                 // the tilt axis
vec3 headSpace(vec3 p){ vec3 q = p; q.y -= PY; q.yz = rot2(uTilt) * q.yz; return q; }
float shell(vec3 q){                                                                  // a drum lying on its side, flattened in front
  vec3 b = q - vec3(0, .02, -.04); float d = sdRoundBox(b, vec3(.56, .30, .30), .15); d = smax(d, q.z - .235, .05); return d + .010 * sin(q.x * 7. + 1.) * sin(q.y * 9. + q.z * 5.); }
float eyes(vec3 q, out float glass){
  vec3 e = vec3(abs(q.x) - .262, q.y - .015, q.z); float r = length(e.xy), side = q.x < 0. ? 0. : .012;
  float tube = max(abs(r - .178) - .020, abs(e.z - .245 - side) - .115); tube = min(tube, max(abs(r - .188) - .026, abs(e.z - .345 - side) - .017)); // barrel and its front ring
  float inner = max(abs(r - .125) - .036, abs(e.z - .250) - .030);
  glass = sdEllipsoid(e - vec3(0, 0, .228), vec3(.150, .150, .055)); return min(tube, inner) * .9; }
float brow(vec3 q){ vec3 b = q - vec3(.01, .285, .245); b.xy = rot2(-.035) * b.xy; b.yz = rot2(.22) * b.yz; b.y += .05 * b.x * b.x; return sdRoundBox(b, vec3(.50, .013, .155), .010); }
float trim(vec3 q){                                                                    // hatch, connector, sun sensor
  float d = sdRoundBox(q - vec3(.0, -.02, .235), vec3(.036, .15, .020), .010); d = min(d, sdCyl((q - vec3(0, .10, .262)).xzy, .024, .016));
  d = min(d, sdRoundBox(q - vec3(-.20, .335, -.12), vec3(.10, .050, .075), .015)); return min(d, sdCyl(q - vec3(.24, .345, -.10), .050, .040) - .006); }
float yoke(vec3 p){
  vec3 q = vec3(abs(p.x), p.y, p.z + .03); float d = sdRoundBox(q - vec3(.625, .02, 0.), vec3(.024, .235, .085), .014);
  d = min(d, sdRoundBox(q - vec3(.31, -.215, 0.), vec3(.335, .024, .085), .014)); d = min(d, sdCyl((q - vec3(.655, PY, 0.)).yxz, .075, .030) - .008);
  d = min(d, sdCyl(p - vec3(0, -.32, -.03), .150, .085) - .012); d = min(d, sdCyl(p - vec3(0, -.44, -.03), .110, .060));
  float t = clamp((p.y + .30) / .62, 0., 1.); vec3 c = vec3(.40 + .30 * sin(t * 3.1416), -.30 + .62 * t, -.20 - .10 * sin(t * 3.1416)); return min(d, (length(p - c) - .024) * .7); }
float map(vec3 p){
  float far = length(p - vec3(0, .06, 0)) - .98; if (far > .2) return far;
  vec3 q = headSpace(p); float g, e = eyes(q, g); float s = max(shell(q), -(length(vec2(abs(q.x) - .262, q.y - .015)) - .178));
  return min(min(min(s, e), min(g, brow(q))), min(trim(q), yoke(p)));
}
Mat material(vec3 p, vec3 n0){
  vec3 q = headSpace(p), n = vec3(n0.x, rot2(uTilt) * n0.yz); float g, e = eyes(q, g), s = max(shell(q), -(length(vec2(abs(q.x) - .262, q.y - .015)) - .178)), b = brow(q), t = trim(q), y = yoke(p);
  float m = min(min(min(s, e), min(g, b)), min(t, y)), fine = fbm(q * 9.), blot = fbm(q * 2.8 + 5.);
  vec3 c = vec3(.4), glow = vec3(0.), dustC = vec3(.47, .30, .205); float metal = 0., rough = .6, hold = 1.;
  if (m == g) {                                                                       // glass: black pupil, a purple-amber coating, a ring of iris blades
    vec2 u = vec2(abs(q.x) - .262, q.y - .015); float r = length(u), pupil = .050 + .034 * uIris, a = atan(u.y, u.x);
    float blades = .5 + .5 * sin(a * 7. + r * 60.); c = mix(vec3(.004), mix(vec3(.030, .022, .018), vec3(.062, .046, .036), blades), smoothstep(pupil - .006, pupil + .008, r));
    glow = vec3(.075, .030, .095) * smoothstep(.13, .03, length(u - vec2(-.035, -.045))) + vec3(.10, .055, .018) * smoothstep(.10, .02, length(u - vec2(.040, .050)));
    rough = .055; hold = .10; return Mat(mix(c, dustC, .10 * smoothstep(.45, .7, fine)), rough, 0., glow + vec3(1., .93, .80) * .85 * smoothstep(.030, .014, length((u - vec2(-.045, .060)) * vec2(1., 1.3))));
  }
  if (m == e) { float r = length(vec2(abs(q.x) - .262, q.y - .015)); c = r < .162 ? vec3(.010) : mix(vec3(.13, .12, .115), vec3(.05, .046, .044), blot); metal = r < .162 ? 0. : .8; rough = .38; if (q.z > .33) { c = vec3(.30, .28, .25); rough = .3; } hold = .55; }
  else if (m == b) { c = mix(vec3(.46, .45, .43), vec3(.32, .30, .275), blot); metal = .6; rough = .5; c = mix(c, vec3(.60, .58, .55), scratches(q.xz * 1.4) * .5); }
  else if (m == t) { c = q.z > .20 ? vec3(.11, .10, .095) : vec3(.20, .185, .17); metal = .5; rough = .5; }
  else if (m == y) { c = mix(vec3(.42, .41, .39), vec3(.27, .245, .22), blot); metal = .7; rough = .45; float bolt = smoothstep(.030, .022, length(vec2(p.y - PY, p.z + .03))); c = mix(c, vec3(.09), bolt * step(.66, abs(p.x)));
    if (length(p.xz - vec2(0, -.03)) > .2 && p.z < -.13) { c = vec3(.025, .022, .020); metal = 0.; rough = .6; } }
  else {
    c = mix(vec3(.72, .71, .68), vec3(.56, .53, .49), blot);                         // white paint, yellowed
    float chip = smoothstep(.64, .70, fine + .16 * smoothstep(.12, .0, .56 - abs(q.x)) + .1 * smoothstep(.10, .0, .30 - abs(q.y - .02))); c = mix(c, vec3(.17, .155, .145), chip); metal = chip * .6; rough = .55;
    if (q.z < -.02 + .02 * sin(q.x * 8.)) { float f = abs(vnoise(q * 9.) * 2. - 1.); c = mix(vec3(.50, .33, .16), vec3(.28, .17, .09), blot) * (.5 + .7 * f); metal = .8; rough = .28 + .3 * f; }  // foil round the back
    float seam = smoothstep(.010, .004, abs(q.x - .47)) + smoothstep(.010, .004, abs(q.x + .47)); c *= 1. - .6 * min(seam, 1.) * step(-.02, q.z);
    vec2 sc = vec2(abs(q.x) - .52, abs(q.y - .02) - .20); c = mix(c, vec3(.08), smoothstep(.022, .014, length(sc)) * step(.0, q.z));
    float run = smoothstep(.50, .78, fbm(vec3(q.x * 13., q.y * 2.2, 2.))) * smoothstep(.30, -.10, q.y); c = mix(c, dustC * .75, run * .55);               // rust-water? no: dust that ran with frost
  }
  float up = smoothstep(.10, .85, n0.y + .4 * (fine - .5)), film = .10 + .30 * smoothstep(.45, .75, blot); float dust = clamp((up * (.35 + .55 * smoothstep(.35, .62, blot + .3 * fine)) + film * .6) * hold, 0., .85);
  c = mix(c, dustC * (.8 + .4 * fine), dust); return Mat(c, mix(rough, .95, dust), metal * (1. - dust), glow);
}`);
