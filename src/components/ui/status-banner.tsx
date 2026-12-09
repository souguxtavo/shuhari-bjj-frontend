import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

export interface StatusBannerProps {
  tone: StatusTone;
  title: string;
  message?: string;
}

export function StatusBanner({ tone, title, message }: StatusBannerProps) {
  const { colors } = useTheme();
  const accent = colors[tone];

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: accent,
        },
      ]}>
      <View style={[styles.dot, { backgroundColor: accent }]} />
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        {message ? (
          <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
    marginTop: 5,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
});
