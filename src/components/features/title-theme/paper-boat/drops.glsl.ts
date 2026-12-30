import { HEAD, PLACE, SCREEN } from "./scene.glsl";

export const KIND = { streak: 0, ring: 1, drop: 2, dropRing: 3, leaf: 4, bubble: 5 } as const;
/** Seconds from the top of the picture to the water, px per second, and how long a ring lives. */
const FALL = "0.36", SPEED = "1650.", RING = "0.95";

/** Everything small: near rain and the ring each drop leaves, splashes and theirs, leaves, bubbles. All of its movement is worked out here from the clock. */
export const DROPS_VERTEX = `${HEAD}${PLACE}
uniform int uKind; uniform float uRain; uniform float uSlant; uniform float uSpeed;
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1;
out vec2 vAt; out vec4 vInfo; out float vDepth;
float hash1(float n){ return fract(sin(n) * 43758.5453); }
const vec2 Q[6] = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(-1,1), vec2(1,-1), vec2(1,1));
vec2 seen(vec3 w){ float s = uCam.w / max(uCam.w - w.z, 20.); return vec2(uCam.x + (w.x - uCam.x) * s, uCam.y + (uCam.z - w.y) * s); }
void put(vec2 q){ gl_Position = vec4(q.x / uView.x * 2. - 1., 1. - q.y / uView.y * 2., 0., 1.); }
void flat1(vec2 at, vec2 half1, vec2 k){ gl_Position = clip(vec3(at.x + k.x * half1.x, 0., at.y + k.y * half1.y)); }
void main(){
  vec2 k = Q[gl_VertexID]; vAt = k; vInfo = vec4(0.); float u = uUnit / 104.;
  gl_Position = vec4(2., 2., 2., 1.); vDepth = 0.;
  if (uKind <= 1) {
    float t = uTime / a0.w + a0.z * 9., n = floor(t), age = fract(t) * a0.w - ${FALL}, r = hash1(n * 1.7 + a0.z * 91.);
    if (r > uRain) return;
    vec2 at = a0.xy + vec2(hash1(r * 71. + n) - .5, hash1(r * 37. + n) - .5) * vec2(70., 26.) * u;
    float s = uCam.w / (uCam.w - at.y); vDepth = at.y;
    if (uKind == 0) {
      if (age > .03) return;
      float h = -age * ${SPEED}, tail = h + (15. + 18. * r) * u;
      vec2 a = seen(vec3(at.x + h * uSlant, max(h, 0.), at.y)), b = seen(vec3(at.x + tail * uSlant, tail, at.y));
      vec2 way = normalize(b - a), side = vec2(-way.y, way.x) * (.75 + .5 * r) * s * max(u, .7);
      put(mix(a, b, k.y * .5 + .5) + side * k.x); vInfo = vec4(.55 + .45 * r, s, 0., 0.);
    } else {
      if (age < 0. || age > ${RING}) return;
      float z = age / ${RING}, R = (7. + 40. * pow(z, .62)) * (.55 + .75 * r) * u; at.x += uSpeed * .72 * age;
      flat1(at, vec2(R), k); vInfo = vec4(z, R * s, r, 0.);
    }
  } else if (uKind <= 3) {
    float g = 980., t = uTime - a0.w, end = (a1.y + sqrt(a1.y * a1.y + 2. * g * max(a0.y, 0.))) / g; vDepth = a0.z + a1.z * min(t, end);
    if (t < 0.) return;
    if (uKind == 2) {
      if (t > end) return;
      vec3 w = vec3(a0.x + a1.x * t, a0.y + a1.y * t - .5 * g * t * t, a0.z + a1.z * t), v = vec3(a1.x, a1.y - g * t, a1.z);
      float s = uCam.w / (uCam.w - w.z); vec2 a = seen(w), b = seen(w - v * .014), way = b - a; float l = length(way); way = l > .01 ? way / l : vec2(0., 1.);
      float size = a1.w * s; vec2 side = vec2(-way.y, way.x);
      put(a + way * (k.y * (size + l * .5) + l * .5) + side * k.x * size); vInfo = vec4(1., s, 0., 0.);
    } else {
      float z = (t - end) / .8; if (z < 0. || z > 1.) return;
      vec2 at = vec2(a0.x + a1.x * end + uSpeed * .72 * z * .8, vDepth); float s = uCam.w / (uCam.w - at.y), R = (4. + 9. * a1.w * pow(z, .6)) * u;
      flat1(at, vec2(R), k); vInfo = vec4(z, R * s, .5, 0.);
    }
  } else if (uKind == 4) {
    float c = cos(a0.z), s = sin(a0.z); vec2 o = vec2(k.x, k.y * .56) * a0.w;
    vDepth = a0.y; vec3 w = vec3(a0.x + c * o.x - s * o.y, a1.x + a0.w * .16 * k.x * k.x * k.y * a1.y, a0.y + s * o.x + c * o.y);
    gl_Position = clip(w); vInfo = vec4(a1.z, a1.w, c, s);
  } else {
    float s = uCam.w / (uCam.w - a0.y); vec2 q = seen(vec3(a0.x, a1.x, a0.y)); vDepth = a0.y;
    put(q + vec2(k.x, k.y * .72 - .5) * (a0.z * s + 1.)); vInfo = vec4(a0.w, a0.z * s, 0., 0.);
  }
}`;

export const DROPS_FRAGMENT = `${HEAD}${SCREEN}
uniform int uKind; uniform vec4 uBank;
in vec2 vAt; in vec4 vInfo; in float vDepth;
out vec4 outColor;
void main(){
  vec2 q = screen();
  float show = 1. - people(q); if (vDepth < 0.) show *= 1. - letters(q);
  vec2 l = q - uLamp.xy; float near = 1. / (1. + dot(l * vec2(1., .35), l * vec2(1., .35)) / 26000.);
  vec3 light = LAMP * near + MIST * .42;
  if (uKind == 0) {
    float a = exp(-vAt.x * vAt.x * 3.2) * smoothstep(1., .1, vAt.y) * smoothstep(-1., -.86, vAt.y);
    outColor = vec4(shown(light * 1.1) * a * .5 * vInfo.x * show, 0.); return;
  }
  if (uKind == 2) {
    float r = length(vAt), a = smoothstep(1., .55, r);
    // Clear water: dark, with the lamp caught in its rim.
    vec3 c = light * (.10 + .95 * smoothstep(.55, .05, length(vAt - vec2(-.12, .34))) + .30 * smoothstep(.5, .95, r));
    outColor = vec4(shown(c) * a * show, a * .42 * show); return;
  }
  // Everything below lies on the water, so it ends where the water ends.
  show *= inland(q, uBank, 70.);
  if (uKind == 1 || uKind == 3) {
    float r = length(vAt), z = vInfo.x, px = max(vInfo.y, 1.), wave = 6.283 / max(.30, 7. / px);
    float x = (r - .80) * wave, train = exp(-pow((r - .74) * 4.6, 2.));
    float slope = cos(x) * train, fade = (1. - z) * (1. - z) * smoothstep(0., .06, z);
    vec2 way = vAt / max(r, .01);
    float lit = slope * (way.y * .85 + way.x * clamp(-l.x / 240., -.6, .6));
    float a = fade * show * smoothstep(1., .93, r);
    vec3 c = shown(light * (.35 + 1.1 * near) + .02);
    float drop1 = kindOf(z, r);
    outColor = vec4(c * (max(lit, 0.) * 1.15 + drop1) * a, max(-lit, 0.) * .55 * a); return;
  }
  if (uKind == 4) {
    vec2 p = vAt; float side = abs(p.y), edge = (1. - p.x * p.x) * (.92 - .32 * p.x) + .05 * sin(p.x * 26.) * (1. - p.x * p.x);
    float a = smoothstep(0., .10, edge - side), stalk = smoothstep(.09, .03, side) * step(.86, p.x);
    float vein = smoothstep(.07, .0, side) + .5 * smoothstep(.12, 0., abs(fract((p.x + side * .7) * 3.2) - .5)) * smoothstep(1., .1, side);
    vec3 c = mix(vec3(.105, .058, .020), vec3(.070, .062, .022), vInfo.x) * (1. + .7 * vein) * (.3 + 1.9 * near) + LAMP * .06 * smoothstep(.5, 1., side) * near + MIST * .02;
    c += light * .55 * pow(max(0., 1. - length(p - vec2(-.2, -.45)) * 1.5), 2.) * near;
    a = max(a, stalk) * show; outColor = vec4(shown(c) * a, a); return;
  }
  float r = length(vAt), rim = smoothstep(.62, .93, r) * smoothstep(1., .94, r), pop = 1. - smoothstep(.0, 1., vInfo.x);
  float glint = smoothstep(.30, .06, length(vAt - vec2(-.28, -.42))) + .5 * smoothstep(.24, .05, length(vAt - vec2(.30, .38)));
  outColor = vec4(shown(light * .55) * (rim * .75 + glint) * show * pop, .20 * smoothstep(1., .9, r) * show * pop);
}`.replace("void main(){", `float kindOf(float z, float r){ return smoothstep(.10, .0, z) * smoothstep(.34, .0, r) * 1.6; } // the crown of the hit
void main(){`);
