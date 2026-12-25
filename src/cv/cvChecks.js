import { parseTags, plainText } from '../utils/projectUtils';
import { KNOWN_TOOLS, suggestSkillsFromTags } from './cvSkills';
import { MAX_CV_EXPERIENCES, MAX_CV_PROJECTS, MAX_CV_TITLE_LENGTH, projectCvTitle, storedBullets } from './cvModel';

/**
 * Quality checks for the admin CV preview. Nothing here changes the CV; it only
 * lists what to fix. Each warning: { level: 'error' | 'warn' | 'info', message }.
 */

const CLICHES = [
  'enterprise-grade',
  'enterprise grade',
  'high-performance',
  'high performance',
  'cutting-edge',
  'state-of-the-art',
  'world-class',
  'best-in-class',
  'seamless',
  'robust',
  'various',
  'ensure smooth',
  'ensured smooth',
  'ensuring smooth',
  'smooth execution',
  'engaging content',
  'enhance user engagement',
  'user-friendly',
  'optimal viewing',
  'modern technologies',
  'modern web technologies',
  'professional tools',
  'professional production tools',
  'maintainability and scalability',
  'responsible for',
  'hard-working',
  'passionate',
  'team player',
  'meet project deadlines',
  'to meet deadlines',
  'berbagai',
  'dan lain-lain',
  'bertanggung jawab atas',
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Word-boundary match that also works for names like "C#", "C++", ".NET", "Next.js". */
const containsTerm = (text, term) => new RegExp(`(^|[^A-Za-z0-9])${escapeRegex(term)}(?![A-Za-z0-9#+])`, 'i').test(text);

// Very short aliases ("ts", "ae", "pr", "go", "c") match normal words too often.
const usableAlias = (alias) => alias.length > 2 || /[#+.]/.test(alias) || /^[A-Z]{2}$/.test(alias);

/** Tools named in the CV text that do not appear anywhere in the item's own data. */
export const unknownTools = (cvText, sourceText) => {
  const found = [];
  KNOWN_TOOLS.forEach(({ name, aliases }) => {
    const candidates = aliases.filter(usableAlias);
    const inCv = candidates.some((alias) => containsTerm(cvText, alias));
    if (!inCv) return;
    const inSource = aliases.some((alias) => containsTerm(sourceText, alias));
    if (!inSource) found.push(name);
  });
  return found;
};

export const findCliches = (text) => {
  const lower = String(text || '').toLowerCase();
  return CLICHES.filter((phrase) => lower.includes(phrase));
};

const STOP = new Set(
  'the a an and or for to of in on with by at from into via using use used as is are was were be this that these those its their his her our your during across event events team'.split(
    ' '
  )
);

const words = (text) =>
  new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9#+ ]+/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP.has(word))
  );

export const similarity = (a, b) => {
  const wa = words(a);
  const wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let shared = 0;
  wa.forEach((word) => {
    if (wb.has(word)) shared += 1;
  });
  return shared / (wa.size + wb.size - shared);
};

const SIMILAR_THRESHOLD = 0.5;

const itemSource = (row, kind) =>
  kind === 'project'
    ? [row.title, row.cv_title, row.role, row.description, row.role_notes, parseTags(row.tags).join(', ')].map((value) => plainText(value || '')).join('\n')
    : [row.title, row.company, row.description].map((value) => plainText(value || '')).join('\n');

/**
 * @param cv     result of buildCv()
 * @param skills all skill rows (for suggestions)
 * @param pages  rendered PDF page count (optional)
 */
export function checkCv(cv, { skills = [], pages = null } = {}) {
  const warnings = [];
  const add = (level, message) => warnings.push({ level, message });

  if (pages && pages > 1) add('error', `The CV is ${pages} pages. Aim for 1 page: hide items or shorten bullets (nothing is cut automatically).`);

  const { projects, experiences } = cv.selected;
  if (experiences.length > MAX_CV_EXPERIENCES) add('warn', `${experiences.length} experiences are shown. Keep at most ${MAX_CV_EXPERIENCES} (use a CV variant to choose).`);
  if (projects.length > MAX_CV_PROJECTS) add('warn', `${projects.length} projects are shown. Keep at most ${MAX_CV_PROJECTS} (use a CV variant to choose).`);

  cv.dropped.links.forEach(({ where, url }) => add('warn', `${where}: temporary link left out of the CV (${url}). Use a permanent URL.`));
  cv.dropped.skills.forEach((name) => add('warn', `Skill "${name}" looks like a job title and is left out of the CV. Replace it with real skills (e.g. React, Figma).`));
  if (!cv.sections.some((section) => section.id === 'education')) add('info', 'No education in the CV. Add your school or university in the Education tab.');

  const rows = [
    ...projects.map((row) => ({ row, kind: 'project', label: projectCvTitle(row) })),
    ...experiences.map((row) => ({ row, kind: 'experience', label: `${row.title}${row.company ? ` (${row.company})` : ''}` })),
  ];

  const allBullets = [];
  rows.forEach(({ row, kind, label }) => {
    const bullets = storedBullets(row.cv_bullets);
    const cvText = [row.cv_summary || '', ...bullets].join('\n');

    if (kind === 'project' && label.length > MAX_CV_TITLE_LENGTH) {
      add('warn', `Project title is ${label.length} characters: "${label}". Add a short CV title (max ~${MAX_CV_TITLE_LENGTH}).`);
    }
    if (!bullets.length) add('info', `${label}: no CV text yet. Write it with AI or by hand.`);
    else if (bullets.length < 2) add('info', `${label}: only ${bullets.length} bullet. Add details (what you built, tools, results) for a stronger entry.`);

    const cliches = findCliches(cvText);
    if (cliches.length) add('warn', `${label}: cliché wording (${cliches.map((item) => `"${item}"`).join(', ')}).`);

    const tools = unknownTools(cvText, itemSource(row, kind));
    if (tools.length) add('error', `${label}: mentions ${tools.join(', ')}, which is not in the item's data. Check it is true or remove it.`);

    bullets.forEach((bullet) => allBullets.push({ label, bullet }));
  });

  // Near-duplicate bullets across different items (e.g. two similar events).
  const reported = new Set();
  for (let i = 0; i < allBullets.length; i += 1) {
    for (let j = i + 1; j < allBullets.length; j += 1) {
      const a = allBullets[i];
      const b = allBullets[j];
      if (a.label === b.label) continue;
      const pair = [a.label, b.label].sort().join(' / ');
      if (reported.has(pair)) continue;
      if (similarity(a.bullet, b.bullet) >= SIMILAR_THRESHOLD) {
        reported.add(pair);
        add('warn', `${a.label} and ${b.label} have almost the same bullet ("${a.bullet}"). Merge the entries or make each one specific.`);
      }
    }
  }

  const suggestions = suggestSkillsFromTags(
    projects.map((row) => ({ tags: parseTags(row.tags) })),
    skills.filter((skill) => skill.show_in_cv !== false)
  );

  const order = { error: 0, warn: 1, info: 2 };
  warnings.sort((a, b) => order[a.level] - order[b.level]);
  return { warnings, suggestions };
}
