import { litFragment } from "../kit";

/** Units: the tilt bolt is the origin, the drop pipe goes up from the yoke at PIPE; the canvas shows ±HALF. */
export const HALF = 1.3;
export const PIPE = 0.86;
/** Bolt to lens, along the way it looks. */
export const LENS = 0.44;

/** An old theatre lantern: a spun-steel can with cooling ribs, a chimney, a flat-bar yoke on a pipe clamp, four shutters round a stepped lens. */
export const LANTERN_FRAGMENT = litFragment(`
uniform float uTilt, uDoor, uLamp, uBroken;
vec3 local(vec3 p){ float c = cos(uTilt), s = sin(uTilt); return vec3(p.x, p.y * c + p.z * s, -p.y * s + p.z * c); }
float can(vec3 q, float r, float h){ vec2 d = abs(vec2(length(q.xy), q.z)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
// One pair of shutters, mirrored: a bent plate on a hinge, wider at its lip. No two hang alike.
float flap(float side, float up, float z, float w, float len, float lean){
  float ang = mix(-.62, .72, uDoor) + lean, c = cos(ang), s = sin(ang);
  vec2 h = vec2(up - .455, z - .43); float along = h.x * s + h.y * c, off = h.x * c - h.y * s;
  off += .05 * along * along * side;
  float edge = abs(side) - (w + .34 * along);
  return max(max(abs(off) - .010, edge * .92), max(-along, along - len));
}
float body(vec3 q){
  float r = length(q.xy), a = atan(q.y, q.x);
  float dent = .022 * smoothstep(.34, .0, length(q - vec3(.36, .26, -.02)));
  float d = can(q - vec3(0, 0, -.02), .405 - dent, .33) - .030;
  float ribs = smoothstep(.30, .5, abs(fract((q.z + .02) * 13.) - .5)) * step(q.z, .02) * step(-.33, q.z);
  d -= .020 * ribs;
  d = min(d, can(q - vec3(0, 0, -.42), .27, .09) - .035);                                   // lamp house cap
  d = min(d, can(q - vec3(0, 0, .365), .455, .040) - .012);                                  // front ring
  d = max(d, -(can(q - vec3(0, 0, .43), .372, .085)));                                        // the lens sits in it
  d = min(d, max(length(q - vec3(0, 0, -.20)) - .615, max(r - .374, abs(q.z - .355) - .05))); // stepped glass
  d = min(d, max(sdRoundBox(q - vec3(0, 0, .432), vec3(.468, .468, .014), .010), .405 - r));     // the square frame the shutters hinge on
  vec3 t = q - vec3(0, .455, -.12);
  d = min(d, sdRoundBox(t, vec3(.155, .055, .17), .018));                                     // chimney
  return d;
}
float map(vec3 p){
  vec3 q = local(p);
  float d = body(q);
  float up = flap(q.x, abs(q.y), q.z, .30, q.y > 0. ? .37 : .30, q.y > 0. ? .07 : -.05);
  float sd = flap(q.y, abs(q.x), q.z, .25, .31, q.x > 0. ? -.08 : .05);
  d = min(d, min(up, sd) * .85);
  // The yoke does not tilt.
  float ax = abs(p.x);
  float arm = sdRoundBox(vec3(ax - .515, p.y - .27, p.z), vec3(.017, .345, .060), .008);
  float bow = sdRoundBox(vec3(p.x, p.y - .612, p.z), vec3(.53, .017, .060), .008);
  d = min(d, smin(arm, bow, .05));
  d = min(d, sdCyl(vec3(p.y, ax - .545, p.z), .062, .034) - .006);                          // washers and the tilt bolt
  d = min(d, sdCapsule(vec3(p.x, p.y, p.z), vec3(.585, .0, .0), vec3(.605, -.15, .05), .022));    // wing handle, one side
  d = min(d, sdCyl(p - vec3(0, .665, 0), .070, .045) - .005);                                // spigot
  d = min(d, sdRoundBox(p - vec3(0, .775, 0), vec3(.105, .070, .085), .02));                 // clamp
  d = min(d, sdCapsule(p, vec3(.10, .775, .02), vec3(.215, .775, .05), .020));               // its bolt
  d = min(d, sdCyl(p - vec3(0, 1.4, 0), .052, .62));                                         // the pipe
  // Cable: out of the back, a slack loop, up the pipe.
  vec3 k = p - vec3(.02, .0, .0);
  float ca = sdCapsule(k, vec3(0, -.05 - .35 * sin(uTilt) + .12, -.50), vec3(.12, .34, -.60), .019);
  ca = smin(ca, sdCapsule(k, vec3(.12, .34, -.60), vec3(.012, 1.04, -.045), .019), .06);
  ca = min(ca, sdCyl(p - vec3(0, 1.03, -.008), .066, .022) - .004);                          // taped to it
  return min(d, ca);
}
float bar(vec2 p, vec2 a, vec2 b){ vec2 u = p - a, v = b - a; return length(u - v * clamp(dot(u, v) / dot(v, v), 0., 1.)); }
Mat material(vec3 p, vec3 n){
  vec3 q = local(p), warm = vec3(1., .70, .36);
  float r = length(q.xy), g = fbm(p * 6.), fine = fbm(p * 23. + 5.);
  bool yoke = abs(abs(p.x) - .515) < .032 && p.y > -.09 && abs(p.z) < .075 || abs(p.y - .612) < .030 && abs(p.z) < .07;
  if (r < .373 && q.z > .30 && q.z < .46) {                                                  // stepped lens, filament behind it
    float step1 = fract(r * 21.), rib = smoothstep(.0, .25, step1) * smoothstep(1., .55, step1);
    float hot = exp(-pow(length(q.xy - vec2(.015, -.01)) / .115, 2.));
    vec3 glow = mix(vec3(1., .42, .10), vec3(1., .84, .58), uLamp) * uLamp * (.16 + .42 * rib * smoothstep(.40, .05, r) + 6.5 * hot) * (1. - .45 * smoothstep(.42, .7, g));
    if (uBroken > .5) { float a = atan(q.y, q.x), jag = .30 + .07 * sin(a * 5. + 1.) + .05 * sin(a * 11.) + .05 * vnoise(vec3(a * 6., 2., 1.)); if (r < jag) return Mat(vec3(.004), .95, 0., vec3(0.)); if (r < jag + .022) return Mat(vec3(.30, .36, .38), .15, 0., vec3(0.)); }   // teeth of glass round a hole
    vec3 dust = vec3(.055, .060, .062) * smoothstep(.4, .75, g + .25 * (r - .2));
    return Mat(mix(vec3(.010, .013, .015), vec3(.030, .038, .040), rib) + dust, .13 + .25 * smoothstep(.45, .7, g), 0., glow);
  }
  if (q.z > .435 && !yoke && p.y < .9 && r > .22) {                                             // shutters: heat-blued sheet, soot near the lens
    float heat = smoothstep(.85, .42, q.z + .1 * g);
    vec3 c = mix(vec3(.050, .048, .050), vec3(.055, .040, .062), heat);
    float chip = smoothstep(.62, .74, fine + .20 * smoothstep(.66, .80, q.z));
    c = mix(c, vec3(.26, .245, .22), chip * .8);
    c = mix(c, vec3(.120, .050, .022), .6 * smoothstep(.50, .70, 1. - g));
    // The lens lights only their inner faces: hot at the hinge, gone at the lip, and it shows every stain.
    vec3 ln = local(n); float inner = smoothstep(.05, .75, -dot(normalize(q.xy), normalize(ln.xy + 1e-4)) * length(ln.xy) + .35 * ln.z);
    float fall = exp(-3.4 * max(q.z - .43, 0.) - 2.6 * max(r - .46, 0.));
    return Mat(c, .44, .55, (c * 2.6 + .012) * warm * uLamp * inner * fall * (.45 + 1.1 * g));
  }
  if (yoke || p.y > .60 && r > .3 && abs(p.x) < .24 || abs(p.x) > .50) {                        // bare black iron, rubbed bright on its corners
    float cable = step(p.z, -.10);
    float rub = smoothstep(.56, .72, fine + .16 * smoothstep(.045, .062, abs(p.z)));
    vec3 c = mix(vec3(.026, .027, .029), vec3(.24, .23, .215), rub * .75 * (1. - cable));
    c = mix(c, vec3(.105, .046, .020), .55 * smoothstep(.54, .72, g) * (1. - cable));
    if (abs(p.y - .775) < .09 && abs(p.x) < .13) c = mix(vec3(.17, .165, .155), vec3(.05), smoothstep(.4, .65, g));      // cast clamp
    return Mat(c, mix(.52, .30, rub), .6 * (1. - cable), vec3(0.));
  }
  // The can: oxblood stove enamel, burnt brown round the chimney, chipped to primer and steel.
  vec3 c = mix(vec3(.150, .020, .016), vec3(.215, .040, .026), g);
  float burn = smoothstep(.46, .10, length(q - vec3(0, .45, -.12))) + .55 * smoothstep(-.28, -.48, q.z);
  c = mix(c, vec3(.034, .022, .018), clamp(burn * (.55 + .6 * g), 0., .92));
  float ribEdge = smoothstep(.30, .5, abs(fract((q.z + .02) * 13.) - .5)) * step(q.z, .02) * step(-.33, q.z);
  c *= 1. - .55 * (1. - ribEdge) * step(q.z, .02) * step(-.33, q.z);                           // soot between the ribs
  float lip = smoothstep(.435, .462, r) * step(.31, q.z);
  float chip = smoothstep(.66, .72, fine + .15 * lip + .10 * ribEdge * smoothstep(.35, .7, g));
  c = mix(c, vec3(.27, .255, .235), chip); float primer = smoothstep(.60, .66, fine + .15 * lip) * (1. - chip); c = mix(c, vec3(.17, .115, .07), primer * .8);
  // Its number in the rig, stencilled by hand on the side.
  if (abs(q.x) > .25 && q.z > .02) {
    vec2 u = vec2(.19 - q.z, q.y + .01); float num = min(bar(u, vec2(-.075, .085), vec2(-.075, -.085)), min(bar(u, vec2(.02, .085), vec2(-.005, -.015)), min(bar(u, vec2(-.005, -.015), vec2(.095, -.015)), bar(u, vec2(.066, .045), vec2(.066, -.085)))));
    c = mix(c, vec3(.50, .45, .34), smoothstep(.019, .012, num) * (1. - .75 * smoothstep(.5, .66, fine)) * .85); }
  float dusty = smoothstep(.35, .95, n.y) * smoothstep(.3, .6, g); c = mix(c, vec3(.12, .11, .10), dusty * .5);
  return Mat(c, mix(.34, .62, clamp(burn + dusty + primer, 0., 1.)), chip * .9, vec3(0.));
}`);
