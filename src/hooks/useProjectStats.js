import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n';
import { checkIfBookmarked, checkIfLiked, getLikeCount, toggleBookmark, toggleLike } from '../supabase/likeApi';
import { getViewCount } from '../supabase/viewApi';

const settle = (promise, fallback) => promise.then((value) => value, () => fallback);

/**
 * Likes / bookmarks / views for one project card.
 * - ignores responses after unmount
 * - one request at a time per action (no double-click races)
 * - counts never go below zero
 */
export function useProjectStats(projectId) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState({ liked: false, bookmarked: false, likes: 0, views: 0 });
  const [busy, setBusy] = useState({ like: false, bookmark: false });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!projectId) return undefined;
    let current = true;

    Promise.all([
      settle(checkIfLiked(user?.id, projectId), false),
      settle(checkIfBookmarked(user?.id, projectId), false),
      settle(getLikeCount(projectId), 0),
      settle(getViewCount(projectId), 0),
    ]).then(([liked, bookmarked, likes, views]) => {
      if (current) setStats({ liked, bookmarked, likes, views });
    });

    return () => {
      current = false;
    };
  }, [projectId, user?.id]);

  const requireUser = useCallback(() => {
    if (user) return true;
    toast(t('projects.loginRequired'), { id: 'login-required' });
    return false;
  }, [user, t]);

  const like = useCallback(
    async (event) => {
      event?.stopPropagation?.();
      if (!requireUser() || busy.like) return;
      setBusy((prev) => ({ ...prev, like: true }));
      try {
        const liked = await toggleLike(user.id, projectId);
        if (!mounted.current) return;
        setStats((prev) => ({ ...prev, liked, likes: Math.max(0, prev.likes + (liked ? 1 : -1)) }));
      } catch (error) {
        toast.error(t('common.actionFailed'));
      } finally {
        if (mounted.current) setBusy((prev) => ({ ...prev, like: false }));
      }
    },
    [busy.like, projectId, requireUser, t, user]
  );

  const bookmark = useCallback(
    async (event) => {
      event?.stopPropagation?.();
      if (!requireUser() || busy.bookmark) return;
      setBusy((prev) => ({ ...prev, bookmark: true }));
      try {
        const bookmarked = await toggleBookmark(user.id, projectId);
        if (!mounted.current) return;
        setStats((prev) => ({ ...prev, bookmarked }));
        toast.success(bookmarked ? t('projects.bookmarked') : t('projects.bookmarkRemoved'));
      } catch (error) {
        toast.error(t('common.actionFailed'));
      } finally {
        if (mounted.current) setBusy((prev) => ({ ...prev, bookmark: false }));
      }
    },
    [busy.bookmark, projectId, requireUser, t, user]
  );

  return { ...stats, busy, canInteract: Boolean(user), like, bookmark };
}
