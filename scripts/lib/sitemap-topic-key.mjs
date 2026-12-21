// The sitemap runs in plain Node. Match createTopicKey in src/lib/topics/utils.ts
// including word boundaries like the hyphen in "Sci-Fi & Fantasy".
export function getTopicKey(prefix, name, media) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return `${prefix}-${slug}-${media}`;
}
