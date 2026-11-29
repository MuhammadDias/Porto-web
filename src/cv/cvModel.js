import { parseTags, plainText, splitBio } from '../utils/projectUtils';
import { cvLink, isTemporaryUrl } from './cvLinks';
import { isRoleLike, normalizeSkillName, SKILL_GROUPS, skillGroup, skillGroupLabel, tidyTags } from './cvSkills';

/**
 * Turns raw Supabase rows into one plain CV structure. The HTML preview, the
 * admin preview and the PDF all render from this, so they show the same content.
 */

export const MAX_CV_EXPERIENCES = 4;
export const MAX_CV_PROJECTS = 4;
export const MAX_CV_TITLE_LENGTH = 50;
export const MAX_CV_TAGS = 5;

const LABELS = {
  en: {
    summary: 'Summary',
    experience: 'Work Experience',
    projects: 'Projects',
    education: 'Education',
    certifications: 'Certifications',
    skills: 'Skills',
    languages: 'Languages',
    present: 'Present',
    expected: 'expected',
    gpa: 'GPA',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
  id: {
    summary: 'Ringkasan',
    experience: 'Pengalaman Kerja',
    projects: 'Proyek',
    education: 'Pendidikan',
    certifications: 'Sertifikasi',
    skills: 'Keahlian',
    languages: 'Bahasa',
    present: 'Sekarang',
    expected: 'perkiraan',
    gpa: 'IPK',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  },
};

export const cvLabels = (lang) => LABELS[lang === 'id' ? 'id' : 'en'];

const clean = (value) => plainText(value || '').trim();

const ym = (date) => {
  const [year, month] = String(date || '').split('-');
  return { year: year || '', month: Number(month) || 0 };
};

export const formatMonth = (date, labels) => {
  if (!date) return '';
  const { year, month } = ym(date);
  return labels.months[month - 1] ? `${labels.months[month - 1]} ${year}` : year;
};

/** "May 2024 – Present", "Jan 2024 – Mar 2024", or "May 2024" when start and end are the same month. */
export const formatPeriod = (start, end, current, labels) => {
  const from = formatMonth(start, labels);
  if (current) return from ? `${from} – ${labels.present}` : labels.present;
  const to = formatMonth(end, labels);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from || to;
};

/** Education shows years only: "2022 – 2026", "2022 – 2026 (expected)" while still studying. */
export const formatYears = (start, end, current, labels) => {
  const from = ym(start).year;
  const to = ym(end).year;
  if (current) return to ? `${from ? `${from} – ` : ''}${to} (${labels.expected})` : `${from}${from ? ' – ' : ''}${labels.present}`;
  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from || to;
};

/** Ongoing first, then newest start date first. */
export const byRecency = (a, b) => {
  const currentA = Boolean(a.current);
  const currentB = Boolean(b.current);
  if (currentA !== currentB) return currentA ? -1 : 1;
  const startA = a.start_date || '';
  const startB = b.start_date || '';
  if (startA !== startB) return startA < startB ? 1 : -1;
  return (b.end_date || '') > (a.end_date || '') ? 1 : -1;
};

/** Multi-line text becomes bullets; leading "-", "*" or "•" markers are stripped. */
const toBullets = (text) =>
  clean(text)
    .split('\n')
    .map((line) => line.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);

export const storedBullets = (value) => {
  if (Array.isArray(value)) return value.map((item) => clean(String(item))).filter(Boolean);
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      return storedBullets(JSON.parse(value));
    } catch (error) {
      return [];
    }
  }
  return [];
};

/**
 * Body of a project / experience entry. AI-written CV text wins; otherwise the
 * plain description is used (a single paragraph stays a paragraph).
 */
const entryBody = (cvSummary, cvBullets, description) => {
  const bullets = storedBullets(cvBullets);
  if (bullets.length) return { summary: clean(cvSummary), paragraph: '', bullets, fromAi: true };
  const lines = toBullets(description);
  return lines.length > 1 ? { summary: '', paragraph: '', bullets: lines, fromAi: false } : { summary: '', paragraph: lines[0] || '', bullets: [], fromAi: false };
};

const visible = (rows) => (rows || []).filter((row) => row.show_in_cv !== false);

const pickByIds = (rows, ids) => {
  const byId = new Map((rows || []).map((row) => [row.id, row]));
  return (Array.isArray(ids) ? ids : []).map((id) => byId.get(id)).filter(Boolean);
};

/** Items of a variant (in the chosen order), or everything marked "show in CV". */
export const selectItems = ({ projects = [], experiences = [], variant = null }) => {
  if (variant) {
    return {
      projects: pickByIds(projects, variant.project_ids),
      experiences: pickByIds(experiences, variant.experience_ids).sort(byRecency),
    };
  }
  return { projects: visible(projects), experiences: visible(experiences).sort(byRecency) };
};

export const projectCvTitle = (project) => (project?.cv_title || project?.title || '').trim();

export function buildCv(
  { profile, cvProfile, variant = null, projects = [], experiences = [], skills = [], education = [], certifications = [] },
  { includePhone = true } = {}
) {
  const cv = cvProfile || {};
  const lang = cv.cv_language === 'id' ? 'id' : 'en';
  const labels = LABELS[lang];
  const bio = splitBio(profile?.bio);
  const dropped = { links: [], skills: [] };

  const link = (value, where) => {
    if (value && isTemporaryUrl(value)) {
      dropped.links.push({ where, url: String(value).trim() });
      return null;
    }
    return cvLink(value);
  };

  const phone = includePhone ? (cv.phone || '').trim() : '';
  const contact = [
    cv.email && { text: cv.email.trim(), href: `mailto:${cv.email.trim()}` },
    phone && { text: phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` },
    cv.location && { text: cv.location.trim() },
    link(cv.linkedin, 'LinkedIn'),
    link(cv.github, 'GitHub'),
    link(cv.website, 'Website'),
  ].filter(Boolean);

  const selected = selectItems({ projects, experiences, variant });

  // Skills: canonical names, grouped, job titles left out.
  const groups = new Map();
  visible(skills).forEach((skill) => {
    const raw = (skill.name || '').trim();
    if (!raw) return;
    if (isRoleLike(raw)) {
      dropped.skills.push(raw);
      return;
    }
    const name = normalizeSkillName(raw);
    const group = skillGroup(raw, skill.category);
    if (!groups.has(group)) groups.set(group, []);
    const items = groups.get(group);
    if (!items.some((item) => item.toLowerCase() === name.toLowerCase())) items.push(name);
  });
  const skillLines = SKILL_GROUPS.filter((group) => groups.get(group)?.length).map((group) => ({ label: skillGroupLabel(group, lang), text: groups.get(group).join(', ') }));

  const languages = (Array.isArray(cv.languages) ? cv.languages : [])
    .filter((item) => item && item.name)
    .map((item) => (item.level ? `${item.name} (${item.level})` : item.name));

  const summarySection = { id: 'summary', title: labels.summary, paragraph: clean(variant?.summary || cv.summary || bio.description) };

  const educationSection = {
    id: 'education',
    title: labels.education,
    entries: visible(education)
      .sort(byRecency)
      .map((edu) => ({
        id: edu.id,
        title: edu.institution,
        subtitle: [[edu.degree, edu.field].filter(Boolean).join(', '), edu.gpa && `${labels.gpa} ${edu.gpa}`].filter(Boolean).join(' · '),
        period: formatYears(edu.start_date, edu.end_date, edu.current, labels),
        ...entryBody('', null, edu.description),
      })),
  };

  const experienceSection = {
    id: 'experience',
    title: labels.experience,
    entries: selected.experiences.map((exp) => ({
      id: exp.id,
      kind: 'experience',
      title: exp.title,
      subtitle: exp.company,
      period: formatPeriod(exp.start_date, exp.end_date, exp.current, labels),
      ...entryBody('', exp.cv_bullets, exp.description),
    })),
  };

  const projectSection = {
    id: 'projects',
    title: labels.projects,
    entries: selected.projects.map((project) => {
      const tags = tidyTags(parseTags(project.tags), MAX_CV_TAGS);
      const role = (project.role || '').trim();
      const title = projectCvTitle(project);
      return {
        id: project.id,
        kind: 'project',
        title,
        subtitle: [role, tags.join(', ')].filter(Boolean).join(' | '),
        link: link(project.project_url, `Project "${title}"`) || link(project.code, `Project "${title}"`),
        ...entryBody(project.cv_summary, project.cv_bullets, project.description),
      };
    }),
  };

  const skillsSection = { id: 'skills', title: labels.skills, lines: skillLines };

  const certificationSection = {
    id: 'certifications',
    title: labels.certifications,
    entries: visible(certifications).map((cert) => ({
      id: cert.id,
      title: cert.name,
      subtitle: cert.issuer,
      period: formatMonth(cert.issue_date, labels),
      link: link(cert.credential_url, `Certification "${cert.name}"`),
      summary: '',
      paragraph: '',
      bullets: [],
    })),
  };

  const languagesSection = { id: 'languages', title: labels.languages, lines: languages.length ? [{ label: '', text: languages.join(', ') }] : [] };

  // Students / fresh graduates: education right after the summary.
  const educationFirst = cv.education_first !== false;
  const ordered = educationFirst
    ? [summarySection, educationSection, experienceSection, projectSection, skillsSection, certificationSection, languagesSection]
    : [summarySection, experienceSection, projectSection, educationSection, skillsSection, certificationSection, languagesSection];

  const sections = ordered.filter((section) => section.paragraph || section.entries?.length || section.lines?.length);

  const name = (cv.full_name || profile?.name || '').trim();

  return {
    lang,
    name,
    headline: (variant?.headline || cv.headline || bio.role || '').trim(),
    targetRole: (variant?.target_role || cv.target_role || '').trim(),
    variant: variant ? { id: variant.id, name: variant.name, slug: variant.slug } : null,
    contact,
    sections,
    dropped,
    selected,
    fileName: `CV-${(name || 'Portfolio').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}${variant?.slug ? `-${variant.slug}` : ''}.pdf`,
  };
}
