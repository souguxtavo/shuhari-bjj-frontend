import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeltBadge } from '@/components/ui/belt-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService, healthService } from '@/services/api';
import { API_BASE_URL } from '@/services/config';
import type { BeltDefinition, HealthResponse } from '@/types/api';

export default function BootstrapScreen() {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [belts, setBelts] = useState<BeltDefinition[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkBackend = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [healthData, adultBelts] = await Promise.all([
        healthService.check(),
        beltService.list('ADULT'),
      ]);
      setHealth(healthData);
      setBelts(adultBelts.slice(0, 5));
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível verificar a conexão com a API.';
      setHealth(null);
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={[styles.tag, { backgroundColor: colors.brandPrimary }]}>
            <Text style={styles.tagText}>SHUHARI BJJ</Text>
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Gestão no tatame, sem atrito
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Base técnica da Fase 0 ativa. API configurada em {API_BASE_URL}
          </Text>
        </View>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Status da API Backend
          </Text>
          {health ? (
            <StatusBanner
              tone="success"
              title={`API Online (${health.status})`}
              message={`${health.service} • v${health.version}`}
            />
          ) : errorMessage ? (
            <StatusBanner
              tone="warning"
              title="API indisponível no momento"
              message={errorMessage}
            />
          ) : (
            <StatusBanner tone="info" title="Verificando conexão..." />
          )}

          {belts.length > 0 && (
            <View style={styles.beltList}>
              {belts.map((belt) => (
                <BeltBadge
                  key={belt.id}
                  name={belt.name}
                  baseColor={belt.baseColor}
                  variation={belt.variation}
                />
              ))}
            </View>
          )}

          <Button
            label="Testar conexão novamente"
            variant="secondary"
            loading={loading}
            onPress={checkBackend}
          />
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Navegação Estrutural
          </Text>
          <Button label="Entrar / Fluxo de Autenticação" onPress={() => router.push('/(auth)/login')} />
          <Button
            label="Abrir Abas do App (Preview)"
            variant="ghost"
            onPress={() => router.push('/(tabs)')}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.sm,
  },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  tagText: {
    color: '#F5F7FA',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  beltList: {
    gap: Spacing.sm,
  },
});
