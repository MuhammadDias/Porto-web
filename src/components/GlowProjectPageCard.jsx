import React from 'react';
import { FiExternalLink, FiEye, FiGithub, FiHeart, FiImage, FiInfo } from 'react-icons/fi';
import { useGlow } from '../hooks/useGlow';
import { useLanguage } from '../i18n';
import { useProjectStats } from '../hooks/useProjectStats';
import ProjectActions from './ProjectActions';
import { formatCategory, formatCount, parseTags, safeExternalUrl, splitCategories, plainText } from '../utils/projectUtils';

/** Large project card used on the projects page. */
export const GlowProjectPageCard = ({ project, onSelect }) => {
  const glowRef = useGlow();
  const { t } = useLanguage();
  const stats = useProjectStats(project.id);
  const liveUrl = safeExternalUrl(project.project_url);
  const codeUrl = safeExternalUrl(project.code);
  const categories = splitCategories(project.category);
  const open = (event) => onSelect?.(project, event);

  return (
    <article
      ref={glowRef}
      className="glow-card project-card group relative flex flex-col overflow-hidden rounded-xl border border-white/25 bg-black/50 p-3 shadow-[0_10px_22px_rgba(0,0,0,0.22)]"
    >
      <ProjectActions stats={stats} title={project.title} />

      <button
        type="button"
        onClick={open}
        tabIndex={-1}
        aria-hidden="true"
        className="mb-4 block aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/20 bg-zinc-900"
      >
        {project.image_url ? (
          <img src={project.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-slate-500">
            <FiImage className="h-10 w-10" />
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-1">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-slate-400">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff7a00]" />
            <span className="truncate">{categories.length ? categories.map(formatCategory).join(' · ') : t('common.uncategorized')}</span>
          </p>
          <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5" title={t('projects.liked')}>
              <FiHeart className="h-3.5 w-3.5" /> {formatCount(stats.likes)}
            </span>
            <span className="flex items-center gap-1.5" title={t('common.totalViews')}>
              <FiEye className="h-3.5 w-3.5" /> {formatCount(stats.views)}
            </span>
          </div>
        </div>

        <h2 className="mb-2 text-xl font-medium leading-tight text-white md:text-2xl">{project.title}</h2>
        <p className="mb-4 line-clamp-2 text-sm leading-relaxed text-slate-400">{plainText(project.description)}</p>

        {parseTags(project.tags).length > 0 && (
          <div className="mb-5 flex flex-wrap gap-x-3 gap-y-1">
            {parseTags(project.tags)
              .slice(0, 4)
              .map((tag) => (
                <span key={tag} className="text-xs text-slate-500">
                  #{tag}
                </span>
              ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <button type="button" onClick={open} className="project-action-primary inline-flex items-center gap-2 transition-colors">
            <FiInfo className="h-4 w-4" /> {t('projects.knowMore')}
          </button>
          {liveUrl && (
            <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="link-muted inline-flex items-center gap-2">
              <FiExternalLink className="h-4 w-4" /> {t('projects.live')}
            </a>
          )}
          {codeUrl && (
            <a href={codeUrl} target="_blank" rel="noopener noreferrer" className="link-muted inline-flex items-center gap-2">
              <FiGithub className="h-4 w-4" /> {t('projects.code')}
            </a>
          )}
        </div>
      </div>
    </article>
  );
};
