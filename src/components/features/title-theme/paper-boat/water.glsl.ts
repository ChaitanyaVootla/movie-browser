import { MOST_EDDIES } from "./current";
import { HEAD, SCREEN } from "./scene.glsl";

/**
 * The stream. One surface: the current's own ripples (carried by the same flow that moves the boats), the grid's rings and wakes,
 * the dents of the eddies, the water piling up at the letters. It shows only what it mirrors: the lamp, the mist, the letters, the boats, the photograph.
 */
export const WATER_FRAGMENT = `${HEAD}${SCREEN}
uniform sampler2D uWave; uniform vec4 uGrid; uniform vec2 uCell;
uniform sampler2D uNoise; uniform sampler2D uMirror; uniform sampler2D uPhoto;
uniform vec4 uEddies[${MOST_EDDIES}]; uniform vec4 uLegs[4]; // x, radius
uniform vec4 uLane; uniform vec4 uBank; uniform float uSpeed; uniform float uFar; uniform float uRain;
out vec4 outColor;
float lane(float x){ return mix(uLane.x, uLane.y, smoothstep(uLane.z, uLane.w, x)); }
vec2 flow(vec2 p){
  float e = (p.y - lane(p.x)) / (uUnit * mix(.75, 1.5, smoothstep(uLane.z, uLane.w, p.x)));
  float u = uSpeed * (.4 + .6 * exp(-e * e));
  vec2 v = vec2(u, u * (lane(p.x + 6.) - lane(p.x - 6.)) / 12.);
  for (int i = 0; i < 4; i++) {
    float a = uLegs[i].y * 1.5; if (a <= 0.) break;
    vec2 o = p - vec2(uLegs[i].x, 0.); float q = max(dot(o, o), a * a), k = uSpeed * a * a / (q * q);
    v -= k * vec2(o.x * o.x - o.y * o.y, 2. * o.x * o.y);
    if (o.x > 0.) { float w = a * 1.1 + o.x * .1; v.x -= u * .7 * exp(-o.y * o.y / (w * w) - o.x / (a * 7.)); }
  }
  for (int i = 0; i < ${MOST_EDDIES}; i++) {
    vec4 e4 = uEddies[i]; if (e4.w <= 0.) break;
    vec2 o = p - e4.xy; float q = dot(o, o), s = e4.z * (1. - exp(-q / (e4.w * e4.w))) / (q + 1.);
    v += s * vec2(-o.y, o.x);
  }
  return v;
}
vec3 sky(vec2 q){
  float up = max(uCam.y - q.y, 0.), k = uUnit / 104.;
  vec2 l = (q - vec2(uLamp.x, uCam.y - 58. * k)) / k; float r = dot(l, l);
  return MIST * (.085 * exp(-up / (120. * k)) + .010) + LAMP * (5.5 * exp(-r / 330.) + .55 * exp(-r / 5200.) + .10 / (1. + r / 26000.));
}
void main(){
  vec2 q = screen();
  float s = (q.y - uCam.y) / uCam.z;
  vec2 p = vec2(uCam.x + (q.x - uCam.x) / s, uCam.w * (1. - 1. / s));
  float open1 = smoothstep(uBank.y, uBank.z, q.x);
  float far = uCam.y + uCam.z * uCam.w / (uCam.w - uFar);
  float edge = smoothstep(far, mix(far, uFoot, .8), q.y) * inland(q + vec2(0., 2. * sin(q.x * .05)), uBank, 84.);
  float hide = 1. - people(q); if (p.y < 0.) hide *= 1. - letters(q);
  if (edge * hide < .004) { outColor = vec4(0.); return; }
  float k = uUnit / 104.;
  vec2 v = flow(p);
  // The ripples ride on the flow; two takes of them fade into each other so that they never stretch.
  float t = uTime / 2.6; vec2 g = vec2(0.); float tall = 0.;
  for (int i = 0; i < 2; i++) {
    float ph = fract(t + .5 * float(i)), w = 1. - abs(2. * ph - 1.); vec2 m = p - v * (ph - .5) * 2.6; float n = floor(t + .5 * float(i)) * .37 + float(i) * .61;
    vec3 a = texture(uNoise, m / (210. * k) + n).xyz * 2. - 1., b = texture(uNoise, m.yx / (74. * k) + n * 1.7).xyz * 2. - 1., c = texture(uNoise, m / (31. * k) - n).xyz * 2. - 1.;
    g += w * (a.xy * .13 + b.yx * .15 + c.xy * .10); tall += w * (a.z + .5 * b.z);
  }
  g *= .62 + .5 * clamp(length(v) / uSpeed, 0., 1.6);
  vec2 c2 = (p - uGrid.xy) * uGrid.zw;
  vec2 grid = vec2(texture(uWave, c2 + vec2(uCell.x, 0.)).r - texture(uWave, c2 - vec2(uCell.x, 0.)).r, texture(uWave, c2 + vec2(0., uCell.y)).r - texture(uWave, c2 - vec2(0., uCell.y)).r) * within(c2);
  grid *= uGrid.zw / (2. * uCell); g += grid / (1. + 1.2 * length(grid));
  for (int i = 0; i < ${MOST_EDDIES}; i++) {
    vec4 e4 = uEddies[i]; if (e4.w <= 0.) break;
    vec2 o = p - e4.xy; float z = length(o) / e4.w, turn = e4.z / (uSpeed * e4.w);
    if (z > 3.) continue;
    float arms = sin(2. * atan(o.y, o.x) - sign(turn) * (6. * log(z + .25) + uTime * 1.6));
    g += o / (e4.w * max(z, .05)) * abs(turn) * (z * exp(-z * z * 1.8) * .75 + arms * .16 * exp(-z * z * .55) * smoothstep(.1, .6, z));
  }
  for (int i = 0; i < 4; i++) {
    float a = uLegs[i].y; if (a <= 0.) break;
    vec2 o = p - vec2(uLegs[i].x, 0.); float r = length(o), z = max(r - a, 0.);
    g += o / max(r, 1.) * sin(z * .62 / k + 1.) * exp(-z / (13. * k)) * (o.x < 0. ? .34 : .14);
  }
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  vec3 look = normalize(vec3(q.x - uCam.x, uCam.y - q.y, -uCam.w)), r = reflect(look, n);
  r.y = abs(r.y); r.z = min(r.z, -.05);
  float f = min(1., (.02 + .98 * pow(1. - clamp(dot(-look, n), 0., 1.), 5.)) * 1.7);
  vec3 c = sky(vec2(uCam.x, uCam.y) + vec2(r.x, -r.y) / -r.z * uCam.w);
  vec2 ph1 = (vec2(q.x + g.x * 190., 2. * mix(uFoot, uView.y, .30) - q.y - 26. - g.y * 230.) - uPic.xy) / max(uPic.zw, vec2(1.));
  vec3 photo = texture(uPhoto, ph1).rgb; c += photo * photo * 1.15 * within(ph1) * smoothstep(.60, .66, ph1.x); // not the child, who stands nearer than the water
  if (p.y > 0.) {
    float far1 = p.y / -r.z; vec2 at = (vec2(p.x + r.x * far1, uFoot - r.y * far1) - uInk.xy) / uInk.zw;
    vec4 red = textureLod(uLogo, at, 1.5) * within(at) * uHasLogo;
    c = c * (1. - red.a) + red.rgb * red.rgb * 1.5;
  }
  // Smeared along the ripples, as it is in moving water.
  vec4 boat = vec4(0.);
  for (int i = 0; i < 5; i++) boat += texture(uMirror, (vec2(q.x, uView.y - q.y) + (vec2(g.x * 62., g.y * 84.) * (.45 + .28 * float(i)) + vec2(0., -1. - 3. * float(i) + 6.)) * s * k) / uView) * .2;
  c = c * f + vec3(.0035, .0062, .0090) + MIST * .012 * smoothstep(-.6, 1.4, tall) * f;
  c = mix(c, boat.rgb * boat.rgb * .62, boat.a * .86);
  float a = edge * hide * mix(.93, .84, open1);
  outColor = vec4(shown(c) * edge * hide, a);
}`;
