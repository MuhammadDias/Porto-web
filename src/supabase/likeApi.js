import { supabase } from './client';

// maybeSingle() returns null instead of a 406 error when the row does not exist.
const findRow = async (table, userId, projectId) => {
  const { data, error } = await supabase
    .from(table)
    .select('id')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
};

const toggleRow = async (table, userId, projectId) => {
  if (!userId) throw new Error('Not authenticated');
  const existing = await findRow(table, userId, projectId);
  if (existing) {
    const { error } = await supabase.from(table).delete().eq('id', existing.id);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from(table).insert([{ user_id: userId, project_id: projectId }]);
  if (error) throw error;
  return true;
};

export const toggleLike = (userId, projectId) => toggleRow('likes', userId, projectId);

export const checkIfLiked = async (userId, projectId) => {
  if (!userId) return false;
  return Boolean(await findRow('likes', userId, projectId));
};

export const getLikeCount = async (projectId) => {
  const { count, error } = await supabase
    .from('likes')
    .select('*', { count: 'exact', head: true })
    .eq('project_id', projectId);

  if (error) throw error;
  return count || 0;
};

export const toggleBookmark = (userId, projectId) => toggleRow('bookmarks', userId, projectId);

export const checkIfBookmarked = async (userId, projectId) => {
  if (!userId) return false;
  return Boolean(await findRow('bookmarks', userId, projectId));
};

export const getSavedProjects = async (userId) => {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('bookmarks')
    .select(`
      project_id,
      projects (*)
    `)
    .eq('user_id', userId);

  if (error) throw error;
  // A bookmark can outlive its project; drop the empty joins.
  return (data || []).map((item) => item.projects).filter(Boolean);
};
