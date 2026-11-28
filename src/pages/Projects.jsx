import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { getProjects } from '../supabase/projectApi';
import { incrementViews } from '../supabase/viewApi';
import ThemeLoader from '../components/ThemeLoader';
import { GlowProjectPageCard } from '../components/GlowProjectPageCard';
import ProjectDetailModal, { getModalOrigin } from '../components/ProjectDetailModal';
import { formatCategory, normalizeCategory, projectHasCategory, projectMatchesSearch, uniqueCategories } from '../utils/projectUtils';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [modalOrigin, setModalOrigin] = useState({ x: 50, y: 8 });
  const [loading, setLoading] = useState(true);
  const { t } = useLanguage();

  useEffect(() => {
    let active = true;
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

  const categories = useMemo(() => uniqueCategories(projects), [projects]);
  const filteredProjects = useMemo(
    () => projects.filter((project) => projectHasCategory(project, activeCategory) && projectMatchesSearch(project, search)),
    [projects, activeCategory, search]
  );

  const handleOpenProjectDetail = (project, event) => {
    setModalOrigin(getModalOrigin(event));
    setSelectedProject(project);
    incrementViews(project.id).catch(() => {});
  };

  const closeModal = useCallback(() => setSelectedProject(null), []);
  const isActive = (category) => normalizeCategory(activeCategory) === normalizeCategory(category);

  return (
    <div className="relative overflow-hidden pb-16 pt-8 md:pb-20 md:pt-14">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-[-12rem] top-[-8rem] h-[28rem] w-[28rem] rounded-full bg-white/[0.03] blur-3xl" />
        <div className="absolute bottom-[-16rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-[#ff7a00]/[0.05] blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <section className="mb-8 md:mb-10">
          <p className="mb-3 text-xs uppercase tracking-[0.38em] text-slate-400">{t('projects.selectedWork')}</p>
          <h1 className="text-3xl font-medium tracking-[0.01em] text-white md:text-5xl">{t('projects.title')}</h1>
          <div className="mt-3 h-px w-16 bg-white/55" />
        </section>

        <section className="mb-8 grid gap-4 lg:grid-cols-[130px_1fr]">
          <aside className="hidden lg:block" aria-hidden="true">
            <p className="mb-7 text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">{t('projects.designing')}</p>
            <p className="mb-7 text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">{t('projects.development')}</p>
            <p className="text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">{t('projects.marketing')}</p>
          </aside>

          <div className="min-w-0">
            <div className="mb-6 flex flex-col gap-4">
              <label className="relative block max-w-md">
                <span className="sr-only">{t('projects.search')}</span>
                <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('projects.search')}
                  className="input-base pl-10"
                />
              </label>

              {categories.length > 0 && (
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label={t('projects.title')}>
                  <button type="button" aria-pressed={isActive('all')} onClick={() => setActiveCategory('all')} className="chip shrink-0">
                    {t('projects.all')}
                  </button>
                  {categories.map((category) => (
                    <button key={category} type="button" aria-pressed={isActive(category)} onClick={() => setActiveCategory(category)} className="chip shrink-0">
                      {formatCategory(category)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <ThemeLoader fullScreen={false} label={t('projects.loading')} />
            ) : filteredProjects.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProjects.map((project) => (
                  <GlowProjectPageCard key={project.id} project={project} onSelect={handleOpenProjectDetail} />
                ))}
              </div>
            ) : (
              <div className="surface p-6 text-sm text-slate-400">
                <p className="text-white">{t('projects.noProjects')}</p>
                {(search || activeCategory !== 'all') && <p className="mt-1">{t('projects.noResultsHint')}</p>}
              </div>
            )}
          </div>
        </section>
      </div>

      <p className="pointer-events-none absolute bottom-[-2.5rem] left-0 select-none text-5xl font-black uppercase tracking-tight text-white/[0.04] md:text-8xl" aria-hidden="true">
        THE CRE8TIVE
      </p>

      <ProjectDetailModal project={selectedProject} origin={modalOrigin} onClose={closeModal} />
    </div>
  );
}
