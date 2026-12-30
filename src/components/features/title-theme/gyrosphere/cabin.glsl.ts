import { litFragment } from "../kit";

/** Both pictures of the ball are square, `VIEW` radii on a side. */
export const VIEW = 2.2;

/**
 * What the glass carries: two wide hoops of blue-painted steel, and slung between them a floor, two empty seats with their
 * harness frames, a console with a live screen and a lamp bar overhead. It stays level while the glass rolls round it:
 * uSwing = how far it has swung on its axis, uLamp = the lamp (it flickers when the ball is hit). Units: ball radii.
 */
export const CABIN_FRAGMENT = litFragment(`
uniform float uSwing, uLamp;
const float HX = .53, HR = .755;
vec3 cab(vec3 p){ p.yz = rot2(uSwing) * p.yz; return p; }
float hoops(vec3 p, out float rail){
  vec3 q = vec3(abs(p.x) - HX, p.yz); float r = length(q.yz), a = atan(q.z, q.y), k = .62832;
  vec2 d = abs(vec2(q.x, r - HR + .34 * q.x)) - vec2(.092, .036); float b = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .012;
  float s = (mod(a + .2, k) - k * .5) * HR; b = max(b, .009 - abs(abs(s) - k * .5 * HR));                       // panels, with gaps between
  b = min(b, max(abs(r - .802 + .34 * q.x) - .010, abs(abs(q.x) - .062) - .010));                               // two raised ribs on the outside
  b = min(b, sdCapsule(vec3(s, r - .825, q.x), vec3(0, 0, -.022), vec3(0, 0, .022), .024));                      // the rollers the glass runs on
  rail = length(vec2(q.x + .055, r - .690)) - .012; return b; }
float seats(vec3 p, out float frame){
  vec3 q = vec3(abs(p.x) - .215, p.y, p.z + .12); vec3 b = q - vec3(0., -.08, -.02); b.yz = rot2(-.20) * b.yz; b.z -= .30 * b.x * b.x * 4.;
  float d = sdRoundBox(b, vec3(.172, .260, .048), .046); d = min(d, sdRoundBox(b - vec3(0., .355, .012), vec3(.125, .072, .044), .040));
  vec3 c = q - vec3(0., -.385, .185); c.yz = rot2(.12) * c.yz; d = smin(d, sdRoundBox(c, vec3(.175, .052, .200), .048), .02);
  vec3 h = vec3(abs(b.x) - .062, b.y, b.z); frame = sdCapsule(h, vec3(.0, .36, .075), vec3(.012, .10, .080), .0135); frame = min(frame, sdCapsule(h, vec3(.012, .10, .080), vec3(.060, -.20, .105), .0135));
  return min(frame, d); }
float deck(vec3 p, out float plate, out float screen){
  float d = sdRoundBox(p - vec3(0., -.545, .06), vec3(.46, .030, .43), .012); d = min(d, sdRoundBox(p - vec3(0., -.655, -.02), vec3(.27, .085, .27), .03));
  d = min(d, sdRoundBox(p - vec3(0., -.38, .16), vec3(.040, .15, .075), .015)); d = min(d, sdRoundBox(p - vec3(0., .690, -.14), vec3(.47, .026, .075), .014));
  vec3 l = p - vec3(0., -.535, .505); l.yz = rot2(-.30) * l.yz; plate = sdRoundBox(l, vec3(.40, .070, .014), .010);
  vec3 s = p - vec3(0., -.185, .215); s.yz = rot2(.55) * s.yz; screen = sdRoundBox(s, vec3(.082, .052, .010), .008); return min(d, min(plate, screen)); }
float map(vec3 p){
  float far = length(p) - .93; if (far > .15) return far; p = cab(p); float a, b, c, d; return min(hoops(p, a), min(a, min(seats(p, b), deck(p, c, d)))); }
Mat material(vec3 p0, vec3 n0){
  vec3 p = cab(p0), n = cab(n0); float rail, frame, plate, screen, h = hoops(p, rail), s = seats(p, frame), d = deck(p, plate, screen), m = min(min(h, rail), min(s, d));
  float blot = fbm(p * 4.3), fine = fbm(p * 19.); vec3 c, glow = vec3(0.); float metal = 0., rough = .5;
  if (m == rail) { c = vec3(.42, .44, .45); metal = .9; rough = .28; }
  else if (m == h) { c = mix(vec3(.022, .088, .165), vec3(.012, .046, .095), blot); metal = .35; rough = .34;                       // blue paint over steel, worn on the ribs
    float r = length(p.yz) + .34 * (abs(p.x) - HX), worn = smoothstep(.62, .74, fine + .20 * smoothstep(.795, .81, r) + .12 * smoothstep(.07, .10, abs(abs(p.x) - HX))); c = mix(c, vec3(.20, .22, .23), worn * .7); metal = mix(metal, .9, worn); c = mix(c, vec3(.05, .042, .03), smoothstep(.55, .75, blot + .2 * smoothstep(-.3, -.8, p.y)) * .8); }
  else if (m == frame) { c = vec3(.50, .51, .50); metal = .3; rough = .35; }
  else if (m == s) { c = mix(vec3(.030, .085, .145), vec3(.018, .050, .088), blot); rough = .42; float seam = smoothstep(.010, .003, abs(abs(abs(p.x) - .215) - .085)); c *= 1. - .6 * seam; c += .03 * smoothstep(.6, .8, fine); }
  else if (m == screen) { c = vec3(.02); rough = .15; vec3 q = p - vec3(0., -.185, .215); if (n.y + n.z > .8 && abs(q.x) < .070) glow = vec3(.10, .62, .78) * (.45 + .55 * step(.45, hash21(floor(q.xy * vec2(70., 60.))))) * min(uLamp, 1.); }
  else if (m == plate) { c = mix(vec3(.52, .52, .49), vec3(.30, .28, .24), smoothstep(.45, .7, blot)); metal = .1; rough = .5; float r = length((p.xy - vec2(0., -.535)) * vec2(1., 1.1)); if (p.z > .45) c = mix(c, vec3(.03), smoothstep(.052, .046, r)); }
  else { c = mix(vec3(.030, .075, .125), vec3(.045, .046, .044), smoothstep(-.52, -.6, p.y)); metal = .4; rough = .42; if (p.y > .64 && n.y < -.3 && abs(p.x) < .34) glow = vec3(1., .80, .55) * 2.2 * uLamp; }
  vec3 to = vec3(0., .62, .10) - p; float l2 = dot(to, to); glow += c * vec3(1., .78, .52) * uLamp * 4.6 * max(dot(n, to) / sqrt(l2), 0.) / (.35 + 1.9 * l2);   // the lamp bar's light on the cabin
  return Mat(c, rough, metal, glow);
}`);
