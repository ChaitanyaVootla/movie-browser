import { CORNERS, HALF_TALL } from "./fold";
import { HEAD, PLACE, SCREEN } from "./scene.glsl";

/** The sheet: its corners come from fold.ts, the facets are drawn as they are. */
export const PAPER_VERTEX = `${HEAD}${PLACE}
uniform vec3 uP[${CORNERS}]; uniform mat3 uTurn; uniform vec3 uAt; uniform float uSize; uniform float uFlip;
uniform vec4 uSoft; // how far it sags, lies on the water, brims stand off, is a boat with an inside
uniform vec2 uLift; uniform sampler2D uWave; uniform vec4 uGrid;
layout(location=0) in vec3 aCorner; layout(location=1) in vec3 aWeight; layout(location=2) in vec4 aSheet;
invariant gl_Position;
out vec3 vWorld; out vec2 vPage; out vec3 vFront; out vec3 vBody; out float vWater; flat out float vPart;
void main(){
  vec3 a = uP[int(aCorner.x)], b = uP[int(aCorner.y)], c = uP[int(aCorner.z)];
  vec3 n = normalize(cross(b - a, c - a)), p = a * aWeight.x + b * aWeight.y + c * aWeight.z;
  float lift = aSheet.w < .5 ? 0. : aSheet.w < 1.5 ? uLift.x : uLift.y;
  float free = aSheet.w > 1.5 ? smoothstep(1., ${HALF_TALL.toFixed(2)}, abs(aSheet.y)) * smoothstep(.7, .3, abs(aSheet.x)) : 0.;
  p += n * lift * (aSheet.z * .006 + sign(aSheet.z) * free * uSoft.z);
  // Wet paper gives: the tips droop, the sail leans, the sides belly.
  float tip = max(abs(p.x) - .40, 0.) / .48, sail = step(max(abs(aSheet.x), abs(aSheet.y)), .5001);
  p.y -= uSoft.x * .20 * tip * tip;
  p.z += uSoft.x * sail * (.34 * (p.y + .5) * (p.y + .5) * 2. + .05 * sin(p.x * 7.));
  p.x += uSoft.x * sail * .16 * (p.y + .5);
  vBody = p;
  vec3 w = uTurn * p * uSize;
  vec2 g = (uAt.xz + w.xz - uGrid.xy) * uGrid.zw;
  // Soaked paper cannot stand: what turns over on the water peels low.
  float peel = max(w.y, -1.) * .55 / (1. + max(w.y, 0.) / (.14 * uSize));
  float wave = textureLod(uWave, g, 0.).r * step(0., g.x) * step(g.x, 1.) * step(0., g.y) * step(g.y, 1.);
  vWater = wave;
  vWorld = vec3(uAt.x + w.x, mix(uAt.y + w.y, wave + 1.2 + peel + sin(w.x * .035 + uTime * 1.9) * sin(w.z * .04 - uTime * 1.3) * 1.6, uSoft.y), uAt.z + w.z);
  vPage = aSheet.xy; vFront = uTurn * n; vPart = aSheet.w;
  gl_Position = clip(vec3(vWorld.x, vWorld.y * uFlip, vWorld.z));
}`;

export const PAPER_FRAGMENT = `${HEAD}${SCREEN}
uniform sampler2D uNoise; uniform sampler2D uMarks;
uniform float uFlip; uniform float uWet; uniform float uStyle; uniform vec3 uPaper; uniform vec3 uInkTone; uniform vec4 uSoft; uniform vec2 uLift; uniform float uSize; uniform vec3 uLight; uniform float uLines;
in vec3 vWorld; in vec2 vPage; in vec3 vFront; in vec3 vBody; in float vWater; flat in float vPart;
out vec4 outColor;
float rule(float x, float w){ float f = fwidth(x), d = abs(fract(x - .5) - .5) / max(f, 1e-4); return (1. - smoothstep(w, w + 1., d)) * smoothstep(.62, .22, f); }
void main(){
  float up = vWorld.y - vWater; // over the water
  bool hull = uSoft.w > .5;
  if (up < 0. && uSoft.y < .5 && !hull) discard;
  vec2 q = screen();
  float show = uFlip > 0. ? 1. - people(q) : 1.;
  if (uFlip > 0. && vWorld.z < 0.) show *= 1. - letters(q);
  if (uFlip < 0.) show *= 1. - uSoft.y; // what lies flat mirrors nothing
  if (show < .02) discard;
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld), face = normalize(cross(dx, dy));
  vec3 eye = normalize(vec3(uCam.x - vWorld.x, uCam.z - vWorld.y, uCam.w - vWorld.z));
  if (dot(face, eye) < 0.) face = -face;
  bool front = dot(face, vFront) > 0.;
  // Its outside under the water is not seen, but it hides what is behind it; its inside is dry.
  if (up < 0. && hull && (vBody.y < -.46 || (!front && vPart < .5 && max(abs(vPage.x), abs(vPage.y)) > .5))) { outColor = vec4(0.); return; }
  vec2 g = vPage;
  vec4 fibre = texture(uNoise, g * .9 + uStyle * .37), crumple = texture(uNoise, g * .23 + uStyle * .11);
  face = normalize(face + (fibre.xyx - .5) * .16 + (crumple.yxy - .5) * (.34 + .5 * uWet));
  // The page: own ruling, a child's sum, the creases of its folds.
  float lines = 0., au = abs(g.x), av = abs(g.y); vec3 tone = uInkTone;
  if (uStyle < .5) lines = max(rule(g.x * uLines, .25), rule(g.y * uLines, .25)) * .36;
  else if (uStyle < 1.5) lines = rule(g.y * uLines * .62, .3) * .5;
  else if (uStyle < 2.5) lines = 0.;
  else if (uStyle < 3.5) { float row = g.y * uLines * .16; lines = step(fract(row), .55) * rule(g.y * uLines * 1.45, .2) * .55; }
  else { float col = fract(g.x * 1.5 + .12), row = g.y * uLines * 1.3; lines = step(.09, col) * smoothstep(.30, .36, abs(fract(row) - .5)) * step(.12, hash(vec2(floor(g.x * 34.), floor(row)))) * .5; }
  vec3 paper = uPaper * (.93 + .14 * fibre.b);
  paper = mix(paper, tone, lines);
  if (uStyle < 1.5) paper = mix(paper, vec3(.55, .10, .09), (1. - smoothstep(.4, 1.4, abs(g.x + .66) / fwidth(g.x))) * .5);
  vec4 marks = texture(uMarks, vec2(g.x * .5 + .5, g.y / ${(2 * HALF_TALL).toFixed(2)} + .5));
  if (uStyle < .5) paper = mix(paper, vec3(.035, .037, .045), marks.r * (front ? .10 : .86));
  float crease = min(min(abs(au + av - 1.) * .7, abs(au - av) * .7), min(abs(av - 1.), av < .1 ? av : au < .5 ? abs(av - .5) : 1.));
  float worn = 1. - smoothstep(0., .016, crease);
  paper *= 1. - .16 * worn * (.4 + fibre.b);
  // Wet: it climbs from the waterline, and every drop that hits it leaves a spot.
  float climb = (.035 + .62 * uWet * uWet + .10 * uWet) * uSize, high = up + (fibre.b - .5) * 16. * uSize / 104.;
  float soaked = 1. - smoothstep(climb * .82, climb + 2., high);
  float spots = smoothstep(.0, .05, texture(uNoise, g * 2.6 + 3.1).b - (.86 - .62 * uWet));
  float wet = max(max(soaked, spots * .75), uSoft.y);
  bool inside = up < 0. || (hull && front);
  float line = smoothstep(5., 0., abs(high - climb)) * (1. - uSoft.y) * smoothstep(.02, .1, uWet);
  // How many sheets the light has to come through here.
  float more = vPart < .5 ? 0. : step(.5, vPart < 1.5 ? uLift.x : uLift.y); bool sail = max(au, av) < .5;
  if (uLift.y > .5 && vPart < .5) more += step(${(2 - HALF_TALL).toFixed(2)}, av);
  if (uLift.x > .5 && vPart < .5 && g.y > 0.) more += 2.;
  if (sail && uLift.x > .5) more += 1.5;
  vec3 lampAt = vec3(uCam.x + (uLamp.x - uCam.x) * 3.2, 470. * uUnit / 104., -1500.), l = normalize(lampAt - vWorld);
  float nl = dot(face, l), through = max(-nl, 0.) * pow(.60, more) * mix(.52, .68, wet), on = max(nl, 0.);
  float deep = uFlip > 0. && uLift.y > .5 ? smoothstep(-.52, -.12, vBody.y) : 1.;
  vec3 dark = paper * mix(1., .46, wet) * (1. - .30 * line);
  vec3 c = dark * vec3(1., .80, .56) * (on * 1.15 + through * 1.6) * mix(.55, 1., deep);
  c += dark * (vec3(.100, .130, .172) * (.62 + .38 * face.y) + vec3(.105, .115, .125) * max(face.z, 0.)) * mix(.45, 1., deep) * uLight.x;
  // The red of the letters on a side that is near them.
  vec2 red = vec2(vWorld.x - uInk.x - uInk.z * .6, vWorld.z) / (uUnit * 1.5);
  c += dark * vec3(.23, .028, .016) * exp(-dot(red, red)) * uHasLogo;
  vec3 h = normalize(l + eye);
  c += vec3(1., .82, .6) * pow(max(dot(face, h), 0.), 60.) * wet * .35;
  // The water's skin turns up where it meets the paper.
  if (!inside) c *= mix(1., .45 + .55 * smoothstep(0., 4., up), 1. - uSoft.y);
  if (uFlip < 0.) show *= smoothstep(150. * uSize / 104., 0., up);
  outColor = vec4(shown(c * 1.22) * show, show);
}`;
