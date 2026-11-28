import { createClient } from '@supabase/supabase-js';

const cleanEnvValue = (value) => {
  if (!value || typeof value !== 'string') return '';
  // Strip stray NUL characters / BOM that some editors write into .env files.
  // eslint-disable-next-line no-control-regex
  return value.replace(/\u0000/g, '').replace(/^\uFEFF/, '').trim();
};

const envSupabaseUrl = cleanEnvValue(process.env.REACT_APP_SUPABASE_URL || process.env.SUPABASE_URL);
const supabaseAnonKey = cleanEnvValue(process.env.REACT_APP_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY);

// Kalau REACT_APP_SUPABASE_URL dikosongkan, Supabase dianggap ada di alamat yang sama
// dengan website (Nginx meneruskan /rest, /auth, /storage ke Supabase). Dipakai di VPS
// dengan Cloudflare quick tunnel yang alamatnya bisa berubah-ubah.
export const isSameOriginSupabase = !envSupabaseUrl;
const supabaseUrl = envSupabaseUrl || (typeof window !== 'undefined' ? window.location.origin : '');

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase env config is missing. Check REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * URL yang disimpan ke database. Mode same-origin: simpan relatif (/storage/v1/...)
 * supaya gambar tetap tampil walaupun alamat website berubah.
 */
export const toStoredUrl = (url) =>
  isSameOriginSupabase && url && url.startsWith(supabaseUrl) ? url.slice(supabaseUrl.length) : url;
