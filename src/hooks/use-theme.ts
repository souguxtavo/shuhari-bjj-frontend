import { Colors, type ThemeMode, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useOptionalSession } from '@/stores/session-context';

export function useTheme(): { mode: ThemeMode; colors: ThemePalette } {
  const systemScheme = useColorScheme();
  const session = useOptionalSession();
  const pref = session?.themePreference ?? 'LIGHT';

  let mode: ThemeMode;
  if (pref === 'DARK') {
    mode = 'dark';
  } else if (pref === 'LIGHT') {
    mode = 'light';
  } else {
    mode = systemScheme === 'dark' ? 'dark' : 'light';
  }

  return {
    mode,
    colors: Colors[mode],
  };
}
