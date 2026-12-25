import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { getProjects } from '../supabase/projectApi';
import { getProfile } from '../supabase/profileApi';
import { getSkills } from '../supabase/skillsApi';
import { getTotalViews, incrementViews } from '../supabase/viewApi';

/**
 * Everything a portfolio layout theme shows: profile, projects, skills,
 * experiences and total views, plus the "open project" modal state (opening
 * a project counts a view). Failed requests just leave that part empty.
 */
export function usePortfolioData() {
  const [data, setData] = useState({ profile: null, projects: [], skills: [], experiences: [], totalViews: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      getProfile(),
      getProjects(),
      getSkills(),
      supabase.from('experiences').select('*').order('start_date', { ascending: false }),
      getTotalViews(),
    ]).then(([profile, projects, skills, experiences, views]) => {
      if (!mounted) return;
      const value = (result, fallback) => (result.status === 'fulfilled' && result.value != null ? result.value : fallback);
      setData({
        profile: value(profile, null),
        projects: value(projects, []),
        skills: value(skills, []),
        experiences: value(experiences, {}).data || [],
        totalViews: value(views, 0),
      });
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const openProject = useCallback((project) => {
    setSelectedProject(project);
    incrementViews(project.id).catch(() => {});
  }, []);
  const closeProject = useCallback(() => setSelectedProject(null), []);

  return { ...data, loading, selectedProject, openProject, closeProject };
}
