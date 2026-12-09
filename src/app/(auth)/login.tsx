import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function LoginScreen() {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Entrar no Shuhari BJJ</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          A autenticação JWT completa será conectada na Fase 1.
        </Text>

        <Card>
          <TextField label="E-mail" placeholder="voce@academia.com" keyboardType="email-address" autoCapitalize="none" />
          <TextField label="Senha" placeholder="••••••••" secureTextEntry />
          <Button label="Entrar" onPress={() => router.replace('/(tabs)')} />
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    gap: Spacing.sm,
  },
});
