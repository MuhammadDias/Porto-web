import { supabase } from '../supabase/client';
import { getCvProfile } from '../supabase/cvApi';
import { getProfile } from '../supabase/profileApi';
import { parseTags, plainText } from '../utils/projectUtils';

// Dev: the Express server on :5000. Production: same origin (/api via Nginx).
const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : '')).replace(/\/$/, '');

/** Bullets are stored as a JSON array; older rows may hold a string. */
export const toBulletList = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return toBulletList(parsed);
    } catch (error) {
      return value.split('\n').map((line) => line.trim()).filter(Boolean);
    }
  }
  return [];
};

/**
 * The "candidate" block of every request, built from the CV tab and the skills
 * that are shown in the CV. Nothing here is specific to one person.
 */
export async function getCandidateContext() {
  const [cv, skillsResult] = await Promise.all([getCvProfile().catch(() => null), supabase.from('skills').select('name, show_in_cv').order('order', { ascending: true })]);
  const skills = (skillsResult.data || []).filter((skill) => skill.show_in_cv !== false).map((skill) => skill.name);
  return {
    cv_language: cv?.cv_language === 'id' ? 'id' : 'en',
    candidate: {
      headline: cv?.headline || '',
      target_role: cv?.target_role || '',
      summary: cv?.summary || '',
      location: cv?.location || '',
      skills,
    },
  };
}

export const projectRequest = (project, context) => ({
  type: 'project',
  ...context,
  item: {
    title: project.title || '',
    tags: parseTags(project.tags),
    description: plainText(project.description).slice(0, 4000),
    role_notes: project.role_notes || '',
  },
});

export const experienceRequest = (experience, context) => ({
  type: 'experience',
  ...context,
  item: {
    title: experience.title || '',
    organization: experience.company || '',
    start_date: experience.start_date || null,
    end_date: experience.current ? null : experience.end_date || null,
    current: Boolean(experience.current),
    description: plainText(experience.description).slice(0, 4000),
  },
});

/** profile_summary: the candidate's own summary is passed as candidate.summary. */
export async function profileSummaryRequest(context, overrides = {}) {
  const [profile, experiences, education] = await Promise.all([
    getProfile().catch(() => null),
    supabase.from('experiences').select('title, company, show_in_cv, current, start_date').order('start_date', { ascending: false }),
    supabase.from('education').select('degree, field, institution, show_in_cv'),
  ]);
  const visible = (rows) => (rows || []).filter((row) => row.show_in_cv !== false);

  return {
    type: 'profile_summary',
    cv_language: overrides.cv_language || context.cv_language,
    candidate: { ...context.candidate, ...overrides.candidate },
    item: {
      bio: plainText(profile?.bio || ''),
      recent_titles: visible(experiences.data)
        .slice(0, 4)
        .map((row) => [row.title, row.company].filter(Boolean).join(' at ')),
      education: visible(education.data)
        .slice(0, 3)
        .map((row) => [[row.degree, row.field].filter(Boolean).join(' '), row.institution].filter(Boolean).join(', ')),
    },
  };
}

export async function generateCvText(request, accessToken) {
  const res = await fetch(`${API_BASE_URL}/api/generate-cv-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify(request),
  }).catch(() => {
    throw new Error('Cannot reach the AI server');
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return { summary: data.summary || '', bullets: Array.isArray(data.bullets) ? data.bullets : [] };
}

/**
 * Fills in CV text for every project / experience that is shown in the CV.
 * onlyMissing = true skips items that already have AI text (so edits are kept).
 */
export async function generateAllCvText({ accessToken, onlyMissing = true, onProgress = () => {} }) {
  const context = await getCandidateContext();
  const [projects, experiences] = await Promise.all([supabase.from('projects').select('*'), supabase.from('experiences').select('*')]);
  if (projects.error) throw projects.error;
  if (experiences.error) throw experiences.error;

  const jobs = [
    ...projects.data.map((row) => ({ table: 'projects', row, label: row.title, request: projectRequest(row, context) })),
    ...experiences.data.map((row) => ({ table: 'experiences', row, label: row.title, request: experienceRequest(row, context) })),
  ].filter(({ row }) => row.show_in_cv !== false && (!onlyMissing || toBulletList(row.cv_bullets).length === 0));

  const failed = [];
  for (let index = 0; index < jobs.length; index += 1) {
    const job = jobs[index];
    onProgress({ done: index, total: jobs.length, current: job.label });
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await generateCvText(job.request, accessToken);
      const patch = job.table === 'projects' ? { cv_summary: result.summary || null, cv_bullets: result.bullets } : { cv_bullets: result.bullets };
      // eslint-disable-next-line no-await-in-loop
      const { error } = await supabase.from(job.table).update(patch).eq('id', job.row.id);
      if (error) throw error;
    } catch (error) {
      failed.push({ label: job.label, message: error.message });
      // Stop early when every next item would fail the same way (rate limit, auth,
      // server config, or a database that has not been migrated yet).
      if (/too many|login|expired|not allowed|configured|reach the ai server|schema cache|does not exist|permission denied/i.test(error.message)) break;
    }
  }
  onProgress({ done: jobs.length, total: jobs.length, current: null });
  return { total: jobs.length, failed };
}
