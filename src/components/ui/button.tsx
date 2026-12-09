import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const getColors = (pressed: boolean) => {
    switch (variant) {
      case 'primary':
        return {
          bg: pressed ? colors.brandPrimaryPressed : colors.brandPrimary,
          border: 'transparent',
          text: '#F5F7FA',
        };
      case 'danger':
        return {
          bg: colors.danger,
          border: 'transparent',
          text: '#F5F7FA',
        };
      case 'secondary':
        return {
          bg: colors.surfaceElevated,
          border: colors.borderSubtle,
          text: colors.textPrimary,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: colors.borderSubtle,
          text: colors.textPrimary,
        };
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => {
        const palette = getColors(pressed);
        return [
          styles.base,
          fullWidth && styles.fullWidth,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            opacity: isDisabled ? 0.45 : pressed ? 0.88 : 1,
            transform: [{ scale: pressed && !isDisabled ? 0.98 : 1 }],
          },
          style,
        ];
      }}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#F5F7FA' : colors.textPrimary} />
      ) : (
        <Text
          style={[
            styles.label,
            {
              color:
                variant === 'primary' || variant === 'danger' ? '#F5F7FA' : colors.textPrimary,
            },
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
});
