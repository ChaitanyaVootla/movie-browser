/** The still's own sky, deepening to evening under the title. Painted once per layout, then kept as a picture. */
export const SKY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uStill;
uniform vec2 uSize;      // css px of the sheet
uniform float uDpr;
uniform vec3 uPhoto;     // left, top, scale
uniform vec4 uDusk;      // evening until here, day from here (x); evening from here, day above here (y; 0 = none)
uniform vec4 uQuiet;     // the text: left, top, right, feet of the letters
uniform vec3 uBase;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 still(vec2 q, float lod) { return textureLod(uStill, clamp(q, vec2(3.), vec2(1277., 717.)) / vec2(1280., 720.), lod).rgb; }

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 q = (p - uPhoto.xy) / uPhoto.z;
  // Left of the picture its clouds go on, turned over and out of focus.
  float out1 = max(0., -q.x);
  vec2 far = vec2(abs(q.x) * .72 + noise(p * .006) * 60. * smoothstep(0., 200., out1), q.y + (noise(p * .005 + 4.) - .5) * 160. * smoothstep(0., 260., out1));
  far.x = 330. - abs(330. - mod(far.x, 660.));
  vec3 c = q.x >= 0. && q.y <= 718. ? still(q, 0.) : still(far, 2.5 + 2. * smoothstep(0., 140., out1));
  float cloud = smoothstep(.42, .97, dot(c, vec3(.45, .40, .15)));
  float up = clamp(p.y / uQuiet.w, 0., 1.);
  // A rich evening: blue in the depth, the clouds still to be made out.
  vec3 deep = mix(vec3(.020, .055, .175), vec3(.028, .085, .225), up);
  vec3 veil = mix(vec3(.060, .135, .300), vec3(.085, .185, .370), up);
  vec3 dusk = mix(deep, veil, cloud * .72);
  // It grows darker away from the city and behind the text.
  float left = smoothstep(uDusk.y, -.12 * uSize.x, p.x);
  dusk = mix(dusk, dusk * .5 + uBase * .5, left * .85);
  float text = smoothstep(uQuiet.y - 26., uQuiet.y + 26., p.y) * (1. - smoothstep(uQuiet.z - 40., uQuiet.z + 230., p.x));
  dusk = mix(dusk, uBase, text * .72);
  // The ground the letters stand on: only where the light lies on it.
  vec2 g = vec2((p.x - mix(uQuiet.x, uQuiet.z, .62)) / (uSize.x * .34), (p.y - uQuiet.w - 6.) / (p.y < uQuiet.w ? 58. : 34.));
  dusk += vec3(.018, .042, .080) * exp(-dot(g, g) * 1.5);
  float warp = (noise(p * vec2(.0045, .007) + 2.) - .5) * .22;
  float k = clamp(1. - (p.x - uDusk.x) / (uDusk.y - uDusk.x) + warp * smoothstep(uDusk.y, mix(uDusk.x, uDusk.y, .5), p.x), 0., 1.);
  if (uDusk.w > 0.) {
    // From below it leaves the two in the light longest.
    float rise = uDusk.w - 50. * smoothstep(140., 460., abs(q.x - 920.));
    k = max(k, clamp((p.y - rise) / (uDusk.z - rise), 0., 1.));
  }
  if (q.x > 1280.) k = 1.;
  // The day goes as light goes: the red first, then the green, the blue last; the clouds stay clouds.
  float fall = k * k * (2. - k) * .45 + k * .55 * smoothstep(0., .25, k);
  vec3 o = mix(c * exp(-fall * vec3(4.1, 3.1, 1.95)), dusk, smoothstep(.45, 1., k));
  float a = smoothstep(0., .015, k);
  color = vec4(o * a, a);
}`;
