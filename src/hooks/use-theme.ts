import { Colors, type ThemeMode, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useOptionalSession } from '@/stores/session-context';

export function useTheme(): { mode: ThemeMode; colors: ThemePalette } {
  const systemScheme = useColorScheme();
  const session = useOptionalSession();
  const pref = session?.themePreference ?? 'DARK';

  let mode: ThemeMode;
  if (pref === 'LIGHT') {
    mode = 'light';
  } else if (pref === 'DARK') {
    mode = 'dark';
  } else {
    mode = systemScheme === 'light' ? 'light' : 'dark';
  }

  return {
    mode,
    colors: Colors[mode],
  };
}
