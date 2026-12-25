import React from 'react';
import { useAppTheme } from '../context/ThemeContext';
import { useLanguage } from '../i18n';
import { useTheme } from '../theme';

/**
 * Loader that always matches the active layout theme (Classic / Spotify /
 * Material 3 / Apple) and color mode, so boot, route and data loading look the same.
 *
 * - fullScreen: covers the viewport with the theme background (boot / route).
 * - otherwise renders inline inside a section.
 */
export default function ThemeLoader({ label, fullScreen = true, variant }) {
  const { activeTheme } = useAppTheme();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const kind = variant || activeTheme || 'default';
  // Spotify is a dark-only layout; the others follow light/dark mode.
  const tone = kind === 'spotify_ui' ? 'dark' : theme;
  const text = label === undefined ? t('common.loadingContent') : label;

  return (
    <div
      className={`theme-loader theme-loader--${kind} theme-loader--${tone}${fullScreen ? ' theme-loader--full' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="theme-loader__inner">
        {kind === 'spotify_ui' && (
          <div className="theme-loader__bars" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        )}
        {kind === 'material_ui' && (
          <div className="theme-loader__m3" aria-hidden="true">
            <span className="theme-loader__m3-track" />
            <span className="theme-loader__m3-arc" />
            <span className="theme-loader__m3-mark">D</span>
          </div>
        )}
        {kind === 'apple_ui' && (
          <div className="theme-loader__apple" aria-hidden="true">
            <span className="theme-loader__apple-spinner" />
          </div>
        )}
        {!['spotify_ui', 'material_ui', 'apple_ui'].includes(kind) && (
          <div className="theme-loader__classic" aria-hidden="true">
            <span className="theme-loader__ring" />
            <span className="theme-loader__glyph">D</span>
          </div>
        )}
        {text ? <p className="theme-loader__label">{text}</p> : <span className="sr-only">{t('common.loading')}</span>}
      </div>
    </div>
  );
}
