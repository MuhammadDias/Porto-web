import { supabase } from './client';

export const THEMES = ['default', 'spotify_ui', 'material_ui', 'apple_ui'];
export const THEME_STORAGE_KEY = 'theme';

export const isValidTheme = (value) => THEMES.includes(value);

export const getActiveTheme = async () => {
  const { data, error } = await supabase
    .from('settings')
    .select('active_theme')
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return isValidTheme(data?.active_theme) ? data.active_theme : 'default';
};

export const updateTheme = async (theme) => {
  if (!isValidTheme(theme)) throw new Error(`Unknown theme: ${theme}`);

  const { data: row, error: fetchError } = await supabase
    .from('settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (fetchError) throw new Error(`Fetch failed: ${fetchError.message}`);

  if (row) {
    const { data: updated, error: updateError } = await supabase
      .from('settings')
      .update({ active_theme: theme, updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .select('id');

    if (updateError) throw new Error(`Update failed: ${updateError.message}`);
    if (!updated || updated.length === 0) {
      throw new Error('No rows were modified. Check the Supabase RLS policies for the settings table.');
    }
  } else {
    const { error: insertError } = await supabase.from('settings').insert([{ active_theme: theme }]);
    if (insertError) throw new Error(`Insert failed: ${insertError.message}`);
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    // Storage can be blocked (private mode); the DB is the source of truth anyway.
  }
};
