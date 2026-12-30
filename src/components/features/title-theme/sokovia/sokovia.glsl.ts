import { litFragment } from "../kit";

/**
 * A piece of the city torn out of the ground, in two shaders that compile side by side: the
 * streets with their houses and the church, and under them the soil, the cut pipes and a
 * ragged root of rock. The camera always looks down on the streets, so the city is simply
 * drawn over the rock. Both share the torn edge (`ends`) and the height of the streets (TOP).
 */
const COMMON = `
float gId; vec3 gL; float gH; float gRim; float gU;                                 // what the last map() call hit: kind, local point, hash, room to the edge
const float TOP = .16;
float ends(vec2 q){                                                              // how far out the torn edge is, this way
  float a = atan(q.y, q.x) * .15915;                                              // 0..1 around; whole numbers of teeth, so it closes
  return .82 + .07 * sin(12.566 * a + .8) + .055 * sin(18.85 * a + 2.1) + .13 * abs(fract(a * 7. + .3) - .5) + .1 * abs(fract(a * 17.) - .5) + .05 * abs(fract(a * 43.) - .5);
}`;

export const CITY_FRAGMENT = litFragment(`${COMMON}
const vec2 CELL = vec2(.172, .138);
const float S = 1.2;                                                             // size of the houses
float house(vec3 p, vec3 b, float roof){                                       // walls and a pitched roof along x (roof 0 = a flat block with a parapet)
  vec2 e = abs(p.xz) - b.xz; gU = e.x > e.y ? p.z : p.x;                          // along the wall, for its windows
  float walls = max(max(e.x, e.y), p.y - b.y);
  if (roof < .001) { gId = p.y > b.y - .013 ? 7. : 1.; return max(walls, -max(max(abs(p.x) - b.x + .007, abs(p.z) - b.z + .007), b.y - .01 - p.y)); }
  float eave = b.z + .007, s = roof / eave, k = inversesqrt(1. + s * s);
  float top = max(max((p.y - b.y - roof + abs(p.z) * s) * k, abs(p.x) - b.x - .005), b.y - .005 - p.y);
  gId = top < walls ? 2. : 1.;
  return min(walls, top);
}
float tower(vec3 t, float d, float id){                                          // the church's tower, its copper spire and the cross
  float w = max(abs(t.x), abs(t.z)), diag = (abs(t.x) + abs(t.z)) * .7071;
  float stone = min(max(w - .046, t.y - .32), max(w - .054, abs(t.y - .32) - .008));
  float spire = max((max(w, diag * 1.06) - .045 * (1. - (t.y - .32) / .23)) * .97, .32 - t.y);
  spire = min(spire, min(max(w - .004, abs(t.y - .575) - .04), max(max(abs(t.z) - .004, abs(t.x) - .017), abs(t.y - .585) - .004)));
  if (stone < d) { d = stone; id = 5.; }
  if (spire < d) { d = spire; id = 6.; }
  gId = id;
  return d;
}
float map(vec3 p){
  float r = length(p.xz), rim = ends(p.xz); gRim = rim - r;
  if (r > 1.2 || p.y > .98) return max(r - 1.1, p.y - .92);
  float plate = max(max(p.y - TOP, TOP - .035 - p.y), (r - rim) * .8), d = plate / S;
  gId = 3.; gL = p; gH = 0.;
  if (p.y < TOP - .04) return plate;
  float a = .42; mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a)); vec2 g = m * p.xz / S + vec2(.05, .03); float y = (p.y - TOP) / S;
  float id = 3., h0 = 0., u0 = 0.; vec3 best = p;
  vec2 cell = floor(g / CELL), side = sign(fract(g / CELL) - .5);
  for (int i = ZERO; i < 5; i++) {
    vec2 k = cell + vec2(float(i & 1), float((i >> 1) & 1)) * side, c = (k + .5) * CELL;
    float h = hash21(k + 17.), h2 = hash21(k * 1.7 + 41.), h3 = fract(h * 7.3 + h2 * 3.1), roof = .022 + .03 * h;
    vec2 w = c * m * S; bool church = i == 4;
    if (!church && ((abs(c.x - .06) < .27 && abs(c.y - .02) < .13) || abs(k.x - 2.) < .1 || h2 < .05 || length(w) > ends(w) - .08)) continue;
    vec3 q = vec3(g.x - c.x, y, g.y - c.y); q.xz = rot2((h - .5) * .2) * q.xz;
    vec3 b = vec3(.062 + .024 * h, .05 + .11 * h2 * h2 + .03 * h, .042 + .014 * h2);                       // shoulder to shoulder along the street
    if (h3 > .72) { q = vec3(q.z, q.y, -q.x); b.xz = vec2(.05, .06); }
    if (h3 < .24) { b.y += .05 * h; roof = 0.; }
    bool ruin = fract(h * 13.7) > .78;
    if (church) { q = vec3(g.x - .1, y, g.y - .02); b = vec3(.14, .13, .06); roof = .08; h = .5; ruin = false; }
    float e = house(q, b, roof), kind = gId, u = gU;
    if (ruin) {                                                                                                  // hit: the roof gone, the walls standing in teeth
      float cut = q.y - .03 - .05 * h2 - .09 * abs(fract(q.x * 9. + h * 5.) - .5) - .07 * abs(fract(q.z * 13. + h) - .5) - .02 * abs(fract((q.x + q.z) * 41.) - .5);
      float room = max(max(abs(q.x) - b.x + .009, abs(q.z) - b.z + .009), .02 - q.y);
      e = max(e, cut * .6); if (-room > e) { e = -room; kind = 8.; }
    }
    if (church) { e = tower(q + vec3(.17, 0., 0.), e, kind); kind = gId; }
    if (e < d) { d = e; id = kind; best = q; h0 = h; u0 = u; }
  }
  gId = id; gL = best; gH = h0; gU = u0;
  return d * S * .95;
}
Mat material(vec3 p, vec3 n){
  float id = gId, h = gH, rim = gRim; vec3 l = gL;
  vec4 v; for (int i = ZERO; i < 4; i++) { float f = i == 0 ? 9. : i == 1 ? 60. : i == 2 ? 5. : 21.; v += vnoise(p * f + f) * vec4(i == 0, i == 1, i == 2, i == 3); }
  float g = v.x * .6 + v.w * .4, fine = v.y, dirt = smoothstep(.4, .75, v.z * .6 + v.w * .4), ash = smoothstep(.45, .7, v.z * .5 + v.x * .5);
  if (id > 2.5 && id < 3.5) {                                                                              // streets: worn asphalt, rubble, cracks towards the edge
    float crack = smoothstep(.04, .0, abs(v.x - .5)) * smoothstep(.34, .04, rim);
    vec3 c = mix(vec3(.022, .024, .028), vec3(.055, .057, .06), g);
    c = mix(c, vec3(.12, .118, .11) * (.5 + fine), ash * .55 + .5 * smoothstep(.1, .0, rim));
    if (n.y < .5) c = mix(vec3(.03), vec3(.12, .115, .105), step(TOP - .017 + .006 * (g - .5), p.y) * .4 + .5 * fine);
    return Mat(c * (1. - .8 * crack), mix(.85, .5, dirt), 0., vec3(0.));
  }
  if (id < 1.5 || (id > 4.5 && id < 5.5)) {                                                               // plaster and stone
    bool stone = id > 2.; vec3 c = h < .3 ? vec3(.34, .29, .2) : h < .55 ? vec3(.28, .27, .25) : h < .8 ? vec3(.3, .21, .165) : vec3(.2, .22, .23);
    if (stone || abs(h - .5) < 1e-4) c = vec3(.36, .335, .28);
    float u = gU; vec2 w = vec2(fract(u / .026 + .5) - .5, fract(l.y / .037 + .1) - .5);
    float pane = smoothstep(.27, .2, abs(w.x)) * smoothstep(.33, .26, abs(w.y)) * step(.012, l.y);
    if (stone) pane = smoothstep(.018, .015, min(abs(u), abs(u + .17))) * smoothstep(.034, .03, abs(l.y - .268));
    c *= mix(1., .42, dirt * .75) * (.8 + .35 * fine) * mix(.55, 1., smoothstep(0., .05, l.y));
    float lamp = stone ? 0. : step(.978, hash21(floor(vec2(u / .026 + .5, l.y / .037 + .1)) + h * 90.));
    return Mat(mix(c, vec3(.018, .022, .027), pane * .92), mix(.9, .25, pane), 0., vec3(.9, .48, .18) * pane * lamp * .6);
  }
  if (id > 6.5) return Mat((id < 7.5 ? vec3(.085, .09, .095) : vec3(.1, .085, .072)) * (.5 + .5 * fine + .4 * g) * mix(1., .6, dirt), .92, 0., vec3(0.));
  if (id > 5.5) return Mat(mix(mix(vec3(.045, .1, .09), vec3(.09, .17, .15), g), vec3(.03), dirt * .5), .6, .3, vec3(0.));   // the spire's old copper
  float rows = smoothstep(.0, .5, fract(l.z / .0085)) * .4 + .6;                                          // old clay tiles, ash on them
  vec3 c = h > .84 ? vec3(.075, .08, .09) : mix(mix(vec3(.15, .06, .04), vec3(.085, .055, .045), fract(h * 5.1)), vec3(.07, .045, .036), fine);
  c = mix(mix(c, vec3(.05, .046, .042), dirt * .6), vec3(.17, .175, .18), ash * .5 * max(n.y, 0.));
  return Mat(c * rows * (.75 + .5 * g), .85, 0., vec3(0.));
}`);

export const ROCK_FRAGMENT = litFragment(`${COMMON}
float map(vec3 p){
  float r = length(p.xz), rim = ends(p.xz); gRim = rim - r;
  if (r > 1.3) return r - 1.2;
  float t = (TOP - p.y) / 1.24; t *= 1. + .5 * sin(p.x * 3.7 + 1.) * sin(p.z * 4.1 + 2.) * smoothstep(.1, .5, t);          // more than one point below
  float n = 0., amp = .5; vec3 q = vec3(p.x * 3.1, p.y * 2. + .7 * p.x, p.z * 3.1) + 5.;                    // boulders and clefts, then grain
  for (int i = ZERO; i < 5; i++) { n += amp * abs(2. * vnoise(q) - 1.); q = q * vec3(2.1, 2.3, 2.1) + 3.; amp *= .52; }
  float bed = abs(fract(p.y * 6. + 1.5 * n + .5 * p.x) - .5);                                                // broken along its beds
  float R = rim * pow(clamp(1. - t, 0., 1.), .7) - 1.5 * max(t - .96, 0.);
  float d = max((r - R - (n - .4) * (.05 + .34 * smoothstep(.02, .45, t)) + .07 * bed * smoothstep(.04, .2, t)) * .5, p.y - TOP + .01), id = 0.;
  for (int i = ZERO; i < 9; i++) {                                                                               // mains and sewers, sheared off and hanging
    vec3 k = fract(vec3(.37, .71, .53) * float(i + 1) * 1.618); float a = float(i) * .7 + .4 * k.x; vec3 e = vec3(cos(a), 0., sin(a));
    float w = .007 + .012 * k.y * k.y, end = ends(e.xz) + .02 + .1 * k.z; vec3 s = p - vec3(0., TOP - .06 - .09 * k.x, 0.);
    float along = dot(s, e); vec3 off = s - e * along; off.y += 2.2 * pow(max(along - end + .12, 0.), 2.);
    float pipe = max(abs(length(off) - w) - .003, max(.5 - along, along - end)) * .8;
    if (pipe < d) { d = pipe; id = 4.; }
  }
  gId = id; gH = n;
  return d;
}
Mat material(vec3 p, vec3 n){
  float id = gId, h = gH;
  vec4 v; for (int i = ZERO; i < 4; i++) { vec3 f = i == 0 ? vec3(9.) : i == 1 ? vec3(60.) : i == 2 ? vec3(2.5, 24., 2.5) : vec3(23.); v += vnoise(p * f + f.x) * vec4(i == 0, i == 1, i == 2, i == 3); }
  float g = v.x * .6 + v.w * .4, down = TOP - p.y + .07 * (g - .5);
  if (id > 3.) return Mat(mix(vec3(.04), vec3(.12, .07, .045), g), .6, .4, vec3(0.));
  vec3 c = mix(vec3(.05, .055, .06), vec3(.24, .24, .235), smoothstep(.25, .8, .5 * v.z + .55 * g));
  c = mix(c, vec3(.3, .29, .27), .35 * smoothstep(.55, .75, v.y) * smoothstep(.45, .6, v.w));
  c *= mix(.22, 1.2, smoothstep(.16, .46, h));                                                            // dark in the clefts
  c = mix(c, mix(vec3(.045, .03, .021), vec3(.13, .085, .055), g + .2 * (v.y - .5)), smoothstep(.3, .15, down));   // soil under the street
  c = mix(c, vec3(.15, .148, .14) * (.4 + v.y), smoothstep(.075, .06, down));                               // its bed of gravel
  return Mat(c, .94, 0., vec3(0.));
}`);
