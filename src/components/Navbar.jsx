import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiGrid, FiLogOut, FiMenu, FiMonitor, FiMoon, FiSun, FiX } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n';
import { useTheme } from '../theme';

const navItems = [
  { key: 'nav.home', path: '/' },
  { key: 'nav.about', path: '/about' },
  { key: 'nav.projects', path: '/projects' },
  { key: 'nav.contact', path: '/contact' },
  { key: 'cv.nav', path: '/cv' },
];

const modes = [
  { id: 'system', icon: FiMonitor, labelKey: 'nav.system' },
  { id: 'light', icon: FiSun, labelKey: 'nav.light' },
  { id: 'dark', icon: FiMoon, labelKey: 'nav.dark' },
];

const pillClass = ({ isActive }) =>
  `nav-pill rounded-full px-4 py-1.5 text-sm uppercase tracking-wide transition-colors ${
    isActive ? 'nav-pill-active' : 'text-zinc-300 hover:bg-white/5 hover:text-white'
  }`;

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { mode, setModeManual } = useTheme();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setIsOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await signOut();
    setIsOpen(false);
    navigate('/');
  };

  const segment = (active) =>
    `rounded-full border px-2.5 py-1 text-xs uppercase tracking-[0.1em] transition-colors ${
      active ? 'border-white/60 text-white' : 'border-white/20 text-zinc-400 hover:border-white/40 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/85 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4 md:px-8">
        <Link to="/" className="text-2xl font-medium lowercase tracking-tight text-white transition-opacity hover:opacity-80 md:text-[2.2rem]">
          dayess
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {navItems.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === '/'} className={pillClass}>
              {t(item.key)}
            </NavLink>
          ))}
          {user && (
            <NavLink to="/saved-projects" className={pillClass}>
              {t('nav.saved')}
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 lg:flex">
            <div className="flex items-center gap-1" role="group" aria-label={t('nav.language')}>
              <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={segment(lang === 'id')}>
                ID
              </button>
              <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={segment(lang === 'en')}>
                EN
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-white/20 p-1" role="group" aria-label={t('nav.colorMode')}>
              {modes.map(({ id, icon: Icon, labelKey }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModeManual(id)}
                  aria-pressed={mode === id}
                  aria-label={t(labelKey)}
                  title={t(labelKey)}
                  className={`rounded-full p-1.5 transition-colors ${mode === id ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
            {user && (
              <>
                <Link to="/admin" className={segment(false)} title={t('nav.dashboard')}>
                  <span className="inline-flex items-center gap-1.5">
                    <FiGrid className="h-3.5 w-3.5" /> {t('nav.dashboard')}
                  </span>
                </Link>
                <button type="button" onClick={handleLogout} className="icon-button h-8 w-8 text-zinc-400 hover:text-red-400" aria-label={t('nav.logout')} title={t('nav.logout')}>
                  <FiLogOut className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>

          <div ref={menuRef} className="relative lg:hidden">
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              className="icon-button h-11 w-11 text-zinc-200"
              aria-label={isOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={isOpen}
              aria-controls="mobile-menu"
            >
              {isOpen ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
            </button>

            {isOpen && (
              <div
                id="mobile-menu"
                className="mobile-dropdown absolute right-0 top-[calc(100%+10px)] w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-white/20 bg-black/95 p-3 shadow-[0_16px_36px_rgba(0,0,0,0.45)]"
              >
                <nav className="space-y-1.5" aria-label="Mobile">
                  {navItems.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center rounded-xl border px-3 text-sm uppercase tracking-[0.12em] transition-colors ${
                          isActive ? 'nav-pill-active border-white/45 text-white' : 'border-white/10 text-zinc-300 hover:border-white/30 hover:text-white'
                        }`
                      }
                    >
                      {t(item.key)}
                    </NavLink>
                  ))}
                </nav>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3" role="group" aria-label={t('nav.language')}>
                  {['id', 'en'].map((code) => (
                    <button key={code} type="button" onClick={() => setLang(code)} aria-pressed={lang === code} className={`min-h-[40px] rounded-xl ${segment(lang === code)}`}>
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={t('nav.colorMode')}>
                  {modes.map(({ id, icon: Icon, labelKey }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setModeManual(id)}
                      aria-pressed={mode === id}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl ${segment(mode === id)}`}
                    >
                      <Icon className="h-3.5 w-3.5" /> <span className="text-[10px]">{t(labelKey)}</span>
                    </button>
                  ))}
                </div>

                {user && (
                  <div className="mt-3 space-y-1.5 border-t border-white/15 pt-3">
                    <Link to="/saved-projects" className="flex min-h-[44px] items-center rounded-xl border border-white/10 px-3 text-sm uppercase tracking-[0.12em] text-zinc-300 transition-colors hover:border-white/30 hover:text-white">
                      {t('nav.saved')}
                    </Link>
                    <Link to="/admin" className="flex min-h-[44px] items-center rounded-xl border border-white/10 px-3 text-sm uppercase tracking-[0.12em] text-zinc-300 transition-colors hover:border-white/30 hover:text-white">
                      {t('nav.dashboard')}
                    </Link>
                    <button type="button" onClick={handleLogout} className="flex min-h-[44px] w-full items-center rounded-xl border border-white/10 px-3 text-left text-sm uppercase tracking-[0.12em] text-zinc-300 transition-colors hover:border-white/30 hover:text-red-300">
                      {t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
