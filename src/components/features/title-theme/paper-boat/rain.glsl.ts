import { HEAD, SCREEN } from "./scene.glsl";

/** The far lamp and the rain in front of it: seen only where its light comes through, never over the people or the text. Adds light, covers nothing. */
export const RAIN_FRAGMENT = `${HEAD}${SCREEN}
uniform float uRain; uniform float uSlant; uniform vec4 uDry; uniform float uGround;
out vec4 outColor;
float sheet(vec2 p, float wide, float tall, float fall, float thin, float len, float seed){
  p.x += p.y * uSlant;
  float col = floor(p.x / wide), a = hash(vec2(col, seed));
  float y = p.y / tall - uTime * fall * (.86 + .28 * a) + a * 41.;
  vec2 cell = vec2(col, floor(y));
  float r = hash(cell + seed * 3.7), at = .15 + .7 * hash(cell.yx + seed);
  float x = (fract(p.x / wide) - at) * wide, t = fract(y);
  float long1 = len * (.6 + .4 * r);
  return smoothstep(r, r + .1, uRain) * exp(-x * x / thin) * smoothstep(0., .55 * long1, t) * smoothstep(long1, long1 * .8, t) * (.45 + .55 * at);
}
void main(){
  vec2 q = screen();
  vec2 l = (q - uLamp.xy) / uLamp.z;
  float r = length(l);
  float glow = .30 * exp(-r * r / 1500.) + .13 / (1. + r * r / 5200.) * smoothstep(560., 120., r) + .05 * exp(-r * r / 60000.);
  // Head and arm of the lamp, lit by itself.
  vec2 h = l - vec2(0., -2.);
  float head = exp(-dot(h * vec2(.13, .36), h * vec2(.13, .36)) * 1.6);
  float shade = smoothstep(1.2, .2, abs(l.y + 6. + .012 * l.x * l.x)) * smoothstep(13., 11., abs(l.x + 1.));
  float post = smoothstep(1.5, .5, abs(l.x - 30.)) * smoothstep(-9., 1., l.y) * smoothstep(uGround + 30., uGround - 50., q.y) * exp(-max(l.y, 0.) / 160.);
  float arm = smoothstep(1.4, .4, abs(length(l - vec2(12., 9.)) - 18.)) * step(l.y, 0.) * step(4., l.x);
  float lit = .05 + 1.5 / (1. + r * r / 9000.) + .35 * smoothstep(420., 0., r);
  float w = uUnit / 104.;
  float far = sheet(q, 7. * w, 46. * w, 9., .16, .62, 3.) * .20 + sheet(q + 91., 12. * w, 78. * w, 7.6, .30, .60, 17.) * .24;
  float mid = sheet(q + 37., 34. * w, 150. * w, 5.6, .62, .52, 29.) * .34;
  float dry = 1. - smoothstep(26., 0., max(max(uDry.x - q.x, q.x - uDry.z), max(uDry.y - q.y, q.y - uDry.w)));
  float ends = 1. - smoothstep(uView.y - 70. * w, uView.y, q.y);
  float under = 1. - .8 * smoothstep(uGround - 10., uGround + 60., q.y);
  vec3 c = LAMP * (glow * (.75 + .35 * uRain) + post * .10 + arm * .12 + shade * .10) + vec3(1., .88, .68) * head * 1.25;
  c += (LAMP * lit * .75 + MIST * .44) * (far * under + mid * mix(under, 1., .4)) * (.18 + .82 * dry);
  float open1 = (1. - letters(q)) * (1. - people(q));
  outColor = vec4(c * open1 * ends, 0.);
}`;
