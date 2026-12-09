import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type FocusEvent,
  type TextInputProps,
} from 'react-native';

import { useKeyboardScreen } from '@/components/ui/keyboard-screen';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
}

export function TextField({
  label,
  error,
  helperText,
  secureTextEntry,
  onFocus,
  style,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const keyboardScreen = useKeyboardScreen();
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));
  const isPasswordField = Boolean(secureTextEntry);

  const handleFocus = (event: FocusEvent) => {
    keyboardScreen?.scrollToTarget(containerRef.current);
    onFocus?.(event);
  };

  return (
    <View ref={containerRef} collapsable={false} style={styles.container}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: error ? colors.danger : colors.borderSubtle,
          },
        ]}>
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPasswordField ? hidden : false}
          onFocus={handleFocus}
          style={[styles.input, { color: colors.textPrimary }, style]}
          {...rest}
        />
        {isPasswordField ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
            hitSlop={8}
            onPress={() => setHidden((prev) => !prev)}
            style={styles.eyeButton}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[styles.feedback, { color: colors.danger }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.feedback, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  inputWrapper: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
  },
  eyeButton: {
    paddingHorizontal: Spacing.md,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedback: {
    fontSize: 12,
    lineHeight: 16,
  },
});
