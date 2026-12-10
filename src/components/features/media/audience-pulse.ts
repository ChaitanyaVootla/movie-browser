/**
 * The audience pulse of a YouTube video: what share of the people who voted
 * liked it (likes from YouTube, dislikes from the Return YouTube Dislike
 * estimate). Pure, so the bar (`AudiencePulseBar`) only lays it out.
 */

/** Fewer votes than this and a percentage says nothing: show no pulse. */
export const PULSE_MIN_VOTES = 50;

export interface AudiencePulse {
  /** Liked share, 0 to 1 (the bar's split). */
  likedShare: number;
  /** Liked share as a whole percent, never 100 with a dislike or 0 with a like. */
  likedPercent: number;
  /** Compact counts: "255K", "6.7K", "800". */
  likes: string;
  dislikes: string;
  /** For assistive tech: "97% liked, 255K likes, 6.7K dislikes". */
  label: string;
}

const UNITS = [
  { size: 1e9, suffix: "B" },
  { size: 1e6, suffix: "M" },
  { size: 1e3, suffix: "K" },
] as const;

/** One decimal under 10 of a unit, none above: 1.2K, 12K, 255K, 1.2M, 44M. */
function scaled(value: number): number {
  return value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
}

/**
 * A count in a few characters: 800, 1.2K, 12K, 255K, 1.2M, 44M, 1.5B.
 * Rounding that reaches the next unit moves up to it (999,950 is "1M", not "1000K").
 */
export function compactCount(count: number): string {
  const n = Math.max(0, Math.round(count));
  for (let i = UNITS.length - 1; i >= 0; i--) {
    const unit = UNITS[i];
    const next = UNITS[i - 1];
    if (n >= unit.size && (!next || n < next.size)) {
      const value = scaled(n / unit.size);
      if (value >= 1000 && next) return `${scaled(n / next.size)}${next.suffix}`;
      return `${value}${unit.suffix}`;
    }
  }
  return String(n);
}

function plural(count: number, word: string, text: string): string {
  return `${text} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * The pulse, or null when there is nothing honest to show: no stats, likes
 * hidden by the uploader (0), no dislike estimate (the API answers an unknown
 * count with 0), or fewer than `PULSE_MIN_VOTES` votes in all.
 */
export function audiencePulse(
  stats: { likeCount: number; dislikeCount: number } | null | undefined
): AudiencePulse | null {
  if (!stats) return null;
  const likes = Math.max(0, Math.round(stats.likeCount));
  const dislikes = Math.max(0, Math.round(stats.dislikeCount));
  if (likes === 0 || dislikes === 0) return null;
  const total = likes + dislikes;
  if (total < PULSE_MIN_VOTES) return null;

  const likedShare = likes / total;
  // 99.6% is not 100%: a bar with a dislike segment must not say everyone liked it.
  const likedPercent = Math.min(99, Math.max(1, Math.round(likedShare * 100)));
  const likesText = compactCount(likes);
  const dislikesText = compactCount(dislikes);
  return {
    likedShare,
    likedPercent,
    likes: likesText,
    dislikes: dislikesText,
    label: `${likedPercent}% liked, ${plural(likes, "like", likesText)}, ${plural(dislikes, "dislike", dislikesText)}`,
  };
}
