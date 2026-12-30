import { GLSL_COMMON } from "../kit";

/** Fills the canvas with one triangle. */
export const FULL_VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;

/** Puts it together: wax under its lights, flames, their glow in the fog, and the fog round the feet. */
export const AIR_FRAG = `#version 300 es
precision highp float;
uniform vec2 uPage; uniform float uDpr, uTime, uUnit, uFog; uniform vec2 uMid; uniform vec4 uBox;   // the baked picture's place
uniform vec2 uWick[5]; uniform vec4 uFlame[5];   // height, width, lean, how wild
uniform vec2 uGlow[5];                           // light given, ember left on the wick
uniform sampler2D uMoon, uLight, uMore;
out vec4 outColor;
#define ZERO min(int(uTime), 0)
${GLSL_COMMON.replace("i<5;i++){s+=a*vnoise", "i<3;i++){s+=a*vnoise")}
vec3 film(vec3 c){ c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uPage.y * uDpr - gl_FragCoord.y) / uDpr, q = (p - uMid) / uUnit; q.y = -q.y;
  float edge = smoothstep(0., .12, (min(p.x, uPage.x - p.x)) / uUnit) * smoothstep(0., .24 + .08 * sin(p.x * .021) * sin(p.x * .047 + uTime * .1), (uPage.y - p.y) / uUnit) * smoothstep(0., .2, p.y / uUnit);
  // fog round the feet, slow
  float drift = fbm(vec3(q * vec2(2.3, 4.6) + vec2(uTime * .06, 0.), uTime * .05)), wisps = fbm(vec3(q * vec2(5.2, 11.) - vec2(uTime * .11, uTime * .015), 7. + uTime * .07));
  float low = exp(-sq((q.y + .27) / (.1 + .14 * drift))), wide = exp(-sq(sq((q.x - .04) / .82)));
  float fog = uFog * smoothstep(-.8, -.32, q.x) * wide * edge * clamp(low * smoothstep(.2, .66, drift * .7 + wisps * .42) * .9 + smoothstep(-.15, -.235, q.y) * (.42 + .7 * drift), 0., .85);
  float all = 0., halo = 0.; vec3 fire = vec3(0); float veil = 0.;
  for (int i = ZERO; i < 5; i++) {
    float g = uGlow[i].x; vec4 f = uFlame[i]; all += g;
    vec2 d = (p - uWick[i]) / uUnit; d.y = -d.y;
    float tall = max(f.x, .001), t = (d.y + .018) / tall;
    vec2 c = d - vec2(f.z * .5, tall * .45); halo += g * (exp(-dot(c, c) / .012) * .34 + exp(-length(c) / .17) * .17);
    if (g > .01 && t > -.09 && t < 1. && abs(d.x) < .3) {
      // A still candle flame: a drop round the wick, drawn out to a point. A wild one licks and tears.
      float w = max(t, 0.), sway = f.z * w * w + f.w * (.035 * sin(w * 5. - uTime * 13. + float(i) * 2.) + .03 * sin(w * 11. - uTime * 21. + float(i))) * w;
      float wide = f.y * pow(clamp(t + .09, 0., 1.), .5) * pow(clamp(1. - t, 0., 1.), .72) * 1.75;
      wide *= 1. + f.w * .7 * (vnoise(vec3(d.x * 20., d.y * 9. - uTime * 7., float(i) * 5.)) - .5);
      float foot = t * max(tall / .2, 1.), x = abs(d.x - sway) / max(wide, .0008), body = smoothstep(1., .55, x);
      float core = smoothstep(.95, .1, x) * smoothstep(.1, .42, foot) * smoothstep(1.02, .6, t), dark = smoothstep(.55, .0, x) * smoothstep(.3, .1, foot);
      vec3 hot = mix(vec3(1., .43, .08), vec3(1., .79, .36), smoothstep(.12, .45, foot) * smoothstep(1.05, .7, t)) * (.85 + .4 * smoothstep(.1, .4, foot));
      hot = mix(vec3(1., .4, .07), hot, smoothstep(1., .45, x + f.w * .35 * smoothstep(.5, 1., t)));
      hot = mix(hot, vec3(1.35, 1.2, .86), core * (1. - f.w * .45));
      hot = mix(hot, vec3(.12, .2, .75), smoothstep(.16, .0, foot) * .8);
      float thick = body * mix(1., .35, dark) * mix(.55, 1., smoothstep(.02, .3, foot));
      fire = mix(fire, hot, thick); veil = max(veil, thick);
    }
    float e = uGlow[i].y; fire += vec3(1., .3, .06) * e * smoothstep(.011, .003, length(d - vec2(0., -.004))); veil = max(veil, e * smoothstep(.011, .003, length(d - vec2(0., -.004))));
  }
  vec4 o = vec4(0);
  // the glow: brighter where there is fog to catch it
  float air = halo * (.62 + .75 * (drift + wisps - .7)) * edge;
  o.rgb = vec3(1., .5, .17) * air * .6; o.a = min(1., air * .16);
  vec2 uv = (p - uBox.xy) / uBox.zw; uv.y = 1. - uv.y;
  if (all4(uv)) {
    vec4 m = texture(uMoon, uv), a = texture(uLight, uv), b = texture(uMore, uv);
    if (m.a > .004) {
      m.rgb /= m.a; a /= m.a; b /= m.a; a *= a;
      float L = (a.x * uGlow[0].x + a.y * uGlow[1].x + a.z * uGlow[2].x + a.w * uGlow[3].x + b.x * b.x * uGlow[4].x) * 1.6, lum = b.y * b.y;
      vec3 warm = lum * L * mix(vec3(1.5, .8, .36), vec3(1.6, .68, .2), b.z) + b.z * lum * vec3(.7, .62, .34) * L * L;
      vec3 c = film(m.rgb * m.rgb + warm);
      c = mix(c, c + vec3(1., .55, .2) * halo * .1, 1.);
      o = o * (1. - m.a) + vec4(c, 1.) * m.a;
    }
  }
  vec3 mist = vec3(.43, .385, .35) * (.75 + .5 * wisps) + vec3(.8, .43, .14) * min(halo * 1.2 + all * .008, .7);
  o = o * (1. - fog) + vec4(mist, 1.) * fog;
  o = vec4(mix(o.rgb, min(fire, 1.), veil), max(o.a, veil));
  o.rgb += (hash21(gl_FragCoord.xy) - .5) / 255. * step(.003, o.a);
  outColor = clamp(o, 0., 1.);
}`.replace("vec3 film(", "float sq(float x){ return x * x; }\nbool all4(vec2 u){ return u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.; }\nvec3 film(");

/** Smoke from a snuffed wick: a ribbon of thin threads that turns on itself as it climbs. One instance a thread. */
export const SMOKE_VERT = `#version 300 es
precision highp float;
uniform vec2 uPage, uFrom; uniform float uUnit, uTime, uAge, uSeed, uThreads, uSteps, uTall;
out float vShown;
void main(){
  float k = float(gl_VertexID) / uSteps, s = float(gl_InstanceID) / (uThreads - 1.) * 2. - 1., y = k * 1.5;
  float born = uAge - y / .62;                                   // when this bit left the wick
  float a = uSeed * 2.1, wander = pow(y, 1.25);
  float mid = wander * (.13 * sin(y * 3.1 - uTime * 1.15 + a) + .06 * sin(y * 7.3 - uTime * 2.1 + a * 1.7)) + .05 * y;
  float turn = sin(y * 5.2 - uTime * 1.5 + a) + .45 * sin(y * 11. - uTime * 2.6 + a * 3.), wide = .007 + .085 * smoothstep(.03, .85, y) * turn;
  float x = mid + s * wide + .02 * wander * sin(s * 5. + y * 13. - uTime * 2.);
  vShown = step(0., born) * smoothstep(0., .12, born) * exp(-born * 1.15) * smoothstep(1.5 * uTall, .5 * uTall, y) * smoothstep(0., .02, y) * (1. - s * s * .8) / (.4 + abs(wide) * 26.);
  vec2 p = uFrom + vec2(x, -y) * uUnit;
  gl_Position = vec4(p.x / uPage.x * 2. - 1., 1. - p.y / uPage.y * 2., 0., 1.);
}`;
export const SMOKE_FRAG = `#version 300 es
precision highp float;
in float vShown; uniform float uDense; out vec4 outColor;
void main(){ float a = clamp(vShown * uDense, 0., 1.); outColor = vec4(vec3(.79, .75, .71) * a, a); }`;

/** Down feathers: little painted cards, curled along their length and turned in the air. */
export const FEATHER_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPlace;   // x, y, length, look
layout(location=1) in vec4 aTurn;    // yaw, pitch, roll, curl
layout(location=2) in vec2 aLight;   // shown, warmth
uniform vec2 uPage; out vec2 vUv; out vec3 vLit; out float vShown;
void main(){
  float u = float(gl_VertexID >> 1) / 10., v = float(gl_VertexID & 1), b = aTurn.w * (u - .5) * 2.;
  vec3 p = vec3((u - .5) * cos(b * .5), (v - .5) * .5, aTurn.w * ((u - .5) * (u - .5) - .1) - .35 * (v - .5) * (v - .5)), n = normalize(vec3(-sin(b), .5 * (v - .5), cos(b)));
  float cy = cos(aTurn.x), sy = sin(aTurn.x), cp = cos(aTurn.y), sp = sin(aTurn.y), cr = cos(aTurn.z), sr = sin(aTurn.z);
  mat3 m = mat3(cr, sr, 0., -sr, cr, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cp, sp, 0., -sp, cp) * mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy);
  p = m * p; n = m * n; if (n.z < 0.) n = -n;
  float day = .5 + .5 * max(dot(n, normalize(vec3(.5, .7, .5))), 0.);
  vLit = vec3(1., .94, .87) * day * 1.02 + vec3(.9, .42, .06) * aLight.y * (.4 + .4 * max(-n.y, 0.));
  vUv = vec2(u, (v + aPlace.w) / 4.); vShown = aLight.x;
  vec2 q = aPlace.xy + vec2(p.x, -p.y) * aPlace.z * (1. + p.z * .12);
  gl_Position = vec4(q.x / uPage.x * 2. - 1., 1. - q.y / uPage.y * 2., 0., 1.);
}`;
export const FEATHER_FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vLit; in float vShown; uniform sampler2D uLook; out vec4 outColor;
void main(){ vec4 c = texture(uLook, vUv); outColor = vec4(min(c.rgb * vLit, vec3(c.a)), c.a) * vShown; }`;
