export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

const TMDB_IMG = "https://image.tmdb.org/t/p";

export function tmdbImage(path: string | null, size: string): string | null {
  return path ? `${TMDB_IMG}/${size}${path}` : null;
}
