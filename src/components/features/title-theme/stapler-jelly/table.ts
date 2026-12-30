/**
 * The camera of a thing that stands on a table (stapler-jelly and thin-garlic). World: x right, y up,
 * z to us, 0 where it stands. `at` is where that point is on the hero (css px) and how many px one unit has there.
 */
export type V3 = readonly [number, number, number];

/** How far away the eye is, units. */
const FAR = 10;

export class TableCamera {
  private readonly sin: number;
  private readonly cos: number;

  /** `pitch`: how far it looks down, radians. */
  constructor(readonly at: readonly [x: number, y: number, unit: number], readonly pitch: number) {
    [this.sin, this.cos] = [Math.sin(pitch), Math.cos(pitch)];
  }

  project([x, y, z]: V3): { x: number; y: number; k: number } {
    const k = FAR / (FAR - z * this.cos - y * this.sin);
    return { x: this.at[0] + x * k * this.at[2], y: this.at[1] - (y * this.cos - z * this.sin) * k * this.at[2], k };
  }

  /** The point at this height of the world that lies under a place on the hero. */
  onHeight(px: number, py: number, height = 0): V3 {
    const [x, y] = [(px - this.at[0]) / this.at[2], (this.at[1] - py) / this.at[2]];
    const dir = [x, y * this.cos - FAR * this.sin, -y * this.sin - FAR * this.cos];
    const t = (height - FAR * this.sin) / Math.min(-1e-3, dir[1]);
    return [dir[0] * t, height, FAR * this.cos + dir[2] * t];
  }

  uniforms(): { uTable: number[]; uPitch: number[] } {
    return { uTable: [...this.at], uPitch: [this.sin, this.cos] };
  }
}

export const TABLE_UNIFORMS = { uTable: "vec3", uPitch: "vec2" } as const;

/** The same camera for the material: `eye()`, `ray(p)`, `project(w)`. */
export const TABLE = `
#define FAR ${FAR.toFixed(1)}
vec3 eye(){return vec3(0.,uPitch.x,uPitch.y)*FAR;}
vec3 ray(vec2 p){vec2 q=(p-uTable.xy)/uTable.z;return normalize(vec3(q.x,-q.y*uPitch.y-FAR*uPitch.x,q.y*uPitch.x-FAR*uPitch.y));}
vec2 project(vec3 w){float k=FAR/(FAR-w.z*uPitch.y-w.y*uPitch.x);return uTable.xy+vec2(w.x,w.z*uPitch.x-w.y*uPitch.y)*k*uTable.z;}
`;
