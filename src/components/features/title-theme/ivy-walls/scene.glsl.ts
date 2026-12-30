/** What every shader of the maze shares: the eye, how far a block has moved, and the light. */
import { SLAB } from "./bake.glsl";

/** Blocks in `uMove`: the far walls, the wall with the title, the door, the other side, what stands free. */
export const BLOCKS = 5;
/** Strokes and knocks that still shake the leaves. */
export const TOUCHES = 8;

/** Where each value of the shared block begins, in vec4. Must follow the order in `EYE`. */
export const AT = { view: 0, deep: 1, gap: 2, slit: 3, text: 4, season: 5, gust: 6, move: 7, touch: 7 + BLOCKS } as const;
/** Marks of blows that are kept. */
export const HITS = 5;
export const FRAME_SIZE = (AT.touch + TOUCHES) * 4;

/** One block for all programs, sent once a frame: a call each for some fifty values cost more than all the drawing. */
export const EYE = `
layout(std140) uniform Frame {
  highp vec4 uView;   // hero size in css px, vanishing point
  highp vec4 uDeep;   // distance of the eye, scale of the still, time, device px per css px
  highp vec4 uGap;    // middle of the gap in world x, half its width, how open the passage is, page fade (px above the foot)
  highp vec4 uSlit;   // the passage beside the title: left and right in css px, how much day stands in it, world z it ends at
  highp vec4 uText;   // the box of the text in css px: left, top, right, bottom
  highp vec4 uSeason; // lush 0..1, colour of autumn 0..1, falls at, bare for so long
  highp vec4 uGust;   // a breath of wind: its front in css px, width, strength, 0
  highp vec4 uMove[${BLOCKS}]; // moved by x, sway of what hangs on it, trembling, 0
  highp vec4 uTouch[${TOUCHES}]; // css px, time, strength
};
vec4 seen(vec3 p){
  float w = 1.0 - p.z / uDeep.x;
  vec2 c = uView.zw / uView.xy * vec2(2.0, -2.0) + vec2(-1.0, 1.0);
  return vec4(c * w + p.xy / uView.xy * vec2(2.0, -2.0), 0.0, w);
}
vec2 onScreen(vec3 p){ return uView.zw + p.xy / (1.0 - p.z / uDeep.x); }
`;

/** The man in the gap stays free: what falls there turns away from it, to the side it came from (-1 left, 1 right). */
export const CLEAR = `
float clearOf(vec3 p, float side, float room){
  float edge = uView.z + uGap.x + side * (uGap.y + room);
  float in1 = max(0.0, side * (edge - onScreen(p).x));
  return p.x + side * 1.7 * in1 * (1.0 - p.z / uDeep.x);
}
`;

/** Daylight stands in the gap behind the walls; from above comes what a high shaft lets in. */
export const LIGHT = `
const vec3 DAY = vec3(1.0, 0.92, 0.66);
const vec3 SKY = vec3(0.60, 0.74, 0.70);
vec3 dayAt(vec3 p, out float reach){
  vec3 l = vec3(uGap.x, clamp(p.y, -150.0 * uDeep.y, 210.0 * uDeep.y), -70.0 * uDeep.y) - p;
  float d = length(l) / uDeep.y;
  reach = 1.0 / (1.0 + d * d / 24000.0);
  return normalize(l);
}
/** Light from above: strongest under the open top, and towards the passage. */
float skyAt(vec2 at){
  float down = at.y / uView.y;
  float side = smoothstep(-0.05, 0.62, at.x / uView.z) * (1.0 - 0.45 * smoothstep(uView.z + 80.0, uView.x + 80.0, at.x));
  return (0.16 + 0.84 * exp(-2.0 * max(down, 0.0))) * mix(0.26, 1.0, side);
}
/** Quiet behind the lines of text. */
float calmAt(vec2 at){
  vec2 o = max(uText.xy - at, at - uText.zw);
  return mix(0.42, 1.0, smoothstep(-20.0, 90.0, max(o.x, o.y)));
}
/** The same for the daylight, close around the words. */
float hushAt(vec2 at){
  vec2 o = max(uText.xy - at, at - uText.zw);
  return mix(0.30, 1.0, smoothstep(-4.0, 46.0, max(o.x, o.y)));
}
/** More the deeper one looks into it. */
float slitAt(vec2 at, float z){
  float deep = clamp((at.x - uSlit.x) / max(1.0, uSlit.y - uSlit.x), 0.0, 1.0);
  return hushAt(at) * uSlit.z * step(z, uSlit.w) * step(at.x, uSlit.y + 40.0) * (0.12 + 0.88 * deep * deep);
}
float sinkAt(vec2 at){ return 1.0 - smoothstep(uView.y - uGap.w, uView.y, at.y); }
vec3 film(vec3 c){ c = c / (1.0 + 0.35 * max(c.r, max(c.g, c.b))); return pow(max(c + vec3(0.0012, 0.0026, 0.0028), 0.0), vec3(0.4545)); }
`;

export const WALL_FACE_VERT = `#version 300 es
precision highp float;
${EYE}
layout(location=0) in vec4 aFrom;  // a corner of the face, and its block
layout(location=1) in vec4 aAcross;// one side of it, 0: front, 1: end, 2: far wall
layout(location=2) in vec4 aDown;  // the other side, 0
layout(location=3) in vec4 aLay;   // where on the piece of concrete it begins, its two lengths there
layout(location=5) in vec4 aEdge;  // world x of its lit corner, side it faces, its length across, thickness of the wall
flat out vec4 vEdge; flat out vec2 vWhat; // the corner where it is now; kind and block
out vec3 vAt; out vec2 vOn; out vec2 vStone;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 p = aFrom.xyz + aAcross.xyz * q.x + aDown.xyz * q.y;
  vOn = q;
  vStone = (aLay.xy + aLay.zw * q) / ${SLAB}.0;
  float moved = uMove[int(aFrom.w)].x;
  p.x += moved;
  vEdge = aEdge + vec4(moved, 0.0, 0.0, 0.0);
  vWhat = vec2(aAcross.w, aFrom.w);
  vAt = p;
  gl_Position = seen(p);
}`;

export const WALL_FACE_FRAG = `#version 300 es
precision highp float;
${EYE}
${LIGHT}
flat in vec4 vEdge; flat in vec2 vWhat;
uniform vec4 uTitle;  // box of the letters in world px on the first wall; width 0: none
uniform vec4 uHit[${HITS}]; // where a wall was struck in world px as it stands at rest, when, block * 2 + strength
uniform sampler2D uStone; uniform sampler2D uSlope; uniform sampler2D uLogo;
in vec3 vAt; in vec2 vOn; in vec2 vStone;
out vec4 colour;
float star(vec2 d, float age, float much){
  if (much <= 0.0) return 0.0;
  vec2 wob = textureLod(uSlope, (d + 300.0) / 210.0, 2.0).xy - 0.5;
  d += wob * 13.0;
  float r = length(d), a = atan(d.y, d.x) / 6.2832 * 9.0;
  float ray = floor(a + 0.5), k = fract(sin(ray * 12.99 + much * 78.2) * 43758.5);
  float off = abs(a - ray - (k - 0.5) * 0.5) * r * 0.698;
  float reach = (22.0 + 78.0 * k) * (1.0 - exp(-13.0 * age)) * min(1.0, much);
  float line = smoothstep(0.95 - 0.7 * r / reach, 0.1, off) * step(r, reach);
  float ring = smoothstep(0.8, 0.1, abs(r - (13.0 + 5.0 * k) * (0.7 + 0.5 * wob.x * 4.0))) * step(0.35, k) * step(reach * 0.2, r);
  float pit = smoothstep(5.5, 3.0, r);
  return max(max(line, ring * 0.8), pit) * (1.0 - smoothstep(4.0, 6.5, age));
}
void main(){
  vec2 at = onScreen(vAt), spot = vStone;
  // The ground runs towards us from under his feet: it is seen from the height of his eyes.
  float under = (vAt.y - vEdge.x) / uDeep.y;
  if (vWhat.x == 3.0) spot = vec2((vAt.x - uGap.x) / uDeep.y, 260.0) / (under + 190.0) * 0.85;
  vec4 stone = texture(uStone, spot), slope = texture(uSlope, spot);
  // A coarser look at the same piece breaks up what would repeat.
  vec3 broad = texture(uStone, spot * 0.27 + 0.37).rgb;
  vec3 c = stone.rgb * (0.55 + 1.6 * dot(broad, vec3(0.5)));
  float kind = vWhat.x, block = vWhat.y, u = uDeep.y;
  vec2 rough = (slope.xy * 2.0 - 1.0);
  float side = vEdge.y;
  float in1 = kind == 1.0 ? (vEdge.w - vAt.z) / u : (vEdge.x - vAt.x) * side / u;
  // The corner is knocked off in places.
  float broke = 1.0 + 4.5 * smoothstep(0.42, 0.72, texture(uStone, vec2(0.13, vAt.y / u / 260.0)).a) + 1.6 * stone.a;
  float chip = kind >= 2.0 ? 0.0 : smoothstep(broke, broke * 0.72, in1);
  float hurt = 0.0;
  if (kind == 0.0) for (int i = 0; i < ${HITS}; i++) {
    float much = uHit[i].w - 2.0 * block;
    if (much > 0.0 && much < 2.0) hurt = max(hurt, star((vAt.xy - vec2(uMove[int(block)].x, 0.0) - uHit[i].xy) / u, uDeep.z - uHit[i].z, much));
  }
  c = mix(c, c * 1.2 + 0.008, chip * 0.7);
  c = mix(c, vec3(0.010), hurt * 0.94);
  float hollow = mix(1.0, 0.45, smoothstep(0.45, 0.95, slope.z)) * (1.0 - 0.4 * slope.w);
  vec3 face = kind == 1.0 ? vec3(side, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 n = kind == 1.0 ? normalize(vec3(side, -rough.y * 0.9, rough.x * 0.9)) : normalize(vec3(-rough.x, -rough.y, 1.0));
  n = normalize(n + vec3(side, 0.0, kind == 1.0 ? 0.9 : 0.0) * chip * 1.1);
  float reach; vec3 l = dayAt(vAt, reach);
  float day = max(0.0, dot(n, l)) * reach * uGap.z * hushAt(at);
  float sky = skyAt(at) * calmAt(at);
  vec3 up = normalize(vec3(0.42 * (kind == 1.0 ? 1.0 : side == 0.0 ? 1.0 : side), -0.80, 0.42));
  float open = 0.30 + 1.25 * max(0.0, dot(n, up));
  vec3 lit = c * SKY * open * hollow * sky;
  if (kind == 1.0) lit = c * hollow * (SKY * 0.42 * sky * open + DAY * 2.5 * day / (0.75 + 1.4 * dot(c, vec3(0.33))));
  if (kind == 1.0) lit += c * hollow * DAY * 2.6 * slitAt(at, vAt.z) * (0.45 + 0.7 * max(0.0, dot(n, normalize(vec3(0.6, -0.5, -0.4)))));
  if (kind == 2.0) {
    // Between the walls: day that has been thrown from side to side, and a little of the morning's damp in it.
    float away = max(0.0, abs(vAt.x - uGap.x) - uGap.y) / u;
    float glow = exp(-away / 62.0) * uGap.z * hushAt(at);
    lit = c * hollow * (SKY * 0.20 * sky * open + DAY * 0.85 * glow * (0.5 + 0.9 * max(0.0, dot(n, normalize(vec3(-sign(vAt.x), -0.35, 0.5))))));
    lit = mix(lit, DAY * vec3(0.10, 0.12, 0.09), 0.30 * glow);
  } else if (kind == 3.0) {
    // Trodden earth: day from behind him runs out over it, and the walls keep the edges dark.
    float rim = 1.0 - pow(min(1.0, abs(vAt.x - uGap.x) / uGap.y), 3.0);
    lit = c * vec3(1.0, 0.86, 0.66) * hollow * (0.6 + 0.8 * max(0.0, n.y * 0.8 + 0.5)) * (DAY * 0.42 * exp(-under / 210.0) + SKY * 0.05) * (0.35 + 0.65 * rim) * mix(1.0, hushAt(at), 0.6);
  } else lit += c * DAY * 0.5 * chip * reach * uGap.z * (0.3 + day);
  if (uTitle.z > 0.0 && kind == 0.0 && block == 1.0) {
    vec2 q = (vAt.xy - uMove[1].x * vec2(1, 0) - uTitle.xy) / uTitle.zw;
    // The letters stand off the wall: a shadow close to them, a wide one below.
    vec2 r = q + vec2(0.012, -0.045), r2 = q + vec2(0.02, -0.10);
    float dark = 0.0;
    if (all(greaterThan(r, vec2(-0.05))) && all(lessThan(r, vec2(1.05)))) dark = 0.72 * textureLod(uLogo, clamp(r, 0.0, 1.0), 2.2).a;
    if (all(greaterThan(r2, vec2(-0.05))) && all(lessThan(r2, vec2(1.05)))) dark = max(dark, 0.5 * textureLod(uLogo, clamp(r2, 0.0, 1.0), 4.5).a);
    lit *= 1.0 - dark;
  }
  float a = sinkAt(at);
  // The far walls end where the still's own do, with its soft edge.
  if (kind == 2.0) a *= smoothstep(0.0, 1.6 * u, in1);
  if (kind == 3.0) a *= smoothstep(0.0, 60.0, under);
  colour = vec4(film(lit), 1.0) * a;
}`;
