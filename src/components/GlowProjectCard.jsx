import React from 'react';
import { FiArrowUpRight, FiEye, FiHeart, FiImage } from 'react-icons/fi';
import { useGlow } from '../hooks/useGlow';
import { useLanguage } from '../i18n';
import { useProjectStats } from '../hooks/useProjectStats';
import ProjectActions from './ProjectActions';
import { formatCategory, formatCount, splitCategories, plainText } from '../utils/projectUtils';

/** Compact project card (home + saved projects). */
export const GlowProjectCard = ({ project, onSelect }) => {
  const glowRef = useGlow();
  const { t } = useLanguage();
  const stats = useProjectStats(project.id);
  const category = splitCategories(project.category)[0];
  const open = (event) => onSelect?.(project, event);

  return (
    <article
      ref={glowRef}
      className="glow-card project-card group relative flex flex-col overflow-hidden rounded-xl border border-white/25 bg-black/50 shadow-[0_10px_22px_rgba(0,0,0,0.25)] hover:-translate-y-1"
    >
      <button type="button" onClick={open} className="block aspect-[16/10] w-full overflow-hidden bg-slate-800" tabIndex={-1} aria-hidden="true">
        {project.image_url ? (
          <img src={project.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-slate-500">
            <FiImage className="h-8 w-8" />
          </span>
        )}
      </button>

      <ProjectActions stats={stats} title={project.title} size="sm" />

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="truncate text-xs uppercase tracking-[0.12em] text-slate-400">{category ? formatCategory(category) : t('common.uncategorized')}</p>
          <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1" title={t('projects.liked')}>
              <FiHeart className="h-3 w-3" /> {formatCount(stats.likes)}
            </span>
            <span className="flex items-center gap-1" title={t('common.totalViews')}>
              <FiEye className="h-3 w-3" /> {formatCount(stats.views)}
            </span>
          </div>
        </div>
        <h3 className="mb-2 font-medium text-white">{project.title}</h3>
        <p className="mb-4 line-clamp-2 text-sm text-slate-300">{plainText(project.description)}</p>
        <button
          type="button"
          onClick={open}
          className="project-action-primary mt-auto inline-flex items-center gap-1.5 self-start text-sm transition-colors"
        >
          {t('home.viewDetail')} <FiArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </button>
      </div>
    </article>
  );
};
