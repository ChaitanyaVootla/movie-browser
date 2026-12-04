/**
 * Display name rules, shared by the settings form (client) and the server
 * action. The display name is what other people see on reviews, comments and
 * the public profile. It starts as the name Google sends at sign-up and the
 * user can change it at any time to anything, a nickname included.
 *
 * Required (1-50 visible characters) rather than clearable: several surfaces
 * fall back to "former member" when an author has no name, which must stay
 * reserved for deleted accounts.
 */
export const DISPLAY_NAME_MAX = 50;

/** Control characters, zero-width and bidi-override characters. */
const INVISIBLE_RE = new RegExp(
  "[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2064\\ufeff]",
  "g"
);

/** Strip invisible characters and collapse runs of whitespace. */
export function normalizeDisplayName(raw: string): string {
  return raw.replace(INVISIBLE_RE, "").replace(/\s+/g, " ").trim();
}

export type DisplayNameCheck = { ok: true; name: string } | { ok: false; error: string };

export function checkDisplayName(raw: string): DisplayNameCheck {
  const name = normalizeDisplayName(raw);
  if (name.length === 0) return { ok: false, error: "Enter a name (a nickname is fine)." };
  if ([...name].length > DISPLAY_NAME_MAX) {
    return { ok: false, error: `Keep it to ${DISPLAY_NAME_MAX} characters or fewer.` };
  }
  return { ok: true, name };
}
