import { supabase } from '../supabase/client';
import { getCvProfile } from '../supabase/cvApi';
import { getProfile } from '../supabase/profileApi';
import { parseTags, plainText } from '../utils/projectUtils';
import { hashString } from './cvHash';
import { selectItems } from './cvModel';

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
 * The "candidate" block of every request, built from the CV tab (or a CV
 * variant, which overrides headline / target role / summary) and the skills
 * shown in the CV. Nothing here is specific to one person.
 */
export async function getCandidateContext(variant = null) {
  const [cv, skillsResult] = await Promise.all([getCvProfile().catch(() => null), supabase.from('skills').select('name, show_in_cv').order('order', { ascending: true })]);
  const skills = (skillsResult.data || []).filter((skill) => skill.show_in_cv !== false).map((skill) => skill.name);
  return {
    cv_language: cv?.cv_language === 'id' ? 'id' : 'en',
    candidate: {
      headline: variant?.headline || cv?.headline || '',
      target_role: variant?.target_role || cv?.target_role || '',
      summary: variant?.summary || cv?.summary || '',
      location: cv?.location || '',
      skills,
    },
  };
}

export const projectRequest = (project, context) => ({
  type: 'project',
  ...context,
  item: {
    title: project.cv_title || project.title || '',
    role: project.role || '',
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

/** Identifies the exact input of an AI request (cache key). */
export const requestHash = (request) => hashString(JSON.stringify(request));

/** What goes into the cv_ai column next to the AI text. */
export const aiRecord = (request, result) => ({
  input_hash: requestHash(request),
  summary: result.summary || '',
  bullets: result.bullets || [],
  generated_at: new Date().toISOString(),
});

const sameList = (a, b) => a.length === b.length && a.every((item, index) => item.trim() === String(b[index] || '').trim());

/**
 * State of an item's CV text:
 * - 'empty'  : no CV text yet
 * - 'ai'     : exactly what the AI last wrote
 * - 'edited' : changed by hand after the AI wrote it (never overwritten in bulk)
 * - 'legacy' : CV text from before the AI cache existed (origin unknown)
 */
export const cvTextState = (row) => {
  const bullets = toBulletList(row.cv_bullets);
  if (!bullets.length) return 'empty';
  const ai = row.cv_ai;
  if (!ai || !Array.isArray(ai.bullets)) return 'legacy';
  const summaryChanged = 'cv_summary' in row && (row.cv_summary || '').trim() !== (ai.summary || '').trim();
  return sameList(bullets, ai.bullets) && !summaryChanged ? 'ai' : 'edited';
};

/**
 * Writes CV text for the projects / experiences of a variant (or everything
 * marked "show in CV"), one AI call per item.
 * - Items edited by hand are never overwritten.
 * - Items whose input did not change since the last AI run are skipped (cache),
 *   unless force = true.
 * - CV text from before the cache existed is only rewritten with force = true.
 */
export async function generateAllCvText({ accessToken, variant = null, force = false, onProgress = () => {} }) {
  const context = await getCandidateContext(variant);
  const [projects, experiences] = await Promise.all([supabase.from('projects').select('*'), supabase.from('experiences').select('*')]);
  if (projects.error) throw projects.error;
  if (experiences.error) throw experiences.error;

  const selected = selectItems({ projects: projects.data, experiences: experiences.data, variant });
  const skipped = { edited: [], unchanged: 0, legacy: 0 };

  const jobs = [
    ...selected.projects.map((row) => ({ table: 'projects', row, label: row.cv_title || row.title, request: projectRequest(row, context) })),
    ...selected.experiences.map((row) => ({ table: 'experiences', row, label: row.title, request: experienceRequest(row, context) })),
  ].filter((job) => {
    const state = cvTextState(job.row);
    if (state === 'edited') {
      skipped.edited.push(job.label);
      return false;
    }
    if (state === 'legacy' && !force) {
      skipped.legacy += 1;
      return false;
    }
    if (state === 'ai' && !force && job.row.cv_ai?.input_hash === requestHash(job.request)) {
      skipped.unchanged += 1;
      return false;
    }
    return true;
  });

  const failed = [];
  for (let index = 0; index < jobs.length; index += 1) {
    const job = jobs[index];
    onProgress({ done: index, total: jobs.length, current: job.label });
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await generateCvText(job.request, accessToken);
      const record = aiRecord(job.request, result);
      const patch =
        job.table === 'projects'
          ? { cv_summary: result.summary || null, cv_bullets: result.bullets, cv_ai: record }
          : { cv_bullets: result.bullets, cv_ai: record };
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
  return { total: jobs.length, failed, skipped };
}
