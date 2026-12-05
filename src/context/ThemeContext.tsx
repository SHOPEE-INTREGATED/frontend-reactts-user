import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  ThemeContext,
  type ResolvedTheme,
  type ThemePreference,
} from '@/context/useTheme';

const STORAGE_THEME_KEY = 'color-scheme';
const STORAGE_SIDEBAR_KEY = 'sidebar-hidden';

function subscribeSystemTheme(callback: () => void): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getSystemThemeSnapshot(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredPreference(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_THEME_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage restriction
  }
  return 'system';
}

function readStoredSidebarHidden(): boolean {
  try {
    return localStorage.getItem(STORAGE_SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

function applyMetaColorScheme(pref: ThemePreference): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', pref === 'system' ? 'light dark' : pref);
  }
}

function getServerThemeSnapshot(): ResolvedTheme {
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemTheme = useSyncExternalStore<ResolvedTheme>(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getServerThemeSnapshot,
  );

  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [sidebarHidden, setSidebarHiddenState] = useState<boolean>(readStoredSidebarHidden);

  const resolvedTheme: ResolvedTheme = preference === 'system' ? systemTheme : preference;

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    try {
      if (pref === 'system') {
        localStorage.removeItem(STORAGE_THEME_KEY);
      } else {
        localStorage.setItem(STORAGE_THEME_KEY, pref);
      }
    } catch {
      // Ignore storage restriction
    }
    applyMetaColorScheme(pref);
  }, []);

  // Two-state toggle: switches to opposite of currently rendered scheme,
  // removing stored override when returning to current system preference.
  const toggleTheme = useCallback(() => {
    const target: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    if (target === systemTheme) {
      setPreference('system');
    } else {
      setPreference(target);
    }
  }, [resolvedTheme, systemTheme, setPreference]);

  const setSidebarHidden = useCallback((hidden: boolean) => {
    setSidebarHiddenState(hidden);
    try {
      localStorage.setItem(STORAGE_SIDEBAR_KEY, String(hidden));
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarHidden(!sidebarHidden);
  }, [sidebarHidden, setSidebarHidden]);

  useEffect(() => {
    applyMetaColorScheme(preference);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_THEME_KEY) {
        setPreferenceState(readStoredPreference());
      }
      if (event.key === STORAGE_SIDEBAR_KEY) {
        setSidebarHiddenState(readStoredSidebarHidden());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [preference]);

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        systemTheme,
        setPreference,
        toggleTheme,
        sidebarHidden,
        setSidebarHidden,
        toggleSidebar,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
