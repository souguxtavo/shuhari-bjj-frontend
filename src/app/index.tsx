import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/stores/session-context';

export default function EntryScreen() {
  const { colors } = useTheme();
  const { isHydrating, isAuthenticated } = useSession();

  if (isHydrating) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brandPrimary} />
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Carregando Shuhari BJJ...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return <Redirect href={isAuthenticated ? '/(tabs)' : '/(auth)/login'} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
});
