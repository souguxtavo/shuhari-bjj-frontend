import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SessionProvider, useSession } from '@/stores/session-context';

SplashScreen.preventAutoHideAsync();

const ShuhariDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.brandPrimary,
    background: Colors.dark.canvas,
    card: Colors.dark.surface,
    text: Colors.dark.textPrimary,
    border: Colors.dark.borderSubtle,
    notification: Colors.dark.brandPrimary,
  },
};

const ShuhariLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.brandPrimary,
    background: Colors.light.canvas,
    card: Colors.light.surface,
    text: Colors.light.textPrimary,
    border: Colors.light.borderSubtle,
    notification: Colors.light.brandPrimary,
  },
};

function RootNavigator() {
  const { mode } = useTheme();
  const { isHydrating } = useSession();

  useEffect(() => {
    if (!isHydrating) {
      SplashScreen.hideAsync();
    }
  }, [isHydrating]);

  return (
    <ThemeProvider value={mode === 'dark' ? ShuhariDarkTheme : ShuhariLightTheme}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
