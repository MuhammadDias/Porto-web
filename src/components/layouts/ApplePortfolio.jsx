import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useDragControls, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  FiArrowUpRight,
  FiBookmark,
  FiCheck,
  FiChevronRight,
  FiCode,
  FiCopy,
  FiEye,
  FiGithub,
  FiHeart,
  FiInstagram,
  FiLinkedin,
  FiMail,
  FiMapPin,
  FiMenu,
  FiMonitor,
  FiMoon,
  FiPhone,
  FiSearch,
  FiSun,
  FiUser,
  FiX,
} from 'react-icons/fi';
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
import './ApplePortfolio.css';

const EASE = [0.25, 0.1, 0.25, 1];
const SOCIAL_ICONS = { github: FiGithub, linkedin: FiLinkedin, instagram: FiInstagram };
const PAGE_SIZE = 6;

const modeButtons = [
  { id: 'light', Icon: FiSun, labelKey: 'nav.light' },
  { id: 'dark', Icon: FiMoon, labelKey: 'nav.dark' },
  { id: 'system', Icon: FiMonitor, labelKey: 'nav.system' },
];

/** Fade + rise once when scrolled into view (transforms are dropped under reduced motion by MotionConfig). */
function Reveal({ as = 'div', delay = 0, className, children, ...rest }) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, ease: EASE, delay }}
      {...rest}
    >
      {children}
    </Component>
  );
}

const firstSentences = (text, max) =>
  plainText(text)
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, max);

/** Short points for the featured project: CV bullets if written, else description sentences. */
const projectPoints = (project) => {
  const bullets = Array.isArray(project?.cv_bullets) ? project.cv_bullets.filter(Boolean) : [];
  return (bullets.length ? bullets : firstSentences(project?.description, 4)).slice(0, 4);
};

function AppleNav({ user }) {
  const { lang, setLang, t } = useLanguage();
  const { mode, setModeManual } = useTheme();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const links = [
    { label: t('nav.home'), path: '/' },
    { label: t('nav.about'), path: '/about' },
    { label: t('nav.projects'), path: '/projects' },
    { label: t('nav.contact'), path: '/contact' },
    { label: t('cv.nav'), path: '/cv' },
    ...(user ? [{ label: t('nav.saved'), path: '/saved-projects' }] : []),
  ];
  const isActive = (path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const languageSwitch = (
    <div className="ap-segment" role="group" aria-label={t('nav.language')}>
      {['id', 'en'].map((code) => (
        <button key={code} type="button" className={lang === code ? 'is-active' : ''} aria-pressed={lang === code} onClick={() => setLang(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
  const modeSwitch = (
    <div className="ap-segment" role="group" aria-label={t('nav.colorMode')}>
      {modeButtons.map(({ id, Icon, labelKey }) => (
        <button key={id} type="button" className={mode === id ? 'is-active' : ''} aria-pressed={mode === id} onClick={() => setModeManual(id)} aria-label={t(labelKey)} title={t(labelKey)}>
          <Icon aria-hidden="true" />
        </button>
      ))}
    </div>
  );

  return (
    <header className="ap-nav">
      <div className="ap-nav-inner">
        <Link className="ap-brand" to="/" aria-label={t('nav.home')}>
          Dias
        </Link>
        <nav className="ap-nav-links" aria-label="Main">
          {links.map((link) => (
            <NavLink key={link.path} to={link.path} className={isActive(link.path) ? 'is-active' : ''} aria-current={isActive(link.path) ? 'page' : undefined}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="ap-nav-tools">
          <div className="ap-desktop-only">{languageSwitch}</div>
          <div className="ap-desktop-only">{modeSwitch}</div>
          <Link className="ap-icon-button" to={user ? '/admin' : '/admin/login'} aria-label={user ? t('nav.dashboard') : t('nav.adminLogin')} title={user ? t('nav.dashboard') : t('nav.adminLogin')}>
            <FiUser aria-hidden="true" />
          </Link>
          <button type="button" className="ap-icon-button ap-menu-toggle" onClick={() => setOpen((value) => !value)} aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')} aria-expanded={open} aria-controls="ap-mobile-menu">
            {open ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            id="ap-mobile-menu"
            className="ap-mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <nav aria-label="Mobile">
              {links.map((link, index) => (
                <motion.div key={link.path} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 + index * 0.04, duration: 0.35, ease: EASE }}>
                  <NavLink to={link.path} className={isActive(link.path) ? 'is-active' : ''}>
                    {link.label}
                  </NavLink>
                </motion.div>
              ))}
            </nav>
            <div className="ap-mobile-tools">
              {languageSwitch}
              {modeSwitch}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function ProjectStats({ project, compact = false }) {
  const { t } = useLanguage();
  const stats = useProjectStats(project.id);
  return (
    <div className={`ap-stats${compact ? ' is-compact' : ''}`}>
      <span title={t('common.totalViews')}>
        <FiEye aria-hidden="true" /> {formatCount(stats.views)}
      </span>
      {stats.canInteract ? (
        <>
          <button type="button" className={stats.liked ? 'is-on' : ''} onClick={stats.like} disabled={stats.busy.like} aria-label={t('projects.like')} aria-pressed={stats.liked}>
            <FiHeart aria-hidden="true" /> {formatCount(stats.likes)}
          </button>
          <button type="button" className={stats.bookmarked ? 'is-on' : ''} onClick={stats.bookmark} disabled={stats.busy.bookmark} aria-label={t('projects.bookmark')} aria-pressed={stats.bookmarked}>
            <FiBookmark aria-hidden="true" />
          </button>
        </>
      ) : (
        <span title={t('projects.liked')}>
          <FiHeart aria-hidden="true" /> {formatCount(stats.likes)}
        </span>
      )}
    </div>
  );
}

function ProjectCard({ project, onOpen, index = 0 }) {
  const { t } = useLanguage();
  const tags = parseTags(project.tags).slice(0, 3);
  const category = splitCategories(project.category)[0];

  return (
    <Reveal as="article" className="ap-card" delay={(index % 3) * 0.07}>
      <button type="button" className="ap-card-media" onClick={() => onOpen(project)} aria-label={`${t('home.viewDetail')}: ${project.title}`}>
        {project.image_url ? (
          <img src={project.image_url} alt="" loading="lazy" width="640" height="400" />
        ) : (
          <span className="ap-card-placeholder">
            <FiCode aria-hidden="true" />
          </span>
        )}
      </button>
      <div className="ap-card-body">
        {category && <p className="ap-eyebrow">{formatCategory(category)}</p>}
        <h3>{project.title}</h3>
        <p className="ap-card-text">{plainText(project.description)}</p>
        {tags.length > 0 && (
          <ul className="ap-tags">
            {tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        )}
        <div className="ap-card-footer">
          <button type="button" className="ap-link" onClick={() => onOpen(project)}>
            {t('home.view')} <FiChevronRight aria-hidden="true" />
          </button>
          <ProjectStats project={project} compact />
        </div>
      </div>
    </Reveal>
  );
}

function ProjectGrid({ projects, onOpen }) {
  return (
    <div className="ap-grid">
      {projects.map((project, index) => (
        <ProjectCard key={project.id} project={project} onOpen={onOpen} index={index} />
      ))}
    </div>
  );
}

function ProjectSheet({ project, onClose }) {
  const { t } = useLanguage();
  const closeRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 734px)').matches);
  useModalBehavior(Boolean(project), onClose);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 734px)');
    const onChange = (event) => setIsMobile(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (project) closeRef.current?.focus({ preventScroll: true });
  }, [project]);

  const liveUrl = project && safeExternalUrl(project.project_url);
  const codeUrl = project && safeExternalUrl(project.code);
  const tags = project ? parseTags(project.tags) : [];
  const categories = project ? splitCategories(project.category) : [];
  const hidden = isMobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 16 };

  return (
    <AnimatePresence>
      {project && (
        <motion.div className="ap-sheet-backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          <motion.section
            className="ap-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ap-sheet-title"
            onClick={(event) => event.stopPropagation()}
            initial={hidden}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={hidden}
            transition={reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 30 }}
            drag={isMobile && !reduceMotion ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="ap-sheet-handle" aria-hidden="true" onPointerDown={(event) => dragControls.start(event)}>
              <span className="ap-sheet-grabber" />
            </div>
            <button ref={closeRef} type="button" className="ap-sheet-close" onClick={onClose} aria-label={t('common.close')}>
              <FiX aria-hidden="true" />
            </button>
            {project.image_url && <img className="ap-sheet-image" src={project.image_url} alt={project.title} width="960" height="600" />}
            <div className="ap-sheet-body">
              {categories.length > 0 && <p className="ap-eyebrow">{categories.map(formatCategory).join(' · ')}</p>}
              <h2 id="ap-sheet-title">{project.title}</h2>
              {project.description && <p className="ap-sheet-text">{plainText(project.description)}</p>}
              {tags.length > 0 && (
                <ul className="ap-tags">
                  {tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              )}
              <ProjectStats project={project} />
              {(liveUrl || codeUrl) && (
                <div className="ap-actions">
                  {liveUrl && (
                    <a className="ap-button" href={liveUrl} target="_blank" rel="noopener noreferrer">
                      {t('projects.viewLiveProject')} <FiArrowUpRight aria-hidden="true" />
                    </a>
                  )}
                  {codeUrl && (
                    <a className="ap-link" href={codeUrl} target="_blank" rel="noopener noreferrer">
                      {t('projects.viewCode')} <FiChevronRight aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SectionHeading({ eyebrow, title, sub, action }) {
  return (
    <Reveal className="ap-section-head">
      <div>
        {eyebrow && <p className="ap-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {sub && <p className="ap-sub">{sub}</p>}
      </div>
      {action}
    </Reveal>
  );
}

function FeaturedStory({ project, onOpen }) {
  const { t } = useLanguage();
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const parallax = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const points = projectPoints(project);
  if (!points.length) return null;

  return (
    <section className="ap-section ap-story" ref={ref}>
      <div className="ap-container">
        <SectionHeading eyebrow={t('home.featured')} title={project.title} />
        <div className="ap-story-grid">
          <div className="ap-story-visual">
            <button type="button" className="ap-story-media" onClick={() => onOpen(project)} aria-label={`${t('home.viewDetail')}: ${project.title}`}>
              {project.image_url ? (
                <motion.img src={project.image_url} alt="" loading="lazy" width="960" height="600" style={reduceMotion ? undefined : { y: parallax }} />
              ) : (
                <span className="ap-card-placeholder">
                  <FiCode aria-hidden="true" />
                </span>
              )}
            </button>
          </div>
          <ol className="ap-story-points">
            {points.map((point, index) => (
              <motion.li
                key={point}
                className={index === active ? 'is-active' : ''}
                onViewportEnter={() => setActive(index)}
                viewport={{ amount: 0.6, margin: '-20% 0px -20% 0px' }}
              >
                <span className="ap-story-index">{String(index + 1).padStart(2, '0')}</span>
                <p>{point}</p>
              </motion.li>
            ))}
            <li className="ap-story-cta">
              <button type="button" className="ap-link" onClick={() => onOpen(project)}>
                {t('home.viewDetail')} <FiChevronRight aria-hidden="true" />
              </button>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

function SkillTile({ skill, index }) {
  const Icon = getSkillIcon(skill);
  const level = clampLevel(skill.level);
  return (
    <Reveal className="ap-bento-tile ap-skill" delay={(index % 4) * 0.06}>
      <Icon aria-hidden="true" size={24} strokeWidth={1.6} />
      <strong>{skill.name}</strong>
      <span className="ap-skill-level">
        <span className="ap-meter" role="progressbar" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} aria-label={skill.name}>
          <span style={{ width: `${level}%` }} />
        </span>
        {level}%
      </span>
    </Reveal>
  );
}

function SkillsBento({ skills }) {
  const { t } = useLanguage();
  if (!skills.length) return <p className="ap-empty">{t('about.noSkills')}</p>;
  return (
    <div className="ap-bento ap-bento-skills">
      {skills.map((skill, index) => (
        <SkillTile key={skill.id || skill.name} skill={skill} index={index} />
      ))}
    </div>
  );
}

function HomeScreen({ profile, projects, skills, experiences, totalViews, onOpen }) {
  const { t } = useLanguage();
  const bio = splitBio(profile?.bio);
  const featured = projects[0];
  const recent = projects.slice(featured ? 1 : 0, featured ? 4 : 3);
  const stats = [
    { value: projects.length, label: t('home.recentProjects') },
    { value: skills.length, label: t('about.skills') },
    { value: experiences.length, label: t('about.experience') },
    { value: formatCount(totalViews), label: t('common.totalViews') },
  ];

  return (
    <main>
      <section className="ap-hero">
        <motion.div className="ap-container ap-hero-inner" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: EASE }}>
          {profile?.avatar_url && <img className="ap-hero-avatar" src={profile.avatar_url} alt="" width="88" height="88" />}
          <p className="ap-hero-eyebrow">
            <span className="ap-dot" aria-hidden="true" />
            {t('home.availability')}
          </p>
          <h1>{profile?.name || OWNER.fullName}</h1>
          <p className="ap-hero-role">{bio.role || t('home.role')}</p>
          <p className="ap-hero-sub">{bio.description || t('home.description')}</p>
          <div className="ap-actions ap-actions-center">
            <Link className="ap-button" to="/projects">
              {t('home.viewProjects')}
            </Link>
            <Link className="ap-link" to="/contact">
              {t('home.contactMe')} <FiChevronRight aria-hidden="true" />
            </Link>
          </div>
        </motion.div>
      </section>

      <section className="ap-section ap-section-alt" aria-labelledby="ap-glance">
        <div className="ap-container">
          <SectionHeading title={<span id="ap-glance">{t('home.glance')}</span>} sub={t('home.glanceSub')} />
          <div className="ap-bento ap-bento-stats">
            {stats.map((stat, index) => (
              <Reveal key={stat.label} className={`ap-bento-tile ap-stat${index === 0 ? ' is-wide' : ''}`} delay={index * 0.07}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {featured && <FeaturedStory project={featured} onOpen={onOpen} />}

      {recent.length > 0 && (
        <section className="ap-section">
          <div className="ap-container">
            <SectionHeading
              title={t('home.workTitle')}
              sub={t('home.recentProjectsSub')}
              action={
                <Link className="ap-link" to="/projects">
                  {t('common.seeAll')} <FiChevronRight aria-hidden="true" />
                </Link>
              }
            />
            <ProjectGrid projects={recent} onOpen={onOpen} />
          </div>
        </section>
      )}

      <section className="ap-section ap-section-alt">
        <div className="ap-container">
          <SectionHeading
            title={t('home.skillsTitle')}
            sub={t('home.coreSkillsSub')}
            action={
              <Link className="ap-link" to="/about">
                {t('about.title')} <FiChevronRight aria-hidden="true" />
              </Link>
            }
          />
          <SkillsBento skills={skills.slice(0, 8)} />
        </div>
      </section>

      <section className="ap-section ap-cta">
        <Reveal className="ap-container ap-cta-inner">
          <h2>{t('home.talkTitle')}</h2>
          <p className="ap-sub">{t('contact.subtitle')}</p>
          <div className="ap-actions ap-actions-center">
            <Link className="ap-button" to="/contact">
              {t('home.contactMe')}
            </Link>
            <Link className="ap-link" to="/cv">
              {t('cv.nav')} <FiChevronRight aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </section>
    </main>
  );
}

function PageHeader({ eyebrow, title, sub, children }) {
  return (
    <section className="ap-page-head">
      <div className="ap-container">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          {eyebrow && <p className="ap-eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          {sub && <p className="ap-sub">{sub}</p>}
          {children}
        </motion.div>
      </div>
    </section>
  );
}

function ProjectsScreen({ projects, onOpen }) {
  const { t } = useLanguage();
  const { search, setSearch, sortOrder, setSortOrder, setCategory, categories, results, visible, pageCount, currentPage, rangeStart, rangeEnd, isFiltered, isActiveCategory, goToPage } =
    useProjectBrowser(projects, PAGE_SIZE);

  return (
    <main>
      <PageHeader eyebrow={t('projects.selectedWork')} title={t('projects.title')} sub={t('home.recentProjectsSub')} />
      <section className="ap-section ap-section-tight">
        <div className="ap-container">
          <div className="ap-toolbar">
            <label className="ap-search">
              <FiSearch aria-hidden="true" />
              <span className="sr-only">{t('projects.search')}</span>
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('projects.search')} />
            </label>
            <label className="ap-select">
              <span className="sr-only">{t('projects.sort')}</span>
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="newest">{t('projects.newest')}</option>
                <option value="oldest">{t('projects.oldest')}</option>
              </select>
            </label>
          </div>
          {categories.length > 0 && (
            <div className="ap-chips" role="group" aria-label={t('projects.title')}>
              <button type="button" className={isActiveCategory('all') ? 'is-active' : ''} aria-pressed={isActiveCategory('all')} onClick={() => setCategory('all')}>
                {t('projects.all')}
              </button>
              {categories.map((item) => (
                <button type="button" key={item} className={isActiveCategory(item) ? 'is-active' : ''} aria-pressed={isActiveCategory(item)} onClick={() => setCategory(item)}>
                  {formatCategory(item)}
                </button>
              ))}
            </div>
          )}
          {visible.length ? (
            <ProjectGrid projects={visible} onOpen={onOpen} />
          ) : (
            <div className="ap-empty">
              <strong>{t('projects.noProjects')}</strong>
              {isFiltered && <span>{t('projects.noResultsHint')}</span>}
            </div>
          )}
          {results.length > PAGE_SIZE && (
            <nav className="ap-pagination" aria-label="Pagination">
              <span>{t('projects.showing', { from: rangeStart, to: rangeEnd, total: results.length })}</span>
              <div>
                <button type="button" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)} aria-label={t('projects.prevPage')}>
                  ‹
                </button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                  <button type="button" key={number} className={number === currentPage ? 'is-active' : ''} aria-current={number === currentPage ? 'page' : undefined} onClick={() => goToPage(number)}>
                    {number}
                  </button>
                ))}
                <button type="button" disabled={currentPage >= pageCount} onClick={() => goToPage(currentPage + 1)} aria-label={t('projects.nextPage')}>
                  ›
                </button>
              </div>
            </nav>
          )}
        </div>
      </section>
    </main>
  );
}

function AboutScreen({ profile, skills, experiences }) {
  const { lang, t } = useLanguage();
  const biodata = getBiodata(profile);
  const formatDate = (value) => (value ? new Date(value).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { year: 'numeric', month: 'short' }) : '');

  return (
    <main>
      <PageHeader eyebrow={t('nav.about')} title={t('about.title')} sub={t('about.subtitle')} />
      <section className="ap-section ap-section-tight">
        <div className="ap-container ap-bento ap-bento-about">
          <Reveal className="ap-bento-tile ap-about-photo">
            <img src={profile?.avatar_url || '/Dayess_1.png'} alt={biodata.name} loading="lazy" width="480" height="600" />
          </Reveal>
          <Reveal className="ap-bento-tile ap-about-bio" delay={0.07}>
            <h2>{biodata.name}</h2>
            <p>{profile?.bio || t('home.description')}</p>
            <div className="ap-actions">
              <Link className="ap-button" to="/cv">
                {t('cv.nav')}
              </Link>
              <Link className="ap-link" to="/contact">
                {t('about.contact')} <FiChevronRight aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
          <Reveal className="ap-bento-tile ap-about-facts" delay={0.14}>
            <dl>
              {Object.entries(biodata).map(([key, value]) => (
                <div key={key}>
                  <dt>{t(`about.biodata.${key}`)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>
      <section className="ap-section ap-section-alt">
        <div className="ap-container">
          <SectionHeading title={t('home.skillsTitle')} />
          <SkillsBento skills={skills} />
        </div>
      </section>
      <section className="ap-section">
        <div className="ap-container">
          <SectionHeading title={t('about.experience')} />
          {experiences.length ? (
            <ol className="ap-timeline">
              {experiences.map((item, index) => (
                <Reveal as="li" key={item.id} delay={(index % 3) * 0.06}>
                  <span className="ap-timeline-date">
                    {formatDate(item.start_date)} – {item.end_date ? formatDate(item.end_date) : t('common.present')}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p className="ap-timeline-org">{item.company}</p>
                    {item.description && <p className="ap-timeline-text">{item.description}</p>}
                  </div>
                </Reveal>
              ))}
            </ol>
          ) : (
            <p className="ap-empty">{t('about.noExp')}</p>
          )}
        </div>
      </section>
    </main>
  );
}

function ContactScreen({ profile }) {
  const { t } = useLanguage();
  const { formData, interests, loading, copied, email, toggleInterest, update, copyEmail, handleSubmit } = useContactForm();

  return (
    <main>
      <PageHeader eyebrow={t('nav.contact')} title={t('home.talkTitle')} sub={t('contact.subtitle')} />
      <section className="ap-section ap-section-tight">
        <div className="ap-container ap-contact">
          <Reveal as="aside" className="ap-contact-info">
            <div className="ap-contact-person">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="" width="56" height="56" loading="lazy" /> : <span aria-hidden="true">{(profile?.name || 'D').charAt(0)}</span>}
              <div>
                <strong>{profile?.name || OWNER.fullName}</strong>
                <span>{splitBio(profile?.bio).role || t('home.role')}</span>
              </div>
            </div>
            <ul className="ap-contact-list">
              <li>
                <FiMail aria-hidden="true" />
                <div>
                  <small>{t('contact.email')}</small>
                  <a href={`mailto:${email}`}>{email}</a>
                </div>
                <button type="button" className="ap-icon-button" onClick={copyEmail} aria-label={t('contact.copyEmail')} title={t('contact.copyEmail')}>
                  {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                </button>
              </li>
              <li>
                <FiMapPin aria-hidden="true" />
                <div>
                  <small>{t('contact.location')}</small>
                  <a href={OWNER.mapsUrl} target="_blank" rel="noopener noreferrer">
                    {OWNER.locationShort}
                  </a>
                </div>
              </li>
              <li>
                <FiPhone aria-hidden="true" />
                <div>
                  <small>{t('contact.phone')}</small>
                  <a href={OWNER.phoneHref}>{OWNER.phoneLabel}</a>
                </div>
              </li>
            </ul>
            <SocialLinks label={t('contact.socials')} />
          </Reveal>
          <Reveal as="form" className="ap-form" onSubmit={handleSubmit} delay={0.08}>
            <fieldset>
              <legend>{t('contact.interest')}</legend>
              <div className="ap-chips">
                {interests.map((item) => {
                  const selected = formData.interests.includes(item.id);
                  return (
                    <button type="button" key={item.id} className={selected ? 'is-active' : ''} aria-pressed={selected} onClick={() => toggleInterest(item.id)}>
                      {selected && <FiCheck aria-hidden="true" />} {item.label}
                    </button>
                  );
                })}
              </div>
              <small className="ap-hint">{t('contact.selectMultiple')}</small>
            </fieldset>
            {formData.interests.includes('other') && (
              <label className="ap-field">
                <span>{t('contact.otherPlaceholder')}</span>
                <input value={formData.otherInterest} onChange={update('otherInterest')} required />
              </label>
            )}
            <div className="ap-field-row">
              <label className="ap-field">
                <span>{t('contact.yourName')}</span>
                <input autoComplete="name" value={formData.name} onChange={update('name')} required />
              </label>
              <label className="ap-field">
                <span>{t('contact.yourEmail')}</span>
                <input type="email" autoComplete="email" value={formData.email} onChange={update('email')} required />
              </label>
            </div>
            <label className="ap-field">
              <span>{t('contact.yourMessage')}</span>
              <textarea rows="5" value={formData.message} onChange={update('message')} required />
            </label>
            <button className="ap-button" type="submit" disabled={loading}>
              {loading ? t('contact.sending') : t('contact.send')}
            </button>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

function SavedScreen({ user, ready, onOpen }) {
  const { t } = useLanguage();
  const { saved, loading } = useSavedProjects(user, ready);

  let body;
  if (loading) body = <ThemeLoader fullScreen={false} label={t('saved.loading')} />;
  else if (!user)
    body = (
      <div className="ap-empty">
        <span>{t('saved.loginPrompt')}</span>
        <Link className="ap-button" to="/admin/login">
          {t('common.login')}
        </Link>
      </div>
    );
  else if (!saved.length)
    body = (
      <div className="ap-empty">
        <span>{t('saved.empty')}</span>
        <Link className="ap-link" to="/projects">
          {t('home.viewProjects')} <FiChevronRight aria-hidden="true" />
        </Link>
      </div>
    );
  else body = <ProjectGrid projects={saved} onOpen={onOpen} />;

  return (
    <main>
      <PageHeader eyebrow={t('nav.saved')} title={t('saved.title')} sub={t('saved.subtitle')} />
      <section className="ap-section ap-section-tight">
        <div className="ap-container">{body}</div>
      </section>
    </main>
  );
}

function NotFoundScreen() {
  const { t } = useLanguage();
  return (
    <main>
      <PageHeader eyebrow="404" title={t('status.notFoundTitle')} sub={t('status.notFoundMessage')}>
        <div className="ap-actions">
          <Link className="ap-button" to="/">
            {t('common.backHome')}
          </Link>
        </div>
      </PageHeader>
    </main>
  );
}

function SocialLinks({ label }) {
  return (
    <ul className="ap-socials" aria-label={label}>
      {SOCIALS.map((item) => {
        const Icon = SOCIAL_ICONS[item.id] || FiArrowUpRight;
        return (
          <li key={item.id}>
            <a className="ap-icon-button" href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label}>
              <Icon aria-hidden="true" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function AppleFooter() {
  const { t } = useLanguage();
  return (
    <footer className="ap-footer">
      <div className="ap-container ap-footer-inner">
        <p>
          © {new Date().getFullYear()} {OWNER.fullName} · {t('common.copyright')}
        </p>
        <SocialLinks label={t('contact.socials')} />
      </div>
    </footer>
  );
}

export default function ApplePortfolio() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const { theme } = useTheme();
  const { user, ready } = useAuth();
  const { profile, projects, skills, experiences, totalViews, loading, selectedProject, openProject, closeProject } = usePortfolioData();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (loading) return <ThemeLoader />;

  let content;
  if (pathname === '/contact') content = <ContactScreen profile={profile} />;
  else if (pathname === '/about') content = <AboutScreen profile={profile} skills={skills} experiences={experiences} />;
  else if (pathname === '/saved-projects') content = <SavedScreen user={user} ready={ready} onOpen={openProject} />;
  else if (pathname === '/projects' || pathname.startsWith('/projects/') || pathname === '/project') content = <ProjectsScreen projects={projects} onOpen={openProject} />;
  else if (pathname === '/' || pathname === '')
    content = <HomeScreen profile={profile} projects={projects} skills={skills} experiences={experiences} totalViews={totalViews} onOpen={openProject} />;
  else content = <NotFoundScreen />;

  // Project category routes share one screen, so they must not remount it on every filter change.
  const pageKey = pathname.startsWith('/projects') ? '/projects' : pathname;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`apple-theme theme-${theme}`}>
        <a className="ap-skip-link" href="#ap-content">
          {t('common.skipToContent')}
        </a>
        <AppleNav user={user} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pageKey}
            id="ap-content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
        <AppleFooter />
        <ProjectSheet project={selectedProject} onClose={closeProject} />
      </div>
    </MotionConfig>
  );
}
