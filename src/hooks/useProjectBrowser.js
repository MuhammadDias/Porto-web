import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { normalizeCategory, projectHasCategory, projectMatchesSearch, uniqueCategories } from '../utils/projectUtils';

/**
 * Search, category filter (synced with /projects/:category), sort and
 * pagination for the projects page of a layout theme.
 */
export function useProjectBrowser(projects, pageSize = 6) {
  const location = useLocation();
  const routeCategory = decodeURIComponent(location.pathname.split('/')[2] || '');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(routeCategory || 'all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => setCategory(routeCategory || 'all'), [routeCategory]);
  useEffect(() => setPage(1), [search, category, sortOrder]);

  const categories = useMemo(() => uniqueCategories(projects), [projects]);
  const results = useMemo(() => {
    const filtered = projects.filter((project) => projectHasCategory(project, category) && projectMatchesSearch(project, search));
    return filtered.sort((first, second) => {
      const diff = new Date(first.created_at || 0).getTime() - new Date(second.created_at || 0).getTime();
      return sortOrder === 'newest' ? -diff : diff;
    });
  }, [projects, category, search, sortOrder]);

  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = results.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return {
    search,
    setSearch,
    category,
    setCategory,
    sortOrder,
    setSortOrder,
    categories,
    results,
    visible,
    pageCount,
    currentPage,
    rangeStart: results.length ? (currentPage - 1) * pageSize + 1 : 0,
    rangeEnd: Math.min(currentPage * pageSize, results.length),
    isFiltered: Boolean(search) || category !== 'all',
    isActiveCategory: (value) => normalizeCategory(category) === normalizeCategory(value),
    goToPage: (next) => {
      setPage(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };
}
