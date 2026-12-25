import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { getSavedProjects } from '../supabase/likeApi';

/** Bookmarked projects of the signed-in user (empty when signed out). */
export function useSavedProjects(user, ready) {
  const { t } = useLanguage();
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return undefined;
    if (!user) {
      setSaved([]);
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    getSavedProjects(user.id)
      .then((data) => {
        if (active) setSaved(data);
      })
      .catch(() => toast.error(t('saved.failLoad')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Refetch only when the signed-in account changes (not on token refresh or language change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  return { saved, loading };
}
