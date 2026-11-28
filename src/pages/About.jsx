import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiCalendar, FiDownload, FiMail, FiMapPin, FiUser, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { getProfile } from '../supabase/profileApi';
import { useLanguage } from '../i18n';
import ThemeLoader from '../components/ThemeLoader';
import ModalPortal from '../components/ModalPortal';
import { getModalOrigin } from '../components/ProjectDetailModal';
import { useModalBehavior } from '../hooks/useModalBehavior';

const biodata = {
  name: 'Muhammad Dias Al Izzat',
  birthplace: 'Gresik',
  birthdate: '27 August 2005',
  status: 'Student',
  address: 'Sekargadung, Dukun, Gresik',
};

const clampLevel = (level) => Math.min(100, Math.max(0, Number(level) || 0));

export default function About() {
  const [experiences, setExperiences] = useState([]);
  const [skills, setSkills] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedExperience, setSelectedExperience] = useState(null);
  const [modalOrigin, setModalOrigin] = useState({ x: 50, y: 8 });
  const closeRef = useRef(null);
  const { lang, t } = useLanguage();

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      supabase.from('experiences').select('*').order('start_date', { ascending: false }),
      supabase.from('skills').select('*').order('order', { ascending: true }),
      getProfile(),
    ]).then(([expResult, skillResult, profileResult]) => {
      if (!active) return;
      const expOk = expResult.status === 'fulfilled' && !expResult.value.error;
      const skillOk = skillResult.status === 'fulfilled' && !skillResult.value.error;
      if (expOk) setExperiences(expResult.value.data || []);
      if (skillOk) setSkills(skillResult.value.data || []);
      if (profileResult.status === 'fulfilled') setProfile(profileResult.value);
      if (!expOk || !skillOk) toast.error(t('about.failLoad'));
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // Load once; changing language must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeModal = useCallback(() => setSelectedExperience(null), []);
  useModalBehavior(Boolean(selectedExperience), closeModal);

  useEffect(() => {
    if (selectedExperience) closeRef.current?.focus({ preventScroll: true });
  }, [selectedExperience]);

  const openExperience = (experience, event) => {
    setModalOrigin(getModalOrigin(event));
    setSelectedExperience(experience);
  };

  const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { year: 'numeric', month: 'short' }) : '';
  const formatPeriod = (exp) => `${formatDate(exp.start_date)} – ${exp.end_date ? formatDate(exp.end_date) : t('common.present')}`;

  return (
    <div className="relative overflow-hidden pb-12 pt-6 md:pb-14 md:pt-12">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-[-8rem] top-[-5rem] h-72 w-72 rounded-full bg-white/[0.04] blur-3xl" />
        <div className="absolute bottom-[-10rem] right-[-7rem] h-80 w-80 rounded-full bg-[#ff7a00]/[0.05] blur-3xl" />
      </div>

      <div className="container relative mx-auto space-y-10 px-4 md:space-y-12 md:px-8">
        <section className="surface overflow-hidden p-6 md:p-8">
          <p className="mb-3 text-xs uppercase tracking-[0.32em] text-slate-400">Creative Profile</p>
          <h1 className="mb-2 text-3xl font-semibold text-white md:text-4xl">{t('about.title')}</h1>
          <p className="max-w-2xl text-slate-300">{t('about.subtitle')}</p>
        </section>

        <section className="surface overflow-hidden p-0">
          <div className="grid md:grid-cols-[320px_1fr]">
            <div className="relative min-h-[20rem] border-b border-white/10 md:border-b-0 md:border-r">
              <img
                src={profile?.avatar_url || '/Dayess_1.png'}
                alt={biodata.name}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/80" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <p className="about-hero-identity text-xs font-semibold uppercase tracking-[0.2em]">{profile?.name || biodata.name}</p>
                <p className="about-hero-identity text-sm opacity-80">{biodata.status}</p>
              </div>
            </div>

            <div className="p-5 md:p-7">
              <h2 className="mb-5 text-xl font-semibold text-white">{t('about.personalInfo')}</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                {Object.entries(biodata).map(([key, value]) => (
                  <div key={key} className="rounded-lg border border-white/15 bg-black/30 p-3">
                    <dt className="mb-1 text-[11px] uppercase tracking-[0.16em] text-slate-400">{t(`about.biodata.${key}`)}</dt>
                    <dd className="text-sm text-white">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 grid gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-sm text-slate-300 sm:grid-cols-3">
                <p className="inline-flex items-center gap-2">
                  <FiUser className="h-4 w-4 text-white" /> Frontend
                </p>
                <p className="inline-flex items-center gap-2">
                  <FiMapPin className="h-4 w-4 text-white" /> Gresik
                </p>
                <p className="inline-flex items-center gap-2">
                  <FiCalendar className="h-4 w-4 text-white" /> Since 2021
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a href="mailto:diasizzat222@gmail.com" className="btn-primary">
                  <FiMail className="h-4 w-4" /> {t('about.contact')}
                </a>
                <a href="/CV DPR Fest.jpg" download="CV_Muhammad_Dias.jpg" className="btn-outline">
                  <FiDownload className="h-4 w-4" /> {t('about.downloadCv')}
                </a>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="about-skills">
          <h2 id="about-skills" className="mb-4 text-2xl font-semibold text-white">{t('about.skills')}</h2>
          {loading ? (
            <ThemeLoader fullScreen={false} label={t('about.loadingSkills')} />
          ) : skills.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {skills.map((skill) => {
                const level = clampLevel(skill.level);
                return (
                  <div key={skill.id} className="surface interactive-card p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="truncate font-medium text-white">{skill.name}</h3>
                      <span className="shrink-0 text-sm tabular-nums text-slate-400">{level}%</span>
                    </div>
                    <div className="skill-track h-2 overflow-hidden rounded-full" role="progressbar" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} aria-label={skill.name}>
                      <div className="skill-fill h-full rounded-full" style={{ width: `${level}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="surface p-6 text-sm text-slate-400">{t('about.noSkills')}</div>
          )}
        </section>

        <section aria-labelledby="about-experience">
          <h2 id="about-experience" className="mb-4 text-2xl font-semibold text-white">{t('about.experience')}</h2>
          {loading ? (
            <ThemeLoader fullScreen={false} label={t('about.loadingExp')} />
          ) : experiences.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {experiences.map((exp) => (
                <article key={exp.id} className="surface interactive-card flex flex-col p-5">
                  <p className="mb-1 text-xs text-slate-400">{formatPeriod(exp)}</p>
                  <h3 className="text-lg font-medium text-white">{exp.title}</h3>
                  <p className="mb-3 text-sm text-slate-300">{exp.company}</p>
                  <p className="mb-4 line-clamp-3 text-sm text-slate-400">{exp.description}</p>
                  <button type="button" onClick={(event) => openExperience(exp, event)} className="project-action-primary mt-auto inline-flex items-center gap-1.5 self-start text-sm">
                    {t('about.viewDetail')} <FiArrowUpRight className="h-4 w-4" />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="surface p-6 text-sm text-slate-400">{t('about.noExp')}</div>
          )}
        </section>
      </div>

      {selectedExperience && (
        <ModalPortal>
          <div className="modal-overlay project-modal-overlay fixed inset-0 z-[1000] flex items-end justify-center sm:items-start sm:p-6 sm:pt-20" onClick={closeModal}>
            <div
              className="modal-surface modal-surface-pull project-modal-surface relative w-full max-w-2xl overflow-hidden rounded-t-2xl border border-white/20 sm:rounded-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="experience-detail-title"
              style={{ '--pull-origin-x': `${modalOrigin.x}%`, '--pull-origin-y': `${modalOrigin.y}%` }}
              onClick={(event) => event.stopPropagation()}
            >
              <button ref={closeRef} type="button" aria-label={t('common.close')} onClick={closeModal} className="icon-button absolute right-3 top-3 text-slate-300">
                <FiX className="h-4 w-4" />
              </button>
              <div className="max-h-[85dvh] overflow-y-auto p-6 pr-14 sm:p-8 sm:pr-16">
                <p className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-400">{formatPeriod(selectedExperience)}</p>
                <h2 id="experience-detail-title" className="mb-1 text-2xl font-semibold text-white">{selectedExperience.title}</h2>
                <p className="mb-4 text-slate-300">{selectedExperience.company}</p>
                <p className="whitespace-pre-line leading-relaxed text-slate-300">{selectedExperience.description}</p>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
