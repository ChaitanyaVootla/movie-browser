import { litFragment } from "../kit";

/** In shader units: the card's half size and centre height, and where the stick ends. The sign turns about the origin. */
export const CARD = { w: 0.8, h: 0.56, y: 0.3 };
export const FOOT = -0.95;
export const TOP = CARD.y + CARD.h;

/** A sheet of corrugated card, warped by rain, stapled to a stick. Its two faces are painted in 2D (`uPaint`: front above, back below). */
const OBJECT = `
uniform sampler2D uPaint; uniform float uLod; uniform float uBend;
vec3 flatten(vec3 p){                                                   // undo the warp: the card is flat in here
  float x = p.x, y = p.y - ${CARD.y.toFixed(2)};
  p.z -= uBend * (x * x - .22) + .030 * sin(x * 2.3 + y * 1.9 + .6) + .028 * abs(x - .22 - .03 * sin(y * 9.)) + .30 * pow(max(0., x * .66 - y * .75 - .44), 1.5) - .16 * pow(max(0., -x * .62 + y * .8 - .55), 1.4);
  return p;
}
float outline(vec2 q){                                                  // knocked corners, one torn away, edges chewed by the pavement
  q += .0045 * vec2(sin(q.y * 13. + 3. * sin(q.y * 5.3)), sin(q.x * 11. + 3. * sin(q.x * 4.7 + 1.))) + .003 * vec2(sin(q.y * 71.), sin(q.x * 83.)) * step(.35, sin(q.x * 5. + q.y * 7.));
  vec2 d = abs(q) - vec2(${(CARD.w - 0.02).toFixed(3)}, ${(CARD.h - 0.02).toFixed(3)});
  float e = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .02;
  e = max(e, dot(q, vec2(.62, .785)) - .885 - .016 * sin(q.x * 41.));
  e = max(e, dot(q, vec2(-.80, -.60)) - .945);
  return max(e, .034 - length((q - vec2(.31, -.575)) * vec2(.8, 1.)));  // a bite out of the lower edge
}
float card(vec3 p){ vec3 f = flatten(p); return max(outline(f.xy - vec2(0, ${CARD.y.toFixed(2)})), abs(f.z) - .017) * .82; }
float stick(vec3 p){ p -= vec3(.03 + .012 * p.y, -.18, -.058); return sdRoundBox(p, vec3(.046, .77, .026), .008); }
float map(vec3 p){ return min(card(p), stick(p)); }
Mat material(vec3 p, vec3 n){
  float fine = fbm(p * 31.);
  if (stick(p) < card(p)) {                                             // a lath from a fruit crate
    float g = vnoise(p * vec3(70., 4., 70.)) * .6 + fine * .4;
    vec3 c = mix(vec3(.25, .165, .088), vec3(.10, .058, .028), g);
    float tape = max(smoothstep(.052, .046, abs(p.y - .672)), smoothstep(.052, .046, abs(p.y - .032))) * step(p.z, -.05);
    c = mix(c, vec3(.42, .34, .20) * (.6 + .5 * fine), tape);              // tape over it, to hold it on
    c *= 1. - .6 * smoothstep(-.70, -.95, p.y) - .35 * smoothstep(.62, .75, vnoise(p * vec3(22., 9., 22.)));   // black where it stood in puddles
    return Mat(c, .8, 0., vec3(0));
  }
  vec3 f = flatten(p); vec2 q = f.xy - vec2(0, ${CARD.y.toFixed(2)});
  if (abs(f.z) < .0135) {                                               // the edge: brown board, the flutes showing where it was cut across them
    float flute = smoothstep(.25, .75, .5 + .5 * sin(q.x * 150.)) * step(.5, abs(n.y) + .2) * smoothstep(.012, .006, abs(f.z));
    return Mat(mix(vec3(.24, .155, .085), vec3(.035, .022, .013), flute * .85) * (.6 + .7 * fine), .95, 0., vec3(0));
  }
  bool front = f.z > 0.; vec2 uv = q / vec2(${(CARD.w * 2.04).toFixed(3)}, ${(CARD.h * 2.04).toFixed(3)}) + .5;
  vec3 c = pow(textureLod(uPaint, vec2(front ? uv.x : 1. - uv.x, (uv.y + (front ? 1. : 0.)) * .5), uLod).rgb, vec3(2.2)) * .80;
  float runs = smoothstep(.50, .82, vnoise(vec3(q.x * 26., q.y * 2.2, 3.))), soot = smoothstep(.42, .74, fbm(vec3(q * vec2(3.4, 2.3), 8.)));    // rain running down it
  return Mat(c * (1. - .26 * runs) * (1. - .42 * soot) * (.80 + .40 * fine), front ? mix(.66, .30, runs) : .9, 0., vec3(0));
}`;

/** It stands on its stick, so the kit's ground shadow is not needed. */
export const SIGN_FRAGMENT = litFragment(OBJECT, 2, { ground: false });
