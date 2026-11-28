import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBookmark } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { getSavedProjects } from '../supabase/likeApi';
import { incrementViews } from '../supabase/viewApi';
import { GlowProjectCard } from '../components/GlowProjectCard';
import ProjectDetailModal, { getModalOrigin } from '../components/ProjectDetailModal';
import ThemeLoader from '../components/ThemeLoader';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n';

const SavedProjects = () => {
  const { user, ready } = useAuth();
  const { t } = useLanguage();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [modalOrigin, setModalOrigin] = useState({ x: 50, y: 8 });

  useEffect(() => {
    if (!ready) return undefined;
    if (!user) {
      setProjects([]);
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    getSavedProjects(user.id)
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch(() => toast.error(t('saved.failLoad')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Refetch only when the signed-in account changes (not on token refresh or language change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  const openProject = (project, event) => {
    setModalOrigin(getModalOrigin(event));
    setSelectedProject(project);
    incrementViews(project.id).catch(() => {});
  };
  const closeModal = useCallback(() => setSelectedProject(null), []);

  return (
    <div className="container mx-auto min-h-[70vh] px-4 pb-20 pt-10 md:px-8 md:pt-16">
      <div className="mb-10 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white">
          <FiBookmark className="h-7 w-7" />
        </div>
        <h1 className="text-3xl font-semibold text-white md:text-4xl">{t('saved.title')}</h1>
        <p className="mt-2 text-slate-400">{t('saved.subtitle')}</p>
      </div>

      {loading ? (
        <ThemeLoader fullScreen={false} label={t('saved.loading')} />
      ) : !user ? (
        <div className="surface mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
          <p className="text-slate-400">{t('saved.loginPrompt')}</p>
          <Link to="/admin/login" className="btn-primary">
            {t('common.login')}
          </Link>
        </div>
      ) : projects.length === 0 ? (
        <div className="surface mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
          <p className="text-slate-400">{t('saved.empty')}</p>
          <Link to="/projects" className="btn-outline">
            {t('home.viewProjects')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => (
            <GlowProjectCard key={project.id} project={project} onSelect={openProject} />
          ))}
        </div>
      )}

      <ProjectDetailModal project={selectedProject} origin={modalOrigin} onClose={closeModal} />
    </div>
  );
};

export default SavedProjects;
