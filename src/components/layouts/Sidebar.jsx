import React from 'react';
import { FiBookmark, FiFileText, FiGrid, FiHome, FiImage, FiMail, FiStar, FiUser, FiX, FiZap } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { splitBio } from '../../utils/projectUtils';

export const NAV_ITEMS = [
  { id: 'home', labelKey: 'nav.home', icon: FiHome, path: '/' },
  { id: 'projects', labelKey: 'nav.projects', icon: FiGrid, path: '/projects' },
  { id: 'about', labelKey: 'nav.about', icon: FiUser, path: '/about' },
  { id: 'skills', labelKey: 'nav.skills', icon: FiStar, path: '/about' },
  { id: 'contact', labelKey: 'nav.contact', icon: FiMail, path: '/contact' },
  { id: 'cv', labelKey: 'cv.nav', icon: FiFileText, path: '/cv' },
  { id: 'saved', labelKey: 'nav.saved', icon: FiBookmark, path: '/saved-projects', requiresUser: true },
];

export default function Sidebar({ items, activeNav, onNavClick, collapsed, open, profile, recentProjects, isMobile, onClose, onOpenProject }) {
  const { t } = useLanguage();
  const initials = profile?.name
    ? profile.name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'ME';
  const showLabels = !collapsed || isMobile;

  return (
    <aside className={`sp-sidebar${collapsed && !isMobile ? ' is-collapsed' : ''}${open ? ' is-open' : ''}`} aria-label="Sidebar" aria-hidden={isMobile && !open ? true : undefined}>
      <div className="sp-sidebar-head">
        <div className="sp-logo">
          <span className="sp-logo-mark">
            <FiZap size={18} />
          </span>
          {showLabels && <span>dayess</span>}
        </div>
        {isMobile && (
          <button type="button" className="sp-icon-btn" onClick={onClose} aria-label={t('nav.closeMenu')} tabIndex={open ? 0 : -1}>
            <FiX size={18} />
          </button>
        )}
      </div>

      <nav className="sp-nav" aria-label="Main">
        {items.map(({ id, labelKey, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`sp-nav-item${activeNav === id ? ' is-active' : ''}`}
            onClick={() => onNavClick(id)}
            aria-current={activeNav === id ? 'true' : undefined}
            title={!showLabels ? t(labelKey) : undefined}
            tabIndex={isMobile && !open ? -1 : 0}
          >
            <Icon size={20} aria-hidden="true" />
            {showLabels && t(labelKey)}
          </button>
        ))}
      </nav>

      {showLabels && recentProjects?.length > 0 && (
        <div className="sp-recent">
          <p className="sp-recent-title">{t('home.recentProjects')}</p>
          {recentProjects.slice(0, 3).map((item) => (
            <button key={item.id} type="button" className="sp-recent-item" onClick={() => onOpenProject(item)} tabIndex={isMobile && !open ? -1 : 0}>
              <span className="sp-thumb">{item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <FiImage size={16} />}</span>
              <span style={{ minWidth: 0 }}>
                <strong>{item.title}</strong>
                <small>{t('nav.projects')}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="sp-profile">
        <span className="sp-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : initials}</span>
        {showLabels && (
          <span style={{ minWidth: 0 }}>
            <strong>{profile?.name || 'Owner'}</strong>
            <small>{splitBio(profile?.bio).role || t('home.role')}</small>
          </span>
        )}
      </div>
    </aside>
  );
}
