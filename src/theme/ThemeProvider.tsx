import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { getThemePreference, setThemePreference, type ThemePreference } from '@/db/settings';
import { dark, light, type Palette } from '@/theme/tokens';

type ThemeValue = {
  colors: Palette;
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => Promise<void>;
  /** Reads the saved choice again, after a backup is restored. */
  reloadPreference: () => Promise<void>;
};

const ThemeContext = createContext<ThemeValue>({
  colors: light,
  isDark: false,
  preference: 'system',
  setPreference: async () => {},
  reloadPreference: async () => {},
});

export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference | null>(null);

  useEffect(() => {
    let active = true;
    getThemePreference(db)
      // An unreadable preference should not stop the app from opening.
      .catch((): ThemePreference => 'system')
      .then((saved) => active && setPreference(saved));
    return () => {
      active = false;
    };
  }, [db]);

  const value = useMemo<ThemeValue | null>(() => {
    if (!preference) return null;
    const isDark = preference === 'system' ? system === 'dark' : preference === 'dark';
    return {
      colors: isDark ? dark : light,
      isDark,
      preference,
      setPreference: async (next) => {
        await setThemePreference(db, next);
        setPreference(next);
      },
      reloadPreference: async () => setPreference(await getThemePreference(db)),
    };
  }, [db, preference, system]);

  // Wait for the saved choice so the app never flashes the wrong theme.
  if (!value) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
