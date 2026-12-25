import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { FiArrowUpRight, FiBookmark, FiCheck, FiCode, FiCopy, FiEye, FiHeart, FiMenu, FiSearch, FiX } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { useTheme } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { useProjectStats } from '../../hooks/useProjectStats';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import { usePortfolioData } from '../../hooks/usePortfolioData';
import { useProjectBrowser } from '../../hooks/useProjectBrowser';
import { useContactForm } from '../../hooks/useContactForm';
import { useSavedProjects } from '../../hooks/useSavedProjects';
import ThemeLoader from '../ThemeLoader';
import { clampLevel, getBiodata, getSkillIcon, OWNER, SOCIALS } from './portfolioContent';
import { formatCategory, formatCount, parseTags, plainText, safeExternalUrl, splitBio, splitCategories } from '../../utils/projectUtils';
import './MaterialPortfolio.css';

const socials = SOCIALS.map((item) => ({ ...item, icon: item.materialIcon }));

function SkillIcon({ skill }) {
  const Icon = getSkillIcon(skill);
  return <Icon aria-hidden="true" size={20} strokeWidth={1.8} />;
}

function SkillCard({ skill, index, showCategory = true }) {
  const { t } = useLanguage();
  const level = clampLevel(skill.level);
  return (
    <article className="m3-skill-card">
      <div className={`m3-skill-icon tone-${index % 3}`}>
        <SkillIcon skill={skill} />
      </div>
      <div className="m3-skill-info">
        <div>
          <strong>{skill.name}</strong>
          <span>{level}%</span>
        </div>
        <div className="m3-progress" role="progressbar" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} aria-label={skill.name}>
          <span style={{ width: `${level}%` }} />
        </div>
        {showCategory && <small>{skill.category || t('home.coreSkillsSub')}</small>}
      </div>
    </article>
  );
}

const modeButtons = [
  { id: 'light', icon: 'light_mode', labelKey: 'nav.light' },
  { id: 'dark', icon: 'dark_mode', labelKey: 'nav.dark' },
  { id: 'system', icon: 'settings_suggest', labelKey: 'nav.system' },
];

function MaterialHeader({ profile, user }) {
  const { lang, setLang, t } = useLanguage();
  const { mode, setModeManual } = useTheme();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);

  const links = [
    { label: t('nav.home'), path: '/' },
    { label: t('nav.about'), path: '/about' },
    { label: t('nav.projects'), path: '/projects' },
    { label: t('nav.contact'), path: '/contact' },
    { label: t('cv.nav'), path: '/cv' },
    ...(user ? [{ label: t('nav.saved'), path: '/saved-projects' }] : []),
  ];

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) setMenuOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const isActive = (path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`));
  const initials = profile?.name?.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'D';

  return (
    <header className="m3-header" ref={headerRef}>
      <Link className="m3-brand" to="/" aria-label={t('nav.home')}>
        <span className="m3-brand-mark">D</span>
        <span className="m3-brand-text">
          <strong>{profile?.name || 'Dias'}</strong>
          <small>PORTFOLIO / {new Date().getFullYear()}</small>
        </span>
      </Link>

      <nav id="m3-main-navigation" className={`m3-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main">
        {links.map((link) => (
          <NavLink key={link.path} className={isActive(link.path) ? 'is-active' : ''} to={link.path} aria-current={isActive(link.path) ? 'page' : undefined}>
            {link.label}
          </NavLink>
        ))}
        {user && (
          <Link className="m3-admin-link" to="/admin">
            {t('nav.dashboard')}
          </Link>
        )}
        <div className="m3-nav-tools" role="group" aria-label={t('nav.language')}>
          <div className="m3-language-switch">
            {['id', 'en'].map((code) => (
              <button key={code} type="button" className={lang === code ? 'is-active' : ''} aria-pressed={lang === code} onClick={() => setLang(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <div className="m3-header-tools">
        <div className="m3-language-switch m3-desktop-only" role="group" aria-label={t('nav.language')}>
          {['id', 'en'].map((code) => (
            <button key={code} type="button" className={lang === code ? 'is-active' : ''} aria-pressed={lang === code} onClick={() => setLang(code)}>
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="m3-mode-switch" role="group" aria-label={t('nav.colorMode')}>
          {modeButtons.map((button) => (
            <button
              key={button.id}
              type="button"
              className={mode === button.id ? 'is-active' : ''}
              aria-pressed={mode === button.id}
              onClick={() => setModeManual(button.id)}
              aria-label={t(button.labelKey)}
              title={t(button.labelKey)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {button.icon}
              </span>
            </button>
          ))}
        </div>
        {user ? (
          <Link className="m3-user-pill" to="/admin" title={`${t('nav.dashboard')} · ${user.email}`} aria-label={t('nav.dashboard')}>
            {initials}
          </Link>
        ) : (
          <Link className="m3-user-pill" to="/admin/login" aria-label={t('nav.adminLogin')} title={t('nav.adminLogin')}>
            <span className="material-symbols-outlined" aria-hidden="true">
              person
            </span>
          </Link>
        )}
        <button
          type="button"
          className="m3-menu-button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          aria-expanded={menuOpen}
          aria-controls="m3-main-navigation"
        >
          {menuOpen ? <FiX /> : <FiMenu />}
        </button>
      </div>
    </header>
  );
}

function ProjectCard({ project, onOpen }) {
  const { t } = useLanguage();
  const stats = useProjectStats(project.id);
  const tags = parseTags(project.tags);
  const category = splitCategories(project.category)[0];
  const liveUrl = safeExternalUrl(project.project_url);
  const codeUrl = safeExternalUrl(project.code);

  return (
    <article className="m3-project-card">
      <button type="button" className="m3-project-image" onClick={() => onOpen(project)} aria-label={`${t('home.viewDetail')}: ${project.title}`}>
        {project.image_url ? (
          <img src={project.image_url} alt="" loading="lazy" />
        ) : (
          <span className="m3-image-placeholder">
            <FiCode />
          </span>
        )}
        {category && <span className="m3-image-badge">{formatCategory(category)}</span>}
      </button>
      <div className="m3-project-body">
        <div className="m3-project-metrics">
          <span title={t('common.totalViews')}>
            <FiEye aria-hidden="true" /> {formatCount(stats.views)}
          </span>
          {stats.canInteract ? (
            <>
              <button type="button" className={stats.liked ? 'is-liked' : ''} onClick={stats.like} disabled={stats.busy.like} aria-label={t('projects.like')} aria-pressed={stats.liked}>
                <FiHeart aria-hidden="true" className={stats.liked ? 'is-filled' : ''} /> {formatCount(stats.likes)}
              </button>
              <button type="button" className={stats.bookmarked ? 'is-saved' : ''} onClick={stats.bookmark} disabled={stats.busy.bookmark} aria-label={t('projects.bookmark')} aria-pressed={stats.bookmarked}>
                <FiBookmark aria-hidden="true" className={stats.bookmarked ? 'is-filled' : ''} />
              </button>
            </>
          ) : (
            <span title={t('projects.liked')}>
              <FiHeart aria-hidden="true" /> {formatCount(stats.likes)}
            </span>
          )}
        </div>
        <h3>{project.title}</h3>
        <p className="m3-project-description">{plainText(project.description)}</p>
        {tags.length > 0 && (
          <div className="m3-tag-row">
            {tags.slice(0, 4).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}
        <div className="m3-project-actions">
          <button type="button" onClick={() => onOpen(project)}>
            {t('home.viewDetail')} <FiArrowUpRight aria-hidden="true" />
          </button>
          {codeUrl && (
            <a href={codeUrl} target="_blank" rel="noopener noreferrer" aria-label={t('projects.viewCode')} title={t('projects.viewCode')}>
              <FiCode />
            </a>
          )}
          {liveUrl && (
            <a href={liveUrl} target="_blank" rel="noopener noreferrer" aria-label={t('projects.viewLiveProject')} title={t('projects.viewLiveProject')}>
              <FiArrowUpRight />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

function ProjectModal({ project, onClose }) {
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

  return (
    <div className="m3-modal-backdrop" onClick={onClose}>
      <section className="m3-project-modal" role="dialog" aria-modal="true" aria-labelledby="m3-project-title" onClick={(event) => event.stopPropagation()}>
        <button ref={closeRef} type="button" className="m3-modal-close" onClick={onClose} aria-label={t('common.close')}>
          <FiX />
        </button>
        {project.image_url && <img src={project.image_url} alt={project.title} />}
        {categories.length > 0 && <p className="m3-overline">{categories.map(formatCategory).join(' · ')}</p>}
        <h2 id="m3-project-title">{project.title}</h2>
        {project.description && <p>{plainText(project.description)}</p>}
        {tags.length > 0 && (
          <div className="m3-tag-row m3-modal-tags">
            {tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}
        {(liveUrl || codeUrl) && (
          <div className="m3-button-row">
            {liveUrl && (
              <a className="m3-button m3-button-primary" href={liveUrl} target="_blank" rel="noopener noreferrer">
                {t('projects.viewLiveProject')} <FiArrowUpRight />
              </a>
            )}
            {codeUrl && (
              <a className="m3-button" href={codeUrl} target="_blank" rel="noopener noreferrer">
                {t('projects.viewCode')} <FiCode />
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function PortfolioFooter() {
  const { t } = useLanguage();
  return (
    <footer className="m3-footer">
      <div>
        <span className="m3-status-dot" aria-hidden="true" />
        {t('home.availability')}
      </div>
      <p>
        © {new Date().getFullYear()} Muhammad Dias Al Izzat · {t('common.copyright')}
      </p>
      <div className="m3-footer-socials">
        {socials.map((item) => (
          <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label}>
            <span className="material-symbols-outlined" aria-hidden="true">
              {item.icon}
            </span>
          </a>
        ))}
      </div>
    </footer>
  );
}

function HomeScreen({ profile, projects, skills, experiences, totalViews, onOpen }) {
  const { t } = useLanguage();
  const featured = projects.slice(0, 3);
  const bio = splitBio(profile?.bio);
  const role = bio.role || t('home.role');
  const description = bio.description || t('home.description');
  const stats = [
    { value: projects.length, label: t('home.recentProjects'), icon: 'inventory_2', tone: 'teal' },
    { value: skills.length, label: t('about.skills'), icon: 'psychology', tone: 'indigo' },
    { value: experiences.length, label: t('about.experience'), icon: 'history_edu', tone: 'amber' },
    { value: formatCount(totalViews), label: t('common.totalViews'), icon: 'visibility', tone: 'teal' },
  ];

  return (
    <main className="m3-main">
      <section className="m3-hero">
        <div className="m3-hero-copy">
          <div className="m3-eyebrow">
            <span className="m3-status-dot" aria-hidden="true" />
            {t('home.availability')}
          </div>
          <p className="m3-overline">UI/UX DESIGN · FRONTEND DEVELOPMENT</p>
          <h1>{profile?.name || t('home.headline')}</h1>
          <p className="m3-hero-role">{role}</p>
          <p className="m3-hero-description">{description}</p>
          <div className="m3-button-row">
            <Link className="m3-button m3-button-primary" to="/projects">
              {t('home.viewProjects')} <FiArrowUpRight />
            </Link>
            <a className="m3-button" href="/CV DPR Fest.jpg" download="CV_Muhammad_Dias.jpg">
              {t('about.downloadCv')}{' '}
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
            </a>
            <Link className="m3-button" to="/contact">
              {t('home.contactMe')}
            </Link>
          </div>
          <div className="m3-hero-meta">
            <span>Sekargadung, Dukun, Gresik</span>
          </div>
        </div>
        <div className="m3-portrait-wrap">
          <div className="m3-portrait-frame">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt={profile.name || 'Profile'} /> : <div className="m3-portrait-fallback">{profile?.name?.charAt(0) || 'D'}</div>}
            <div className="m3-portrait-caption">
              <strong>{profile?.name || 'Muhammad Dias Al Izzat'}</strong>
              <span>{role}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="m3-stats" aria-label="Portfolio summary">
        {stats.map((stat) => (
          <article className={`m3-stat-card ${stat.tone}`} key={stat.label}>
            <div>
              <span className="material-symbols-outlined" aria-hidden="true">
                {stat.icon}
              </span>
              <small>{stat.label}</small>
            </div>
            <strong>{stat.value}</strong>
          </article>
        ))}
      </section>

      <section className="m3-section" id="skills">
        <div className="m3-section-heading">
          <div>
            <p className="m3-overline">{t('about.skills')}</p>
            <h2>{t('home.coreSkills')}</h2>
            <p>{t('home.coreSkillsSub')}</p>
          </div>
          <Link className="m3-text-link" to="/about">
            {t('about.title')} <FiArrowUpRight />
          </Link>
        </div>
        {skills.length ? (
          <div className="m3-skills-grid">
            {skills.map((skill, index) => (
              <SkillCard key={skill.id || skill.name} skill={skill} index={index} />
            ))}
          </div>
        ) : (
          <p className="m3-empty">{t('about.noSkills')}</p>
        )}
      </section>

      <section className="m3-section" id="featured-projects">
        <div className="m3-section-heading">
          <div>
            <p className="m3-overline">{t('projects.selectedWork')}</p>
            <h2>{t('home.recentProjects')}</h2>
            <p>{t('home.recentProjectsSub')}</p>
          </div>
          <Link className="m3-button" to="/projects">
            {t('common.seeAll')} <FiArrowUpRight />
          </Link>
        </div>
        {featured.length ? (
          <div className="m3-project-grid">
            {featured.map((project) => (
              <ProjectCard key={project.id} project={project} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <p className="m3-empty">{t('projects.noProjects')}</p>
        )}
      </section>

      <section className="m3-contact-banner">
        <div>
          <p className="m3-overline">{t('contact.title')}</p>
          <h2>{t('contact.subtitle')}</h2>
        </div>
        <Link className="m3-button m3-button-primary" to="/contact">
          {t('home.contactMe')} <FiArrowUpRight />
        </Link>
      </section>
    </main>
  );
}

const PAGE_SIZE = 6;

function ProjectsScreen({ projects, onOpen }) {
  const { t } = useLanguage();
  const browser = useProjectBrowser(projects, PAGE_SIZE);
  const { search, setSearch, category, setCategory, sortOrder, setSortOrder, categories, pageCount, currentPage, rangeStart, rangeEnd, goToPage } = browser;
  const sortedProjects = browser.results;
  const visibleProjects = browser.visible;
  const isActive = browser.isActiveCategory;

  return (
    <main className="m3-main m3-page-main">
      <section className="m3-page-heading">
        <p className="m3-overline">{t('projects.selectedWork')}</p>
        <h1>{t('projects.title')}</h1>
        <p>{t('home.recentProjectsSub')}</p>
        <div className="m3-page-count">
          <strong>{sortedProjects.length}</strong>
          <span>{t('projectCategory.projectsCount')}</span>
        </div>
      </section>
      <section className="m3-project-controls">
        <div className="m3-project-toolbar">
          <label className="m3-search">
            <FiSearch aria-hidden="true" />
            <span className="sr-only">{t('projects.search')}</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('projects.search')} />
          </label>
          <label className="m3-sort-control">
            <span className="material-symbols-outlined" aria-hidden="true">
              tune
            </span>
            <span>{t('projects.sort')}</span>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="newest">{t('projects.newest')}</option>
              <option value="oldest">{t('projects.oldest')}</option>
            </select>
          </label>
        </div>
        {categories.length > 0 && (
          <div className="m3-filter-row" role="group" aria-label={t('projects.title')}>
            <button type="button" className={isActive('all') ? 'is-active' : ''} aria-pressed={isActive('all')} onClick={() => setCategory('all')}>
              {t('projects.all')}
            </button>
            {categories.map((item) => (
              <button type="button" key={item} className={isActive(item) ? 'is-active' : ''} aria-pressed={isActive(item)} onClick={() => setCategory(item)}>
                {formatCategory(item)}
              </button>
            ))}
          </div>
        )}
      </section>
      {visibleProjects.length ? (
        <section className="m3-project-grid">
          {visibleProjects.map((project) => (
            <ProjectCard key={project.id} project={project} onOpen={onOpen} />
          ))}
        </section>
      ) : (
        <div className="m3-empty m3-empty-stack">
          <strong>{t('projects.noProjects')}</strong>
          {(search || category !== 'all') && <span>{t('projects.noResultsHint')}</span>}
        </div>
      )}
      {sortedProjects.length > PAGE_SIZE && (
        <nav className="m3-pagination" aria-label="Pagination">
          <span>{t('projects.showing', { from: rangeStart, to: rangeEnd, total: sortedProjects.length })}</span>
          <div>
            <button type="button" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)} aria-label={t('projects.prevPage')}>
              ‹
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
              <button
                type="button"
                key={pageNumber}
                className={currentPage === pageNumber ? 'is-active' : ''}
                aria-current={currentPage === pageNumber ? 'page' : undefined}
                onClick={() => goToPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button type="button" disabled={currentPage >= pageCount} onClick={() => goToPage(currentPage + 1)} aria-label={t('projects.nextPage')}>
              ›
            </button>
          </div>
        </nav>
      )}
    </main>
  );
}

function AboutScreen({ profile, skills, experiences }) {
  const { lang, t } = useLanguage();
  const biodata = getBiodata(profile);
  const formatDate = (value) => (value ? new Date(value).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { year: 'numeric', month: 'short' }) : '');

  return (
    <main className="m3-main m3-page-main">
      <section className="m3-page-heading">
        <p className="m3-overline">Creative Profile</p>
        <h1>{t('about.title')}</h1>
        <p>{t('about.subtitle')}</p>
      </section>
      <section className="m3-about-panel">
        <div className="m3-about-photo">{profile?.avatar_url ? <img src={profile.avatar_url} alt={profile.name} /> : <img src="/Dayess_1.png" alt={biodata.name} />}</div>
        <div>
          <h2>{biodata.name}</h2>
          <p>{profile?.bio || t('home.description')}</p>
          <dl className="m3-biodata">
            {Object.entries(biodata).map(([key, value]) => (
              <div key={key}>
                <dt>{t(`about.biodata.${key}`)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="m3-button-row">
            <a className="m3-button m3-button-primary" href="/CV DPR Fest.jpg" download="CV_Muhammad_Dias.jpg">
              {t('about.downloadCv')}{' '}
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
            </a>
            <Link className="m3-button" to="/contact">
              {t('about.contact')} <FiArrowUpRight />
            </Link>
          </div>
        </div>
      </section>
      <section className="m3-section">
        <div className="m3-section-heading">
          <div>
            <p className="m3-overline">{t('about.skills')}</p>
            <h2>{t('home.coreSkills')}</h2>
          </div>
        </div>
        {skills.length ? (
          <div className="m3-skills-grid">
            {skills.map((skill, index) => (
              <SkillCard key={skill.id || skill.name} skill={skill} index={index} showCategory={false} />
            ))}
          </div>
        ) : (
          <p className="m3-empty">{t('about.noSkills')}</p>
        )}
      </section>
      <section className="m3-section">
        <div className="m3-section-heading">
          <div>
            <p className="m3-overline">{t('about.experience')}</p>
            <h2>{t('about.experience')}</h2>
          </div>
        </div>
        {experiences.length ? (
          <div className="m3-experience-grid">
            {experiences.map((item) => (
              <article className="m3-experience-card" key={item.id}>
                <small>
                  {formatDate(item.start_date)} – {item.end_date ? formatDate(item.end_date) : t('common.present')}
                </small>
                <h3>{item.title}</h3>
                <strong>{item.company}</strong>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="m3-empty">{t('about.noExp')}</p>
        )}
      </section>
    </main>
  );
}

function ContactScreen({ profile }) {
  const { t } = useLanguage();
  const { formData, interests, loading, copied, email: CONTACT_EMAIL, toggleInterest, update, copyEmail, handleSubmit } = useContactForm();

  return (
    <main className="m3-main m3-page-main">
      <section className="m3-page-heading">
        <p className="m3-overline">{t('contact.title')}</p>
        <h1>{t('contact.title')}</h1>
        <p>{t('contact.subtitle')}</p>
      </section>
      <div className="m3-contact-layout">
        <aside className="m3-contact-aside">
          <section className="m3-contact-profile">
            <div className="m3-contact-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt={profile.name} /> : <span>{profile?.name?.charAt(0) || 'D'}</span>}</div>
            <div>
              <h2>{profile?.name || 'Muhammad Dias Al Izzat'}</h2>
              <p>{splitBio(profile?.bio).role || t('home.role')}</p>
              <span className="m3-online">
                <span className="m3-status-dot" aria-hidden="true" />
                {t('home.availability')}
              </span>
            </div>
          </section>
          <section className="m3-contact-links">
            <div className="m3-contact-link">
              <span className="material-symbols-outlined" aria-hidden="true">
                mail
              </span>
              <div>
                <small>{t('contact.email')}</small>
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              </div>
              <button type="button" onClick={copyEmail} aria-label={t('contact.copyEmail')} title={t('contact.copyEmail')}>
                {copied ? <FiCheck /> : <FiCopy />}
              </button>
            </div>
            <div className="m3-contact-link">
              <span className="material-symbols-outlined" aria-hidden="true">
                location_on
              </span>
              <div>
                <small>{t('contact.location')}</small>
                <a href={OWNER.mapsUrl} target="_blank" rel="noopener noreferrer">
                  {OWNER.locationShort}
                </a>
              </div>
            </div>
            <div className="m3-contact-link">
              <span className="material-symbols-outlined" aria-hidden="true">
                phone
              </span>
              <div>
                <small>{t('contact.phone')}</small>
                <a href={OWNER.phoneHref}>{OWNER.phoneLabel}</a>
              </div>
            </div>
          </section>
          <section className="m3-social-panel">
            <h3>{t('contact.socials')}</h3>
            <div>
              {socials.map((item) => (
                <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label}>
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {item.icon}
                  </span>
                </a>
              ))}
            </div>
          </section>
        </aside>
        <form className="m3-contact-form" onSubmit={handleSubmit}>
          <div className="m3-form-heading">
            <div>
              <p className="m3-overline">{t('contact.sendMessage')}</p>
              <h2>{t('contact.subtitle')}</h2>
            </div>
            <span className="m3-form-status">{loading ? t('contact.sending') : t('contact.ready')}</span>
          </div>
          <fieldset>
            <legend>{t('contact.interest')}</legend>
            <div className="m3-interest-grid">
              {interests.map((item) => {
                const selected = formData.interests.includes(item.id);
                return (
                  <button type="button" key={item.id} className={selected ? 'is-selected' : ''} aria-pressed={selected} onClick={() => toggleInterest(item.id)}>
                    {item.label}
                    {selected && <FiCheck aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {formData.interests.includes('other') && (
            <label>
              <span className="sr-only">{t('contact.otherPlaceholder')}</span>
              <input value={formData.otherInterest} onChange={update('otherInterest')} placeholder={t('contact.otherPlaceholder')} required />
            </label>
          )}
          <div className="m3-form-row">
            <label>
              {t('contact.yourName')}
              <input autoComplete="name" value={formData.name} onChange={update('name')} required />
            </label>
            <label>
              {t('contact.yourEmail')}
              <input type="email" autoComplete="email" value={formData.email} onChange={update('email')} required />
            </label>
          </div>
          <label>
            {t('contact.yourMessage')}
            <textarea rows="5" value={formData.message} onChange={update('message')} required />
          </label>
          <div className="m3-form-submit">
            <small>{t('contact.selectMultiple')}</small>
            <button className="m3-button m3-button-primary" type="submit" disabled={loading}>
              {loading ? t('contact.sending') : t('contact.send')} <FiArrowUpRight />
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function SavedScreen({ user, ready, onOpen }) {
  const { t } = useLanguage();
  const { saved, loading } = useSavedProjects(user, ready);

  return (
    <main className="m3-main m3-page-main">
      <section className="m3-page-heading">
        <p className="m3-overline">{t('nav.saved')}</p>
        <h1>{t('saved.title')}</h1>
        <p>{t('saved.subtitle')}</p>
      </section>
      {loading ? (
        <ThemeLoader fullScreen={false} label={t('saved.loading')} />
      ) : !user ? (
        <div className="m3-empty m3-empty-stack">
          <span>{t('saved.loginPrompt')}</span>
          <Link className="m3-button m3-button-primary" to="/admin/login">
            {t('common.login')}
          </Link>
        </div>
      ) : saved.length ? (
        <section className="m3-project-grid">
          {saved.map((project) => (
            <ProjectCard key={project.id} project={project} onOpen={onOpen} />
          ))}
        </section>
      ) : (
        <div className="m3-empty m3-empty-stack">
          <span>{t('saved.empty')}</span>
          <Link className="m3-button" to="/projects">
            {t('home.viewProjects')} <FiArrowUpRight />
          </Link>
        </div>
      )}
    </main>
  );
}

export default function MaterialPortfolio() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const { theme } = useTheme();
  const { user, ready } = useAuth();
  const { profile, projects, skills, experiences, totalViews, loading, selectedProject, openProject: handleOpenProject, closeProject: closeModal } = usePortfolioData();

  if (loading) return <ThemeLoader />;

  let content;
  if (pathname === '/contact') content = <ContactScreen profile={profile} />;
  else if (pathname === '/about') content = <AboutScreen profile={profile} skills={skills} experiences={experiences} />;
  else if (pathname === '/saved-projects') content = <SavedScreen user={user} ready={ready} onOpen={handleOpenProject} />;
  else if (pathname === '/projects' || pathname.startsWith('/projects/') || pathname === '/project') content = <ProjectsScreen projects={projects} onOpen={handleOpenProject} />;
  else if (pathname === '/' || pathname === '') content = <HomeScreen profile={profile} projects={projects} skills={skills} experiences={experiences} totalViews={totalViews} onOpen={handleOpenProject} />;
  else
    content = (
      <main className="m3-main m3-page-main">
        <section className="m3-page-heading m3-not-found">
          <p className="m3-overline">404</p>
          <h1>{t('status.notFoundTitle')}</h1>
          <p>{t('status.notFoundMessage')}</p>
          <div className="m3-button-row">
            <Link className="m3-button m3-button-primary" to="/">
              {t('common.backHome')}
            </Link>
          </div>
        </section>
      </main>
    );

  return (
    <div className={`material-theme theme-${theme}`}>
      <a className="m3-skip-link" href="#m3-content">
        Skip to content
      </a>
      <MaterialHeader profile={profile} user={user} />
      <div className="m3-screen-content" id="m3-content" key={pathname}>
        {content}
      </div>
      <PortfolioFooter />
      <ProjectModal project={selectedProject} onClose={closeModal} />
    </div>
  );
}
