import { litFragment } from "../kit";
import { DOME, RINGS } from "../shield/paint";

const f = (x: number) => x.toFixed(4);
/** Radius of the sphere the dish is cut from (rim radius 1). */
export const BOWL = (1 + DOME * DOME) / (2 * DOME);

/**
 * The shield as a real spun dish: a cap of a sphere with a rolled rim, three claw
 * gouges cut into it (in the shape, so they catch the light), worn paint, and two
 * lights of its own: the charge at the pointer and the beam where it strikes.
 */
export const REPULSOR_FRAGMENT = litFragment(`
uniform vec4 uCharge;   // cold light near the pointer: object space + strength
uniform vec4 uHit;      // where the beam strikes + strength
uniform vec4 uBurn;     // the last strike: place + heat 0..1
uniform float uFlicker; // the fight's light
const float B=${f(BOWL)}, D=${f(DOME)};
// Three claws, dragged down from the upper right: x = across (0 at the middle claw), y = along.
vec2 claw(vec2 p){ vec2 q = rot2(-.62) * (p - vec2(.13, .16)); q.x += .10 * q.y * q.y; return q; }
float gouge(vec2 p, out float lip, out float wall){
  vec2 q = claw(p); float i = clamp(floor(q.x / .150 + .5), -1., 1.), l = i * -.10;
  float sx = q.x - i * .150 - .012 * i * q.y + .008 * (vnoise(vec3(q.y * 17., i * 7., 1.)) - .5), x = abs(sx), y = q.y - l;
  float w = .025 * smoothstep(.74, .50, y) * smoothstep(-.98, .15, y) * (1. - .22 * abs(i)) * (.8 + .4 * vnoise(vec3(y * 9., i * 3., 5.)));      // deep where they landed, running out
  lip = smoothstep(w + .014, w + .002, x) * step(.002, w); wall = sx / max(w, .002);
  return smoothstep(w, w * .25, x) * step(.002, w);
}
float map(vec3 p){
  float r = length(p.xy);
  float d = abs(length(p - vec3(0, 0, D - B)) - B) - .016;
  if (d < .08 && r < 1.05) {
    float lip, wall, g = gouge(p.xy, lip, wall);
    d += (.013 * g - .005 * lip * (1. - g)) * step(0., p.z);
    d += .005 * (smoothstep(.012, 0., abs(r - ${f(RINGS[1])})) + smoothstep(.012, 0., abs(r - ${f(RINGS[2])})) + smoothstep(.012, 0., abs(r - ${f(RINGS[3])})));
    d -= .004 * sin(p.x * 3.1 + 1.) * sin(p.y * 2.7);                                            // knocked out of true
  }
  d = max(d * .8, max(r - 1., -.06 - p.z));
  return min(d, length(vec2(r - .985, p.z + .004)) - .024);
}
float star(vec2 p, float r){                                                                      // distance to a five-pointed star
  const vec2 a = vec2(.809017, -.587785), b = vec2(-.809017, -.587785);
  p.x = abs(p.x); p -= 2. * max(dot(a, p), 0.) * a; p -= 2. * max(dot(b, p), 0.) * b; p.x = abs(p.x); p.y -= r;
  vec2 k = .382 * vec2(.587785, .809017) - vec2(0, 1); float h = clamp(dot(p, k) / dot(k, k), 0., r);
  return length(p - k * h) * sign(p.y * k.x - p.x * k.y);
}
const vec4 F[9] = vec4[9](vec4(5,5,5,0), vec4(11,11,11,9), vec4(24,24,24,3), vec4(58,58,58,0), vec4(2.6,2.6,2.6,5), vec4(3.7,3.7,3.7,21), vec4(130,130,130,1), vec4(1.7,1.7,1.7,8), vec4(9,9,9,31));
vec3 shine(vec3 p, vec3 n, vec3 at, vec3 c, float rough){                                           // a small light close to the metal
  vec3 l = at - p; float d2 = dot(l, l); l /= sqrt(d2);
  vec3 v = normalize(uRot * vec3(0, 0, uCam) - p);
  return c * max(dot(n, l), 0.) / (d2 + .04) * (.25 + 2.6 * pow(max(dot(n, normalize(l + v)), 0.), mix(70., 12., rough)));
}
Mat material(vec3 p, vec3 n){
  float r = length(p.xy), a = atan(p.y, p.x), lip, wall, g = gouge(p.xy, lip, wall);
  float z[9]; for (int i = ZERO; i < 9; i++) z[i] = vnoise(p * F[i].xyz + F[i].w);
  float grain = z[0] * .5 + z[1] * .3 + z[2] * .2, back = step(p.z, -.001 + D * (1. - r * r) - .035) * step(r, .95);
  float lathe = vnoise(vec3(r * 210., a * 1.6, 3.)) * .6 + vnoise(vec3(r * 74., a * 3., 9.)) * .4;             // spun: every mark runs round
  vec3 steel = mix(vec3(.17, .175, .18), vec3(.40, .405, .40), grain) * (.60 + .75 * lathe);
  vec3 red = mix(vec3(.060, .004, .004), vec3(.150, .010, .008), grain) * (.70 + .55 * lathe);
  vec3 blue = mix(vec3(.003, .024, .125), vec3(.006, .050, .230), grain) * (.70 + .55 * lathe);
  float st = star(p.xy, ${f(RINGS[3] * 0.97)});
  float paint = 1.; vec3 c = red;
  if (r < ${f(RINGS[1])} && r > ${f(RINGS[2])}) { c = steel; paint = 0.; }
  if (r < ${f(RINGS[3])}) { c = blue; if (st < 0.) { c = steel * 1.1; paint = 0.; } }
  if (back > .5) { c = steel * .5; paint = 0.; }
  float rough = mix(.30, .36, paint) + .10 * (lathe - .5), metal = mix(1., .30, paint);
  // Bow-tie sheen of spun metal toward the light.
  float bow = pow(abs(cos(a - .32)), 9.) * smoothstep(.04, .3, r); c *= .55 + 1.15 * bow * (1. - .3 * paint);
  float joint = smoothstep(.013, .004, min(min(abs(r - ${f(RINGS[1])}), abs(r - ${f(RINGS[2])})), abs(r - ${f(RINGS[3])}))) + smoothstep(.010, .003, abs(st)) * step(r, ${f(RINGS[3])}) * .6;
  // Wear: rubbed at the rim and the joints, chipped in patches, bruised round each chip.
  float edge = smoothstep(.86, .985, r) * .55 + smoothstep(.05, .0, min(abs(r - ${f(RINGS[1])}), abs(r - ${f(RINGS[2])}))) * .16;
  float w = z[2] * .30 + z[3] * .34 + z[1] * .22 + edge * .46 + .30 * (z[5] - .5) + .12 * (lathe - .5);
  float bare = smoothstep(.655, .72, w) * paint, bruise = smoothstep(.52, .655, w) * (1. - bare);
  c *= 1. - .5 * bruise; rough += .14 * bruise;
  float hair = scratches(p.xy * 2.1 + 3. + .02 * z[2]) * smoothstep(.45, .62, z[8]) + .7 * scratches(p.yx * 1.3 + 7.) * smoothstep(.55, .65, z[5]);
  c = mix(c, steel * .8, clamp(hair, 0., 1.) * .5 * mix(.3, 1., paint));
  c = mix(c, steel * .8, bare * .9); rough = mix(rough, .34, bare); metal = mix(metal, 1., bare);
  // Soot and concrete dust, thicker low down.
  float soot = smoothstep(.36, .64, z[4] * .55 + grain * .35 + .16 * smoothstep(.4, -.9, p.y)); c *= 1. - .74 * soot; rough += .22 * soot;
  float dusty = smoothstep(.42, .75, z[7] * .4 + z[6] * .22 + .45 * smoothstep(-.35, -1., p.y)); c = mix(c, vec3(.105, .096, .082), dusty * .5); metal *= 1. - .6 * dusty; rough = mix(rough, .85, dusty * .7);
  // The claws: bright torn metal in the groove, paint curled dark along it.
  c = mix(c, vec3(.020, .017, .016), lip * (1. - g) * (wall > 0. ? .35 : .75));
  float torn = .45 + .75 * vnoise(vec3(claw(p.xy) * vec2(190., 4.), 2.));
  torn *= mix(1.25, .05, smoothstep(-.35, .30, wall));                                      // the wall that faces the light, the wall in its own shadow
  float cut = smoothstep(.0, .3, g); c = mix(c, vec3(.74, .74, .72) * torn, cut); rough = mix(rough, mix(.26, .8, smoothstep(-.35, .30, wall)), cut); metal = mix(metal, 1., cut);
  c *= 1. - .85 * clamp(joint, 0., 1.) * (1. - g);
  // The last strike: a scorch that glows and cools.
  vec3 q = p - uBurn.xyz; float ring = length(q) + .10 * (z[1] - .5) + .05 * (z[2] - .5), hot = uBurn.w;
  float char_ = smoothstep(.34, .06, ring) * smoothstep(0., .25, hot); c = mix(c, vec3(.018, .016, .015), char_ * .8); rough = mix(rough, .75, char_);
  vec3 e = vec3(1., .30, .06) * 2.4 * pow(hot, 2.2) * smoothstep(.20 * hot + .03, 0., ring) + vec3(1., .72, .36) * 3. * pow(hot, 5.) * smoothstep(.09, 0., ring);
  vec3 tint = mix(c * 1.6 + .03, vec3(.5), .12);
  if (uCharge.w > .001) e += tint * shine(p, n, uCharge.xyz, vec3(.34, .62, 1.) * uCharge.w, rough);
  if (uHit.w > .001) { e += tint * shine(p, n, uHit.xyz, vec3(.55, .78, 1.) * uHit.w * 1.6, rough); e += vec3(.75, .9, 1.) * uHit.w * smoothstep(.16, .0, length(p - uHit.xyz)); }
  e += tint * vec3(1., .56, .26) * uFlicker * (.10 + .9 * bow) * max(dot(n, normalize(vec3(.75, .3, .5))), 0.);
  return Mat(c, clamp(rough, .16, .9), metal, e);
}`).replace(/^ if\(uShadow>0\..*$/m, ""); // no ground here: shorter compile
