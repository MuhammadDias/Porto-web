import { supabase } from './client';

export const getProfile = async (userId) => {
  let query = supabase.from('profiles').select('*');
  // Without a userId we load the portfolio owner (the first profile).
  query = userId ? query.eq('id', userId) : query.limit(1);

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
};

export const updateProfile = async (userId, profileData) => {
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, ...profileData, updated_at: new Date() });

  if (error) throw error;
};
