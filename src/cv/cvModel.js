import { parseTags, plainText, safeExternalUrl, splitBio } from '../utils/projectUtils';

/**
 * Turns raw Supabase rows into one plain CV structure. Both the HTML preview
 * and the PDF render from this, so they always show exactly the same content.
 */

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
    gpa: 'IPK',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  },
};

const SKILL_GROUPS = {
  en: { frontend: 'Frontend', backend: 'Backend', design: 'Design', tools: 'Tools' },
  id: { frontend: 'Frontend', backend: 'Backend', design: 'Desain', tools: 'Tools' },
};

const clean = (value) => plainText(value || '').trim();

/** "graphic-design" / "motion_graphic" -> "Graphic Design" / "Motion Graphic". */
const prettyLabel = (value) =>
  String(value || '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\p{Ll}/gu, (letter) => letter.toUpperCase());

// A long tag list under every project makes the CV noisy; keep the first few.
const MAX_CV_TAGS = 5;

const formatMonth = (date, labels) => {
  if (!date) return '';
  const [year, month] = String(date).split('-');
  const index = Number(month) - 1;
  return labels.months[index] ? `${labels.months[index]} ${year}` : year;
};

const formatPeriod = (start, end, current, labels) => {
  const from = formatMonth(start, labels);
  const to = current ? labels.present : formatMonth(end, labels);
  if (from && to) return `${from} – ${to}`;
  return from || to;
};

/** Multi-line text becomes bullets; leading "-", "*" or "•" markers are stripped. */
const toBullets = (text) =>
  clean(text)
    .split('\n')
    .map((line) => line.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);

const storedBullets = (value) => {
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
  if (bullets.length) return { summary: clean(cvSummary), paragraph: '', bullets };
  const lines = toBullets(description);
  return lines.length > 1 ? { summary: '', paragraph: '', bullets: lines } : { summary: '', paragraph: lines[0] || '', bullets: [] };
};

/** Display form for links: "https://www.github.com/me/" -> "github.com/me". */
const shortUrl = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

const linkItem = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const href = safeExternalUrl(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  return href ? { text: shortUrl(href), href } : null;
};

export function buildCv({ profile, cvProfile, projects = [], experiences = [], skills = [], education = [], certifications = [] }) {
  const cv = cvProfile || {};
  const lang = cv.cv_language === 'id' ? 'id' : 'en';
  const labels = LABELS[lang];
  const bio = splitBio(profile?.bio);

  const contact = [
    cv.email && { text: cv.email.trim(), href: `mailto:${cv.email.trim()}` },
    cv.phone && { text: cv.phone.trim(), href: `tel:${cv.phone.replace(/[^\d+]/g, '')}` },
    cv.location && { text: cv.location.trim() },
    linkItem(cv.linkedin),
    linkItem(cv.github),
    linkItem(cv.website),
  ].filter(Boolean);

  const skillGroups = [];
  skills.forEach((skill) => {
    const key = String(skill.category || 'other').toLowerCase();
    const label = SKILL_GROUPS[lang][key] || (key === 'other' ? '' : prettyLabel(skill.category));
    let group = skillGroups.find((item) => item.key === key);
    if (!group) {
      group = { key, label, items: [] };
      skillGroups.push(group);
    }
    if (skill.name && !group.items.includes(skill.name.trim())) group.items.push(skill.name.trim());
  });

  const languages = (Array.isArray(cv.languages) ? cv.languages : [])
    .filter((item) => item && item.name)
    .map((item) => (item.level ? `${item.name} (${item.level})` : item.name));

  const sections = [
    {
      id: 'summary',
      title: labels.summary,
      paragraph: clean(cv.summary || bio.description),
    },
    {
      id: 'experience',
      title: labels.experience,
      entries: experiences.map((exp) => ({
        id: exp.id,
        title: exp.title,
        subtitle: exp.company,
        period: formatPeriod(exp.start_date, exp.end_date, exp.current, labels),
        ...entryBody('', exp.cv_bullets, exp.description),
      })),
    },
    {
      id: 'projects',
      title: labels.projects,
      entries: projects.map((project) => {
        const tags = parseTags(project.tags).slice(0, MAX_CV_TAGS);
        const link = linkItem(project.project_url) || linkItem(project.code);
        return {
          id: project.id,
          title: project.title,
          subtitle: tags.join(', '),
          link,
          ...entryBody(project.cv_summary, project.cv_bullets, project.description),
        };
      }),
    },
    {
      id: 'education',
      title: labels.education,
      entries: education.map((edu) => ({
        id: edu.id,
        title: edu.institution,
        subtitle: [[edu.degree, edu.field].filter(Boolean).join(', '), edu.gpa && `${labels.gpa} ${edu.gpa}`].filter(Boolean).join(' · '),
        period: formatPeriod(edu.start_date, edu.end_date, edu.current, labels),
        ...entryBody('', null, edu.description),
      })),
    },
    {
      id: 'certifications',
      title: labels.certifications,
      entries: certifications.map((cert) => ({
        id: cert.id,
        title: cert.name,
        subtitle: cert.issuer,
        period: formatMonth(cert.issue_date, labels),
        link: linkItem(cert.credential_url),
        summary: '',
        paragraph: '',
        bullets: [],
      })),
    },
    {
      id: 'skills',
      title: labels.skills,
      lines: skillGroups.filter((group) => group.items.length).map((group) => ({ label: group.label, text: group.items.join(', ') })),
    },
    {
      id: 'languages',
      title: labels.languages,
      lines: languages.length ? [{ label: '', text: languages.join(', ') }] : [],
    },
  ].filter((section) => section.paragraph || section.entries?.length || section.lines?.length);

  const name = (cv.full_name || profile?.name || '').trim();

  return {
    lang,
    name,
    headline: (cv.headline || bio.role || '').trim(),
    contact,
    sections,
    fileName: `CV-${(name || 'Portfolio').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.pdf`,
  };
}
