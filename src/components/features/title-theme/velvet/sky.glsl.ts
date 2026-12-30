/** The night: the still's own sky carried on behind the curtain (painted once per layout), and what moves in it while the curtain is up. */
import { HEAD, NOISE } from "./cloth.glsl";

export const SKY_FRAGMENT = `${HEAD}${NOISE}
uniform sampler2D uStill;
uniform vec2 uSize; uniform float uDpr;
uniform vec3 uPhoto;     // left, top, css px per px of 1280
uniform vec4 uText;      // what has to be read: left, top, right, bottom
uniform vec2 uRail;      // where the rail is and the hero ends (0 = no rail)
out vec4 color;
vec3 still(vec2 q, float lod) { return textureLod(uStill, clamp(q, vec2(20.), vec2(1260., 700.)) / vec2(1280., 720.), lod).rgb; }
/** Stars in a grid of cells: each where its own number says, none twice. */
vec3 stars(vec2 p, float cell, float often, float size, float bright) {
  vec2 c = floor(p / cell); vec3 sum = vec3(0.);
  float own = hash(c + cell);
  if (own < often) {
    vec2 o = (c + .2 + .6 * vec2(hash(c + 3.1), hash(c + 7.7))) * cell;
    float m = hash(c + 11.3); m = m * m * m;
    float r = size * (.75 + 1.1 * m), d = length(p - o);
    vec3 tint = mix(vec3(.72, .84, 1.), vec3(1., .95, .84), hash(c + 5.));
    sum = tint * (exp(-d * d / (r * r)) * (.35 + .9 * m) + .16 * m * exp(-d / (r * 2.6))) * bright;
  }
  return sum;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 q = (p - uPhoto.xy) / uPhoto.z;
  float far = max(0., -q.x), over = max(0., -q.y);
  // Behind a rail the night begins again under the picture: violet above, deeper and deeper below.
  float under = uRail.x > 0. ? smoothstep(uRail.x + 2., uRail.x + 14., p.y) : 0.;
  if (under > 0.) { q.y = mix(q.y, mix(470., 60., (p.y - uRail.x) / (uRail.y - uRail.x)), under); over = 60. * under; }
  // Its colours go on as they are at its edge, its clouds turned over, out of focus and bent so that nothing comes twice.
  vec2 bend = vec2(noise(p * .0052 + 1.7) - .5, noise(p * .0061 + 9.2) - .5);
  float away = smoothstep(0., 260., far);
  vec2 m = vec2(abs(q.x) * .55 + bend.x * 150. * away, abs(q.y) + bend.y * 210. * away);
  m.x = 300. - abs(300. - mod(m.x, 600.));
  m.y = min(m.y, 545. + 12. * bend.x);
  vec3 c = still(m, 5.2);
  c = mix(c, still(vec2(30. + 40. * bend.x, clamp(q.y, 20., 540.)), 6.), .45);
  float cloud = noise(p * vec2(.0065, .0105) + bend * 1.6) * .6 + noise(p * vec2(.016, .026) + 4.) * .28 + noise(p * vec2(.041, .06)) * .12;
  c *= .74 + .55 * smoothstep(.25, .8, cloud);
  c = mix(c, c * vec3(1.35, .86, 1.12), smoothstep(200., 480., q.y) * .4 * smoothstep(.35, .75, cloud));
  float high = 1. - smoothstep(430., 560., q.y);
  float left = smoothstep(0., 900., far);
  c *= 1. - .30 * left;
  // Quiet where something is written: darker, and no star between the words.
  float text = 1. - smoothstep(0., 90., max(max(uText.x - p.x, p.x - uText.z), max(uText.y - p.y, p.y - uText.w)));
  float words = smoothstep(uText.y + 60., uText.y + 96., p.y) * step(p.x, uText.z + 8.) * step(p.y, uText.w);
  float veil = 1. - .75 * smoothstep(.5, .8, cloud);
  vec3 s = stars(p, 61., .50, 1.05, 1.15) + stars(p + 17., 33., .50, .74, .9) + stars(p + 5., 17., .34, .50, .42);
  s += stars(p + 9., 9., .30, .42, .22) * smoothstep(.62, .40, abs(noise(p * .006 + 21.) - .5) * 2.);
  c += s * (1. + .5 * left) * (1. - words) * high * veil * smoothstep(-10., 60., far + over * 1.6);
  // The hills, and the city that goes on under them until the dark takes it.
  float hill = 556. + 16. * (noise(vec2(p.x * .011, 3.)) - .5) + 9. * (noise(vec2(p.x * .04, 8.)) - .5);
  float land = smoothstep(hill - 5., hill + 9., q.y);
  float depth = clamp((q.y - 556.) / 164., 0., 1.);
  vec3 ground = mix(vec3(.055, .050, .235), vec3(.014, .014, .070), smoothstep(0., .5, depth));
  c = mix(c, ground, land);
  vec3 lamps = vec3(0.);
  for (int i = 0; i < 2; i++) {
    float big = i == 0 ? mix(3.4, 9., depth) : mix(6., 17., depth);
    big = floor(big * 2.) / 2.;
    vec2 cell = vec2(big * 1.25, big * .72);
    vec2 g = floor(q / cell);
    float who = hash(g + 31. * float(i) + big);
    vec2 o = (g + .25 + .5 * vec2(hash(g + 1.3), hash(g + 2.9))) * cell - q;
    float street = noise(vec2(q.x * .012, q.y * .10) + 6.);
    if (who < .34 * smoothstep(.25, .75, street) + .05) {
      float w = hash(g + 4.4);
      vec3 tint = w < .45 ? vec3(1., .55, .30) : w < .7 ? vec3(1., .62, .78) : w < .86 ? vec3(.62, .72, 1.) : vec3(1., .92, .78);
      lamps += tint * exp(-dot(o * vec2(1., 1.25), o * vec2(1., 1.25)) / (.55 + .8 * depth)) * (.25 + .75 * hash(g + 8.));
    }
  }
  c += lamps * 1.5 * land * smoothstep(564., 580., q.y) * (1. - .55 * left) * (1. - .35 * depth);
  c *= 1. - .50 * text;
  c += (hash(gl_FragCoord.xy) - .5) / 160.;
  color = vec4(max(c, 0.), 1.);
}`;

/** The stars that twinkle, and the one that falls: thin quads, drawn behind the cloth. */
export const NIGHT_VERTEX = `${HEAD}${NOISE}
uniform vec4 uSheet; uniform vec4 uText; uniform vec4 uSky; uniform vec3 uNight; uniform float uDpr;   // sky: left, top, right, bottom; night: how much, seconds, the falling star's age
out vec2 vAt; out vec4 vTint;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float id = float(gl_InstanceID);
  vec2 p; vAt = c;
  if (gl_InstanceID == 0) {
    float k = uNight.z / .85;
    // Under a rail everything is written on: there it falls low, behind the buttons.
    bool rail = uSky.y > 0.;
    vec2 from = mix(uSky.xy, uSky.zw, rail ? vec2(.98, .46) : vec2(.70, .16)), way = normalize(vec2(-1., .36));
    float run = (uSky.z - uSky.x) * (rail ? .40 : .52) * (k * (1.6 - .6 * k));
    vec2 head = from + way * run;
    float tail = min(run, 150.) * (1. - .5 * k);
    p = head - way * tail * (.5 - .5 * c.x) + vec2(-way.y, way.x) * c.y * 2.2;
    vTint = vec4(1., .97, .90, k > 0. && k < 1. ? smoothstep(0., .1, k) * smoothstep(1., .55, k) * 1.25 : 0.);
  } else {
    vec2 at = vec2(hash(vec2(id, 1.)), pow(hash(vec2(id, 2.)), 1.25));
    float big = 2.2 + 3.4 * pow(hash(vec2(id, 3.)), 3.);
    p = mix(uSky.xy, uSky.zw, at);
    if (p.y > uText.y + 70. && p.y < uText.w && p.x < uText.z + 8.) big = 0.;
    p += c * big;
    float w = .5 + .5 * sin(uNight.y * (1.6 + 2.2 * hash(vec2(id, 4.))) + id * 2.4);
    vTint = vec4(mix(vec3(.75, .86, 1.), vec3(1., .94, .82), hash(vec2(id, 6.))), uNight.x * (.22 + .5 * w));
  }
  vec2 q = (p - uSheet.xy) / uSheet.zw * 2. - 1.;
  gl_Position = vec4(q.x, -q.y, .99, 1.);
  if (gl_InstanceID == 0) vAt.x += 3.;
}`;
export const NIGHT_FRAGMENT = `${HEAD}
in vec2 vAt; in vec4 vTint;
out vec4 color;
void main() {
  float a;
  if (vAt.x > 1.5) { float k = (vAt.x - 3.) * .5 + .5; a = pow(k, 2.2) * exp(-vAt.y * vAt.y * mix(14., 3., k)); }
  else { float d = dot(vAt, vAt); a = exp(-d * 7.) + .25 * exp(-d * 2.) * max(0., 1. - d); }
  color = vec4(vTint.rgb * a * vTint.a, 0.);
}`;
