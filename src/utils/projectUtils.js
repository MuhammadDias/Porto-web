// Shared helpers for project data coming from Supabase.

/** Tags are stored as a JSON array string, but older rows may be comma separated text. */
export const parseTags = (tags) => {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map(String).map((tag) => tag.trim()).filter(Boolean);
  if (typeof tags !== 'string') return [];
  try {
    const parsed = JSON.parse(tags);
    if (Array.isArray(parsed)) return parsed.map(String).map((tag) => tag.trim()).filter(Boolean);
  } catch (error) {
    // Not JSON: fall through to comma parsing.
  }
  return tags.split(',').map((tag) => tag.trim()).filter(Boolean);
};

/** "web-design, Motion" -> ['web-design', 'Motion'] */
export const splitCategories = (category) =>
  typeof category === 'string' ? category.split(',').map((item) => item.trim()).filter(Boolean) : [];

/** Makes "Web Design", "web-design" and "web_design" compare equal. */
export const normalizeCategory = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-');

export const projectHasCategory = (project, category) => {
  if (!category || normalizeCategory(category) === 'all') return true;
  const target = normalizeCategory(category);
  return splitCategories(project?.category).some((item) => normalizeCategory(item) === target);
};

/** Human label for a category slug: "web-design" -> "web design". */
export const formatCategory = (value) => String(value || '').replace(/[-_]+/g, ' ').trim();

export const uniqueCategories = (projects = []) => {
  const seen = new Map();
  projects.forEach((project) => {
    splitCategories(project?.category).forEach((item) => {
      const key = normalizeCategory(item);
      if (!seen.has(key)) seen.set(key, item);
    });
  });
  return [...seen.values()];
};

export const projectMatchesSearch = (project, query) => {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  const haystack = [project?.title, project?.description, project?.category, parseTags(project?.tags).join(' ')]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
};

/** Only allow http(s) links to be rendered as hrefs. */
export const safeExternalUrl = (value) => {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch (error) {
    return null;
  }
};

export const formatCount = (count) => {
  const value = Number(count) || 0;
  if (value >= 1000000) return `${(value / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
};

/** Strip simple markdown (AI-generated descriptions) for plain-text display. */
export const plainText = (value) =>
  String(value || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|\s)[*_](\S[^*_]*?)[*_](?=\s|[.,!?]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1');

/** Profile bio: first line is the role/headline, the rest is the description. */
export const splitBio = (bio) => {
  const lines = String(bio || '').split('\n');
  const role = lines[0]?.trim() || '';
  const description = lines.slice(1).join('\n').trim();
  return { role, description };
};
