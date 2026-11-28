import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { getProjects } from '../supabase/projectApi';
import { incrementViews } from '../supabase/viewApi';
import ThemeLoader from '../components/ThemeLoader';
import { GlowProjectPageCard } from '../components/GlowProjectPageCard';
import ProjectDetailModal, { getModalOrigin } from '../components/ProjectDetailModal';
import { formatCategory, projectHasCategory } from '../utils/projectUtils';

const ProjectCategory = () => {
  const { category = '' } = useParams();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [modalOrigin, setModalOrigin] = useState({ x: 50, y: 8 });
  const { t } = useLanguage();

  useEffect(() => {
    let active = true;
    setLoading(true);
    getProjects()
      .then((data) => {
        if (active) setProjects(data || []);
      })
      .catch(() => toast.error(t('projects.noProjects')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Load once; `t` only changes the error text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "web design", "web-design" and "Web_Design" all match the same projects.
  const filtered = useMemo(() => projects.filter((project) => projectHasCategory(project, decodeURIComponent(category))), [projects, category]);

  const openProject = (project, event) => {
    setModalOrigin(getModalOrigin(event));
    setSelectedProject(project);
    incrementViews(project.id).catch(() => {});
  };
  const closeModal = useCallback(() => setSelectedProject(null), []);

  return (
    <div className="pb-14 pt-8 md:pt-12">
      <div className="container mx-auto px-4 md:px-8">
        <Link to="/projects" className="link-muted mb-6 inline-flex min-h-[44px] items-center gap-2 text-sm">
          <FiArrowLeft className="h-4 w-4" />
          {t('projectCategory.back')}
        </Link>

        <section className="surface mb-6 p-6">
          <h1 className="mb-2 text-3xl font-semibold capitalize text-white">{formatCategory(decodeURIComponent(category))}</h1>
          <p className="text-slate-300">
            {loading ? t('common.loading') : `${filtered.length} ${t('projectCategory.projectsCount')}`}
          </p>
        </section>

        {loading ? (
          <ThemeLoader fullScreen={false} label={t('projectCategory.loading')} />
        ) : filtered.length > 0 ? (
          <section className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((project) => (
              <GlowProjectPageCard key={project.id} project={project} onSelect={openProject} />
            ))}
          </section>
        ) : (
          <div className="surface p-6 text-sm text-slate-400">{t('projectCategory.noProjects')}</div>
        )}
      </div>

      <ProjectDetailModal project={selectedProject} origin={modalOrigin} onClose={closeModal} />
    </div>
  );
};

export default ProjectCategory;
