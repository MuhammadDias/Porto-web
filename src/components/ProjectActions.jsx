import React from 'react';
import { FiBookmark, FiHeart } from 'react-icons/fi';
import { useLanguage } from '../i18n';

/**
 * Like + bookmark buttons for classic cards. On devices with a mouse they fade in
 * on hover/focus; on touch devices they are always visible.
 */
export default function ProjectActions({ stats, title, size = 'md' }) {
  const { t } = useLanguage();
  const icon = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  // Only signed-in users can like/save (there is no public sign-up), so guests
  // just see the counts on the card instead of buttons that always fail.
  if (!stats.canInteract) return null;

  return (
    <div className="card-actions absolute right-3 top-3 z-10 flex flex-col gap-2">
      <button
        type="button"
        onClick={stats.like}
        disabled={stats.busy.like}
        aria-label={`${t('projects.like')}: ${title}`}
        aria-pressed={stats.liked}
        className={`icon-button backdrop-blur-md ${stats.liked ? 'is-liked' : 'bg-black/60 text-white'}`}
      >
        <FiHeart className={`${icon} ${stats.liked ? 'fill-current' : ''}`} />
      </button>
      <button
        type="button"
        onClick={stats.bookmark}
        disabled={stats.busy.bookmark}
        aria-label={`${t('projects.bookmark')}: ${title}`}
        aria-pressed={stats.bookmarked}
        className={`icon-button backdrop-blur-md ${stats.bookmarked ? 'is-saved' : 'bg-black/60 text-white'}`}
      >
        <FiBookmark className={`${icon} ${stats.bookmarked ? 'fill-current' : ''}`} />
      </button>
    </div>
  );
}
