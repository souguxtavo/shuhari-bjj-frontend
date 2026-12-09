import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { canManageInvites, formatRoleLabel } from '@/services/phase1-helpers';
import { canManageStudents } from '@/services/phase2-helpers';
import { useSession } from '@/stores/session-context';

export default function ManagementTabScreen() {
  const { colors } = useTheme();
  const { activeMembership, memberships, activeAcademyDependents } = useSession();
  const showInvites = canManageInvites(activeMembership);
  const showStudents = canManageStudents(activeMembership);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Gestão & Perfil</Text>
          {activeMembership ? (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {activeMembership.academyName} •{' '}
              {formatRoleLabel(activeMembership.role, activeMembership.isInstructor)}
            </Text>
          ) : null}
        </View>

        {showStudents ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Alunos, Faixas & Graduações
            </Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              Busque alunos, valide faixas informadas no cadastro, registre graduações com histórico
              e gerencie o professor vinculado.
            </Text>
            <Button label="Gerenciar alunos e faixas" onPress={() => router.push('/students')} />
          </Card>
        ) : null}

        {showInvites ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Convites Expiráveis
            </Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              Gere códigos e links para que alunos, responsáveis e professores façam o próprio
              cadastro.
            </Text>
            <Button
              label="Gerenciar convites"
              variant="secondary"
              onPress={() => router.push('/invites')}
            />
          </Card>
        ) : null}

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Meu Perfil, Academias & Dependentes
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            {memberships.length} academia(s) vinculada(s) • {activeAcademyDependents.length}{' '}
            dependente(s) na academia ativa.
          </Text>
          <Button
            label="Abrir Meu Perfil"
            variant="secondary"
            onPress={() => router.push('/profile')}
          />
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Próximos módulos
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            Agenda de aulas e Check-in por QR/App (Fase 3), Mídias das aulas (Fase 4) e Mensalidades
            com Pix Copia e Cola (Fase 5).
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  header: {
    gap: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
});
