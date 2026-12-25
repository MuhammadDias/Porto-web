import { supabase } from './client';
import { getProfile } from './profileApi';

/** Single-row table holding CV-only data (contact, headline, summary, languages). Publicly readable. */
export const getCvProfile = async () => {
  const { data, error } = await supabase.from('cv_profile').select('*').limit(1).maybeSingle();
  if (error) throw error;
  return data;
};

/** Admin only: the real phone number lives in cv_private (not readable by visitors). */
const getPrivatePhone = async () => {
  const { data, error } = await supabase.from('cv_private').select('id, phone').limit(1).maybeSingle();
  if (error) return { row: null, phone: null }; // table missing (migration 002 not run) or not logged in
  return { row: data, phone: data?.phone ?? null };
};

/** CV profile for the admin form / preview, with the private phone number. */
export const getCvProfileForAdmin = async () => {
  const [profile, privatePhone] = await Promise.all([getCvProfile(), getPrivatePhone()]);
  if (!profile) return profile;
  return { ...profile, phone: privatePhone.phone ?? profile.phone ?? null };
};

export const saveCvProfile = async (values) => {
  const payload = { ...values, updated_at: new Date().toISOString() };
  delete payload.id;

  // The public row only keeps the phone when it may be shown on the public CV.
  const phone = payload.phone ?? null;
  if (payload.hide_phone_public) payload.phone = null;

  const { data: row, error: fetchError } = await supabase.from('cv_profile').select('id').limit(1).maybeSingle();
  if (fetchError) throw fetchError;

  const { error } = row ? await supabase.from('cv_profile').update(payload).eq('id', row.id) : await supabase.from('cv_profile').insert([payload]);
  if (error) throw error;

  const { row: privateRow } = await getPrivatePhone();
  const privatePayload = { phone, updated_at: new Date().toISOString() };
  const { error: privateError } = privateRow
    ? await supabase.from('cv_private').update(privatePayload).eq('id', privateRow.id)
    : await supabase.from('cv_private').insert([privatePayload]);
  if (privateError && payload.hide_phone_public) throw privateError;
};

/* ---------------- Variants ---------------- */

export const getCvVariants = async () => {
  const { data, error } = await supabase.from('cv_variants').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
};

export const saveCvVariant = async (variant) => {
  const { id, created_at: createdAt, ...rest } = variant;
  const payload = { ...rest, updated_at: new Date().toISOString() };
  if (payload.is_default) {
    // Only one default variant.
    const { error: resetError } = await supabase.from('cv_variants').update({ is_default: false }).neq('id', id || '00000000-0000-0000-0000-000000000000');
    if (resetError) throw resetError;
  }
  const { data, error } = id
    ? await supabase.from('cv_variants').update(payload).eq('id', id).select().single()
    : await supabase.from('cv_variants').insert([payload]).select().single();
  if (error) throw error;
  return data;
};

export const deleteCvVariant = async (id) => {
  const { error } = await supabase.from('cv_variants').delete().eq('id', id);
  if (error) throw error;
};

/** Variant by slug, else the default one, else null (= everything marked "show in CV"). */
export const pickVariant = (variants, slug) =>
  (slug && variants.find((variant) => variant.slug === slug)) || variants.find((variant) => variant.is_default) || null;

/**
 * Everything the CV needs. Rows are returned unfiltered; buildCv() applies the
 * variant / "show in CV" selection. Missing tables (migration not run) come back empty.
 */
export const getCvData = async ({ variantSlug = null, admin = false } = {}) => {
  const [profile, cvProfile, projects, experiences, skills, education, certifications, variants] = await Promise.allSettled([
    getProfile(),
    admin ? getCvProfileForAdmin() : getCvProfile(),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('experiences').select('*'),
    supabase.from('skills').select('*').order('order', { ascending: true }),
    supabase.from('education').select('*'),
    supabase.from('certifications').select('*').order('issue_date', { ascending: false, nullsFirst: false }),
    supabase.from('cv_variants').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
  ]);

  const value = (result) => (result.status === 'fulfilled' ? result.value : null);
  const rows = (result) => {
    const res = value(result);
    return res && !res.error ? res.data || [] : [];
  };

  const variantRows = rows(variants);
  return {
    profile: value(profile),
    cvProfile: value(cvProfile),
    variants: variantRows,
    variant: pickVariant(variantRows, variantSlug),
    projects: rows(projects),
    experiences: rows(experiences),
    skills: rows(skills),
    education: rows(education),
    certifications: rows(certifications),
  };
};
