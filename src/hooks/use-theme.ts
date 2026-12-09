import { Colors, type ThemeMode, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme(): { mode: ThemeMode; colors: ThemePalette } {
  const scheme = useColorScheme();
  const mode: ThemeMode = scheme === 'light' ? 'light' : 'dark';

  return {
    mode,
    colors: Colors[mode],
  };
}
