import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiExternalLink, FiEye, FiFolder, FiGithub, FiHeart, FiMenu, FiMusic, FiPlay, FiSearch, FiStar, FiUser, FiX } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { getProjects } from '../../supabase/projectApi';
import { getProfile } from '../../supabase/profileApi';
import { getSkills } from '../../supabase/skillsApi';
import { getTotalViews, incrementViews } from '../../supabase/viewApi';
import { checkIfLiked } from '../../supabase/likeApi';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import ThemeLoader from '../ThemeLoader';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import ProjectCard from '../projects/ProjectCard';
import AboutSection from '../sections/AboutSection';
import SkillsSection from '../sections/SkillsSection';
import ContactSection from '../sections/ContactSection';
import {
  formatCategory,
  formatCount,
  normalizeCategory,
  parseTags,
  plainText,
  projectHasCategory,
  projectMatchesSearch,
  safeExternalUrl,
  splitBio,
  splitCategories,
  uniqueCategories,
} from '../../utils/projectUtils';
import './SpotifyPortfolio.css';

const SKILL_TABS = ['all', 'frontend', 'backend', 'design', 'tools'];
const SECTION_FOR_PATH = { '/': 'home', '/projects': 'projects', '/about': 'about', '/contact': 'contact', '/saved-projects': 'saved' };
const MOBILE_QUERY = '(max-width: 991px)';
const COLLAPSED_QUERY = '(min-width: 992px) and (max-width: 1199px)';

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
};

function ProjectSheet({ project, onClose }) {
  const { t } = useLanguage();
  const closeRef = useRef(null);
  useModalBehavior(Boolean(project), onClose);

  useEffect(() => {
    if (project) closeRef.current?.focus({ preventScroll: true });
  }, [project]);

  if (!project) return null;
  const liveUrl = safeExternalUrl(project.project_url);
  const codeUrl = safeExternalUrl(project.code);
  const tags = parseTags(project.tags);
  const categories = splitCategories(project.category);

  return createPortal(
    <div className="sp-modal-backdrop" onClick={onClose}>
      <div className="sp-modal" role="dialog" aria-modal="true" aria-labelledby="sp-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="sp-modal-handle" aria-hidden="true">
          <span />
        </div>
        <button ref={closeRef} type="button" className="sp-modal-close" onClick={onClose} aria-label={t('common.close')}>
          <FiX size={18} />
        </button>
        <div className="sp-modal-body">
          {project.image_url && (
            <div className="sp-modal-cover">
              <img src={project.image_url} alt={project.title} />
            </div>
          )}
          <span className="sp-badge">{categories.length ? categories.map(formatCategory).join(' · ') : t('common.uncategorized')}</span>
          <h2 id="sp-modal-title">{project.title}</h2>
          <p className="sp-modal-desc">{plainText(project.description) || t('common.noData')}</p>
          {tags.length > 0 && (
            <div className="sp-modal-tags">
              {tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}
          {(liveUrl || codeUrl) && (
            <div className="sp-actions" style={{ justifyContent: 'flex-start' }}>
              {liveUrl && (
                <a className="sp-btn sp-btn-primary" href={liveUrl} target="_blank" rel="noopener noreferrer">
                  <FiExternalLink /> {t('projects.viewLiveProject')}
                </a>
              )}
              {codeUrl && (
                <a className="sp-btn" href={codeUrl} target="_blank" rel="noopener noreferrer">
                  <FiGithub /> {t('projects.viewCode')}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function SpotifyPortfolio() {
  const { t, lang, setLang } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const isCollapsed = useMediaQuery(COLLAPSED_QUERY);

  const [activeNav, setActiveNav] = useState(SECTION_FOR_PATH[location.pathname] || 'home');
  const [searchVal, setSearchVal] = useState('');
  const [filter, setFilter] = useState('all');
  const [activeSkillTab, setActiveSkillTab] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState([]);
  const [totalViews, setTotalViews] = useState(0);
  const [likedIds, setLikedIds] = useState([]);
  const scrollRef = useRef(null);
  const scrollingTo = useRef(null);
  const scrollTimer = useRef(null);
  const navFromClick = useRef(false);

  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);

  const navItems = useMemo(() => NAV_ITEMS.filter((item) => !item.requiresUser || user), [user]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getProfile(), getProjects(), getSkills(), getTotalViews()]).then(([profResult, projResult, skillResult, viewsResult]) => {
      if (!active) return;
      if (profResult.status === 'fulfilled') setProfile(profResult.value);
      if (projResult.status === 'fulfilled') setProjects(projResult.value || []);
      if (skillResult.status === 'fulfilled') setSkills(skillResult.value || []);
      if (viewsResult.status === 'fulfilled') setTotalViews(viewsResult.value || 0);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Liked projects for the signed-in user (the "Saved" section).
  useEffect(() => {
    if (!user || !projects.length) {
      setLikedIds([]);
      return undefined;
    }
    let active = true;
    Promise.all(projects.map((project) => checkIfLiked(user.id, project.id).then((liked) => (liked ? project.id : null), () => null))).then((ids) => {
      if (active) setLikedIds(ids.filter(Boolean));
    });
    return () => {
      active = false;
    };
  }, [user, projects]);

  useEffect(() => {
    if (!isMobile) setSidebarOpen(false);
  }, [isMobile]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleEscape = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [sidebarOpen]);

  const scrollToSection = useCallback((id, smooth = true) => {
    const container = scrollRef.current;
    if (!container) return;
    setActiveNav(id);
    // Ignore scroll-spy while the smooth scroll is running.
    scrollingTo.current = id;
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      scrollingTo.current = null;
    }, 800);
    if (id === 'home') {
      container.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
      return;
    }
    const element = document.getElementById(`sp-${id}`);
    if (element) container.scrollTo({ top: element.offsetTop - 16, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // Deep links: /contact, /about, /projects... scroll to the matching section.
  useEffect(() => {
    if (loading) return;
    if (navFromClick.current) {
      // The click handler already scrolled to the exact section.
      navFromClick.current = false;
      return;
    }
    const section = location.pathname.startsWith('/projects') ? 'projects' : SECTION_FOR_PATH[location.pathname];
    if (location.pathname.startsWith('/projects/')) {
      const category = decodeURIComponent(location.pathname.split('/')[2] || '');
      if (category) setFilter(category);
    }
    if (section) window.requestAnimationFrame(() => scrollToSection(section, location.pathname !== '/'));
  }, [loading, location.pathname, scrollToSection]);

  const handleNavClick = (id) => {
    const item = NAV_ITEMS.find((navItem) => navItem.id === id);
    setSidebarOpen(false);
    if (item && item.path !== location.pathname) {
      navFromClick.current = true;
      navigate(item.path);
    }
    scrollToSection(id);
  };

  const handleScroll = (event) => {
    if (scrollingTo.current) return;
    const scrollTop = event.currentTarget.scrollTop;
    const ids = navItems.map((item) => item.id);
    let current = 'home';
    ids.forEach((id) => {
      if (id === 'home') return;
      const element = document.getElementById(`sp-${id}`);
      if (element && scrollTop >= element.offsetTop - 160) current = id;
    });
    if (current !== activeNav) setActiveNav(current);
  };

  const openProject = useCallback((project) => {
    setSelectedProject(project);
    setSidebarOpen(false);
    incrementViews(project.id).catch(() => {});
  }, []);
  const closeProject = useCallback(() => setSelectedProject(null), []);

  const projectTabs = useMemo(() => ['all', ...uniqueCategories(projects)], [projects]);
  const filtered = useMemo(() => projects.filter((project) => projectHasCategory(project, filter) && projectMatchesSearch(project, searchVal)), [projects, filter, searchVal]);
  const filteredSkills = skills.filter((skill) => activeSkillTab === 'all' || normalizeCategory(skill.category) === activeSkillTab);
  const likedProjects = projects.filter((project) => likedIds.includes(project.id));
  const { role, description } = splitBio(profile?.bio);

  const handleSearch = (event) => {
    setSearchVal(event.target.value);
    if (event.target.value && activeNav !== 'projects') scrollToSection('projects');
  };

  if (loading) return <ThemeLoader variant="spotify_ui" />;

  const stats = [
    { label: t('home.recentProjects'), value: formatCount(projects.length), icon: <FiFolder size={20} /> },
    { label: t('common.totalViews'), value: formatCount(totalViews), icon: <FiEye size={20} /> },
    user ? { label: t('projects.liked'), value: formatCount(likedProjects.length), icon: <FiHeart size={20} /> } : { label: t('about.skills'), value: formatCount(skills.length), icon: <FiStar size={20} /> },
    { label: 'Years Active', value: '3+', icon: <FiPlay size={20} /> },
  ];

  return (
    <div className="sp-root">
      <Sidebar
        items={navItems}
        activeNav={activeNav}
        onNavClick={handleNavClick}
        collapsed={isCollapsed}
        open={sidebarOpen}
        profile={profile}
        recentProjects={projects}
        isMobile={isMobile}
        onClose={() => setSidebarOpen(false)}
        onOpenProject={openProject}
      />
      {isMobile && <div className={`sp-overlay${sidebarOpen ? ' is-visible' : ''}`} onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      <div className="sp-main">
        <header className="sp-topbar">
          {isMobile && (
            <button type="button" className="sp-icon-btn" onClick={() => setSidebarOpen(true)} aria-label={t('nav.openMenu')} aria-expanded={sidebarOpen}>
              <FiMenu size={20} />
            </button>
          )}
          <label className="sp-search">
            <FiSearch size={18} aria-hidden="true" />
            <span className="sr-only">{t('projects.search')}</span>
            <input type="search" placeholder={t('projects.search')} value={searchVal} onChange={handleSearch} />
          </label>
          <span className="sp-spacer" />
          <div className="sp-lang" role="group" aria-label={t('nav.language')}>
            {['id', 'en'].map((code) => (
              <button key={code} type="button" className={lang === code ? 'is-active' : ''} aria-pressed={lang === code} onClick={() => setLang(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <Link className="sp-user" to={user ? '/admin' : '/admin/login'} title={user ? t('nav.dashboard') : t('nav.adminLogin')}>
            <span className="sp-avatar">{user?.email ? user.email.charAt(0).toUpperCase() : <FiUser size={14} />}</span>
            {!isMobile && <span>{user ? t('nav.dashboard') : t('common.login')}</span>}
          </Link>
        </header>

        <div className="sp-scroll" ref={scrollRef} onScroll={handleScroll}>
          <section className="sp-section" id="sp-home">
            <div className="sp-hero">
              <div className="sp-hero-row">
                <div className="sp-hero-cover">{profile?.avatar_url ? <img src={profile.avatar_url} alt={profile.name || ''} /> : <FiUser size={56} />}</div>
                <div style={{ minWidth: 0 }}>
                  <p className="sp-eyebrow">Portfolio</p>
                  <h1>{profile?.name || t('home.headline')}</h1>
                  <p className="sp-hero-role">{role || t('home.role')}</p>
                  <p className="sp-hero-desc">{description || t('home.description')}</p>
                  <p className="sp-hero-meta">
                    <strong>{projects.length}</strong> {t('projectCategory.projectsCount')} · <strong>{formatCount(totalViews)}</strong> {t('common.totalViews').toLowerCase()}
                  </p>
                </div>
              </div>
              <div className="sp-hero-actions">
                <button type="button" className="sp-btn sp-btn-primary" onClick={() => handleNavClick('projects')}>
                  <FiPlay fill="currentColor" /> {t('home.viewProjects')}
                </button>
                <button type="button" className="sp-btn" onClick={() => handleNavClick('contact')}>
                  {t('home.contactMe')}
                </button>
              </div>
            </div>
          </section>

          <section className="sp-section" id="sp-projects">
            <div className="sp-section-head">
              <div>
                <h2>{t('nav.projects')}</h2>
                <p>
                  {filtered.length} / {projects.length} {t('projectCategory.projectsCount')}
                </p>
              </div>
            </div>
            <div className="sp-tabs" role="group" aria-label={t('nav.projects')}>
              {projectTabs.map((tab) => {
                const isActive = normalizeCategory(filter) === normalizeCategory(tab);
                return (
                  <button key={tab} type="button" className={`sp-tab${isActive ? ' is-active' : ''}`} aria-pressed={isActive} onClick={() => setFilter(tab)}>
                    {tab === 'all' ? t('projects.all') : formatCategory(tab)}
                  </button>
                );
              })}
            </div>
            <div className="sp-grid">
              {filtered.length > 0 ? (
                filtered.map((project, index) => <ProjectCard key={project.id} project={project} index={index} onSelect={openProject} />)
              ) : (
                <div className="sp-empty">
                  <FiSearch size={32} />
                  <strong>{t('projects.noProjects')}</strong>
                  {t('projects.noResultsHint')}
                </div>
              )}
            </div>
          </section>

          {user && (
            <section className="sp-section" id="sp-saved">
              <div className="sp-section-head">
                <h2>{t('projects.liked')}</h2>
              </div>
              <div className="sp-grid">
                {likedProjects.length > 0 ? (
                  likedProjects.map((project, index) => <ProjectCard key={`liked-${project.id}`} project={project} index={index} onSelect={openProject} />)
                ) : (
                  <div className="sp-empty">{t('saved.empty')}</div>
                )}
              </div>
            </section>
          )}

          <div className="sp-stats">
            {stats.map((stat) => (
              <div className="sp-stat" key={stat.label}>
                {stat.icon}
                <strong>{stat.value}</strong>
                <small>{stat.label}</small>
              </div>
            ))}
          </div>

          <section className="sp-section" id="sp-about">
            <div className="sp-panel">
              <div className="sp-about-grid">
                <AboutSection profile={profile} onContact={() => handleNavClick('contact')} />
                <div className="sp-playlist">
                  <h3>
                    <FiMusic size={18} /> My Playlist
                  </h3>
                  <iframe
                    title="Spotify Playlist"
                    src="https://open.spotify.com/embed/playlist/0ESQAXfvKpcF6cPzQup8PN"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="sp-section" id="sp-skills">
            <div className="sp-section-head">
              <h2>{t('home.coreSkills')}</h2>
            </div>
            <div className="sp-tabs" role="group" aria-label={t('about.skills')}>
              {SKILL_TABS.map((tab) => (
                <button key={tab} type="button" className={`sp-tab${activeSkillTab === tab ? ' is-active' : ''}`} aria-pressed={activeSkillTab === tab} onClick={() => setActiveSkillTab(tab)}>
                  {tab === 'all' ? t('projects.all') : tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
            <SkillsSection skills={filteredSkills} />
          </section>

          <section className="sp-section" id="sp-contact">
            <ContactSection />
          </section>

          <footer className="sp-footer">
            © {new Date().getFullYear()} Muhammad Dias Al Izzat · {t('common.copyright')}
          </footer>
        </div>
      </div>

      {isMobile && (
        <nav className="sp-bottom-nav" aria-label="Bottom">
          {navItems
            .filter((item) => item.id !== 'skills' && item.id !== 'cv')
            .map(({ id, labelKey, icon: Icon }) => (
              <button key={id} type="button" className={activeNav === id ? 'is-active' : ''} onClick={() => handleNavClick(id)} aria-current={activeNav === id ? 'true' : undefined}>
                <Icon size={20} aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </button>
            ))}
        </nav>
      )}

      <ProjectSheet project={selectedProject} onClose={closeProject} />
    </div>
  );
}

