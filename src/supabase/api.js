import { supabase, toStoredUrl } from './client';

export * from './projectApi';
export * from './profileApi';
export * from './likeApi';
export * from './viewApi';
export * from './contactApi';
export * from './skillsApi';
export * from './settingsApi';

/**
 * Image Upload Helper
 */
export const uploadImage = async (file, bucket) => {
  if (!file) return null;
  const fileExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const unique = window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const filePath = `${unique}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, { cacheControl: '31536000', contentType: file.type || undefined, upsert: false });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return toStoredUrl(data.publicUrl);
};

/**
 * Ensure Profile Exists
 */
export const ensureProfileExists = async (user) => {
  if (!user) return;
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    const { error } = await supabase
      .from('profiles')
      .upsert({ 
        id: user.id, 
        name: user.email.split('@')[0],
        bio: 'Portfolio Owner',
        avatar_url: '',
        updated_at: new Date() 
      });
    if (error) throw error;
  }
};
