import { safeExternalUrl } from '../utils/projectUtils';

/**
 * Links in the CV: no temporary tunnels, short readable text, labels for long URLs.
 */

const TEMPORARY_HOSTS = [
  /(^|\.)trycloudflare\.com$/i,
  /(^|\.)ngrok(-free)?\.(app|io|dev)$/i,
  /(^|\.)ngrok\.io$/i,
  /(^|\.)loca\.lt$/i,
  /(^|\.)localtunnel\.me$/i,
  /(^|\.)serveo\.net$/i,
  /(^|\.)localhost\.run$/i,
  /(^|\.)lhr\.life$/i,
  /(^|\.)local$/i,
  /^localhost$/i,
  /^127\.\d+\.\d+\.\d+$/,
  /^0\.0\.0\.0$/,
  /^10\.\d+\.\d+\.\d+$/,
  /^192\.168\.\d+\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/,
];

/** Turns "example.com/x" into an absolute https URL; null if it is not a valid web link. */
export const toHref = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;
  return safeExternalUrl(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
};

/** Tunnels, localhost and private IPs change or do not work for a recruiter. */
export const isTemporaryUrl = (value) => {
  const href = toHref(value);
  if (!href) return false;
  const host = new URL(href).hostname;
  return TEMPORARY_HOSTS.some((pattern) => pattern.test(host));
};

const LABELS = [
  [/(^|\.)drive\.google\.com$/i, 'Google Drive'],
  [/(^|\.)docs\.google\.com$/i, 'Google Docs'],
  [/(^|\.)instagram\.com$/i, 'Instagram'],
  [/(^|\.)(youtube\.com|youtu\.be)$/i, 'YouTube'],
  [/(^|\.)figma\.com$/i, 'Figma'],
  [/(^|\.)behance\.net$/i, 'Behance'],
  [/(^|\.)dribbble\.com$/i, 'Dribbble'],
  [/(^|\.)canva\.com$/i, 'Canva'],
  [/(^|\.)tiktok\.com$/i, 'TikTok'],
];

const MAX_URL_TEXT = 48;

/**
 * Text shown for a link: without https://, www., query string or hash.
 * Long or unreadable URLs (Drive folders, Instagram posts...) get a label.
 */
export const displayUrl = (value) => {
  const href = toHref(value);
  if (!href) return '';
  const url = new URL(href);
  const host = url.hostname.replace(/^www\./i, '');
  const label = LABELS.find(([pattern]) => pattern.test(host));
  if (label) return label[1];
  const path = url.pathname.replace(/\/+$/, '');
  const text = `${host}${path}`;
  return text.length <= MAX_URL_TEXT ? text : host;
};

/** { text, href } for the CV, or null when empty / invalid / temporary. */
export const cvLink = (value) => {
  const href = toHref(value);
  if (!href || isTemporaryUrl(href)) return null;
  return { text: displayUrl(href), href };
};
