/** The shapes the title-page gallery and its viewer share. */

export type ShotKind = "still" | "poster" | "logo";

export interface Shot {
  path: string;
  width: number;
  height: number;
  /** width / height */
  ratio: number;
  /** TMDB `iso_639_1`; null = no text on the image ("textless"). */
  lang: string | null;
  kind: ShotKind;
}

export interface GallerySet {
  id: number;
  mediaType: "movie" | "series";
  title: string;
  year: string;
  stills: Shot[];
  posters: Shot[];
  logos: Shot[];
}

/** What a layout hands the viewer when a tile is opened. */
export interface OpenRequest {
  kind: ShotKind;
  index: number;
  /** The clicked tile, so the viewer can grow out of it. */
  from: HTMLElement | null;
}

export type OpenFn = (request: OpenRequest) => void;
