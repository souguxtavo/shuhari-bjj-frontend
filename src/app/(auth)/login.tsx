import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { useSession } from '@/stores/session-context';

export default function LoginScreen() {
  const { colors } = useTheme();
  const { login } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('Informe seu e-mail e senha para entrar.');
      return;
    }

    setLoading(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      router.replace('/(tabs)');
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível entrar agora. Tente novamente.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={[styles.brandPill, { backgroundColor: colors.brandPrimary }]}>
              <Text style={styles.brandText}>SHUHARI BJJ</Text>
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Entrar no tatame
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Acesse sua academia, faça check-in em 1 toque e acompanhe sua evolução.
            </Text>
          </View>

          <Card>
            {errorMessage ? (
              <StatusBanner tone="danger" title="Não foi possível entrar" message={errorMessage} />
            ) : null}

            <TextField
              label="E-mail"
              placeholder="voce@academia.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />
            <TextField
              label="Senha"
              placeholder="Sua senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="password"
              onSubmitEditing={handleLogin}
            />
            <Button label="Entrar" loading={loading} onPress={handleLogin} />
          </Card>

          <View style={styles.actions}>
            <Button
              label="Tenho um código de convite"
              variant="secondary"
              onPress={() => router.push('/(auth)/join-invite')}
            />
            <Button
              label="Cadastrar minha academia (Dono)"
              variant="ghost"
              onPress={() => router.push('/(auth)/register-owner')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.sm,
  },
  brandPill: {
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  brandText: {
    color: '#F5F7FA',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    gap: Spacing.sm,
  },
});
