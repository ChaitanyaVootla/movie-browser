/** A growing list of tapered ridges, the one brush everything crystalline is baked with. */

/** x0, y0, x1, y1, half widths at both ends, birth at both ends. */
export const RIDGE = 8;

export interface Ridges {
  readonly count: number;
  readonly data: Float32Array;
  add: (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, t0: number, t1: number) => void;
  clear: () => void;
}

export function createRidges(room = 1024): Ridges {
  let data = new Float32Array(room * RIDGE);
  let count = 0;
  return {
    get count() {
      return count;
    },
    get data() {
      return data;
    },
    add(x0, y0, x1, y1, w0, w1, t0, t1) {
      if ((count + 1) * RIDGE > data.length) {
        const more = new Float32Array(data.length * 2);
        more.set(data);
        data = more;
      }
      const i = count++ * RIDGE;
      data[i] = x0;
      data[i + 1] = y0;
      data[i + 2] = x1;
      data[i + 3] = y1;
      data[i + 4] = w0;
      data[i + 5] = w1;
      data[i + 6] = t0;
      data[i + 7] = t1;
    },
    clear() {
      count = 0;
    },
  };
}
