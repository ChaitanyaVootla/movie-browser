/** What children fold boats from. The first is the one that comes by itself; the fleet brings them all. Colours are linear light. */
export interface Paper {
  /** 0 squared, 1 lined, 2 plain, 3 music staves, 4 grey columns. */
  style: 0 | 1 | 2 | 3 | 4;
  paper: readonly [number, number, number];
  ink: readonly [number, number, number];
  /** Lines to half a page's width. */
  lines: number;
}
export const PAPERS: readonly Paper[] = [
  { style: 0, paper: [0.8, 0.77, 0.68], ink: [0.2, 0.33, 0.56], lines: 13 },
  { style: 1, paper: [0.82, 0.79, 0.72], ink: [0.2, 0.3, 0.52], lines: 13 },
  { style: 2, paper: [0.42, 0.26, 0.13], ink: [0.2, 0.12, 0.06], lines: 13 },
  { style: 3, paper: [0.76, 0.69, 0.53], ink: [0.12, 0.1, 0.09], lines: 13 },
  { style: 0, paper: [0.36, 0.52, 0.66], ink: [0.1, 0.22, 0.42], lines: 9 },
  { style: 2, paper: [0.72, 0.38, 0.36], ink: [0.4, 0.2, 0.2], lines: 13 },
  { style: 4, paper: [0.52, 0.5, 0.45], ink: [0.13, 0.13, 0.13], lines: 17 },
];
