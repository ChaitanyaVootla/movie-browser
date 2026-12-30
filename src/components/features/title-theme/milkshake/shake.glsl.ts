import { litFragment } from "../kit";

/**
 * A strawberry shake in a fluted, footed glass: whipped cream piped in three turns, a
 * cherry, two paper straws. Foot at y = -1.13, rim at .38, straws to 1.2. The red neon is
 * the kit's key light; the blue one, and both tubes' reflections, are added here.
 * uDrop = how far the shake has sunk (0 full, 1.08 gone), uStraw = how far the straws lean and roll (-1..1).
 * The glass is solid to the ray: what is inside it is painted on its wall, and where it is empty
 * the night behind it (uNightL, uNightR) shows.
 */
export const SHAKE_FRAGMENT = litFragment(`
uniform float uDrop; uniform float uStraw; uniform float uFizz; uniform float uPhase; uniform vec3 uBlue; uniform vec3 uRed; uniform vec3 uNightL; uniform vec3 uNightR;
const float RIM = .38;
float bowlR(float y){ float t = clamp((y + .86) / 1.24, 0., 1.); return .155 + .235 * pow(t, .66) + .03 * smoothstep(.86, 1., t); }
float glassD(vec3 p){
  float r = length(p.xz), fl = abs(cos(atan(p.z, p.x) * 7.));
  float R = bowlR(p.y) + .017 * (fl - .5) * smoothstep(.2, .02, p.y) * smoothstep(-.88, -.7, p.y);
  float bowl = max(r - R, abs(p.y + .24) - .62) * .86 - .008;
  float knob = length(vec3(p.x, (p.y + .925) * 1.25, p.z)) - .105;
  float foot = max(r - .325, abs(p.y + 1.1) - .012) - .016;
  float cone = max(r - .07 - .22 * smoothstep(-.96, -1.12, p.y), abs(p.y + 1.03) - .07);
  return smin(min(bowl, smin(knob, bowl, .05)), smin(foot, cone, .05), .04);
}
float melt(){ return 1. - .5 * uDrop; }
float creamD(vec3 c){                                                  // piped with a star nozzle, each turn on the last
  c.y /= melt();
  float a = atan(c.z, c.x), r = length(c.xz);
  float star = .02 * cos(a * 8. + c.y * 17.);
  c.y += .03 * cos(a - .6);
  float d = length(vec2(r - .225, (c.y - .05) * 1.05)) - .148;
  d = smin(d, length(vec2(r - .125, c.y - .205)) - .122, .035);
  d = smin(d, length(vec3(c.x, (c.y - .335) * .82, c.z)) - .108, .04);
  return (d + star) * .74 * melt();
}
vec3 strawTop(float i){ float a = (i < .5 ? 2.55 : .42) - uStraw * .3; return vec3(.36 * cos(a) + uStraw * .12, 1.18 - .05 * i, .22 * sin(a) - .16); }
float strawD(vec3 p, float i){ return sdCapsule(p, vec3(i < .5 ? -.03 : .06, -.5, -.06), strawTop(i), .034); }
const vec3 CHERRY = vec3(.02, .485, .07);
float cherryD(vec3 c){
  vec3 q = c - CHERRY * vec3(1., melt(), 1.);
  float d = length(q) - .098 + .02 * smoothstep(.07, .0, length(q.xz)) * step(0., q.y);
  float b = clamp(q.y / .27, 0., 1.);
  return min(d, max(length(q.xz - vec2(.11, -.03) * b * b) - .0095, abs(q.y - .17) - .11));
}
float map(vec3 p){
  vec3 c = p - vec3(0., .34 - uDrop, 0.);
  float d = min(glassD(p), min(max(creamD(c), RIM - .012 - p.y), cherryD(c)));
  return min(d, min(strawD(p, 0.), strawD(p, 1.)));
}
vec3 paper(vec3 p, float i){                                            // red and white, wound; the turn runs up it
  vec3 a = vec3(i < .5 ? -.03 : .06, -.5, -.06), b = normalize(strawTop(i) - a), q = p - a;
  float along = dot(q, b), round_ = atan(q.z - b.z * along, q.x - b.x * along);
  float s = sin(along * 34. + round_ + uStraw * 5.);
  return mix(vec3(.80, .74, .70), vec3(.62, .02, .035), smoothstep(-.12, .12, s));
}
vec3 shakeAt(vec3 p, float level){
  float g = fbm(p * vec3(4., 6., 4.) + 3.);
  vec3 pink = mix(vec3(.72, .15, .235), vec3(.86, .36, .42), smoothstep(.3, .7, g));
  vec3 w = p + .05 * vec3(g, vnoise(p * 13.), vnoise(p * 11. + 5.));
  float bit = smoothstep(.74, .84, vnoise(w * vec3(23., 27., 23.)));
  pink = mix(pink, vec3(.50, .03, .07), bit * .6);                      // fruit
  float milk = smoothstep(.52, .78, fbm(vec3(p.x * 3., p.y * 2.2 + 5., p.z * 3.))) * smoothstep(-.62, .3, p.y - level + .4);
  pink = mix(pink, vec3(.92, .74, .72), milk * .7);                       // cream sinking in from the top
  float ring = smoothstep(.34, .27, abs(cells(vec3(p.x * 9., (p.y - uPhase) * 9., 2.)) - .0)) * uFizz;
  return mix(pink, vec3(.95, .70, .72), ring * .75);
}
Mat material(vec3 p, vec3 n){
  float level = .34 - uDrop;
  vec3 c = p - vec3(0., level, 0.);
  float g = glassD(p), k = max(creamD(c), RIM - .012 - p.y), h = cherryD(c), s0 = strawD(p, 0.), s1 = strawD(p, 1.);
  float r = length(p.xz), a = atan(p.z, p.x);
  vec3 col, night = vec3(0.); float rough = .5, gloss = .25, wet = 0.;
  if (min(s0, s1) < min(g, min(k, h))) { col = paper(p, s0 < s1 ? 0. : 1.); rough = .42; }
  else if (h < min(g, k)) {
    bool stem = length(c - CHERRY * vec3(1., melt(), 1.)) > .112;
    col = stem ? vec3(.16, .10, .03) : mix(vec3(.42, .003, .012), vec3(.62, .02, .03), vnoise(p * 9.));
    rough = stem ? .6 : .13; gloss = stem ? .1 : 1.;
  } else if (k < g) {
    float deep = smoothstep(.55, -.9, cos(a * 8. + c.y / melt() * 17.));
    col = mix(vec3(.90, .84, .76), vec3(.80, .62, .60), .35 * deep + .25 * smoothstep(.12, -.05, c.y));
    float sauce = smoothstep(.60, .64, fbm(vec3(c.xz * 5., c.y * 1.5 + 2.)) + .12 * smoothstep(.2, .4, c.y));
    col = mix(col, vec3(.56, .025, .06), sauce); rough = mix(.58, .2, sauce); gloss = mix(.2, .8, sauce);
  } else {
    rough = .07; gloss = 1.;
    float edge = smoothstep(.0, .55, abs(n.z));
    vec3 dark = vec3(.012, .008, .014);
    night = mix(uNightL, uNightR, smoothstep(-.32, .32, p.x + n.x * .12)) * mix(.55, 1., edge);
    if (p.y > -.84) {
      if (n.y > .8 && p.y > RIM - .02) {                                   // looking in over the rim
        float lip = smoothstep(.035, .02, abs(r - .372));                  // the thick rolled lip
        col = mix(mix(dark, vec3(.30, .09, .13), smoothstep(.12, 0., p.y - level - .05)), vec3(.34, .26, .32), lip);
        night *= 1. - lip;
      } else if (p.y < level) {
        col = shakeAt(p, level) * mix(.30, 1., edge); night = vec3(0.);
      } else {
        // Empty glass: a film of shake that ran back down, and what stands behind it.
        float film = smoothstep(.40, .75, fbm(vec3(a * 5., p.y * 2.2, 1.)) + .35 * smoothstep(.5, 0., p.y - level));
        col = mix(dark, vec3(.50, .15, .19), film * .5) * mix(.5, 1., edge);
        night *= 1. - film * .4;
        for (int i = ZERO; i < 2; i++) {
          vec3 A = vec3(i == 0 ? -.03 : .06, -.5, 0.), B = strawTop(float(i));
          float t = (p.y - A.y) / (B.y - A.y);
          float w = abs(p.x - mix(A.x, B.x, t));
          w = smoothstep(.04, .03, w);
          col = mix(col, paper(vec3(p.x, p.y, mix(A.z, B.z, t)), float(i)) * .42, w); night *= 1. - w;
        }
        float x = p.x / bowlR(p.y), heap = smoothstep(.02, -.02, creamD(vec3(x * .35, max(c.y, .03), .13)));
        col = mix(col, mix(vec3(.80, .62, .60), vec3(.88, .80, .74), .5 + .5 * cos(asin(clamp(x, -1., 1.)) * 8. + c.y / melt() * 17.)) * mix(.45, 1., edge), heap);
        float cherry = smoothstep(.105, .09, length(p.xy - vec2(CHERRY.x, level + CHERRY.y * melt())));
        col = mix(col, vec3(.46, .008, .018), cherry);
        night *= (1. - heap) * (1. - cherry);
      }
      float froth = smoothstep(.05, .0, abs(p.y - level + .015 * sin(a * 5.) - .01)) * step(p.y, RIM - .03);
      col = mix(col, vec3(.93, .72, .70) * mix(.45, 1., edge), froth * .8); night *= 1. - froth;
      // One run down the outside.
      float run = abs(a - 1.95 - .05 * sin(p.y * 9.)) - .10 * smoothstep(-.12, .3, p.y) - .03;
      float over = smoothstep(.03, -.02, run) * smoothstep(-.14, -.09, p.y);
      col = mix(col, vec3(.84, .42, .46), over); rough = mix(rough, .3, over); night *= 1. - over;
    } else {                                                                 // solid glass: takes the pink from above and the light from both sides
      float glow = smoothstep(-1.12, -.84, p.y);
      col = mix(vec3(.022, .014, .026), vec3(.40, .085, .13), glow * glow * edge);
      night *= .5;
    }
    wet = smoothstep(.74, .80, vnoise(p * 44.)) * smoothstep(.36, .2, p.y) * step(-.84, p.y);   // it sweats
  }
  // The blue tube, off to the right, and both tubes mirrored in anything that shines.
  vec3 bl = uRot * normalize(vec3(.80, .22, .42)), v = uRot * vec3(0., 0., 1.);
  vec3 e = col * uBlue * (max(dot(n, bl), 0.) * 1.15 + .05);
  e += uBlue * gloss * .55 * pow(max(dot(n, normalize(bl + v)), 0.), mix(150., 14., rough));
  vec3 m = 2. * dot(n, v) * n - v;
  float up = smoothstep(-.55, -.1, m.y) * smoothstep(.75, .35, m.y);
  e += gloss * up * (uRed * smoothstep(.075, .02, abs(m.x + .70)) * .85 + uBlue * smoothstep(.06, .02, abs(m.x - .78)) * .9 + uBlue * smoothstep(.03, .01, abs(m.x - .56)) * .35);
  e += wet * (uRed * smoothstep(.1, -.5, n.x) + uBlue * smoothstep(-.1, .5, n.x)) * .35;
  return Mat(col, rough, 0., e + night);
}`);
