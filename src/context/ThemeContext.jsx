import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getActiveTheme, isValidTheme, THEME_STORAGE_KEY } from '../supabase/settingsApi';

const ThemeContext = createContext({ activeTheme: 'default', setActiveTheme: () => {}, loading: false });

// How long we wait for Supabase before falling back to the cached theme.
const THEME_FETCH_TIMEOUT_MS = 2500;

const readCachedTheme = () => {
  try {
    const cached = localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(cached) ? cached : null;
  } catch (error) {
    return null;
  }
};

const writeCachedTheme = (theme) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    // Storage may be unavailable (private mode).
  }
};

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => window.setTimeout(() => reject(new Error('Theme request timed out')), ms))]);

export const ThemeProvider = ({ children }) => {
  const cachedTheme = readCachedTheme();
  // The cached theme is used right away so the loader already matches the layout
  // the visitor saw last time; the DB value stays the source of truth.
  const [activeTheme, setActiveTheme] = useState(cachedTheme || 'default');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const request = getActiveTheme();

    // The DB value always wins, even when it arrives after the timeout:
    // otherwise a slow Supabase response would leave visitors stuck on the
    // stale cached theme until their next reload.
    request
      .then((dbTheme) => {
        if (!active) return;
        setActiveTheme(dbTheme);
        writeCachedTheme(dbTheme);
      })
      .catch(() => {
        // Offline / RLS issue: keep the cached (or default) theme.
      });

    // Stop blocking the UI after the timeout; the request above keeps running.
    withTimeout(request, THEME_FETCH_TIMEOUT_MS)
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({ activeTheme, setActiveTheme, loading }), [activeTheme, loading]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useAppTheme = () => useContext(ThemeContext);
