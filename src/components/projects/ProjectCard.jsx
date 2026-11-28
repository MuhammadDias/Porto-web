import React from 'react';
import { FiExternalLink, FiEye, FiGithub, FiHeart, FiImage, FiPlay } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { useProjectStats } from '../../hooks/useProjectStats';
import { formatCategory, formatCount, safeExternalUrl, splitCategories, plainText } from '../../utils/projectUtils';

/** Spotify-style "album" card. */
export default function ProjectCard({ project, index = 0, onSelect }) {
  const { t } = useLanguage();
  const stats = useProjectStats(project.id);
  const liveUrl = safeExternalUrl(project.project_url);
  const codeUrl = safeExternalUrl(project.code);
  const category = splitCategories(project.category)[0];
  const open = () => onSelect?.(project);

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  };

  return (
    <article
      className="sp-card"
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      onClick={open}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      aria-label={`${t('home.viewDetail')}: ${project.title}`}
    >
      <div className="sp-card-cover">
        {project.image_url ? (
          <img src={project.image_url} alt="" loading="lazy" />
        ) : (
          <span className="sp-card-placeholder">
            <FiImage size={40} />
          </span>
        )}

        {(liveUrl || codeUrl) && (
          <div className="sp-card-links" onClick={(event) => event.stopPropagation()}>
            {liveUrl && (
              <a href={liveUrl} target="_blank" rel="noopener noreferrer" aria-label={t('projects.viewLiveProject')} title={t('projects.viewLiveProject')}>
                <FiExternalLink size={14} />
              </a>
            )}
            {codeUrl && (
              <a href={codeUrl} target="_blank" rel="noopener noreferrer" aria-label={t('projects.viewCode')} title={t('projects.viewCode')}>
                <FiGithub size={14} />
              </a>
            )}
          </div>
        )}

        <button
          type="button"
          className="sp-play"
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
          aria-label={`${t('home.viewDetail')}: ${project.title}`}
          tabIndex={-1}
        >
          <FiPlay size={18} style={{ marginLeft: 2 }} fill="currentColor" />
        </button>
      </div>

      <div className="sp-card-info">
        <div style={{ minWidth: 0 }}>
          <p className="sp-card-title">{project.title}</p>
          <p className="sp-card-desc">{plainText(project.description)}</p>
        </div>
        {stats.canInteract && (
          <button
            type="button"
            className={`sp-like${stats.liked ? ' is-liked' : ''}`}
            onClick={stats.like}
            disabled={stats.busy.like}
            aria-label={t('projects.like')}
            aria-pressed={stats.liked}
          >
            <FiHeart size={18} fill={stats.liked ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="sp-card-meta">
        <span className="sp-badge">{category ? formatCategory(category) : t('common.uncategorized')}</span>
        <span style={{ display: 'flex', gap: 10 }}>
          <span className="sp-stat-inline" title={t('projects.liked')}>
            <FiHeart size={12} /> {formatCount(stats.likes)}
          </span>
          <span className="sp-stat-inline" title={t('common.totalViews')}>
            <FiEye size={12} /> {formatCount(stats.views)}
          </span>
        </span>
      </div>
    </article>
  );
}
