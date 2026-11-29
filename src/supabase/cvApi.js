import { supabase } from './client';
import { getProfile } from './profileApi';

/** Single-row table holding CV-only data (contact, headline, summary, languages). */
export const getCvProfile = async () => {
  const { data, error } = await supabase.from('cv_profile').select('*').limit(1).maybeSingle();
  if (error) throw error;
  return data;
};

export const saveCvProfile = async (values) => {
  const payload = { ...values, updated_at: new Date().toISOString() };
  delete payload.id;

  const { data: row, error: fetchError } = await supabase.from('cv_profile').select('id').limit(1).maybeSingle();
  if (fetchError) throw fetchError;

  const { error } = row
    ? await supabase.from('cv_profile').update(payload).eq('id', row.id)
    : await supabase.from('cv_profile').insert([payload]);
  if (error) throw error;
};

const visible = (rows) => (rows || []).filter((row) => row.show_in_cv !== false);

const byPeriodDesc = (a, b) => {
  // Current roles first, then by most recent end/start date.
  if (a.current !== b.current) return a.current ? -1 : 1;
  const endA = a.end_date || a.start_date || '';
  const endB = b.end_date || b.start_date || '';
  if (endA !== endB) return endA < endB ? 1 : -1;
  return (a.start_date || '') < (b.start_date || '') ? 1 : -1;
};

/**
 * Everything the CV needs, already filtered by "show in CV". Any section whose
 * table is missing (migration not run yet) just comes back empty.
 */
export const getCvData = async () => {
  const [profile, cvProfile, projects, experiences, skills, education, certifications] = await Promise.allSettled([
    getProfile(),
    getCvProfile(),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('experiences').select('*'),
    supabase.from('skills').select('*').order('order', { ascending: true }),
    supabase.from('education').select('*'),
    supabase.from('certifications').select('*').order('issue_date', { ascending: false, nullsFirst: false }),
  ]);

  const value = (result) => (result.status === 'fulfilled' ? result.value : null);
  const rows = (result) => {
    const res = value(result);
    return res && !res.error ? res.data : [];
  };

  return {
    profile: value(profile),
    cvProfile: value(cvProfile),
    projects: visible(rows(projects)),
    experiences: visible(rows(experiences)).sort(byPeriodDesc),
    skills: visible(rows(skills)),
    education: visible(rows(education)).sort(byPeriodDesc),
    certifications: visible(rows(certifications)),
  };
};
