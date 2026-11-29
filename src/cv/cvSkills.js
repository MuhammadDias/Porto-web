/**
 * Skill / tag normalisation for the CV:
 * - canonical spelling ("nextjs" -> "Next.js", "PHOTOSHOP" -> "Adobe Photoshop")
 * - grouping into CV categories (Languages & Frameworks, Design Tools, ...)
 * - spotting job titles that were entered as skills ("FrontEnd Developer")
 */

export const SKILL_GROUPS = ['languages', 'ai_data', 'design', 'video', 'tools', 'other'];

const GROUP_LABELS = {
  en: {
    languages: 'Languages & Frameworks',
    ai_data: 'AI & Data',
    design: 'Design Tools',
    video: 'Video & Motion',
    tools: 'Tools & Platforms',
    other: 'Other',
  },
  id: {
    languages: 'Bahasa & Framework',
    ai_data: 'AI & Data',
    design: 'Tools Desain',
    video: 'Video & Motion',
    tools: 'Tools & Platform',
    other: 'Lainnya',
  },
};

export const skillGroupLabel = (group, lang = 'en') => (GROUP_LABELS[lang] || GROUP_LABELS.en)[group] || GROUP_LABELS.en.other;

/** [canonical name, group, ...aliases] (aliases are matched case-insensitively, ignoring spaces, dots and dashes). */
const DICTIONARY = [
  // Languages & frameworks
  ['HTML', 'languages', 'html5'],
  ['CSS', 'languages', 'css3'],
  ['JavaScript', 'languages', 'js', 'javascript es6', 'es6'],
  ['TypeScript', 'languages', 'ts'],
  ['React', 'languages', 'reactjs', 'react js', 'react.js'],
  ['React Native', 'languages', 'reactnative'],
  ['Next.js', 'languages', 'nextjs', 'next'],
  ['Vue.js', 'languages', 'vue', 'vuejs'],
  ['Nuxt', 'languages', 'nuxtjs'],
  ['Angular', 'languages', 'angularjs'],
  ['Svelte', 'languages', 'sveltekit'],
  ['Vite', 'languages', 'vitejs'],
  ['Tailwind CSS', 'languages', 'tailwind', 'tailwindcss'],
  ['Bootstrap', 'languages', 'bootstrap5', 'bootstrap 5'],
  ['Sass', 'languages', 'scss'],
  ['jQuery', 'languages', 'jquery'],
  ['Three.js', 'languages', 'threejs', 'react three fiber', 'r3f'],
  ['Node.js', 'languages', 'nodejs', 'node'],
  ['Express', 'languages', 'expressjs', 'express.js'],
  ['NestJS', 'languages', 'nest', 'nestjs'],
  ['PHP', 'languages'],
  ['Laravel', 'languages'],
  ['CodeIgniter', 'languages', 'ci4', 'codeigniter4'],
  ['Python', 'languages', 'py'],
  ['FastAPI', 'languages', 'fast api'],
  ['Flask', 'languages'],
  ['Django', 'languages'],
  ['Java', 'languages'],
  ['Kotlin', 'languages'],
  ['Swift', 'languages'],
  ['Dart', 'languages'],
  ['Flutter', 'languages'],
  ['C', 'languages'],
  ['C++', 'languages', 'cpp'],
  ['C#', 'languages', 'csharp', 'c sharp'],
  ['.NET', 'languages', 'dotnet', 'asp.net', 'aspnet'],
  ['Go', 'languages', 'golang'],
  ['Rust', 'languages'],
  ['Solidity', 'languages'],
  ['SQL', 'languages'],
  ['GraphQL', 'languages'],
  // AI & data
  ['TensorFlow', 'ai_data', 'tensorflow'],
  ['Keras', 'ai_data'],
  ['PyTorch', 'ai_data', 'torch'],
  ['scikit-learn', 'ai_data', 'sklearn', 'scikit learn'],
  ['OpenCV', 'ai_data', 'open cv', 'cv2'],
  ['PaddleOCR', 'ai_data', 'paddle ocr'],
  ['Tesseract OCR', 'ai_data', 'tesseract'],
  ['MediaPipe', 'ai_data', 'media pipe'],
  ['InsightFace', 'ai_data', 'insight face'],
  ['YOLO', 'ai_data', 'yolov8', 'yolov5'],
  ['Pandas', 'ai_data'],
  ['NumPy', 'ai_data', 'numpy'],
  ['Jupyter', 'ai_data', 'jupyter notebook'],
  ['CUDA', 'ai_data', 'nvidia cuda'],
  ['LangChain', 'ai_data', 'lang chain'],
  ['Hugging Face', 'ai_data', 'huggingface'],
  ['OpenAI API', 'ai_data', 'openai'],
  ['Machine Learning', 'ai_data', 'ml'],
  ['Deep Learning', 'ai_data'],
  ['Computer Vision', 'ai_data'],
  ['OCR', 'ai_data', 'optical character recognition'],
  ['LLM', 'ai_data', 'large language model', 'large language models', 'llms'],
  ['Face Recognition', 'ai_data', 'facial recognition'],
  ['Power BI', 'ai_data', 'powerbi'],
  ['Tableau', 'ai_data'],
  // Design
  ['Figma', 'design'],
  ['Adobe Photoshop', 'design', 'photoshop', 'ps'],
  ['Adobe Illustrator', 'design', 'illustrator', 'ai illustrator'],
  ['Adobe InDesign', 'design', 'indesign'],
  ['Adobe XD', 'design', 'xd'],
  ['Adobe Lightroom', 'design', 'lightroom'],
  ['Canva', 'design'],
  ['CorelDRAW', 'design', 'corel', 'corel draw'],
  ['Blender', 'design'],
  ['SketchUp', 'design', 'sketch up'],
  ['UI/UX Design', 'design', 'ui/ux', 'uiux', 'ui ux', 'ui/ux design', 'ux/ui', 'ui design', 'ux design'],
  ['Graphic Design', 'design', 'graphic', 'graphics', 'graphic designer'],
  ['Branding', 'design', 'brand identity'],
  ['Typography', 'design'],
  ['Prototyping', 'design'],
  // Video & motion
  ['Adobe Premiere Pro', 'video', 'premiere', 'premiere pro', 'pr'],
  ['Adobe After Effects', 'video', 'after effects', 'aftereffects', 'ae'],
  ['DaVinci Resolve', 'video', 'davinci', 'davinci resolve'],
  ['CapCut', 'video', 'cap cut'],
  ['Final Cut Pro', 'video', 'final cut'],
  ['OBS Studio', 'video', 'obs'],
  ['vMix', 'video', 'vmix'],
  ['Motion Graphics', 'video', 'motion graphic', 'motion design', 'motion-graphic'],
  ['Video Editing', 'video', 'video editor', 'editing video'],
  ['Videography', 'video'],
  ['Live Streaming', 'video', 'livestream', 'live stream', 'broadcast', 'broadcasting'],
  ['Photography', 'video'],
  // Tools & platforms
  ['Git', 'tools'],
  ['GitHub', 'tools'],
  ['GitLab', 'tools'],
  ['Docker', 'tools'],
  ['Linux', 'tools', 'ubuntu'],
  ['Nginx', 'tools'],
  ['Vercel', 'tools'],
  ['Netlify', 'tools'],
  ['Firebase', 'tools'],
  ['Supabase', 'tools'],
  ['MySQL', 'tools'],
  ['PostgreSQL', 'tools', 'postgres', 'postgre'],
  ['MongoDB', 'tools', 'mongo'],
  ['SQLite', 'tools'],
  ['Redis', 'tools'],
  ['AWS', 'tools', 'amazon web services'],
  ['Google Cloud', 'tools', 'gcp'],
  ['Postman', 'tools'],
  ['REST API', 'tools', 'rest', 'restful api', 'api'],
  ['WordPress', 'tools', 'wp'],
  ['Arduino', 'tools'],
  ['Blockchain', 'tools'],
  ['Microsoft Office', 'tools', 'ms office', 'office'],
  ['Microsoft Excel', 'tools', 'excel', 'ms excel'],
  ['Notion', 'tools'],
  ['Trello', 'tools'],
  ['Jira', 'tools'],
];

const keyOf = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[\s.\-_]+/g, '')
    .trim();

const LOOKUP = new Map();
DICTIONARY.forEach(([name, group, ...aliases]) => {
  const entry = { name, group };
  [name, ...aliases].forEach((alias) => {
    const key = keyOf(alias);
    if (key && !LOOKUP.has(key)) LOOKUP.set(key, entry);
  });
});

/** Known skill entry for a raw name, or null. */
export const lookupSkill = (raw) => LOOKUP.get(keyOf(raw)) || null;

// Concepts / disciplines, not concrete tools: the AI may legitimately paraphrase these.
const CONCEPTS = new Set([
  'Machine Learning',
  'Deep Learning',
  'Computer Vision',
  'OCR',
  'LLM',
  'Face Recognition',
  'UI/UX Design',
  'Graphic Design',
  'Branding',
  'Typography',
  'Prototyping',
  'Motion Graphics',
  'Video Editing',
  'Videography',
  'Live Streaming',
  'Photography',
  'REST API',
  'Blockchain',
  'SQL',
]);

// Aliases that are also ordinary English words.
const AMBIGUOUS_ALIASES = new Set(['next', 'node', 'rest', 'api', 'express', 'office', 'excel', 'swift', 'rust', 'go', 'notion', 'graphic', 'graphics']);

/** Concrete tools/technologies with the aliases that are safe to search for in free text. */
export const KNOWN_TOOLS = DICTIONARY.filter(([name]) => !CONCEPTS.has(name)).map(([name, , ...aliases]) => ({
  name,
  aliases: [name, ...aliases].filter((alias) => !AMBIGUOUS_ALIASES.has(alias.toLowerCase())),
}));

/** "BLOCKCHAIN" -> "Blockchain", "web development" stays, short acronyms ("AI", "UI") stay upper case. */
const tidyCase = (value) => {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length > 4 && letters === letters.toUpperCase()) {
    return text
      .toLowerCase()
      .split(' ')
      .map((word) => (word.length <= 2 ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
      .join(' ');
  }
  return text;
};

/** Canonical spelling for a skill or tag. */
export const normalizeSkillName = (raw) => {
  const known = lookupSkill(raw);
  return known ? known.name : tidyCase(raw);
};

const LEGACY_CATEGORY_GROUP = {
  frontend: 'languages',
  backend: 'languages',
  languages: 'languages',
  design: 'design',
  'graphic-design': 'design',
  'graphic design': 'design',
  'ui-ux': 'design',
  'motion-graphic': 'video',
  'motion graphic': 'video',
  videography: 'video',
  video: 'video',
  tools: 'tools',
  'ai-data': 'ai_data',
  ai: 'ai_data',
};

/** CV group for a skill: by known name first, then by the stored category. */
export const skillGroup = (name, category) => {
  const known = lookupSkill(name);
  if (known) return known.group;
  const cat = String(category || '')
    .trim()
    .toLowerCase();
  return LEGACY_CATEGORY_GROUP[cat] || LEGACY_CATEGORY_GROUP[cat.replace(/[\s_]+/g, '-')] || 'other';
};

const ROLE_WORDS = /\b(developer|engineer|designer|programmer|specialist|manager|analyst|intern|consultant|administrator|architect|editor|videographer|photographer|staff|lead|head)\b/i;
const ROLE_ONLY = /^(front[\s-]?end|back[\s-]?end|full[\s-]?stack)( (developer|dev|engineer))?$/i;

/** Job titles typed in as a skill or tag: "FrontEnd Developer", "Fullstack", "Back End". */
export const isRoleLike = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return false;
  if (lookupSkill(text) && !/graphic designer/i.test(text)) return false;
  return ROLE_ONLY.test(text) || ROLE_WORDS.test(text);
};

/** Project tags for the CV: canonical spelling, no job titles, no duplicates. */
export const tidyTags = (tags, max = 5) => {
  const seen = new Set();
  const out = [];
  (tags || []).forEach((tag) => {
    if (isRoleLike(tag)) return;
    const name = normalizeSkillName(tag);
    const key = keyOf(name);
    if (!name || seen.has(key)) return;
    seen.add(key);
    out.push(name);
  });
  // Drop a tag that only repeats part of another one ("design" next to "Graphic Design").
  const lower = out.map((tag) => tag.toLowerCase());
  return out.filter((tag, index) => !lower.some((other, j) => j !== index && other.length > lower[index].length && other.split(/\s+/).includes(lower[index]))).slice(0, max);
};

/**
 * Skills worth adding to the CV, taken from the tags of the projects in the CV:
 * only recognised tools/technologies, minus the ones already listed.
 */
export const suggestSkillsFromTags = (projects, existingSkills) => {
  const have = new Set((existingSkills || []).map((skill) => keyOf(normalizeSkillName(skill.name || skill))));
  const counts = new Map();
  (projects || []).forEach((project) => {
    (project.tags || []).forEach((tag) => {
      const known = lookupSkill(tag);
      if (!known) return;
      const key = keyOf(known.name);
      if (have.has(key)) return;
      const entry = counts.get(key) || { name: known.name, group: known.group, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    });
  });
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

/** Portfolio skill category (used by the website tabs) for a CV group. */
export const siteCategoryForGroup = (group) => ({ languages: 'frontend', ai_data: 'backend', design: 'design', video: 'design', tools: 'tools' }[group] || 'tools');
