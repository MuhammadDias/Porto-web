import React, { useCallback, useEffect, useState } from 'react';
import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n';
import { getProfile } from '../supabase/profileApi';
import { supabase } from '../supabase/client';
import { GlowProjectCard } from '../components/GlowProjectCard';
import { GlowSkillCard } from '../components/GlowSkillCard';
import ProjectDetailModal, { getModalOrigin } from '../components/ProjectDetailModal';
import ThemeLoader from '../components/ThemeLoader';
import { incrementViews } from '../supabase/viewApi';
import { splitBio } from '../utils/projectUtils';

export default function Home() {
  const [skills, setSkills] = useState([]);
  const [projects, setProjects] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [modalOrigin, setModalOrigin] = useState({ x: 50, y: 8 });
  const { t } = useLanguage();

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      supabase.from('skills').select('*').order('order', { ascending: true }),
      supabase.from('projects').select('*').order('created_at', { ascending: false }).limit(4),
      getProfile(),
    ]).then(([skillsResult, projectsResult, profileResult]) => {
      if (!active) return;
      if (skillsResult.status === 'fulfilled') setSkills(skillsResult.value.data || []);
      if (projectsResult.status === 'fulfilled') setProjects(projectsResult.value.data || []);
      if (profileResult.status === 'fulfilled') setProfile(profileResult.value);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const handleOpenProjectDetail = (project, event) => {
    setModalOrigin(getModalOrigin(event));
    setSelectedProject(project);
    incrementViews(project.id).catch(() => {});
  };

  const closeModal = useCallback(() => setSelectedProject(null), []);

  const { role, description } = splitBio(profile?.bio);
  const ribbonText = t('home.ribbon');
  const ribbonItems = `${ribbonText}${ribbonText}${ribbonText}${ribbonText}`;

  return (
    <div className="home-page pb-12 pt-6 md:pb-14 md:pt-12">
      <section className="relative overflow-hidden bg-black pb-20 pt-8 md:pb-32 md:pt-12">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-8 top-24 select-none text-[120px] font-semibold leading-none text-white/[0.05] md:text-[300px]">d</div>
          <p className="absolute bottom-0 left-0 select-none text-3xl font-semibold uppercase tracking-tight text-white/[0.05] md:text-7xl">THE CRE8TIVE</p>
        </div>

        <div className="container relative z-10 mx-auto px-4 md:px-8">
          <div className="grid gap-6 lg:grid-cols-[120px_1fr]">
            <aside className="hidden lg:block" aria-hidden="true">
              <p className="mb-7 text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">Digital Marketing</p>
              <p className="mb-7 text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">Designing</p>
              <p className="text-[10px] uppercase tracking-[0.28em] text-slate-500 [transform:rotate(180deg)] [writing-mode:vertical-rl]">Development</p>
            </aside>

            <div className="max-w-4xl">
              <p className="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-slate-300 sm:text-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
                {t('home.availability')}
              </p>
              <h1 className="mb-4 text-4xl font-medium leading-[1.08] text-white sm:text-5xl md:text-7xl">
                {profile?.name || t('home.headline')}
                <span className="mt-2 block text-2xl text-slate-300 sm:text-3xl md:text-4xl">{role || t('home.role')}</span>
              </h1>
              <p className="mb-7 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-slate-300 md:text-base">
                {description || t('home.description')}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link to="/projects" className="btn-primary">
                  {t('home.viewProjects')} <FiArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/contact" className="btn-outline">
                  {t('home.contactMe')}
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden md:block" aria-hidden="true">
          <div
            className="pointer-events-none absolute left-3/4 top-[6%] z-20 w-[220vw] overflow-hidden border border-black/20 bg-[#ececec] py-5 text-black"
            style={{ transform: 'translateX(-50%) rotate(44.71deg)' }}
          >
            <div className="home-marquee-reverse">
              <p className="whitespace-nowrap pr-10 text-2xl font-medium uppercase tracking-[0.14em]">{ribbonItems}</p>
              <p className="whitespace-nowrap pr-10 text-2xl font-medium uppercase tracking-[0.14em]">{ribbonItems}</p>
            </div>
          </div>

          <div
            className="pointer-events-none absolute bottom-[100px] left-1/2 z-30 w-[220vw] overflow-hidden border border-white/10 bg-zinc-700/95 py-5"
            style={{ transform: 'translateX(-50%) rotate(-12.95deg)' }}
          >
            <div className="home-marquee">
              <p className="whitespace-nowrap pr-10 text-2xl font-medium uppercase tracking-[0.14em] text-zinc-100">{ribbonItems}</p>
              <p className="whitespace-nowrap pr-10 text-2xl font-medium uppercase tracking-[0.14em] text-zinc-100">{ribbonItems}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto mt-12 space-y-14 px-4 md:mt-24 md:space-y-16 md:px-8">
        <section aria-labelledby="home-skills-title">
          <div className="mb-5">
            <h2 id="home-skills-title" className="text-2xl font-semibold text-white">{t('home.coreSkills')}</h2>
            <p className="text-sm text-slate-400">{t('home.coreSkillsSub')}</p>
          </div>
          {loading ? (
            <ThemeLoader fullScreen={false} label={t('about.loadingSkills')} />
          ) : skills.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((skill) => (
                <GlowSkillCard key={skill.id} skill={skill} />
              ))}
            </div>
          ) : (
            <p className="surface p-6 text-sm text-slate-400">{t('about.noSkills')}</p>
          )}
        </section>

        <section aria-labelledby="home-projects-title">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="home-projects-title" className="text-2xl font-semibold text-white">{t('home.recentProjects')}</h2>
              <p className="text-sm text-slate-400">{t('home.recentProjectsSub')}</p>
            </div>
            <Link to="/projects" className="btn-outline">
              {t('common.seeAll')} <FiArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <ThemeLoader fullScreen={false} label={t('projects.loading')} />
          ) : projects.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {projects.map((project) => (
                <GlowProjectCard key={project.id} project={project} onSelect={handleOpenProjectDetail} />
              ))}
            </div>
          ) : (
            <p className="surface p-6 text-sm text-slate-400">{t('projects.noProjects')}</p>
          )}
        </section>
      </div>

      <ProjectDetailModal project={selectedProject} origin={modalOrigin} onClose={closeModal} />
    </div>
  );
}
