import React, { useCallback, useEffect, useRef } from 'react';
import { FiExternalLink, FiGithub, FiX } from 'react-icons/fi';
import ModalPortal from './ModalPortal';
import { useLanguage } from '../i18n';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { formatCategory, parseTags, safeExternalUrl, splitCategories, plainText } from '../utils/projectUtils';

/**
 * Project detail dialog for the classic layout.
 * `origin` ({x, y} in %) makes the dialog grow from the card that opened it.
 */
export default function ProjectDetailModal({ project, origin = { x: 50, y: 8 }, onClose }) {
  const { t } = useLanguage();
  const closeRef = useRef(null);
  const handleClose = useCallback(() => onClose?.(), [onClose]);

  useModalBehavior(Boolean(project), handleClose);

  useEffect(() => {
    if (project) closeRef.current?.focus({ preventScroll: true });
  }, [project]);

  if (!project) return null;

  const liveUrl = safeExternalUrl(project.project_url);
  const codeUrl = safeExternalUrl(project.code);
  const tags = parseTags(project.tags);
  const categories = splitCategories(project.category);

  return (
    <ModalPortal>
      <div
        className="modal-overlay project-modal-overlay fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-start sm:p-6 sm:pt-20"
        onClick={handleClose}
      >
        <div
          className="modal-surface modal-surface-pull project-modal-surface relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-white/20 sm:max-h-[85vh] sm:rounded-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-detail-title"
          style={{ '--pull-origin-x': `${origin.x}%`, '--pull-origin-y': `${origin.y}%` }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            ref={closeRef}
            type="button"
            aria-label={t('common.close')}
            onClick={handleClose}
            className="icon-button absolute right-3 top-3 z-10 bg-black/60 text-white backdrop-blur-md"
          >
            <FiX className="h-4 w-4" />
          </button>

          <div className="overflow-y-auto overscroll-contain">
            {project.image_url && (
              <div className="aspect-[16/9] w-full overflow-hidden border-b border-white/10 bg-zinc-900">
                <img src={project.image_url} alt={project.title} className="h-full w-full object-cover" />
              </div>
            )}

            <div className="p-5 sm:p-8">
              <p className="mb-3 flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a00]" />
                {categories.length ? categories.map(formatCategory).join(' · ') : t('common.uncategorized')}
              </p>
              <h2 id="project-detail-title" className="mb-4 pr-10 text-2xl font-medium leading-tight text-white sm:text-3xl">
                {project.title}
              </h2>
              {project.description && (
                <p className="mb-6 whitespace-pre-line text-sm leading-relaxed text-slate-300 sm:text-base">{plainText(project.description)}</p>
              )}

              {tags.length > 0 && (
                <div className="mb-6 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <span key={tag} className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {(liveUrl || codeUrl) && (
                <div className="flex flex-col gap-3 sm:flex-row">
                  {liveUrl && (
                    <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                      <FiExternalLink className="h-4 w-4" /> {t('projects.viewLiveProject')}
                    </a>
                  )}
                  {codeUrl && (
                    <a href={codeUrl} target="_blank" rel="noopener noreferrer" className="btn-outline">
                      <FiGithub className="h-4 w-4" /> {t('projects.viewCode')}
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

/** Helper: remember where a card was clicked so the modal can animate from it. */
export const getModalOrigin = (event) => {
  const target = event?.currentTarget;
  if (!target?.getBoundingClientRect) return { x: 50, y: 8 };
  const rect = target.getBoundingClientRect();
  const x = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
  const y = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
  return { x: Math.max(5, Math.min(95, x)), y: Math.max(5, Math.min(95, y)) };
};
