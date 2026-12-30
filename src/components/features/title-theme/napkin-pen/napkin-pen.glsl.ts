import { litFragment } from "../kit";

/** A click ballpoint along y: writing tip at -1, button at 1. Black lacquer, a brass band, a brushed top. uClick 1 = tip out. */
export const PEN_FRAGMENT = litFragment(`
uniform float uClick;
float gPart;                                                                          // 0 lacquer, 1 steel, 2 brass
float map(vec3 p){
  float y = p.y, r = length(p.xz);
  float body = mix(.0600, .0790, smoothstep(-.80, -.10, y));                            // the lower barrel swells to the hand
  body = mix(body, mix(.0770, .0655, smoothstep(.06, .86, y)), step(.045, y));          // the top narrows again
  body += .0050 * smoothstep(.034, .028, abs(y - .02)) - .0040 * smoothstep(.007, .002, abs(abs(y - .02) - .013));   // a band with two grooves
  body += .0045 * smoothstep(.022, .016, abs(y - .862));
  body -= .0022 * smoothstep(.25, .75, sin(y * 210.)) * step(y, -.52) * step(-.74, y);   // turned grip
  float barrel = max(max(r - body, y - .885), -.765 - y);
  float cone = max(r - mix(.0165, .0560, smoothstep(-.965, -.765, y)), max(y + .755, -.965 - y));
  float tip = max(r - mix(.0045, .0115, smoothstep(-1., -.972, y)), max(y + .95, -.955 - .045 * uClick - y));
  float knob = 1. - .055 * uClick;
  float button = max(r - .036 + .010 * smoothstep(knob - .02, knob, y), max(y - knob, .86 - y));
  vec3 c = p - vec3(0., .545, .098 - .010 * smoothstep(.60, .26, y));                   // the clip springs in towards the barrel
  float clip = sdRoundBox(c, vec3(.0225 - .006 * smoothstep(.7, .25, y), .300, .0065), .005);
  clip = min(clip, sdRoundBox(p - vec3(0., .826, .078), vec3(.0225, .020, .026), .006));
  clip = min(clip, length((p - vec3(0., .262, .0800)) * vec3(1., .8, 1.)) - .0150);
  float steel = min(min(cone, tip), min(button, clip));
  gPart = steel < barrel ? 1. : (y > -.012 && y < .052) || y > .842 || y < -.752 ? 2. : y > .045 ? 1. : 0.;
  return min(barrel, steel) * .8;
}
Mat material(vec3 p, vec3 n){
  map(p); float part = gPart, a = atan(p.z, p.x);
  float rub = fbm(vec3(p.x * 14., p.y * 5., p.z * 14.)), fine = vnoise(vec3(a * 3., p.y * 240., 2.));
  float s = scratches(vec2(a * .22, p.y * 1.3));
  if (part < .5){                                                                     // lacquer: chipped to brass where the thumb sits, greasy everywhere
    float chip = smoothstep(.735, .75, vnoise(vec3(a * 2.4, p.y * 19., 4.)) * .75 + .25 * vnoise(p * 70.)) * smoothstep(-.35, -.70, p.y);
    vec3 c = mix(vec3(.0075, .0080, .0105), vec3(.030, .029, .031), rub * .45 + s * .8);
    return Mat(mix(c, vec3(.42, .26, .09), chip), mix(.13 + .26 * rub, .5, max(s * .5, chip)), chip, vec3(0.));
  }
  float dirt = smoothstep(.52, .78, rub);
  vec3 c = part > 1.5 ? mix(vec3(.72, .46, .155), vec3(.30, .165, .055), dirt * .8) : mix(vec3(.56, .55, .53), vec3(.21, .195, .175), dirt * .55 + .25 * fine);
  return Mat(c * (1. - .35 * s), mix(part > 1.5 ? .24 : .30, .52, clamp(dirt * .7 + .3 * fine, 0., 1.)), part > 1.5 ? .92 : .74, vec3(0.));
}`);
